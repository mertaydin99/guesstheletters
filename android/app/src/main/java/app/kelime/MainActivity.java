package app.kelime;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

/**
 * GuessLetters for Android: the website (res/values/config.xml → site_url) in a full-screen
 * WebView, behind a splash screen (the logo as letter cards) until the game has loaded.
 * The site talks to the app through window.KelimeApp (AppBridge): invite links open Android's
 * share sheet, and a daily reminder can be turned on (Reminders: made on the phone itself, no server
 * or Google service). A tapped notification may carry a page to open (the "url" extra), and an
 * invite link tapped in another app (https://…/room/CODE, an Android App Link) opens that room.
 * Ads: rewarded ads the player asks for, and a full-screen ad every 3rd game unless they bought
 * "Reklamları kaldır" (Ads, Billing).
 */
public class MainActivity extends Activity {

    private static final int REQUEST_NOTIFICATIONS = 7;
    private static final long SPLASH_MIN_MS = 700;

    private WebView webView;
    private View root;
    private ProgressBar progress;
    private View offline;
    private String siteUrl;
    private String siteHost;
    private String siteScheme;
    private int sitePort;
    private View splash;
    private long startedAt;
    private boolean onScreen;
    private final android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
    // read from the page's thread too (AppBridge): volatile, and made before the page loads
    private volatile Ads ads;
    private volatile Billing billing;
    private GoogleSignIn google;
    /** No WebView on the phone (being updated / switched off): only a message is shown. */
    private boolean broken;
    private boolean destroyed;
    private final Runnable stopWaiting = () -> {
        if (!MatchWait.waiting(this)) MatchWait.stop(this);
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            setContentView(R.layout.activity_main);
        } catch (RuntimeException e) {
            // Android System WebView is missing, switched off or being updated right now: say so
            // instead of crashing (opening the app again a moment later usually works).
            broken = true;
            TextView msg = new TextView(this);
            msg.setText(R.string.webview_missing);
            msg.setGravity(Gravity.CENTER);
            msg.setTextSize(18);
            int pad = (int) (24 * getResources().getDisplayMetrics().density);
            msg.setPadding(pad, pad, pad, pad);
            setContentView(msg);
            return;
        }
        root = findViewById(R.id.root);
        drawBehindBars();
        webView = findViewById(R.id.web);
        progress = findViewById(R.id.progress);
        offline = findViewById(R.id.offline);
        splash = findViewById(R.id.splash);
        startedAt = SystemClock.elapsedRealtime();
        buildSplashCards();
        findViewById(R.id.retry).setOnClickListener(v -> retry());

        // Light / dark: the phone's setting, then the player's saved choice (set again by the page).
        phoneIsDark = phoneDark(getResources().getConfiguration());
        applyLook(savedLook());

        siteUrl = getString(R.string.site_url).trim().replaceAll("/+$", "");
        Uri site = Uri.parse(siteUrl);
        siteHost = site.getHost();
        siteScheme = site.getScheme();
        sitePort = site.getPort();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(false);
        settings.setUserAgentString(settings.getUserAgentString() + " KelimeApp/1");
        CookieManager.getInstance().setAcceptCookie(true);

        // Before the page can call them (AppBridge): ads, "Reklamları kaldır", Google sign-in.
        billing = new Billing(this);
        ads = new Ads(this);
        google = new GoogleSignIn(this);
        // A lobby wait left over from before the app was closed: the page says again if it waits.
        MatchWait.setWaiting(this, false, null, null, null, null, null);

        webView.addJavascriptInterface(new AppBridge(this), "KelimeApp");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progress.setProgress(newProgress);
                progress.setVisibility(newProgress < 100 ? View.VISIBLE : View.GONE);
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isOwnSite(uri)) return false; // the game itself stays in the app
                openOutside(uri); // other sites, mailto:, WhatsApp … open in their own apps
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                offline.setVisibility(View.GONE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                hideSplash();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    offline.setVisibility(View.VISIBLE);
                    hideSplash();
                }
            }
        });

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        String fromNotification = pageFromIntent(getIntent());
        if (fromNotification != null) {
            webView.loadUrl(fromNotification);
        } else {
            webView.loadUrl(siteUrl + "/");
        }

        // Ads (rewarded on request, full-screen every 3rd game) and "Reklamları kaldır".
        billing.start();
        ads.start();

        // Keep the daily reminder's alarm set (Android drops alarms when the app is force-stopped).
        Reminders.schedule(this);
    }

    /**
     * The page to open: an invite link tapped elsewhere (only links of the game's own site), or the
     * game page a tapped notification points to.
     */
    private String pageFromIntent(Intent intent) {
        if (intent == null) return null;
        Uri link = intent.getData();
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && link != null) {
            String path = link.getEncodedPath();
            boolean sameSite = "https".equals(link.getScheme()) && siteHost != null && siteHost.equalsIgnoreCase(link.getHost());
            if (sameSite && path != null && path.startsWith("/room/")) {
                String query = link.getEncodedQuery();
                return siteUrl + path + (query != null ? "?" + query : "");
            }
            return null;
        }
        String path = intent.getStringExtra("url");
        if (path == null || !path.startsWith("/") || path.startsWith("//")) return null;
        return siteUrl + path;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (broken) return;
        String page = pageFromIntent(intent);
        if (page != null) webView.loadUrl(page);
    }

    // ── Splash screen ─────────────────────────────────────────────────────────────────────

    /**
     * The logo as letter cards: one row per word (GUESS / LETTERS), the first letter of each word
     * terracotta, alternately tilted.
     */
    private void buildSplashCards() {
        LinearLayout rows = findViewById(R.id.splash_cards);
        rows.setOrientation(LinearLayout.VERTICAL);
        rows.setGravity(Gravity.CENTER_HORIZONTAL);
        float density = getResources().getDisplayMetrics().density;
        int i = 0;
        for (String word : getString(R.string.splash_word).trim().split("\\s+")) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_HORIZONTAL);
            boolean first = true;
            for (int offset = 0; offset < word.length(); ) {
                int cp = word.codePointAt(offset);
                offset += Character.charCount(cp);
                TextView card = new TextView(this);
                card.setText(new String(Character.toChars(cp)));
                card.setGravity(Gravity.CENTER);
                card.setTextSize(24);
                card.setTypeface(android.graphics.Typeface.create("serif", android.graphics.Typeface.BOLD));
                card.setTextColor(getColor(first ? R.color.on_accent : R.color.text));
                card.setBackgroundResource(first ? R.drawable.letter_card_accent : R.drawable.letter_card);
                card.setRotation(i % 2 == 0 ? -3f : 2.5f);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams((int) (36 * density), (int) (46 * density));
                lp.setMargins((int) (2 * density), 0, (int) (2 * density), 0);
                row.addView(card, lp);
                first = false;
                i++;
            }
            LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            rowLp.setMargins(0, (int) (5 * density), 0, (int) (5 * density));
            rows.addView(row, rowLp);
        }
    }

    private void hideSplash() {
        if (splash.getVisibility() != View.VISIBLE) return;
        long wait = Math.max(0, SPLASH_MIN_MS - (SystemClock.elapsedRealtime() - startedAt));
        splash.postDelayed(() -> splash.animate().alpha(0f).setDuration(250)
                .withEndAction(() -> splash.setVisibility(View.GONE)).start(), wait);
    }

    // ── Daily reminder (on the phone only, see Reminders) ─────────────────────────────────

    private void tellPage() {
        if (webView == null) return;
        webView.evaluateJavascript(
                "window.__kelimeReminderChanged && window.__kelimeReminderChanged('" + Reminders.status(this) + "')", null);
    }

    void setReminder(boolean enabled, int hour, int minute, String title, String body) {
        Reminders.save(this, enabled, hour, minute, title, body);
        if (enabled && !Reminders.permitted(this)) {
            if (Build.VERSION.SDK_INT >= 33 && !"denied".equals(Reminders.status(this))) {
                Reminders.markAsked(this);
                requestPermissions(new String[] {Reminders.PERMISSION}, REQUEST_NOTIFICATIONS);
                return;
            }
            openNotificationSettings();
        }
        tellPage();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQUEST_NOTIFICATIONS) tellPage();
    }

    void openNotificationSettings() {
        Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }
    }

    // ── Called by the website (AppBridge, already on the main thread) ──────────────────────

    void share(String text) {
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_TEXT, text);
        try {
            startActivity(Intent.createChooser(send, getString(R.string.share_title)));
        } catch (ActivityNotFoundException ignored) {
            // no app can share text
        }
    }

    // ── Look: light / dark (the website's "Görünüm" setting) ─────────────────────────────

    private static final String PREFS_LOOK = "look";

    /** "auto" follows the phone; "light" / "dark" are the player's choice (kept for the next start). */
    void setTheme(String mode) {
        String m = "light".equals(mode) || "dark".equals(mode) ? mode : "auto";
        getSharedPreferences(PREFS_LOOK, MODE_PRIVATE).edit().putString("mode", m).apply();
        applyLook(m);
    }

    private String savedLook() {
        return getSharedPreferences(PREFS_LOOK, MODE_PRIVATE).getString("mode", "auto");
    }

    boolean isNightMode() {
        String m = savedLook();
        if ("dark".equals(m)) return true;
        if ("light".equals(m)) return false;
        return phoneIsDark;
    }

    /** The phone's own dark setting. */
    private boolean phoneIsDark;

    private static boolean phoneDark(android.content.res.Configuration c) {
        return (c.uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
    }

    /** The phone switched dark mode while the app is open: follow it when the look is "auto". */
    @Override
    public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        boolean dark = phoneDark(newConfig);
        if (dark == phoneIsDark) return;
        phoneIsDark = dark;
        applyLook(savedLook());
        runJs("window.__kelimeThemeChanged && window.__kelimeThemeChanged()");
    }

    /**
     * Edge to edge on every Android version (Android 15+ always does it): the app draws behind the
     * status and navigation bars, and the root view (fitsSystemWindows) keeps the game clear of them
     * and of the keyboard, with its background colour showing behind the bars (applyLook). No
     * Window.setStatusBarColor / setNavigationBarColor (ignored and deprecated since Android 15).
     */
    @SuppressWarnings("deprecation")
    private void drawBehindBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            View decor = getWindow().getDecorView();
            decor.setSystemUiVisibility(decor.getSystemUiVisibility()
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | (Build.VERSION.SDK_INT >= 29 ? View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION : 0));
        }
    }

    @SuppressWarnings("deprecation")
    private void applyLook(String mode) {
        boolean dark = "dark".equals(mode) || (!"light".equals(mode) && phoneIsDark);
        int bg = dark ? 0xFF1E1A16 : 0xFFF3EAD8;
        if (root != null) root.setBackgroundColor(bg); // shows behind the status and navigation bars
        // Dark or light icons in the bars, to match.
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int light = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(dark ? 0 : light, light);
            }
        } else {
            View decor = getWindow().getDecorView();
            int flags = decor.getSystemUiVisibility();
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            decor.setSystemUiVisibility(dark ? flags & ~light : flags | light);
        }
        if (splash != null) splash.setBackgroundColor(bg);
    }

    // ── Ads ───────────────────────────────────────────────────────────────────────────────

    Ads ads() {
        return ads;
    }

    Billing billing() {
        return billing;
    }

    void adFreeChanged() {
        if (ads != null) ads.adFreeChanged();
    }

    /** Run a bit of script on the page (main thread). */
    void runJs(String script) {
        runOnUiThread(() -> {
            if (webView != null && !destroyed) webView.evaluateJavascript(script, null);
        });
    }

    /** "Google ile devam et" (the page asked through AppBridge). */
    void googleSignIn(String clientId) {
        if (google != null && !destroyed) google.start(clientId);
    }

    boolean isGone() {
        return destroyed || isFinishing() || isDestroyed();
    }

    // ── "Oyuncu bul" lobby in the background (MatchWait) ──────────────────────────────────

    void matchWaiting(boolean waiting, String title, String text, String stopTitle, String stopText, String path) {
        MatchWait.setWaiting(this, waiting, title, text, stopTitle, stopText, path);
        handler.removeCallbacks(stopWaiting);
        if (!waiting) {
            // a moment's grace: the page may just be moving to a fuller lobby (and wait again there)
            handler.postDelayed(stopWaiting, 4000);
            return;
        }
        // The "Match found" notification needs the notification permission: ask once (Android 13+).
        if (onScreen && Build.VERSION.SDK_INT >= 33 && !Reminders.permitted(this) && !Reminders.asked(this)) {
            Reminders.markAsked(this);
            requestPermissions(new String[] {Reminders.PERMISSION}, REQUEST_NOTIFICATIONS);
        }
    }

    void matchFound(String title, String text, String path) {
        MatchWait.setWaiting(this, false, null, null, null, null, null);
        if (onScreen) MatchWait.stop(this);
        else MatchWait.found(this, title, text, path);
    }

    // ── Navigation ────────────────────────────────────────────────────────────────────────

    private boolean isOwnSite(Uri uri) {
        // Same scheme, host and port as site_url (https in the release app; http only in a debug build).
        return siteScheme != null && siteScheme.equals(uri.getScheme())
                && siteHost != null && siteHost.equalsIgnoreCase(uri.getHost())
                && sitePort == uri.getPort();
    }

    private void openOutside(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // nothing on the phone can open this link
        }
    }

    private void retry() {
        offline.setVisibility(View.GONE);
        String current = webView.getUrl();
        if (current == null || current.startsWith("about:")) webView.loadUrl(siteUrl + "/");
        else webView.reload();
    }

    /**
     * The phone's back button: the page decides (components/AppBack.jsx) — close an open window, go
     * to the previous menu step or page — and only answers "exit" on the home page's first step.
     * Without an answer (offline screen, page still loading) the browser history is used.
     */
    private void handleBack() {
        if (broken) {
            finish();
            return;
        }
        if (offline.getVisibility() == View.VISIBLE || splash.getVisibility() == View.VISIBLE) {
            finish();
            return;
        }
        webView.evaluateJavascript("(window.__guessBack ? window.__guessBack() : '')", result -> {
            String answer = result == null ? "" : result.replace("\"", "");
            if (answer.equals("handled")) return;
            if (answer.equals("exit")) finish();
            else if (webView.canGoBack()) webView.goBack();
            else finish();
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        // Android 12 and older (13+ uses the callback registered in onCreate).
        handleBack();
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────────────────

    @Override
    protected void onResume() {
        super.onResume();
        if (broken) return;
        onScreen = true;
        webView.onResume();
        MatchWait.stop(this); // back on screen: the page checks in by itself
        Reminders.markPlayedToday(this); // no reminder needed today
        if (billing != null) billing.restore(); // a purchase may have finished while away
        // Back from the phone's settings: the page may need to update its reminder switch.
        tellPage();
    }

    @Override
    protected void onPause() {
        if (broken) {
            super.onPause();
            return;
        }
        onScreen = false;
        MatchWait.start(this); // waiting in a lobby: keep the place while the app is away (≈3 min)
        CookieManager.getInstance().flush(); // stay logged in
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        // The WebView's history is not saved here: with a long history it is too big for Android
        // ("TransactionTooLargeException", a crash). After Android closed the app, it starts at the home page.
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onDestroy() {
        destroyed = true;
        handler.removeCallbacksAndMessages(null);
        if (broken) {
            super.onDestroy();
            return;
        }
        MatchWait.stop(this);
        if (billing != null) billing.destroy();
        webView.removeJavascriptInterface("KelimeApp");
        webView.destroy();
        super.onDestroy();
    }
}
