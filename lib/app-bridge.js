// Talking to the Android app (android/ folder). The app shows this site in a WebView and adds a
// `window.KelimeApp` object; in a normal browser it doesn't exist and everything here does nothing.
//
//   KelimeApp.share(text)            Android share sheet (WhatsApp, SMS, …) for invite links
//   KelimeApp.reminderStatus()       daily reminder: 'on' | 'off' | 'denied' (blocked in phone settings)
//   KelimeApp.reminderSettings()     '{"enabled":true,"hour":19,"minute":0}'
//   KelimeApp.setReminder(on, hour, minute, title, body)   made on the phone itself (no server, no
//                                    Google service); the app then calls window.__kelimeReminderChanged(status)
//   KelimeApp.openNotificationSettings()   the phone's notification settings for the app
// Older app versions only have share(). No dependencies (tested in Node).

export function appBridge(win = typeof window !== 'undefined' ? window : undefined) {
  const app = win?.KelimeApp;
  return app && typeof app.share === 'function' ? app : null;
}

export function inApp(win) {
  return Boolean(appBridge(win));
}

/** Share with the Android share sheet. Returns false when not in the app. */
export function appShare(text, win) {
  const app = appBridge(win);
  if (!app) return false;
  try {
    app.share(String(text));
    return true;
  } catch {
    return false;
  }
}

/** The app's daily-reminder functions, or null (website, or an app version without them). */
export function appReminder(win) {
  const app = appBridge(win);
  if (!app || typeof app.reminderStatus !== 'function') return null;
  const safe = (fn) => {
    try {
      return fn();
    } catch {
      return undefined;
    }
  };
  return {
    status: () => String(safe(() => app.reminderStatus()) ?? 'off'),
    settings: () => {
      try {
        return { enabled: false, hour: 19, minute: 0, ...JSON.parse(app.reminderSettings()) };
      } catch {
        return { enabled: false, hour: 19, minute: 0 };
      }
    },
    set: ({ enabled, hour, minute, title, body }) => safe(() => app.setReminder(Boolean(enabled), Number(hour), Number(minute), String(title), String(body))),
    openSettings: () => safe(() => app.openNotificationSettings()),
  };
}

/**
 * "Oyuncu bul" lobby in the app (KelimeApp.matchWaiting / matchFound): while the player waits, leaving
 * the app keeps their place for about 3 minutes, and a notification says when the match starts.
 * Null on the website and in older app versions.
 */
export function appMatch(win) {
  const app = appBridge(win);
  if (!app || typeof app.matchWaiting !== 'function') return null;
  const safe = (fn) => {
    try {
      fn();
    } catch {
      // older or busy app: nothing to do
    }
  };
  return {
    waiting: (on, { title = '', text = '', stopTitle = '', stopText = '', path = '' } = {}) =>
      safe(() => app.matchWaiting(Boolean(on), String(title), String(text), String(stopTitle), String(stopText), String(path))),
    found: ({ title = '', text = '', path = '' } = {}) => safe(() => app.matchFound(String(title), String(text), String(path))),
  };
}

/**
 * Ads in the Android app (KelimeApp.showRewarded …, app version 1.5.0+). Null on the website and in
 * older app versions, so nothing about ads is ever shown there.
 *   rewarded(token)  shows a rewarded ad; resolves 'earned' | 'closed' | 'failed' | 'unavailable'
 *   gameFinished(id) a game ended (every 3rd one, a full-screen ad comes at the next break)
 *   breakPoint()     the player left a finished game: the app may show the full-screen ad now
 *   adFree()         "Reklamları kaldır" was bought (Google Play account)
 *   price()          its price in the player's currency ('' until Google Play answered)
 *   buyRemoveAds()   opens Google Play's purchase screen; the app then calls window.__kelimeAdFree(bool)
 */
export function appAds(win = typeof window !== 'undefined' ? window : undefined) {
  const app = appBridge(win);
  if (!app || typeof app.showRewarded !== 'function') return null;
  const call = (fn, fallback) => {
    try {
      return fn();
    } catch {
      return fallback;
    }
  };
  return {
    rewarded(token) {
      return new Promise((resolve) => {
        const waiting = (win.__kelimeAdWaiting = win.__kelimeAdWaiting || {});
        const timer = setTimeout(() => {
          delete waiting[token];
          resolve('failed');
        }, 120 * 1000);
        waiting[token] = (result) => {
          clearTimeout(timer);
          delete waiting[token];
          resolve(String(result));
        };
        win.__kelimeAd = (t, result) => win.__kelimeAdWaiting?.[t]?.(result);
        if (call(() => app.showRewarded(String(token)), 'x') === 'x') waiting[token]('unavailable');
      });
    },
    gameFinished: (id) => call(() => app.gameFinished(String(id))),
    breakPoint: () => call(() => app.breakPoint()),
    adFree: () => Boolean(call(() => app.adFree(), false)),
    price: () => String(call(() => app.removeAdsPrice(), '') ?? ''),
    buyRemoveAds: () => call(() => app.buyRemoveAds()),
    // Google's consent message for ads (EU/UK …): the player must be able to change their choice
    privacyRequired: () => Boolean(call(() => app.adPrivacyRequired?.(), false)),
    privacyOptions: () => call(() => app.adPrivacyOptions?.()),
  };
}

/**
 * "Google ile devam et" in the Android app (KelimeApp.googleSignIn, app version 1.7.0+): Google's own
 * account picker on the phone (Credential Manager), since Google doesn't allow its sign-in page in
 * a WebView. Resolves Google's ID token, or '' when cancelled / not possible. Null on the website
 * and in older app versions.
 */
export function appGoogle(win = typeof window !== 'undefined' ? window : undefined) {
  const app = appBridge(win);
  if (!app || typeof app.googleSignIn !== 'function') return null;
  return (clientId) =>
    new Promise((resolve) => {
      const timer = setTimeout(() => done(''), 180 * 1000);
      function done(token) {
        clearTimeout(timer);
        if (win.__kelimeGoogle === done) delete win.__kelimeGoogle;
        resolve(String(token ?? ''));
      }
      win.__kelimeGoogle = done;
      try {
        app.googleSignIn(String(clientId));
      } catch {
        done('');
      }
    });
}
