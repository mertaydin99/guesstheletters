// Scoring rules. Change the numbers here to rebalance the game.

export const MAX_GUESSES = 5;
/** Tries per word by length: 7 and 8-letter words get one extra try. */
export const GUESSES_BY_LENGTH = { 4: 5, 5: 5, 6: 5, 7: 6, 8: 6 };
/** Share of the base points kept on try 1, 2, … 6. The extra 6th try (7 and 8 letters) costs nothing more. */
const TRY_FACTOR = [1, 0.8, 0.6, 0.4, 0.2, 0.2];
export const SERIAL_WORDS = 3;

/** Base points for a solved word: longer words are worth more. */
export const BASE_POINTS = { 4: 50, 5: 100, 6: 150, 7: 800, 8: 1200 };

/**
 * Karışık / Mixed: a classic game whose words each have a random length of 4-8 letters
 * (games.word_length = 0). Every word follows the rules of its own length: tries and points.
 */
export const MIX_LENGTH = 0;

/** Serial mode: seconds budget for the time bonus. Finishing faster earns more. */
export const SERIAL_TIME_BUDGET = 180; // clue modes (Kelime anlamı, Deyim, Atasözü)

/**
 * Klasik series (3 words): the time budget grows with the word length (longer words take longer to
 * type and have more tries): 4 letters 3 min, 5 and 6 → 4, 7 → 5, 8 → 6 minutes.
 */
export const SERIAL_TIME_BY_LENGTH = { 4: 180, 5: 240, 6: 240, 7: 300, 8: 360 };

/** The budget for these word lengths (Karışık: the average of its words' lengths). */
export function serialTimeBudget(length) {
  const lengths = Array.isArray(length) ? length : [length];
  if (!lengths.length) return SERIAL_TIME_BUDGET;
  return Math.round(lengths.reduce((sum, n) => sum + (SERIAL_TIME_BY_LENGTH[n] ?? SERIAL_TIME_BUDGET), 0) / lengths.length);
}

/** Multiplayer challenge length in minutes, by challenge type. */
export const ROOM_MINUTES = { single: 10, serial: 15 };

export function wordCountFor(type) {
  return type === 'serial' ? SERIAL_WORDS : 1;
}

/** Guess 1 → 100% of base, guess 2 → 80%, ... guess 5 and guess 6 (7-8 letters) → 20%. Unsolved → 0. */
export function wordPoints(length, guessesUsed, solved = true) {
  if (!solved) return 0;
  const base = BASE_POINTS[length] ?? 100;
  const used = Math.min(Math.max(guessesUsed, 1), TRY_FACTOR.length);
  return Math.round(base * TRY_FACTOR[used - 1]);
}

/**
 * Klasik series time bonus: at most one word's full points (the base points of the length, the same
 * as guessing one word on the first try), for finishing at once; less the more of the time budget
 * (serialTimeBudget) was used, 0 once it's over; scaled by the share of words solved. Guessing right
 * always counts far more than speed: 5 words are worth up to 5 × base, the bonus at most 1 × base.
 */
export const SERIAL_BONUS_MAX_WORDS = 1;

export function serialTimeBonus(length, seconds, wordsCorrect, wordCount = SERIAL_WORDS) {
  if (wordsCorrect <= 0 || wordCount <= 0) return 0;
  // Mixed runs pass the length of every word: the bonus uses their average base points and budget.
  const lengths = Array.isArray(length) ? length : [length];
  const base = lengths.reduce((sum, n) => sum + (BASE_POINTS[n] ?? 100), 0) / Math.max(1, lengths.length);
  const budget = serialTimeBudget(lengths);
  const spare = Math.max(0, budget - seconds) / budget;
  return Math.round(base * SERIAL_BONUS_MAX_WORDS * spare * (wordsCorrect / wordCount));
}

// ── Kelime anlamı modu ──────────────────────────────────────────────
// Separate points (and a separate leaderboard): guess the word from its meaning.

export const MEANING_MAX_GUESSES = 3;

/** Base points by word length (4-8 letters; 3-letter hidden words occur in Deyim / Atasözü). */
export const MEANING_BASE_POINTS = { 3: 60, 4: 80, 5: 100, 6: 120, 7: 140, 8: 160 };

// ── Deyim / Atasözü modları ─────────────────────────────────────────
// Guess the hidden word of an idiom / proverb from the phrase and its meaning. Same rules and
// points as Kelime anlamı modu (the "clue modes"), each with its own leaderboard per language.
export const PHRASE_MODES = ['idiom', 'proverb'];
export const CLUE_MODES = ['meaning', ...PHRASE_MODES];

export function isPhraseMode(mode) {
  return PHRASE_MODES.includes(mode);
}

/** Modes where the word is guessed from a clue: 3 tries, any word may be typed, letters can be bought. */
export function isClueMode(mode) {
  return CLUE_MODES.includes(mode);
}

// ── "Harf al": reveal one letter of the word ────────────────────────
// Every revealed letter keeps HINT_BASE × (1 − 1/length) of the word's points. A letter gives away
// more of a short word, so it costs more there: 4 letters keep 45%, 5 → 48%, 6 → 50%, 7 → 51%,
// 8 → 53% per letter, always more than a wrong guess costs (2nd try keeps 60%). With every letter
// shown the word is worth 0 (and doesn't count as found for the series time bonus).
export const HINT_BASE = 0.6;

/** Share of the points one letter keeps for a word of `length` letters. */
export function hintKeep(length) {
  const n = Number(length) > 1 ? Number(length) : 5;
  return HINT_BASE * (1 - 1 / n);
}

/** Points one letter takes away, in percent (for the "Harf al" button), e.g. 55 for 4 letters. */
export function hintCostPercent(length) {
  return Math.round((1 - hintKeep(length)) * 100);
}

/** "0,3" → [0, 3] */
export function parseRevealed(value) {
  return String(value ?? '')
    .split(',')
    .filter((x) => x !== '')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0);
}

/** Share of the points kept after `revealed` of `length` letters were shown (0 for all of them). */
export function hintFactor(revealed, length) {
  if (!revealed || revealed <= 0) return 1;
  if (length && revealed >= length) return 0;
  return hintKeep(length) ** revealed;
}

/** Share of the base kept on the 1st, 2nd and 3rd try. */
const MEANING_TRY_FACTOR = [1, 0.6, 0.3];

/** Tries per word: 3 in meaning mode; otherwise 5, or 6 for 7 and 8-letter words. */
export function maxGuessesFor(mode, length) {
  if (isClueMode(mode)) return MEANING_MAX_GUESSES;
  return GUESSES_BY_LENGTH[length] ?? MAX_GUESSES;
}

export function meaningPoints(length, guessesUsed, solved = true) {
  if (!solved) return 0;
  const base = MEANING_BASE_POINTS[length] ?? 100;
  const factor = MEANING_TRY_FACTOR[Math.min(Math.max(guessesUsed, 1), MEANING_MAX_GUESSES) - 1];
  return Math.round(base * factor);
}

/** Clue-mode series (Kelime anlamı, Deyim, Atasözü): seconds for the 3 words (4 minutes). */
export const CLUE_SERIAL_TIME_BUDGET = 240;

/**
 * Serial run in a clue mode: like Klasik's, at most one word's full points (the average base points
 * of the run's words, 100 if unknown) for finishing at once, less the more of the 4 minutes was
 * used, 0 after them; scaled by the share of words solved (`wordsCorrect` may be fractional: a word
 * found after buying letters counts only partly). Guessing right always counts far more than speed.
 */
export function meaningTimeBonus(seconds, wordsCorrect, wordCount = SERIAL_WORDS, lengths = []) {
  if (wordsCorrect <= 0 || wordCount <= 0) return 0;
  const list = (Array.isArray(lengths) ? lengths : [lengths]).filter((n) => Number(n) > 0);
  const base = list.length ? list.reduce((sum, n) => sum + (MEANING_BASE_POINTS[n] ?? 100), 0) / list.length : 100;
  const spare = Math.max(0, CLUE_SERIAL_TIME_BUDGET - seconds) / CLUE_SERIAL_TIME_BUDGET;
  return Math.round(base * spare * (wordsCorrect / wordCount));
}

// Klasik (Android app, games alone): "+1 tahmin" keeps this share of the word's points.
export const EXTRA_GUESS_KEEP = 0.5;
// Klasik: "Baş harf" keeps this share of the word's points, whatever its length (−30%).
export const FIRST_LETTER_KEEP = 0.7;

/** Points the first letter takes away, in percent (for its button). */
export function firstLetterCostPercent() {
  return Math.round((1 - FIRST_LETTER_KEEP) * 100);
}

/** Points one extra guess takes away, in percent (for its button). */
export function extraGuessCostPercent() {
  return Math.round((1 - EXTRA_GUESS_KEEP) * 100);
}

/**
 * Points for one finished word. Clue modes: less for every letter bought (`revealed`). Klasik: −30%
 * for the bought first letter (`revealed`) and −50% for every extra guess (`extra`).
 */
export function pointsFor(mode, length, guessesUsed, solved, revealed = 0, extra = 0) {
  if (!isClueMode(mode)) {
    // Klasik's only bought letter is the first one (revealed 0 or 1)
    const keep = (revealed > 0 ? FIRST_LETTER_KEEP : 1) * EXTRA_GUESS_KEEP ** Math.max(0, Number(extra) || 0);
    return Math.round(wordPoints(length, guessesUsed, solved) * keep);
  }
  return Math.round(meaningPoints(length, guessesUsed, solved) * hintFactor(revealed, length));
}

// ── Rakibine sor modu ───────────────────────────────────────────────
// Multiplayer only: each player submits a word, then guesses everyone else's (classic rules,
// 5 tries, 6 for 7 and 8-letter words, same points as the classic game). Separate leaderboard.

/** Points the word's author earns for each opponent who fails to guess it. */
// Shorter words are harder to guess (fewer letters to test), so failing to find a short word earns its
// author more; long words are easy to crack, so they earn less.
export const AUTHOR_POINTS = { 4: 150, 5: 100, 6: 75, 7: 50, 8: 15 };

export function authorPoints(length) {
  return AUTHOR_POINTS[length] ?? 50;
}

/** How long players have to join and submit words (lobby + word entry), in minutes. */
export const OPPONENT_SETUP_MINUTES = 30;
/** How long the guessing phase lasts once it starts, in minutes. */
export const OPPONENT_GUESS_MINUTES = 15;

// ── Yalancıyı bul modu ──────────────────────────────────────────────
// Multiplayer only. One random player (the imposter) doesn't see the secret word.
// Rounds of discussion, then a vote. Separate leaderboard.

export const LIAR_MIN_PLAYERS = 3;
export const LIAR_ROUND_SECONDS = 120; // discussion time per round
export const LIAR_VOTE_SECONDS = 60; // voting time (ends early when everyone still in has voted)
export const LIAR_LOBBY_MINUTES = 60; // how long the lobby waits for the host to start
export const LIAR_GAME_MINUTES = 60; // safety limit for a whole game

/**
 * Points at the end of a game:
 *   crew wins (imposter voted out)  → every non-imposter gets 100, including players voted out
 *   imposter wins                   → the imposter gets 100 × number of players at the start
 */
export function liarPoints({ winner, isImposter, playerCount, imposterCount = 1 }) {
  if (winner === 'crew') return isImposter ? 0 : 100;
  // The liars share the prize: 100 × players, split between them.
  if (winner === 'imposter') return isImposter ? Math.round((100 * playerCount) / Math.max(1, imposterCount)) : 0;
  return 0;
}

// ── Kelime Avı / Word grid: find words hidden in a 10×10 grid ──
export const GRID_SIZE = 10;
export const GRID_SECONDS = 180;
export const GRID_MIN = 3; // shortest word that counts
export const GRID_MAX = 10;

// ── Kelime Kasırgası / Word Tornado: the rule changes every 15 seconds ──
export const TORNADO_ROUNDS = 8;
export const TORNADO_ROUND_SECONDS = 20;
export const TORNADO_MIN = 3;
export const TORNADO_MAX = 10;
export const TORNADO_OT_ROUNDS = 8; // Kelime Kasırgası multiplayer tie: up to 8 sudden-death rounds, then points decide
export const TORNADO_OT_SECONDS = 20;
export const TORNADO_OT_BONUS = 10; // points for winning the overtime

// ── Bir kelime bir işlem: 8 letters + a joker, then 6 numbers and a target ──
export const WORDCALC_LETTERS = 8;
export const WORDCALC_STAGE_SECONDS = 120; // the word stage, and the numbers stage (2 minutes each)
export const WORDCALC_EXACT_POINTS = 10;
export const WORDCALC_SERIAL_ROUNDS = 3; // Bir kelime bir işlem series: 3 words + 3 sums

// ── Multiplayer size and lobby matches ──
export const MAX_ROOM_PLAYERS = 10; // lobby matches only (invite-link rooms have no limit)
export const MATCH_COUNTDOWN_SECONDS = 15; // starts once the minimum is reached; more can join until it ends
export const MATCH_STALE_SECONDS = 45; // a waiting player who hasn't polled for this long has left
export const MATCH_KEEPALIVE_MINUTES = 2; // a lobby stays open this long after the last waiting player polled
export const MATCH_WORD_ENTRY_SECONDS = 90;
// "Oyuncu bul": players only choose a mode; the word length and single/serial of a lobby are picked
// at random when it opens. Matching is always within the same language:
//   from the start  the chosen mode first; when no one waits in it, players waiting in any other mode
//                   (Klasik, Yalancıyı bul, Kelime anlamı, Deyim, ...) are matched too; the player who
//                   joins another mode's lobby plays its settings
//   30 s            still short of players: opponents are filled in (not in Yalancıyı bul), see
//                   fillers.js; real players can still join the lobby until the game starts
export const MATCH_ANY_MODE_SECONDS = 0;
export const MATCH_FILL_SECONDS = 30;

// ── Kelime türet / Word builder ──
export const LETTERS_COUNT = 10; // letters on the board = the longest possible word (3-10 letters)
export const LETTERS_MIN = 3; // shortest word that counts
export const LETTERS_SECONDS = 180; // one round
export const LETTERS_POINTS = { 3: 10, 4: 20, 5: 40, 6: 70, 7: 110, 8: 160, 9: 220, 10: 290 };

export function lettersPoints(length) {
  return LETTERS_POINTS[length] ?? 0;
}
