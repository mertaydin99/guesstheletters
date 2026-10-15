package app.kelime;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.SystemClock;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.gms.ads.rewarded.ServerSideVerificationOptions;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

/**
 * AdMob in the app (the website itself never shows ads):
 *
 *  - Rewarded ads, asked for by the page (KelimeApp.showRewarded(token)): a free letter or one more
 *    guess. The page's token goes to Google as "custom data"; Google then tells the server the ad was
 *    watched (server-side verification, /api/ads/ssv), and only then the server gives the reward.
 *    The answer goes back to the page through window.__kelimeAd(token, 'earned'|'closed'|'failed'|'unavailable').
 *  - A full-screen ad every 3rd finished game, shown when the player leaves the game page
 *    (KelimeApp.breakPoint()), never for players who bought "Reklamları kaldır" (Billing). After it,
 *    window.__kelimeInterstitialDone() lets the page offer "Reklamları kaldır".
 *
 * Before any ad, Google's consent message (UMP) is shown where the law asks for it (EU/UK …).
 * Ad unit ids: res/values/config.xml (Google's test ids until you put in your own).
 */
final class Ads {

    static final int EVERY_N_GAMES = 3;
    private static final String PREFS = "ads";
    private static final String KEY_GAMES = "games_since_ad";
    private static final String KEY_LAST_GAME = "last_game";
    private static final long AD_MAX_AGE_MS = 50 * 60 * 1000; // a loaded ad expires after an hour

    private final MainActivity activity;
    private final SharedPreferences prefs;
    private ConsentInformation consent;
    private boolean initStarted;
    private boolean ready;

    private InterstitialAd interstitial;
    private long interstitialAt;
    private boolean loadingInterstitial;

    private RewardedAd rewarded;
    private long rewardedAt;
    private boolean loadingRewarded;
    private String waitingToken; // a rewarded ad the page asked for while one was still loading
    private boolean showing;

    Ads(MainActivity activity) {
        this.activity = activity;
        this.prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** At app start: consent message if needed, then start the ads library. */
    void start() {
        consent = UserMessagingPlatform.getConsentInformation(activity);
        ConsentRequestParameters params = new ConsentRequestParameters.Builder().build();
        consent.requestConsentInfoUpdate(activity, params,
                () -> {
                    // the player may have left the app already: no form on a closed screen (a crash)
                    if (activity.isGone()) return;
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, formError -> init());
                },
                requestError -> init());
        // Consent given on an earlier start: ads can be loaded right away.
        init();
    }

    private void init() {
        if (initStarted || consent == null || !consent.canRequestAds()) return;
        initStarted = true;
        Context app = activity.getApplicationContext();
        new Thread(() -> MobileAds.initialize(app, status -> activity.runOnUiThread(() -> {
            if (activity.isGone()) return;
            ready = true;
            preloadRewarded();
            preloadInterstitial();
        }))).start();
    }

    /** "Privacy settings for ads" must be reachable where the consent message is shown (account page). */
    boolean privacyOptionsRequired() {
        return consent != null && consent.getPrivacyOptionsRequirementStatus()
                == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    void showPrivacyOptions() {
        if (activity.isGone()) return;
        UserMessagingPlatform.showPrivacyOptionsForm(activity, formError -> init());
    }

    // ── Rewarded ──────────────────────────────────────────────────────────────────────────

    private String rewardedUnit() {
        return activity.getString(R.string.admob_rewarded_id);
    }

    private void preloadRewarded() {
        if (!ready || loadingRewarded || (rewarded != null && fresh(rewardedAt))) return;
        loadingRewarded = true;
        RewardedAd.load(activity, rewardedUnit(), new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override
            public void onAdLoaded(RewardedAd ad) {
                loadingRewarded = false;
                rewarded = ad;
                rewardedAt = SystemClock.elapsedRealtime();
                if (waitingToken != null) {
                    String token = waitingToken;
                    waitingToken = null;
                    if (activity.isGone()) answer(token, "failed");
                    else showRewarded(token);
                }
            }

            @Override
            public void onAdFailedToLoad(LoadAdError error) {
                loadingRewarded = false;
                rewarded = null;
                if (waitingToken != null) {
                    String token = waitingToken;
                    waitingToken = null;
                    answer(token, "failed");
                }
            }
        });
    }

    /** The page asked for a rewarded ad (on the main thread). */
    void showRewarded(String token) {
        if (token == null || !token.matches("[0-9a-f]{32}")) return;
        if (showing || activity.isGone()) {
            answer(token, "failed");
            return;
        }
        if (consent == null || !consent.canRequestAds()) {
            answer(token, "unavailable");
            return;
        }
        if (!ready) {
            init();
            answer(token, "unavailable");
            return;
        }
        if (rewarded == null || !fresh(rewardedAt)) {
            rewarded = null;
            waitingToken = token; // shown as soon as it has loaded
            preloadRewarded();
            return;
        }
        RewardedAd ad = rewarded;
        rewarded = null;
        final boolean[] earned = {false};
        ad.setServerSideVerificationOptions(new ServerSideVerificationOptions.Builder().setCustomData(token).build());
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                showing = false;
                answer(token, earned[0] ? "earned" : "closed");
                preloadRewarded();
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                showing = false;
                answer(token, "failed");
                preloadRewarded();
            }
        });
        showing = true;
        ad.show(activity, reward -> earned[0] = true);
    }

    private void answer(String token, String result) {
        activity.runJs("window.__kelimeAd && window.__kelimeAd('" + token + "','" + result + "')");
    }

    // ── Full-screen ad every 3rd game ─────────────────────────────────────────────────────

    private String interstitialUnit() {
        return activity.getString(R.string.admob_interstitial_id);
    }

    private void preloadInterstitial() {
        if (!ready || Billing.adFree(activity) || loadingInterstitial || (interstitial != null && fresh(interstitialAt))) return;
        loadingInterstitial = true;
        InterstitialAd.load(activity, interstitialUnit(), new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
            @Override
            public void onAdLoaded(InterstitialAd ad) {
                loadingInterstitial = false;
                interstitial = ad;
                interstitialAt = SystemClock.elapsedRealtime();
            }

            @Override
            public void onAdFailedToLoad(LoadAdError error) {
                loadingInterstitial = false;
                interstitial = null;
            }
        });
    }

    /** A game ended (counted once per game, even if the page reports it again). */
    void gameFinished(String gameId) {
        if (gameId == null || gameId.isEmpty() || gameId.equals(prefs.getString(KEY_LAST_GAME, ""))) return;
        prefs.edit()
                .putString(KEY_LAST_GAME, gameId)
                .putInt(KEY_GAMES, prefs.getInt(KEY_GAMES, 0) + 1)
                .apply();
        preloadInterstitial();
    }

    /** The player left a game page: the full-screen ad, if it's time for one and one is loaded. */
    void breakPoint() {
        if (Billing.adFree(activity) || showing || activity.isGone()) return;
        if (prefs.getInt(KEY_GAMES, 0) < EVERY_N_GAMES) return;
        if (interstitial == null || !fresh(interstitialAt)) {
            interstitial = null;
            preloadInterstitial(); // not ready: shown at the next chance instead
            return;
        }
        InterstitialAd ad = interstitial;
        interstitial = null;
        prefs.edit().putInt(KEY_GAMES, 0).apply();
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                showing = false;
                activity.runJs("window.__kelimeInterstitialDone && window.__kelimeInterstitialDone()");
                preloadInterstitial();
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                showing = false;
                preloadInterstitial();
            }
        });
        showing = true;
        ad.show(activity);
    }

    /** Bought "Reklamları kaldır": drop a loaded full-screen ad. */
    void adFreeChanged() {
        if (Billing.adFree(activity)) interstitial = null;
        else preloadInterstitial();
    }

    private static boolean fresh(long loadedAt) {
        return SystemClock.elapsedRealtime() - loadedAt < AD_MAX_AGE_MS;
    }
}
