// Shared pieces of the timed word modes added after Kelime türet: Kelime Avı (grid), Kelime Kasırgası
// (tornado) and Bir kelime bir işlem (wordcalc). Their content (a grid, 8 rules, the letters and
// numbers of each round) is stored once in mode_rounds and shared by everyone in a room; each player
// has their own game. Found words go in letter_words (like Kelime türet).

import { query, withTransaction, isDuplicateError } from './db.js';
import { ApiError } from './errors.js';
import { langOf } from './lang.js';
import { lettersOf } from './letters-rules.js';

const SAMPLE_LIMIT = 80;

/** Store a game's content. Returns its id (games.round_id / rooms.round_id). */
export async function createModeRound(mode, lang, data) {
  const res = await query('INSERT INTO mode_rounds (mode, lang, data, created_at) VALUES (?, ?, ?, ?)', [
    mode,
    langOf(lang),
    JSON.stringify(data),
    new Date(),
  ]);
  return res.insertId;
}

export async function loadModeRound(roundId) {
  const [row] = await query('SELECT * FROM mode_rounds WHERE id = ?', [roundId]);
  if (!row) throw new ApiError(404, 'Oyun bulunamadı.');
  return { id: row.id, mode: row.mode, lang: langOf(row.lang), data: JSON.parse(row.data) };
}

/** Common words of a language (the classic secret-word pool), lengths min-max, at random. */
export async function sampleWords(lang, { min = 4, max = 8, limit = SAMPLE_LIMIT } = {}) {
  const rows = await query(
    `SELECT word FROM words WHERE lang = ? AND active = 1 AND word_length BETWEEN ? AND ? ORDER BY RAND() LIMIT ?`,
    [langOf(lang), min, max, limit],
  );
  return rows.map((r) => r.word);
}

/** A random 10-letter Kelime türet seed word of the language, or null. */
export async function longWord(lang) {
  const [row] = await query('SELECT word FROM words WHERE lang = ? AND letters_seed = 1 ORDER BY RAND() LIMIT 1', [
    langOf(lang),
  ]);
  return row?.word ?? null;
}

/** Insert a game of one of these modes inside an open transaction. */
export async function insertModeGame(conn, { userId, mode, roundId, roomId = null, lang, type = 'single', wordCount = 0 }) {
  const now = new Date();
  const [res] = await conn.query(
    `INSERT INTO games (user_id, room_id, word_length, type, mode, lang, status, word_count, round_id, started_at, stage_started_at)
     VALUES (?, ?, 0, ?, ?, ?, 'playing', ?, ?, ?, ?)`,
    [userId, roomId, type, mode, langOf(lang), wordCount, roundId, now, now],
  );
  return res.insertId;
}

/** Single player, or joining a room: the game (an existing room game is returned as it is). */
export async function createModeGame(options) {
  try {
    return await withTransaction((conn) => insertModeGame(conn, options));
  } catch (err) {
    if (!options.roomId || !isDuplicateError(err)) throw err;
    const [existing] = await query('SELECT id FROM games WHERE room_id = ? AND user_id = ?', [options.roomId, options.userId]);
    return existing.id;
  }
}

export async function finishModeGame(gameId, at = new Date()) {
  await query(`UPDATE games SET status = 'finished', finished_at = ? WHERE id = ? AND status = 'playing'`, [at, gameId]);
}

/** Close every game of the room whose time is up (`endsAt(game)` per mode). */
export async function finishDueModeGames(roomId, endsAt) {
  const rows = await query(
    `SELECT g.id, g.started_at, g.mode, r.ends_at AS room_ends_at FROM games g JOIN rooms r ON r.id = g.room_id
      WHERE g.room_id = ? AND g.status = 'playing'`,
    [roomId],
  );
  const now = Date.now();
  for (const g of rows) {
    const end = endsAt(g);
    if (end && now >= end.getTime()) await finishModeGame(g.id, end);
  }
}

/** Words this game has found so far (normalized). */
export async function foundWords(gameId) {
  const rows = await query('SELECT word, points, created_at FROM letter_words WHERE game_id = ? ORDER BY created_at, word', [gameId]);
  return rows;
}

/** Store a found word and add its points, once per game. `duplicateMessage` for a word found twice. */
export async function recordWord(gameId, word, points, duplicateMessage, at = new Date()) {
  await withTransaction(async (conn) => {
    const [[g]] = await conn.query('SELECT status FROM games WHERE id = ? FOR UPDATE', [gameId]);
    if (g.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
    try {
      await conn.query('INSERT INTO letter_words (game_id, word, points, created_at) VALUES (?, ?, ?, ?)', [
        gameId,
        word,
        points,
        at,
      ]);
    } catch (err) {
      if (isDuplicateError(err)) throw new ApiError(400, duplicateMessage);
      throw err;
    }
    await conn.query(
      `UPDATE games SET score = score + ?, words_correct = LEAST(words_correct + 1, 255),
              word_count = LEAST(word_count + 1, 255) WHERE id = ?`,
      [points, gameId],
    );
  });
}

export const letterLength = (word) => lettersOf(word).length;
