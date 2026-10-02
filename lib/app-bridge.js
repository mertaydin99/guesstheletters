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
