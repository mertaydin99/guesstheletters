// The Android app's full-screen ad (Ads.java): every finished game is reported to the app — a series
// counts as 3, any other game as 1 — and right after the game ends the app may show the ad (when
// 3 or more have been counted since the last one, and one is loaded; never for "Reklamları kaldır").
// Leaving a game or room page is a second chance (components/AppAds.jsx), e.g. if no ad was loaded yet.

const KEY = 'kelime_ad_games';
export const AD_DELAY_MS = 1500; // a moment to see the result first

/** Report a finished game once (also when its page is opened again). Returns true if counted now. */
export function reportFinished(ads, id, parts = 1, store = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!ads || id == null) return false;
  const key = String(id);
  let done = [];
  try {
    done = JSON.parse(store?.getItem(KEY) || '[]');
  } catch {
    done = [];
  }
  if (done.includes(key)) return false;
  for (let i = 1; i <= parts; i++) ads.gameFinished(i === 1 ? key : `${key}:${i}`);
  try {
    store?.setItem(KEY, JSON.stringify([...done, key].slice(-30)));
  } catch {
    // no storage: the app itself still counts the same game only once in a row
  }
  return true;
}

/** A game just ended: count it and, after a moment, give the app the chance to show its ad. */
export function gameOver(ads, id, parts = 1) {
  if (!reportFinished(ads, id, parts)) return () => {};
  const timer = setTimeout(() => ads.breakPoint(), AD_DELAY_MS);
  return () => clearTimeout(timer);
}
