// Başarımlar (achievements): a player's numbers from the `scores` table, the achievements they
// reach (lib/achievements-catalog.js), stored in `achievements`. The pop-up in the browser
// (components/Achievements.jsx) asks /api/achievements/check after games; new ones are shown once.

import { randomInt } from 'node:crypto';
import { query } from './db.js';
import { syncUserScores } from './scores.js';
import { ACHIEVEMENTS, achievementByCode, reachedCodes, statsFromRows } from './achievements-catalog.js';

const num = (v) => Number(v ?? 0) || 0;

export async function statsFor(userId) {
  const [byMode, [all], days] = await Promise.all([
    query(
      `SELECT mode, COUNT(*) AS games, SUM(words_correct) AS words, SUM(won) AS wins,
              SUM(GREATEST(score, 0)) AS points, MAX(score) AS best,
              SUM(CASE WHEN word_length IN (7, 8) THEN words_correct ELSE 0 END) AS \`long\`,
              SUM(CASE WHEN type = 'serial' AND word_count > 1 AND words_correct = word_count THEN 1 ELSE 0 END) AS perfect
         FROM scores WHERE user_id = ? GROUP BY mode`,
      [userId],
    ),
    query('SELECT COUNT(DISTINCT lang) AS langs FROM scores WHERE user_id = ?', [userId]),
    query(`SELECT DISTINCT DATE_FORMAT(finished_at, '%Y-%m-%d') AS d FROM scores WHERE user_id = ?`, [userId]),
  ]);
  return statsFromRows(byMode, all, days.map((r) => r.d));
}

async function unlockedRows(userId) {
  return query('SELECT code, unlocked_at FROM achievements WHERE user_id = ?', [userId]);
}

/** Store what the numbers reach now. Returns { stats, unlocked: Map code → unlocked_at }. */
async function update(userId) {
  try {
    await syncUserScores(userId);
  } catch (err) {
    console.error('Copying scores for achievements failed:', err.message);
  }
  const [stats, rows] = await Promise.all([statsFor(userId), unlockedRows(userId)]);
  const unlocked = new Map(rows.map((r) => [r.code, r.unlocked_at]));
  const missing = reachedCodes(stats).filter((code) => !unlocked.has(code));
  if (missing.length) {
    const now = new Date();
    await query('INSERT IGNORE INTO achievements (user_id, code, unlocked_at) VALUES ?', [missing.map((code) => [userId, code, now])]);
    for (const code of missing) unlocked.set(code, now);
  }
  return { stats, unlocked };
}

/**
 * After a game (and now and then): unlock what was reached, and return the achievements not shown
 * yet, each only once even with two tabs open (claimed with a random number in one UPDATE).
 */
export async function checkAchievements(userId) {
  const { unlocked } = await update(userId);
  const token = randomInt(1, 2 ** 31 - 1);
  const res = await query('UPDATE achievements SET seen = ? WHERE user_id = ? AND seen = 0', [token, userId]);
  if (!res.affectedRows) return { fresh: [], total: unlocked.size };
  const rows = await query('SELECT code FROM achievements WHERE user_id = ? AND seen = ?', [userId, token]);
  const fresh = rows
    .map((r) => achievementByCode(r.code))
    .filter(Boolean)
    // the highest tiers first: the pop-up shows the best one when there are many
    .sort((a, b) => b.tier - a.tier || ACHIEVEMENTS.indexOf(a) - ACHIEVEMENTS.indexOf(b))
    .map((a) => a.code);
  return { fresh, total: unlocked.size };
}

/** The Başarımlar page: numbers and unlocked codes (with dates). Also unlocks what's due. */
export async function achievementsPage(userId) {
  const { stats, unlocked } = await update(userId);
  return {
    stats,
    unlocked: Object.fromEntries([...unlocked].map(([code, at]) => [code, at instanceof Date ? at.toISOString() : String(at)])),
  };
}

/** How many a player has (the account page). */
export async function achievementCount(userId) {
  const [row] = await query('SELECT COUNT(*) AS n FROM achievements WHERE user_id = ?', [userId]);
  return num(row?.n);
}
