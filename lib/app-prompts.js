// The Android app pop-ups (components/AppPrompts.jsx): when to ask for a Google Play rating.
// No dependencies (tested in Node).

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.guessletters';
const RATE_EVERY = 5;
const KEY_GAMES = 'kelime_rate_games'; // finished games counted (ids, to count each once)
export const KEY_RATE = 'kelime_rate'; // 'done' (rated or never)
export const KEY_GET = 'kelime_get_app'; // 'shown'

/** A game finished: counted once per game; true when it's time to ask for a rating. */
export function countFinished(id, store) {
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
  const count = (Number(data.count) || 0) + 1;
  if (!store.write(KEY_GAMES, JSON.stringify({ count, seen: [...seen, key].slice(-20) }))) return false;
  return count % RATE_EVERY === 0;
}

