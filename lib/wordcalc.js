// Bir kelime bir işlem: single = 1 round, serial = 5 rounds; each round a word stage and a numbers
// stage of WORDCALC_STAGE_SECONDS (2 minutes) (rules in wordcalc-rules.js). A stage ends when the player's answer is accepted
// (or they pass), or when its 2 minutes are up; the next stage starts at once. Like the rest of the
// game there is no background timer: stages whose time ran out are closed when the game is loaded.
//
// Alone, every stage scores on its own. In a room, the scores are worked out again when the room ends:
// each round's word stage goes to the longest word(s), the numbers stage to the closest answer(s).

import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { displayFor, isLettersFor, langOf, normalizeFor, onlyLettersMessage } from './lang.js';
import { isValidWordFor } from './validate.js';
import { WORDCALC_LETTERS, WORDCALC_SERIAL_ROUNDS, WORDCALC_STAGE_SECONDS } from './scoring.js';
import {
  applySteps,
  calcPoints,
  canMakeWithJoker,
  makeLetters,
  makeNumbers,
  roomCalcScores,
  roomWordScores,
  stageOf,
  wordPoints,
} from './wordcalc-rules.js';
import { lettersOf } from './letters-rules.js';
import { createModeGame, createModeRound, finishModeGame, loadModeRound } from './wordgames.js';

const STAGE_MS = WORDCALC_STAGE_SECONDS * 1000;
const GRACE_MS = 1500;
const MIN_WORD = 2;

export const roundsFor = (type) => (type === 'serial' ? WORDCALC_SERIAL_ROUNDS : 1);

/** The letters and numbers of every round of a new game. Returns its id. */
export async function createWordcalcRound(rawLang, type) {
  const lang = langOf(rawLang);
  const count = roundsFor(type);
  const seeds = await query(
    'SELECT word FROM words WHERE lang = ? AND active = 1 AND word_length BETWEEN 7 AND 8 ORDER BY RAND() LIMIT ?',
    [lang, count],
  );
  if (!seeds.length) throw new ApiError(500, 'Kelime listesi yüklenmemiş.');
  const rounds = Array.from({ length: count }, (_, i) => {
    const seed = seeds[i % seeds.length].word;
    return { letters: makeLetters(seed, lang), seed, ...makeNumbers() };
  });
  return createModeRound('wordcalc', lang, { type, rounds });
}

export async function createWordcalcGame({ userId, lang, type, roomId = null, roundId = null }) {
  const round = roundId ?? (await createWordcalcRound(lang, type));
  return createModeGame({ userId, mode: 'wordcalc', roundId: round, roomId, lang, type, wordCount: roundsFor(type) });
}

/** When the whole game ends at the latest (every stage used to the end), or its room's end. */
export function wordcalcEndsAt(game) {
  const own = new Date(game.started_at).getTime() + roundsFor(game.type) * 2 * STAGE_MS;
  const room = game.room_ends_at ? new Date(game.room_ends_at).getTime() : Infinity;
  return new Date(Math.min(own, room));
}

/**
 * Close the stages whose time is over (no answer = 0 points), and the game after the last.
 * Works on a games row; returns the updated row.
 */
export async function advanceWordcalc(gameRow) {
  return withTransaction(async (conn) => {
    const [[g]] = await conn.query('SELECT * FROM games WHERE id = ? FOR UPDATE', [gameRow.id]);
    if (!g || g.status !== 'playing') return { ...gameRow, ...g };
    const total = roundsFor(g.type) * 2;
    let pos = g.current_position;
    let stageStart = new Date(g.stage_started_at ?? g.started_at).getTime();
    const now = Date.now();
    const roomEnd = gameRow.room_ends_at ? new Date(gameRow.room_ends_at).getTime() : Infinity;
    let changed = false;
    while (pos < total && (now >= stageStart + STAGE_MS + GRACE_MS || now >= roomEnd)) {
      const { round, stage } = stageOf(pos);
      await conn.query(
        'INSERT IGNORE INTO wordcalc_answers (game_id, round_no, stage, created_at) VALUES (?, ?, ?, ?)',
        [g.id, round, stage, new Date(Math.min(stageStart + STAGE_MS, now))],
      );
      pos += 1;
      stageStart = Math.min(stageStart + STAGE_MS, now);
      changed = true;
      if (now >= roomEnd) {
        pos = total;
        break;
      }
    }
    if (!changed) return { ...gameRow, ...g };
    const finished = pos >= total;
    await conn.query(
      `UPDATE games SET current_position = ?, stage_started_at = ?, status = ?, finished_at = ? WHERE id = ?`,
      [Math.min(pos, total), new Date(stageStart), finished ? 'finished' : 'playing', finished ? new Date(Math.min(now, roomEnd)) : null, g.id],
    );
    const [[fresh]] = await conn.query('SELECT * FROM games WHERE id = ?', [g.id]);
    return { ...gameRow, ...fresh };
  });
}

/** Close due stages of every game in a room (for the standings). */
export async function advanceRoomWordcalc(roomId) {
  const rows = await query(
    `SELECT g.*, r.ends_at AS room_ends_at FROM games g JOIN rooms r ON r.id = g.room_id WHERE g.room_id = ? AND g.status = 'playing'`,
    [roomId],
  );
  for (const g of rows) await advanceWordcalc(g);
}

function stepsText(steps, numbers) {
  const r = applySteps(numbers, steps);
  if (!r.ok) return [];
  const sign = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  return steps.map((s, i) => `${r.tiles[s.a]} ${sign[s.op]} ${r.tiles[s.b]} = ${r.tiles[numbers.length + i]}`);
}

/** Everything the screen needs. `game` is a row from loadGame (with room fields). */
export async function wordcalcState(game) {
  game = await advanceWordcalc(game);
  const lang = langOf(game.lang);
  const { data } = await loadModeRound(game.round_id);
  const answers = await query('SELECT * FROM wordcalc_answers WHERE game_id = ? ORDER BY round_no, stage DESC', [game.id]);
  const total = roundsFor(game.type) * 2;
  const over = game.status === 'finished';
  const pos = Math.min(game.current_position, total - 1);
  const { round, stage } = stageOf(pos);
  const r = data.rounds[round];
  const stageStart = new Date(game.stage_started_at ?? game.started_at).getTime();
  const show = (letters) => letters.map((ch) => displayFor(lang, ch));
  return {
    id: game.id,
    mode: 'wordcalc',
    lang,
    length: 0,
    type: game.type,
    status: game.status,
    roomCode: game.room_code ?? null,
    inRoom: Boolean(game.room_id),
    endsAt: wordcalcEndsAt(game),
    startedAt: game.started_at,
    finishedAt: game.finished_at,
    score: game.score,
    timeBonus: 0,
    wordsCorrect: game.words_correct,
    wordCount: game.word_count,
    serverNow: new Date(),
    rounds: roundsFor(game.type),
    stageSeconds: WORDCALC_STAGE_SECONDS,
    maxWord: WORDCALC_LETTERS + 1,
    current: over
      ? null
      : {
          round,
          stage,
          endsAt: new Date(stageStart + STAGE_MS),
          letters: stage === 'word' ? show(r.letters) : null,
          numbers: stage === 'calc' ? r.numbers : null,
          target: stage === 'calc' ? r.target : null,
        },
    history: data.rounds.map((rd, i) => {
      const w = answers.find((a) => a.round_no === i && a.stage === 'word');
      const c = answers.find((a) => a.round_no === i && a.stage === 'calc');
      const done = over || i < round || (i === round && stage === 'calc');
      return {
        round: i,
        letters: done ? show(rd.letters) : null,
        word: w?.word ? displayFor(lang, w.word) : null,
        joker: w?.joker ? displayFor(lang, w.joker) : null,
        wordPoints: w?.points ?? 0,
        bestWord: null, // not shown any more
        numbers: over || i < round ? rd.numbers : null,
        target: over || i < round ? rd.target : null,
        result: c?.result ?? null,
        distance: c?.distance ?? null,
        calcPoints: c?.points ?? 0,
        steps: c?.steps ? stepsText(JSON.parse(c.steps), rd.numbers) : [],
        solution: null, // not shown any more
      };
    }).filter((h, i) => over || i <= round),
  };
}

async function currentStage(game, expected) {
  if (game.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
  const fresh = await advanceWordcalc(game);
  if (fresh.status !== 'playing') throw new ApiError(409, 'Süre doldu.');
  const { round, stage } = stageOf(fresh.current_position);
  if (expected && stage !== expected) throw new ApiError(409, 'Süre doldu.');
  return { fresh, round, stage };
}

/** Store the answer of the current stage and start the next one (or finish the game). */
async function closeStage(gameId, position, values) {
  await withTransaction(async (conn) => {
    const [[g]] = await conn.query('SELECT * FROM games WHERE id = ? FOR UPDATE', [gameId]);
    if (g.status !== 'playing' || g.current_position !== position) throw new ApiError(409, 'Süre doldu.');
    const { round, stage } = stageOf(position);
    await conn.query(
      `INSERT INTO wordcalc_answers (game_id, round_no, stage, word, joker, word_len, result, distance, ops, steps, points, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [gameId, round, stage, values.word ?? null, values.joker ?? null, values.wordLen ?? 0, values.result ?? null,
        values.distance ?? null, values.ops ?? 0, values.steps ?? null, values.points ?? 0, new Date()],
    );
    const next = position + 1;
    const finished = next >= roundsFor(g.type) * 2;
    await conn.query(
      `UPDATE games SET current_position = ?, stage_started_at = ?, score = score + ?,
              words_correct = words_correct + ?, status = ?, finished_at = ? WHERE id = ?`,
      [next, new Date(), values.points ?? 0, values.wordLen ? 1 : 0, finished ? 'finished' : 'playing', finished ? new Date() : null, gameId],
    );
  });
}

/** Word stage: the player's word, made of the 8 letters plus (optionally) their joker letter. */
export async function submitWordcalcWord(game, rawWord, rawJoker) {
  const { fresh, round } = await currentStage(game, 'word');
  const lang = langOf(game.lang);
  const word = normalizeFor(lang, rawWord);
  const joker = rawJoker ? normalizeFor(lang, rawJoker) : null;
  if (!word || !isLettersFor(lang, word) || (joker && (!isLettersFor(lang, joker) || lettersOf(joker).length !== 1))) {
    throw new ApiError(400, onlyLettersMessage(lang));
  }
  if (lettersOf(word).length < MIN_WORD) throw new ApiError(400, `En az ${MIN_WORD} harfli bir kelime yazın.`);
  const { data } = await loadModeRound(game.round_id);
  if (!canMakeWithJoker(word, data.rounds[round].letters, joker)) throw new ApiError(400, 'Bu kelime verilen harflerle yazılamaz.');
  if (!(await isValidWordFor(lang, word))) throw new ApiError(422, `"${displayFor(lang, word)}" sözlükte bulunamadı.`);
  const n = lettersOf(word).length;
  await closeStage(game.id, fresh.current_position, { word, joker, wordLen: n, points: wordPoints(n) });
  return { word: displayFor(lang, word), points: wordPoints(n) };
}

/** Numbers stage: the player's steps; the last result is the answer. */
export async function submitWordcalcCalc(game, steps) {
  const { fresh, round } = await currentStage(game, 'calc');
  const { data } = await loadModeRound(game.round_id);
  const rd = data.rounds[round];
  const list = Array.isArray(steps) ? steps.slice(0, 5).map((s) => ({ a: Number(s?.a), op: String(s?.op), b: Number(s?.b) })) : [];
  const r = applySteps(rd.numbers, list);
  if (!r.ok) throw new ApiError(400, 'Geçersiz işlem.');
  if (r.value === null) throw new ApiError(400, 'En az bir işlem yapın.');
  const distance = Math.abs(r.value - rd.target);
  const points = calcPoints(distance);
  await closeStage(game.id, fresh.current_position, { result: r.value, distance, ops: r.ops, steps: JSON.stringify(list), points });
  return { result: r.value, distance, points };
}

/** Skip the current stage (0 points). */
export async function passWordcalcStage(game) {
  const { fresh } = await currentStage(game, null);
  await closeStage(game.id, fresh.current_position, {});
}

/**
 * A room of this mode is over: every player scores each round by their own word's length and how
 * close they got to the target (like alone); the games' scores are set from that. Safe to run again.
 */
export async function scoreWordcalcRoom(roomId) {
  const games = await query("SELECT id, type FROM games WHERE room_id = ? AND mode = 'wordcalc'", [roomId]);
  if (games.length < 2) return; // alone in the room: the solo scores stand
  const answers = await query(
    `SELECT a.* FROM wordcalc_answers a JOIN games g ON g.id = a.game_id WHERE g.room_id = ?`,
    [roomId],
  );
  const rounds = roundsFor(games[0].type);
  const totals = new Map(games.map((g) => [g.id, 0]));
  const updates = [];
  for (let i = 0; i < rounds; i++) {
    const of = (gameId, stage) => answers.find((a) => a.game_id === gameId && a.round_no === i && a.stage === stage);
    const words = roomWordScores(games.map((g) => ({ id: g.id, length: of(g.id, 'word')?.word_len ?? 0 })));
    const calcs = roomCalcScores(
      games.map((g) => ({ id: g.id, distance: of(g.id, 'calc')?.distance ?? null, ops: of(g.id, 'calc')?.ops ?? 0 })),
    );
    for (const g of games) {
      totals.set(g.id, totals.get(g.id) + words.get(g.id) + calcs.get(g.id));
      if (of(g.id, 'word')) updates.push([words.get(g.id), g.id, i, 'word']);
      if (of(g.id, 'calc')) updates.push([calcs.get(g.id), g.id, i, 'calc']);
    }
  }
  for (const u of updates) await query('UPDATE wordcalc_answers SET points = ? WHERE game_id = ? AND round_no = ? AND stage = ?', u);
  for (const [id, score] of totals) await query('UPDATE games SET score = ? WHERE id = ?', [score, id]);
}
