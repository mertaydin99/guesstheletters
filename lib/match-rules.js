// Lobby-match rules without a database, so they can be tested alone.
import { LIAR_MIN_PLAYERS, MATCH_ANY_MODE_SECONDS, MATCH_COUNTDOWN_SECONDS, MAX_ROOM_PLAYERS } from './scoring.js';
import { LENGTHS } from './turkish.js';

/** Modes offered in "Oyuncu bul" (Karışık is not: Klasik already picks a random length). */
export const MATCH_MODES = ['classic', 'meaning', 'idiom', 'proverb', 'letters', 'opponent', 'liar', 'grid', 'tornado', 'wordcalc'];

/** Modes with single / serial. */
const TYPED_MODES = ['classic', 'meaning', 'idiom', 'proverb', 'wordcalc', 'opponent'];

/**
 * "Oyuncu bul": the settings of a new lobby of this mode, picked at random (players only choose the
 * mode): Klasik a 4-8 letter length and single or serial, Rakibine sor a 4-8 letter length, the clue
 * modes and Bir kelime bir işlem single or serial; the other modes have neither.
 */
export function randomMatchSettings(mode, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const length = mode === 'classic' || mode === 'opponent' ? pick(LENGTHS) : 0;
  const type = TYPED_MODES.includes(mode) ? pick(['single', 'serial']) : 'single';
  return { mode, length, type };
}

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

/** Modes with a word length (Klasik, Rakibine sor). */
export function hasLength(mode) {
  return mode === 'classic' || mode === 'opponent';
}

/** Modes with single / serial. */
export function hasType(mode) {
  return TYPED_MODES.includes(mode);
}

/**
 * How far a waiting lobby's matching has widened (see MATCH_ANY_MODE_SECONDS in scoring.js):
 *   0 same mode (any length and type) · 1 any mode of the language
 */
export function matchTier(lobby, now = new Date()) {
  return now - new Date(lobby.createdAt) >= MATCH_ANY_MODE_SECONDS * 1000 ? 1 : 0;
}

/** How close two lobbies are (same language assumed): 0 same mode, 1 another mode. */
export function distance(a, b) {
  return a.mode === b.mode ? 0 : 1;
}

/** May a lobby at this tier take players from `other`? */
export function tierAccepts(tier, a, b) {
  return distance(a, b) <= tier;
}

/**
 * A lobby still short of players after 30 seconds: which open lobby of another mode (same language)
 * to move to, or null. The fullest first. The player who moves plays that lobby's game.
 *   more players there                                   → move (the game starts sooner)
 *   as many players, and that lobby can't take us yet    → move (its player keeps their choice)
 *   as many players, and both could merge                → only to the older one, so two
 *                                                           long-waiting players never swap places
 *   `mine` / `others`: [{ id, count, createdAt, mode }]
 */
export function pickFallback(mine, others, now = new Date()) {
  const tier = matchTier(mine, now);
  const open = others.filter(
    (o) => o.id !== mine.id && o.count > 0 && o.count < MAX_ROOM_PLAYERS && distance(mine, o) > 0 && tierAccepts(tier, mine, o),
  );
  open.sort((a, b) => b.count - a.count || new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id);
  for (const o of open) {
    if (o.count > mine.count) return o;
    if (o.count < mine.count) continue;
    if (!tierAccepts(matchTier(o, now), o, mine)) return o;
    if (shouldMove(mine, o)) return o;
  }
  return null;
}
