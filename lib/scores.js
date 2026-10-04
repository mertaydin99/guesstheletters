// Leaderboard results (the `scores` table): every finished game of a real player is copied there,
// so the leaderboards keep it after the game itself is deleted (lib/cleanup.js, minutes after the game ends).
//
// A game's points can still change shortly after it finishes (Rakibine sor author points, the room
// scoring of Bir kelime bir işlem, a Kasırga overtime bonus), so recent games are copied again
// (upsert) every time: the latest numbers always win.

import { query } from './db.js';

/**
 * Online match (a room with other players): 1 when this game finished first, i.e. every other game
 * of the room is finished and scored less (a tie at the top is nobody's win). Recomputed at every
 * copy, so it settles once the last player is done (Başarımlar count these wins).
 */
export const WON_SQL = `(g.room_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM games o WHERE o.room_id = g.room_id AND o.id <> g.id)
    AND NOT EXISTS (SELECT 1 FROM games o WHERE o.room_id = g.room_id AND o.id <> g.id
                     AND (o.status <> 'finished' OR o.score >= g.score)))`;

const SELECT_FINISHED = `
  SELECT g.id, g.user_id, g.mode, g.lang, g.type, g.word_length, g.score, g.words_correct, g.word_count, ${WON_SQL}, g.finished_at
    FROM games g JOIN users u ON u.id = g.user_id
   WHERE g.status = 'finished' AND g.finished_at IS NOT NULL AND u.is_bot = 0`;

const UPSERT = `
  INSERT INTO scores (game_id, user_id, mode, lang, type, word_length, score, words_correct, word_count, won, finished_at)
  %SELECT%
  ON DUPLICATE KEY UPDATE score = VALUES(score), words_correct = VALUES(words_correct),
    word_count = VALUES(word_count), won = VALUES(won), finished_at = VALUES(finished_at)`;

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

/** One player's games of the last two days (Başarımlar: their numbers are up to date). */
export async function syncUserScores(userId) {
  await query(UPSERT.replace('%SELECT%', `${SELECT_FINISHED} AND g.user_id = ? AND g.finished_at >= ?`), [
    userId,
    new Date(Date.now() - 2 * 86400000),
  ]);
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
