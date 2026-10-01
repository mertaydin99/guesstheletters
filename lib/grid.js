// Kelime Avı / Word grid: a 10×10 grid with words hidden in it, 3 minutes, type the words you find.
// The rules are in grid-rules.js; storage helpers in wordgames.js.

import { ApiError } from './errors.js';
import { displayFor, isLettersFor, langOf, normalizeFor, onlyLettersMessage } from './lang.js';
import { isValidWordFor } from './validate.js';
import { GRID_MAX, GRID_MIN, GRID_SECONDS, GRID_SIZE } from './scoring.js';
import { checkGridWord, findPath, gridPoints, makeGrid } from './grid-rules.js';
import { lettersOf } from './letters-rules.js';
import {
  createModeGame,
  createModeRound,
  finishModeGame,
  foundWords,
  loadModeRound,
  longWord,
  recordWord,
  sampleWords,
} from './wordgames.js';

const GRACE_MS = 2000;

/** A new grid: 9-10 common words of different lengths hidden in it. Returns its id. */
export async function createGridRound(rawLang) {
  const lang = langOf(rawLang);
  const pool = await sampleWords(lang, { min: 4, max: 8, limit: 60 });
  if (pool.length < 6) throw new ApiError(500, 'Kelime listesi yüklenmemiş.');
  const byLength = (lo, hi, n) => pool.filter((w) => lettersOf(w).length >= lo && lettersOf(w).length <= hi).slice(0, n);
  const words = [...new Set([...byLength(7, 8, 2), ...byLength(5, 6, 4), ...byLength(4, 4, 3)])];
  const long = await longWord(lang);
  if (long) words.unshift(long);
  const { cells, placed } = makeGrid(words, lang);
  return createModeRound('grid', lang, { cells, placed });
}

export function gridEndsAt(game) {
  const own = new Date(game.started_at).getTime() + GRID_SECONDS * 1000;
  const room = game.room_ends_at ? new Date(game.room_ends_at).getTime() : Infinity;
  return new Date(Math.min(own, room));
}

export async function createGridGame({ userId, lang, roomId = null, roundId = null }) {
  const round = roundId ?? (await createGridRound(lang));
  return createModeGame({ userId, mode: 'grid', roundId: round, roomId, lang });
}

/** Everything the grid screen needs. `game` is a row from loadGame (with room fields). */
export async function gridState(game) {
  const endsAt = gridEndsAt(game);
  if (game.status === 'playing' && Date.now() >= endsAt.getTime()) {
    await finishModeGame(game.id, endsAt);
    game = { ...game, status: 'finished', finished_at: endsAt };
  }
  const lang = langOf(game.lang);
  const { data } = await loadModeRound(game.round_id);
  const found = await foundWords(game.id);
  const over = game.status === 'finished';
  return {
    id: game.id,
    mode: 'grid',
    lang,
    length: 0,
    type: 'single',
    status: game.status,
    roomCode: game.room_code ?? null,
    endsAt,
    startedAt: game.started_at,
    finishedAt: game.finished_at,
    score: game.score,
    timeBonus: 0,
    wordsCorrect: game.words_correct,
    wordCount: game.word_count,
    serverNow: new Date(),
    size: GRID_SIZE,
    cells: data.cells.map((ch) => displayFor(lang, ch)),
    minLength: GRID_MIN,
    maxLength: GRID_MAX,
    found: found.map((f) => ({ word: displayFor(lang, f.word), points: f.points, path: findPath(data.cells, f.word) ?? [] })),
    // At the end: the words that were hidden in the grid (found or not).
    hidden: over
      ? data.placed.map((p) => ({ word: displayFor(lang, p.word), path: p.path, found: found.some((f) => f.word === p.word) }))
      : null,
  };
}

const REASONS = {
  short: `En az ${GRID_MIN} harfli bir kelime yazın.`,
  long: `En fazla ${GRID_MAX} harf kullanabilirsiniz.`,
  grid: 'Bu kelime tabloda yok.',
  found: 'Bu kelimeyi zaten buldunuz.',
};

/** A word typed in a grid game. */
export async function submitGridWord(game, rawWord) {
  const lang = langOf(game.lang);
  const word = normalizeFor(lang, rawWord);
  if (game.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
  const endsAt = gridEndsAt(game);
  if (Date.now() > endsAt.getTime() + GRACE_MS) {
    await finishModeGame(game.id, endsAt);
    throw new ApiError(409, 'Süre doldu.');
  }
  if (!isLettersFor(lang, word)) throw new ApiError(400, onlyLettersMessage(lang));
  const { data } = await loadModeRound(game.round_id);
  const found = (await foundWords(game.id)).map((f) => f.word);
  const reason = checkGridWord(word, data.cells, found);
  if (reason) throw new ApiError(400, REASONS[reason]);
  if (!(await isValidWordFor(lang, word))) throw new ApiError(422, `"${displayFor(lang, word)}" sözlükte bulunamadı.`);
  const points = gridPoints(lettersOf(word).length);
  await recordWord(game.id, word, points, REASONS.found);
  return { word: displayFor(lang, word), points, path: findPath(data.cells, word) };
}
