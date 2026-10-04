import { langOf } from './lang.js';
import { query } from './db.js';
import { periodStart } from './time.js';
import { LENGTHS } from './turkish.js';
import { BOARD_MODES } from './leaderboard-query.js';
import { finishOverdueGamesThrottled } from './sweep.js';
import { syncRecentScores } from './scores.js';
import { isClueMode } from './scoring.js';

/**
 * Total score per player for today, this week (Istanbul time) or all time, counting every
 * finished challenge, single player and multiplayer (from the permanent `scores` table). Every mode and every language has its
 * own board. Optional filters narrow it to one word length and/or one challenge type.
 */
export async function getLeaderboard({ period, mode, length, type, userId, lang = 'tr', friends = false }) {
  // Timed games whose players left are closed first, so their points count (see sweep.js), and the
  // latest results are copied into the scores table the boards are read from (see scores.js).
  await finishOverdueGamesThrottled();
  await syncRecentScores();
  const allTime = period === 'alltime';
  const since = allTime ? null : periodStart(period === 'weekly' ? 'weekly' : 'daily');
  const boardMode = BOARD_MODES.includes(mode) ? mode : 'classic';
  // Closed (banned) accounts never show, even before their data is deleted. Filled-in "Oyuncu bul"
  // opponents are never in the scores table.
  const where = ['u.banned_at IS NULL', 's.mode = ?', 's.lang = ?'];
  const boardLang = langOf(lang);
  const params = [boardMode, boardLang];
  if (!allTime) {
    where.push('s.finished_at >= ?');
    params.push(since);
  }
  if ((boardMode === 'classic' || boardMode === 'opponent') && (LENGTHS.includes(length) || (boardMode === 'classic' && length === 0))) {
    where.push('s.word_length = ?');
    params.push(length);
  }
  if ((boardMode === 'classic' || isClueMode(boardMode)) && (type === 'single' || type === 'serial')) {
    where.push('s.type = ?');
    params.push(type);
  }
  // "Arkadaşlar": the same board, only the player and their friends (accepted requests).
  const friendsOnly = Boolean(friends && userId);
  if (friendsOnly) {
    where.push(`(s.user_id = ? OR s.user_id IN (
      SELECT IF(f.user_id = ?, f.friend_id, f.user_id) FROM friends f
       WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted'))`);
    params.push(userId, userId, userId, userId);
  }

  const rows = await query(
    `SELECT u.id AS user_id, u.username,
            SUM(s.score) AS score, COUNT(*) AS games,
            SUM(s.words_correct) AS words_correct, SUM(s.word_count) AS words_total
       FROM scores s JOIN users u ON u.id = s.user_id
      WHERE ${where.join(' AND ')}
      GROUP BY u.id, u.username
      ORDER BY score DESC, words_correct DESC, games ASC
      LIMIT 50`,
    params,
  );

  return {
    mode: boardMode,
    period: allTime ? 'alltime' : period === 'weekly' ? 'weekly' : 'daily',
    friends: friendsOnly,
    canFilterFriends: Boolean(userId), // logged in: the "Arkadaşlar" filter can be offered
    lang: boardLang,
    since,
    rows: rows.map((r, i) => ({
      rank: i + 1,
      username: r.username,
      isMe: r.user_id === userId,
      score: Number(r.score),
      games: Number(r.games),
      wordsCorrect: Number(r.words_correct),
      wordsTotal: Number(r.words_total),
    })),
  };
}
