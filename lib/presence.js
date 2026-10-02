// "5 oyuncu online / 5 players online": how many players of the Android app are online right now.
//
// Every open page of a logged-in player in the app checks in once a minute (components/OnlineCount.jsx,
// only while visible). A player counts as online if a page of theirs checked in within the last
// ONLINE_WINDOW_SECONDS. To keep the database quiet:
//   • last_seen is only written when it's older than TOUCH_EVERY_SECONDS (one small update per
//     player per minute at most, even with several tabs open)
//   • the count is kept for COUNT_CACHE_MS on each server instance, so many players asking at
//     once cost one indexed COUNT query

import { query } from './db.js';

export const ONLINE_WINDOW_SECONDS = 120;
export const HEARTBEAT_SECONDS = 60;
const TOUCH_EVERY_SECONDS = 45;
const COUNT_CACHE_MS = 15 * 1000;

let cache = { at: 0, count: null };

const secondsAgo = (now, s) => new Date(now.getTime() - s * 1000);

/** Mark the player as online (at most one write per TOUCH_EVERY_SECONDS). */
export async function touchPresence(userId, now = new Date()) {
  await query('UPDATE users SET last_seen = ? WHERE id = ? AND (last_seen IS NULL OR last_seen < ?)', [
    now,
    userId,
    secondsAgo(now, TOUCH_EVERY_SECONDS),
  ]);
}

/** Players seen within the last ONLINE_WINDOW_SECONDS (cached briefly). */
export async function onlineCount(now = new Date(), { fresh = false } = {}) {
  if (!fresh && cache.count !== null && now.getTime() - cache.at < COUNT_CACHE_MS) return cache.count;
  const [row] = await query('SELECT COUNT(*) AS n FROM users WHERE last_seen >= ?', [
    secondsAgo(now, ONLINE_WINDOW_SECONDS),
  ]);
  cache = { at: now.getTime(), count: Number(row?.n ?? 0) };
  return cache.count;
}

/** For tests. */
export function resetPresenceCache() {
  cache = { at: 0, count: null };
}

// Any API request of a logged-in player (lib/api.js) marks them online too, so friends still see
// them online while they play (the friends check pauses during games). At most one database write
// per player per minute per server copy; the memory of who was marked is pruned when it grows.
const touched = new Map(); // userId → time of the last write from this process
const TOUCH_FROM_REQUESTS_MS = 60 * 1000;

export function touchPresenceSoon(userId, now = Date.now()) {
  const last = touched.get(userId) ?? 0;
  if (now - last < TOUCH_FROM_REQUESTS_MS) return;
  touched.set(userId, now);
  if (touched.size > 20000) {
    for (const [id, at] of touched) if (now - at > TOUCH_FROM_REQUESTS_MS) touched.delete(id);
  }
  touchPresence(userId, new Date(now)).catch(() => {}); // in the background: the request doesn't wait
}
