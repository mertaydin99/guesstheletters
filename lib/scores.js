// Leaderboard results (the `scores` table): every finished game of a real player is copied there,
// so the leaderboards keep it after the game itself is deleted (lib/cleanup.js, minutes after the game ends).
//
// A game's points can still change shortly after it finishes (Rakibine sor author points, the room
// scoring of Bir kelime bir işlem, a Kasırga overtime bonus), so recent games are copied again
// (upsert) every time: the latest numbers always win.

import { query } from './db.js';

const SELECT_FINISHED = `
  SELECT g.id, g.user_id, g.mode, g.lang, g.type, g.word_length, g.score, g.words_correct, g.word_count, g.finished_at
    FROM games g JOIN users u ON u.id = g.user_id
   WHERE g.status = 'finished' AND g.finished_at IS NOT NULL AND u.is_bot = 0`;

const UPSERT = `
  INSERT INTO scores (game_id, user_id, mode, lang, type, word_length, score, words_correct, word_count, finished_at)
  %SELECT%
  ON DUPLICATE KEY UPDATE score = VALUES(score), words_correct = VALUES(words_correct),
    word_count = VALUES(word_count), finished_at = VALUES(finished_at)`;

/** Copy the games finished since `since` (a Date) into scores. Returns the rows written. */
export async function syncScores(since) {
  const res = await query(UPSERT.replace('%SELECT%', `${SELECT_FINISHED} AND g.finished_at >= ?`), [since]);
  return res.affectedRows ?? 0;
}

/** Copy these games (ids) into scores, if finished (before they are deleted). */
export async function syncScoresFor(conn, gameIds) {
  if (!gameIds.length) return;
  await conn.query(UPSERT.replace('%SELECT%', `${SELECT_FINISHED} AND g.id IN (?)`), [gameIds]);
}

const EVERY_MS = 10 * 1000;
let lastSync = 0;

/** Before a leaderboard is read: copy the last two days' games (at most every 10 s per server). */
export async function syncRecentScores() {
  const now = Date.now();
  if (now - lastSync < EVERY_MS) return;
  lastSync = now;
  try {
    await syncScores(new Date(now - 2 * 86400000));
  } catch (err) {
    console.error('Copying scores failed:', err.message);
  }
}
