// The Android app pop-ups (components/AppPrompts.jsx): when to ask for a Google Play rating.
// No dependencies (tested in Node).

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.guessletters';
const RATE_EVERY = 5;
const KEY_GAMES = 'kelime_rate_games'; // finished games counted (ids, to count each once)
export const KEY_RATE = 'kelime_rate'; // 'done' (rated or never)
export const KEY_GET_HOME = 'kelime_get_app'; // 'shown': the once-only pop-up on the home page
export const KEY_GET = 'kelime_get_app_games'; // website: games since the last "get the app" pop-up
const GET_EVERY = 1; // after every finished game: one single game or one series

/**
 * A game finished: counted once per game (a series of 3 words counts as 3 games, like for the ads);
 * true when it's time to ask for a rating (every RATE_EVERY games).
 */
export function countFinished(id, store, parts = 1) {
  if (store.read(KEY_RATE) === 'done') return false;
  let data;
  try {
    data = JSON.parse(store.read(KEY_GAMES) || '{}');
  } catch {
    data = {};
  }
  const seen = Array.isArray(data.seen) ? data.seen : [];
  const key = String(id ?? '');
  if (!key || seen.includes(key)) return false;
  const before = Number(data.count) || 0;
  const count = before + Math.max(1, Number(parts) || 1);
  if (!store.write(KEY_GAMES, JSON.stringify({ count, seen: [...seen, key].slice(-20) }))) return false;
  return Math.floor(count / RATE_EVERY) > Math.floor(before / RATE_EVERY);
}


/**
 * Website: a game finished (a series counts as 3). Counted once per game; true when the "Get the
 * Android app" pop-up is due (GET_EVERY: now after every game or series), and the count starts again.
 */
export function countForGetApp(id, parts, store) {
  let data;
  try {
    data = JSON.parse(store.read(KEY_GET) || '{}');
  } catch {
    data = {};
  }
  const seen = Array.isArray(data.seen) ? data.seen : [];
  const key = String(id ?? '');
  if (!key || seen.includes(key)) return false;
  let count = (Number(data.count) || 0) + Math.max(1, Number(parts) || 1);
  const due = count >= GET_EVERY;
  if (due) count = 0;
  if (!store.write(KEY_GET, JSON.stringify({ count, seen: [...seen, key].slice(-20) }))) return false;
  return due;
}

const ROOM_RE = /^\/room\/([A-Za-z0-9_-]{2,40})\/?$/;

/**
 * The room code when this page load came from an invite link: /room/CODE, or /?next=/room/CODE
 * (players who aren't logged in are sent to the home page first). '' otherwise.
 */
export function inviteCodeFrom(pathname, search) {
  const direct = ROOM_RE.exec(String(pathname ?? ''));
  if (direct) return direct[1];
  if (pathname !== '/') return '';
  let next = '';
  try {
    next = new URLSearchParams(String(search ?? '')).get('next') ?? '';
  } catch {
    next = '';
  }
  const m = ROOM_RE.exec(next);
  return m ? m[1] : '';
}

/**
 * Android "intent" link for a room: opens it in the app when it's installed (the app takes
 * guessletters.com/room/… links), otherwise Chrome goes to the game's Google Play page.
 */
export function appIntentUrl(code) {
  return `intent://guessletters.com/room/${encodeURIComponent(code)}#Intent;scheme=https;package=com.guessletters;S.browser_fallback_url=${encodeURIComponent(PLAY_URL)};end`;
}
