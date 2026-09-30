// Lobby-match rules without a database, so they can be tested alone.
import {
  LIAR_MIN_PLAYERS,
  MATCH_ANY_MODE_SECONDS,
  MATCH_COUNTDOWN_SECONDS,
  MATCH_LENGTH_FLEX_SECONDS,
  MAX_ROOM_PLAYERS,
} from './scoring.js';

/** Players needed before a game can start: 3 for Yalancıyı bul, 2 for everything else. */
export function minPlayersFor(mode) {
  return mode === 'liar' ? LIAR_MIN_PLAYERS : 2;
}

/**
 * The lobby countdown after the player count changed.
 *   below the minimum      → no countdown (null), even if one was running (someone left)
 *   minimum reached        → keep a running countdown, or start one now
 *   room full (10 players) → start right away
 */
export function nextDeadline({ count, mode, current, now = new Date() }) {
  if (count < minPlayersFor(mode)) return null;
  if (count >= MAX_ROOM_PLAYERS) return now;
  if (current) return new Date(current);
  return new Date(now.getTime() + MATCH_COUNTDOWN_SECONDS * 1000);
}

/**
 * Of the open lobbies with the same settings, which one to join: the fullest one that
 * still has room (so games start sooner), oldest first on a tie. `rooms`: [{ id, count, createdAt }].
 */
export function pickLobby(rooms) {
  const open = rooms.filter((r) => r.count > 0 && r.count < MAX_ROOM_PLAYERS);
  open.sort((a, b) => b.count - a.count || new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id);
  return open[0] ?? null;
}

/**
 * Should a player waiting in `mine` move to `other`? Yes when `other` has more players, or the
 * same number and was opened earlier. Two players who opened lobbies at the same moment thus
 * end up together (the newer lobby's player moves), never swap places.
 */
export function shouldMove(mine, other) {
  if (!other || other.id === mine.id || other.count >= MAX_ROOM_PLAYERS) return false;
  if (other.count !== mine.count) return other.count > mine.count;
  const age = new Date(other.createdAt) - new Date(mine.createdAt);
  return age !== 0 ? age < 0 : other.id < mine.id;
}

/**
 * Menu badges: players waiting in the queues that match `filter` ({ mode, length, type }; a
 * missing field matches any), from GET /api/match's `waiting` list.
 */
export function waitingFor(list, { mode, length, type } = {}) {
  let n = 0;
  for (const q of list ?? []) {
    if (mode !== undefined && q.mode !== mode) continue;
    if (length !== undefined && q.length !== length) continue;
    if (type !== undefined && q.type !== type) continue;
    n += q.count;
  }
  return n;
}

/**
 * Has every player of a running challenge finished (all words solved or all guesses used, the
 * Kelime türet round over, every opponent word guessed)? Then the challenge closes by itself.
 * Yalancıyı bul ends through its own rules (liar-rules.js), so it never counts here. Lobby matches
 * start everyone together (1 player is enough); invite rooms need at least 2 players, so the
 * creator finishing alone doesn't close the room before friends have joined.
 *   room: { mode, matchmaking } · players: [{ status: 'playing' | 'finished' }]
 */
export function everyoneFinished(room, players) {
  if (room.mode === 'liar') return false;
  const min = room.matchmaking ? 1 : 2;
  return players.length >= min && players.every((p) => p.status === 'finished');
}

/** Modes whose lobbies are split by word length (the others have no length to relax). */
export function hasLength(mode) {
  return mode === 'classic' || mode === 'opponent';
}

/** Modes with single / serial (the others always use one type). */
export function hasType(mode) {
  return ['classic', 'meaning', 'idiom', 'proverb'].includes(mode);
}

/**
 * How far a waiting lobby's matching has widened (see MATCH_*_SECONDS in scoring.js):
 *   0 same mode, length and type · 1 same mode (any length and type) · 2 any mode
 */
export function matchTier(lobby, now = new Date()) {
  const waited = now - new Date(lobby.createdAt);
  if (waited >= MATCH_ANY_MODE_SECONDS * 1000) return 2;
  if (waited >= MATCH_LENGTH_FLEX_SECONDS * 1000) return 1;
  return 0;
}

/** Has this lobby waited long enough to accept other lengths and types of its mode? */
export function isLengthFlexible(lobby, now = new Date()) {
  return matchTier(lobby, now) >= 1;
}

/** How close two lobbies' settings are (same language assumed): 0 identical, 1 same mode, 2 other mode. */
export function distance(a, b) {
  if (a.mode !== b.mode) return 2;
  return a.length === b.length && a.type === b.type ? 0 : 1;
}

/** May a lobby at this tier take players from `other`? */
export function tierAccepts(tier, a, b) {
  return distance(a, b) <= tier;
}

/**
 * A lobby still short of players after a while: which open lobby of the same language to move to,
 * or null. Closest settings first (same mode before other modes), then the fullest. The player
 * who moves plays that lobby's settings.
 *   more players there                                   → move (the game starts sooner)
 *   as many players, and that lobby can't take us yet    → move (its player keeps their choice)
 *   as many players, and both could merge                → only to the older one, so two
 *                                                           long-waiting players never swap places
 *   `mine` / `others`: [{ id, count, createdAt, mode, length, type }]
 */
export function pickFallback(mine, others, now = new Date()) {
  const tier = matchTier(mine, now);
  const open = others.filter(
    (o) => o.id !== mine.id && o.count > 0 && o.count < MAX_ROOM_PLAYERS && distance(mine, o) > 0 && tierAccepts(tier, mine, o),
  );
  open.sort(
    (a, b) =>
      distance(mine, a) - distance(mine, b) ||
      b.count - a.count ||
      new Date(a.createdAt) - new Date(b.createdAt) ||
      a.id - b.id,
  );
  for (const o of open) {
    if (o.count > mine.count) return o;
    if (o.count < mine.count) continue;
    if (!tierAccepts(matchTier(o, now), o, mine)) return o;
    if (shouldMove(mine, o)) return o;
  }
  return null;
}

/** Same as pickFallback, for lobbies that differ only in word length (older callers and tests). */
export function pickOtherLength(mine, others, now = new Date()) {
  const base = { mode: 'classic', type: 'single' };
  return pickFallback({ ...base, ...mine }, others.map((o) => ({ ...base, ...o })), now);
}
