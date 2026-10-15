package app.kelime;

import android.webkit.JavascriptInterface;

/**
 * window.KelimeApp on the website (lib/app-bridge.js). Its presence tells the page it runs in
 * the app. Calls arrive on a background thread, so actions are passed to the main thread.
 * Only the game's own site is ever loaded in the WebView (MainActivity.isOwnSite).
 */
final class AppBridge {

    private final MainActivity activity;

    AppBridge(MainActivity activity) {
        this.activity = activity;
    }

    /** Invite links: Android's share sheet (WhatsApp, SMS …). */
    @JavascriptInterface
    public void share(String text) {
        activity.runOnUiThread(() -> activity.share(text));
    }

    /** Daily reminder: "on", "off" or "denied" (notifications blocked in the phone's settings). */
    @JavascriptInterface
    public String reminderStatus() {
        return Reminders.status(activity);
    }

    /** Daily reminder settings as JSON: {"enabled":true,"hour":19,"minute":0}. */
    @JavascriptInterface
    public String reminderSettings() {
        return Reminders.settingsJson(activity);
    }

    /**
     * Turn the daily reminder on or off at a time, with its texts in the player's language. Turning it
     * on asks for permission first if needed; the page hears back through window.__kelimeReminderChanged.
     */
    @JavascriptInterface
    public void setReminder(boolean enabled, int hour, int minute, String title, String body) {
        activity.runOnUiThread(() -> activity.setReminder(enabled, hour, minute, title, body));
    }

    @JavascriptInterface
    public void openNotificationSettings() {
        activity.runOnUiThread(activity::openNotificationSettings);
    }

    /**
     * "Oyuncu bul" lobby: the player is (or isn't any more) waiting for a match. While waiting, leaving
     * the app keeps their place for up to ~3 minutes (MatchWait). Texts in the player's language;
     * `path` is the lobby page (/room/CODE) a tapped notification opens.
     */
    @JavascriptInterface
    public void matchWaiting(boolean waiting, String title, String text, String stopTitle, String stopText, String path) {
        activity.runOnUiThread(() -> activity.matchWaiting(waiting, title, text, stopTitle, stopText, path));
    }

    /** The match started: a "Match found!" notification if the app isn't on screen. */
    @JavascriptInterface
    public void matchFound(String title, String text, String path) {
        activity.runOnUiThread(() -> activity.matchFound(title, text, path));
    }

    // ── Ads (Ads, Billing) ────────────────────────────────────────────────────────────────

    /** A rewarded ad for the server's token; the answer comes back through window.__kelimeAd. */
    @JavascriptInterface
    public void showRewarded(String token) {
        activity.runOnUiThread(() -> {
            if (activity.ads() != null) activity.ads().showRewarded(token);
        });
    }

    /** A game ended (counts towards the full-screen ad every 3rd game). */
    @JavascriptInterface
    public void gameFinished(String gameId) {
        activity.runOnUiThread(() -> {
            if (activity.ads() != null) activity.ads().gameFinished(gameId);
        });
    }

    /** The player left a game page: a moment where a full-screen ad may be shown. */
    @JavascriptInterface
    public void breakPoint() {
        activity.runOnUiThread(() -> {
            if (activity.ads() != null) activity.ads().breakPoint();
        });
    }

    /** "Reklamları kaldır" bought (with this Google Play account). */
    @JavascriptInterface
    public boolean adFree() {
        return Billing.adFree(activity);
    }

    /** Its price from Google Play ("" until known). */
    @JavascriptInterface
    public String removeAdsPrice() {
        Billing b = activity.billing(); // (this thread: the page may ask before the app has started)
        return b == null ? "" : b.price();
    }

    @JavascriptInterface
    public void buyRemoveAds() {
        activity.runOnUiThread(() -> {
            if (activity.billing() != null) activity.billing().buy();
        });
    }

    /** Where the consent message is required (EU/UK …), the player must be able to change it. */
    @JavascriptInterface
    public boolean adPrivacyRequired() {
        Ads a = activity.ads();
        return a != null && a.privacyOptionsRequired();
    }

    @JavascriptInterface
    public void adPrivacyOptions() {
        activity.runOnUiThread(() -> {
            if (activity.ads() != null) activity.ads().showPrivacyOptions();
        });
    }

    // ── "Google ile devam et" (GoogleSignIn) ───────────────────────────────────────────────

    /** The phone's Google account picker; the ID token comes back through window.__kelimeGoogle(token). */
    @JavascriptInterface
    public void googleSignIn(String clientId) {
        activity.runOnUiThread(() -> activity.googleSignIn(clientId));
    }

    // ── Look (light / dark) ────────────────────────────────────────────────────────────────

    /** The player's choice on the website: "auto", "light" or "dark" (status and navigation bars, splash). */
    @JavascriptInterface
    public void setTheme(String mode) {
        activity.runOnUiThread(() -> activity.setTheme(mode));
    }

    /** Is the app shown dark right now ("auto" follows the phone)? */
    @JavascriptInterface
    public boolean isNightMode() {
        return activity.isNightMode();
    }
}
