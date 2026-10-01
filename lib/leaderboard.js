import { langOf } from './lang.js';
import { query } from './db.js';
import { periodStart } from './time.js';
import { LENGTHS } from './turkish.js';
import { BOARD_MODES } from './leaderboard-query.js';
import { finishOverdueGamesThrottled } from './sweep.js';
import { isClueMode } from './scoring.js';

/**
 * Total score per player for today, this week (Istanbul time) or all time, counting every
 * finished challenge, single player and multiplayer. Every mode and every language has its
 * own board. Optional filters narrow it to one word length and/or one challenge type.
 */
export async function getLeaderboard({ period, mode, length, type, userId, lang = 'tr' }) {
  // Timed games whose players left are closed first, so their points count (see sweep.js).
  await finishOverdueGamesThrottled();
  const allTime = period === 'alltime';
  const since = allTime ? null : periodStart(period === 'weekly' ? 'weekly' : 'daily');
  const boardMode = BOARD_MODES.includes(mode) ? mode : 'classic';
  // Closed (banned) accounts never show, even before their data is deleted.
  // Filled-in "Oyuncu bul" opponents (users.is_bot) are never on a leaderboard.
  const where = ['u.banned_at IS NULL', 'u.is_bot = 0', "g.status = 'finished'", 'g.mode = ?', 'g.lang = ?'];
  const boardLang = langOf(lang);
  const params = [boardMode, boardLang];
  if (!allTime) {
    where.push('g.finished_at >= ?');
    params.push(since);
  }
  if ((boardMode === 'classic' || boardMode === 'opponent') && (LENGTHS.includes(length) || (boardMode === 'classic' && length === 0))) {
    where.push('g.word_length = ?');
    params.push(length);
  }
  if ((boardMode === 'classic' || isClueMode(boardMode)) && (type === 'single' || type === 'serial')) {
    where.push('g.type = ?');
    params.push(type);
  }

  const rows = await query(
    `SELECT u.id AS user_id, u.username,
            SUM(g.score) AS score, COUNT(*) AS games,
            SUM(g.words_correct) AS words_correct, SUM(g.word_count) AS words_total
       FROM games g JOIN users u ON u.id = g.user_id
      WHERE ${where.join(' AND ')}
      GROUP BY u.id, u.username
      ORDER BY score DESC, words_correct DESC, games ASC
      LIMIT 50`,
    params,
  );

  return {
    mode: boardMode,
    period: allTime ? 'alltime' : period === 'weekly' ? 'weekly' : 'daily',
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
