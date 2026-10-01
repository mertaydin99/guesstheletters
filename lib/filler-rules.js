// "Oyuncu bul" filled-in opponents: how they play, decided step by step (no database here).
//
// They don't follow a fixed script any more: every time the room is looked at, each one takes the
// steps that are due, and each step is sized on the real players in the room — how long they take
// per word, how often they are right, how many points they have. So a filled-in opponent plays at
// about the real players' pace and level, never exactly (each has its own "profile": a bit slower or
// faster, a bit weaker or stronger), and it holds back when it gets too far ahead and catches up a
// little when far behind, so games stay close and are won or lost either way.
// All randomness comes from noise(seed, …), so a step decided twice gives the same answer.

import {
  GRID_SECONDS,
  LETTERS_SECONDS,
  TORNADO_ROUNDS,
  TORNADO_ROUND_SECONDS,
  WORDCALC_STAGE_SECONDS,
  isClueMode,
  lettersPoints,
  maxGuessesFor,
  meaningTimeBonus,
  pointsFor,
  serialTimeBonus,
} from './scoring.js';
import { calcPoints } from './wordcalc-rules.js';
import { MATCH_FILL_SECONDS, MAX_ROOM_PLAYERS } from './scoring.js';
import { minPlayersFor } from './match-rules.js';

const NO_FILL_MODES = ['liar'];

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const intBetween = (random, lo, hi) => lo + Math.floor(random() * (hi - lo + 1));

/** A stable random number in [0, 1) for (seed, step, what). */
export function noise(seed, step, salt = 0) {
  let h = (seed ^ Math.imul(step + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * A new filled-in opponent's profile: pace (×time a real player takes: 0.9-1.4, so usually a bit
 * slower), acc (×how often a real player is right: 0.75-1.05), seed.
 */
export function fillerProfile(random = Math.random) {
  return {
    pace: 0.9 + 0.5 * random(),
    acc: 0.75 + 0.3 * random(),
    seed: Math.floor(random() * 2 ** 31),
  };
}

/** Seconds per word when no real player has finished one yet (a typical human). */
const DEFAULT_WORD_SECONDS = { classic: 100, meaning: 95, idiom: 90, proverb: 90, opponent: 100 };

/**
 * Real players' pace and level in a guess-the-word game. `humans`: their games
 * [{ position, correct, score, elapsed (s since their start, or until they finished), finished }].
 */
export function humanWordStats(mode, humans) {
  const base = DEFAULT_WORD_SECONDS[mode] ?? 80;
  const per = humans.map((h) =>
    h.position > 0 ? h.elapsed / h.position : Math.max(base, h.elapsed * 1.3),
  );
  const done = humans.reduce((t, h) => t + h.position, 0);
  const correct = humans.reduce((t, h) => t + h.correct, 0);
  const leader = humans.reduce((best, h) => (!best || h.score > best.score ? h : best), null);
  return {
    perWord: clamp(per.length ? per.reduce((a, b) => a + b, 0) / per.length : base, 20, 300),
    rate: done ? correct / done : 0.6,
    leaderScore: leader?.score ?? 0,
    leaderPlaying: Boolean(leader && !leader.finished),
  };
}

/**
 * Guess-the-word modes (Klasik, Kelime anlamı, Deyim, Atasözü, Rakibine sor): the opponent's word
 * number `i` (0-based) of `length` letters. Returns { seconds (it takes), solved, tries, points }.
 *   bot: { score }   stats: humanWordStats(…)
 */
export function wordStep({ mode, i, length, profile, stats, bot }) {
  const max = maxGuessesFor(mode, length);
  const seconds = stats.perWord * profile.pace * (0.75 + 0.5 * noise(profile.seed, i, 1));
  const typical = pointsFor(mode, length, Math.min(max, 3), true, 0);
  let p = clamp(stats.rate * profile.acc, isClueMode(mode) ? 0.25 : 0.3, 0.9);
  const lead = bot.score - stats.leaderScore;
  if (stats.leaderPlaying && lead > typical) p = 0.08; // too far ahead: miss this one
  else if (lead < -2 * typical) p = Math.min(0.92, p + 0.25); // far behind: catch up a bit
  const solved = noise(profile.seed, i, 2) < p;
  // a solved word takes a few tries (rarely the first), so its points stay human-like
  const tries = solved ? clamp(Math.round(2 + noise(profile.seed, i, 3) * (max - 1.5)), 1, max) : max;
  return { seconds, solved, tries, points: pointsFor(mode, length, tries, solved, 0) };
}

/** Series: the time bonus at the end, like everyone else's. */
export function seriesBonus({ mode, type, lengths, seconds, correct }) {
  if (type !== 'serial' || mode === 'opponent') return 0;
  return isClueMode(mode)
    ? meaningTimeBonus(seconds, correct, lengths.length)
    : serialTimeBonus(lengths, seconds, correct, lengths.length);
}

/** How long the timed word modes last. */
export function timedSeconds(mode) {
  return mode === 'tornado' ? TORNADO_ROUNDS * TORNADO_ROUND_SECONDS : mode === 'grid' ? GRID_SECONDS : LETTERS_SECONDS;
}

/** The Word builder word length whose points are closest to `points` (3-8 letters). */
function lengthFor(points) {
  let best = 4;
  for (let n = 3; n <= 8; n++) if (Math.abs(lettersPoints(n) - points) < Math.abs(lettersPoints(best) - points)) best = n;
  return best;
}

/**
 * Timed word modes (Kelime türet, Kelime Avı, Kelime Kasırgası): the opponent's next found word
 * (number `i`). `humans`: [{ words, score, elapsed, finished }]. `round` (tornado) gives the asked
 * length and the points factor. Returns { gap (seconds after its previous word), points, skip }.
 */
export function foundStep({ mode, i, profile, humans, bot, round }) {
  const defaults = { letters: 22, grid: 20, tornado: 9 };
  const active = humans.filter((h) => h.elapsed > 5);
  const gaps = active.map((h) => (h.words > 0 ? h.elapsed / h.words : Math.max(defaults[mode], h.elapsed * 1.2)));
  const humanGap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : defaults[mode];
  const avgPoints = (() => {
    const w = humans.reduce((t, h) => t + h.words, 0);
    return w ? humans.reduce((t, h) => t + h.score, 0) / w : null;
  })();
  const leader = humans.reduce((best, h) => (!best || h.score > best.score ? h : best), null);
  // a word now and then: the gap the real players leave, a bit longer or shorter
  let gap = clamp(humanGap, mode === 'tornado' ? 4 : 6, 60) * (mode === 'tornado' ? profile.pace * 0.95 : 0.8 + 0.3 * (profile.pace - 0.9)) * (0.6 + 0.8 * noise(profile.seed, i, 4));
  let points;
  if (mode === 'tornado') {
    const len = round?.length ?? 5;
    points = lettersPoints(len) * (round?.factor ?? 1);
  } else {
    const target = (avgPoints ?? lettersPoints(4)) * (profile.acc + 0.1) * (0.7 + 0.6 * noise(profile.seed, i, 5));
    points = lettersPoints(lengthFor(target));
  }
  const lead = bot.score + points - (leader?.score ?? 0);
  const skip = Boolean(leader && !leader.finished && lead > Math.max(points, 40)); // too far ahead: no word now
  if ((leader?.score ?? 0) - bot.score > 4 * points) gap *= 0.6; // far behind: a bit quicker
  return { gap, points, skip };
}

/**
 * Bir kelime bir işlem: the opponent's answer to stage `stage` ('word' | 'calc') of round `r`.
 *   human: what real players answered for it [{ seconds, wordLen, distance }] (empty: nobody yet)
 * Returns { seconds (after its stage started), wordLen | distance, ops, points }.
 */
export function wordcalcStep({ r, stage, profile, human, behind }) {
  const k = r * 2 + (stage === 'calc' ? 1 : 0);
  const max = WORDCALC_STAGE_SECONDS - 3;
  const known = human.length ? human.reduce((t, h) => t + h.seconds, 0) / human.length : null;
  const seconds = clamp(
    known !== null ? known * profile.pace * (0.8 + 0.4 * noise(profile.seed, k, 6)) : 38 + 19 * noise(profile.seed, k, 6),
    12,
    max,
  );
  const n = noise(profile.seed, k, 7);
  if (stage === 'word') {
    const best = Math.max(0, ...human.map((h) => h.wordLen ?? 0));
    const ref = best || 5 + Math.floor(noise(profile.seed, k, 8) * 2);
    const offset = n < 0.12 ? -2 : n < 0.38 ? -1 : n < 0.8 ? 0 : 1;
    const wordLen = clamp(ref + offset + (behind ? 1 : 0), 3, 9);
    return { seconds, wordLen, points: wordLen };
  }
  const ds = human.map((h) => h.distance).filter((d) => d !== null && d !== undefined);
  let distance;
  if (ds.length) {
    const d = Math.min(...ds);
    if (d === 0) distance = n < 0.35 * profile.acc + (behind ? 0.2 : 0) ? 0 : 1 + Math.floor(noise(profile.seed, k, 9) * 8);
    else distance = Math.max(0, Math.round(d * (0.4 + 1.4 * n)));
  } else {
    distance = n < 0.2 ? 0 : 1 + Math.floor(Math.pow(noise(profile.seed, k, 9), 1.5) * 30);
  }
  const ops = 2 + Math.floor(noise(profile.seed, k, 10) * 4);
  return { seconds, distance, ops, points: calcPoints(distance) };
}

/**
 * Is this lobby due a(nother) filled-in opponent? Short of players for MATCH_FILL_SECONDS, not
 * Yalancıyı bul, only one real player in it; up to 2-4 players in all (per room), each next one a few
 * seconds after the previous, and not in the last seconds of the countdown.
 *   counts: { total, humans, bots, lastBotAt }
 */
export function needsFiller(room, counts, now = new Date()) {
  if (NO_FILL_MODES.includes(room.mode) || room.phase !== 'lobby' || !room.matchmaking) return false;
  const { total, humans, bots, lastBotAt } = counts;
  if (humans < 1 || humans >= 2) return false;
  if (now - new Date(room.created_at) < MATCH_FILL_SECONDS * 1000) return false;
  const target = Math.min(MAX_ROOM_PLAYERS, Math.max(minPlayersFor(room.mode), 2 + (room.id % 3)));
  if (total >= target) return false;
  if (bots > 0 && lastBotAt && now - new Date(lastBotAt) < (4 + ((room.id * 7 + bots * 11) % 7)) * 1000) return false;
  if (room.deadline_at && new Date(room.deadline_at) - now < 3000) return false;
  return true;
}

/** Usernames that look like real players of the language (checked against the username rules). */
const NAMES = {
  tr: ['ayse', 'mehmet', 'zeynep', 'emre', 'elif', 'burak', 'selin', 'can', 'deniz', 'merve', 'ahmet', 'ece', 'mert', 'irem', 'kerem', 'busra', 'onur', 'gizem', 'yusuf', 'esra', 'baris', 'ceren', 'tolga', 'dilara', 'serkan', 'nazli', 'umut', 'sena', 'berk', 'ipek'],
  en: ['emma', 'jack', 'olivia', 'harry', 'sophie', 'liam', 'grace', 'noah', 'chloe', 'oscar', 'lucy', 'ethan', 'mia', 'james', 'ella', 'ben', 'amelia', 'leo', 'ruby', 'sam', 'zoe', 'max', 'holly', 'dan', 'kate', 'tom', 'anna', 'josh', 'beth', 'luke'],
  de: ['lena', 'jonas', 'mia', 'lukas', 'hannah', 'felix', 'lea', 'paul', 'emma', 'leon', 'marie', 'finn', 'sophie', 'elias', 'clara', 'noah', 'anna', 'tim', 'laura', 'max', 'jana', 'nico', 'lisa', 'jan', 'nele', 'ben', 'sarah', 'tobi', 'julia', 'moritz'],
  fr: ['lea', 'lucas', 'chloe', 'hugo', 'manon', 'louis', 'camille', 'jules', 'ines', 'nathan', 'sarah', 'theo', 'emma', 'leo', 'jade', 'arthur', 'lola', 'raphael', 'zoe', 'tom', 'clara', 'enzo', 'lou', 'maxime', 'julie', 'paul', 'eva', 'adam', 'alice', 'noe'],
  es: ['lucia', 'pablo', 'sofia', 'hugo', 'maria', 'daniel', 'paula', 'alvaro', 'carla', 'diego', 'laura', 'mario', 'sara', 'javi', 'elena', 'adrian', 'marta', 'ivan', 'irene', 'sergio', 'ana', 'raul', 'nuria', 'alex', 'clara', 'jorge', 'alba', 'dani', 'eva', 'marcos'],
  it: ['giulia', 'luca', 'sofia', 'marco', 'chiara', 'matteo', 'sara', 'andrea', 'martina', 'davide', 'elena', 'simone', 'anna', 'fede', 'giorgia', 'paolo', 'alice', 'gabri', 'irene', 'pietro', 'marta', 'tommaso', 'laura', 'enrico', 'bea', 'nico', 'elisa', 'ale', 'vale', 'dario'],
};
const LETTERS = 'abcdefghijklmnoprstuvyz';

/** A username for a filled-in opponent of this language, e.g. "elif.k", "mert_94", "zeynep27". */
export function fillerName(lang, random = Math.random) {
  const list = NAMES[lang] ?? NAMES.en;
  const name = list[Math.floor(random() * list.length)];
  const style = random();
  const digits = String(intBetween(random, 1, 99)).padStart(random() < 0.5 ? 2 : 1, '0');
  const initial = LETTERS[Math.floor(random() * LETTERS.length)];
  if (style < 0.3) return `${name}${digits}`;
  if (style < 0.5) return `${name}_${digits}`;
  if (style < 0.7) return `${name}.${initial}`;
  if (style < 0.85) return `${name}_${initial}${initial === 'x' ? 'y' : LETTERS[(LETTERS.indexOf(initial) + 3) % LETTERS.length]}`;
  return `${initial}${name}${intBetween(random, 70, 99)}`;
}
