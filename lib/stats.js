// Admin statistics (/yonetim): games, players and sign-ups from the permanent tables (scores,
// users), plus daily counters (daily_stats) for things whose rows are deleted after the game
// ("Oyuncu bul" matches, filled-in opponents, rematches, invites). Days are in the server's time zone
// (the same one MySQL dates are read and written in).

import { query } from './db.js';

/** "2026-10-02" in the server's time zone. */
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = (now = new Date()) => ymd(now);

/** Add to today's counter. `conn`: a transaction connection, or omitted for the pool. Never throws. */
export async function bumpStat(name, by = 1, conn = null) {
  const sql = 'INSERT INTO daily_stats (day, name, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = value + VALUES(value)';
  try {
    if (conn) await conn.query(sql, [today(), name, by]);
    else await query(sql, [today(), name, by]);
  } catch (err) {
    console.error('Counting', name, 'failed:', err.message);
  }
}

const n = (x) => Number(x ?? 0);

/** Everything the statistics section of /yonetim shows. */
export async function adminStats(now = new Date()) {
  const day = 86400000;
  const since = (days) => new Date(now.getTime() - days * day);
  const start14 = new Date(now.getTime() - 13 * day);
  start14.setHours(0, 0, 0, 0);

  const [totals] = await query(
    `SELECT (SELECT COUNT(*) FROM users WHERE is_bot = 0) AS users,
            (SELECT COUNT(*) FROM users WHERE is_bot = 0 AND last_seen >= ?) AS online,
            (SELECT COUNT(*) FROM scores) AS games,
            (SELECT COUNT(*) FROM friends WHERE status = 'accepted') AS friendships,
            (SELECT COUNT(*) FROM feedback WHERE status = 'open') AS feedback,
            (SELECT COUNT(*) FROM reports WHERE status = 'open') AS reports`,
    [new Date(now.getTime() - 120 * 1000)],
  );

  const periods = [];
  for (const [label, days] of [['24 saat', 1], ['7 gün', 7], ['30 gün', 30]]) {
    const [row] = await query(
      `SELECT COUNT(*) AS games, COUNT(DISTINCT user_id) AS players,
              (SELECT COUNT(*) FROM users WHERE is_bot = 0 AND created_at >= ?) AS signups
         FROM scores WHERE finished_at >= ?`,
      [since(days), since(days)],
    );
    periods.push({ label, games: n(row.games), players: n(row.players), signups: n(row.signups) });
  }

  const gameDays = await query(
    `SELECT DATE(finished_at) AS d, COUNT(*) AS games, COUNT(DISTINCT user_id) AS players
       FROM scores WHERE finished_at >= ? GROUP BY DATE(finished_at)`,
    [start14],
  );
  const signupDays = await query(
    'SELECT DATE(created_at) AS d, COUNT(*) AS n FROM users WHERE is_bot = 0 AND created_at >= ? GROUP BY DATE(created_at)',
    [start14],
  );
  const counters = await query('SELECT day, name, value FROM daily_stats WHERE day >= ?', [start14]);
  const key = (d) => (d instanceof Date ? ymd(d) : String(d).slice(0, 10));
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = today(new Date(now.getTime() - i * day));
    const g = gameDays.find((r) => key(r.d) === d);
    const c = (name) => n(counters.find((r) => key(r.day) === d && r.name === name)?.value);
    days.push({
      day: d,
      games: n(g?.games),
      players: n(g?.players),
      signups: n(signupDays.find((r) => key(r.d) === d)?.n),
      matches: c('match_started'),
      matchesWithBots: c('match_with_bots'),
      bots: c('bots_created'),
      rematches: c('rematch'),
      invites: c('invite_sent'),
    });
  }

  const modes = await query(
    `SELECT mode, COUNT(*) AS games, COUNT(DISTINCT user_id) AS players
       FROM scores WHERE finished_at >= ? GROUP BY mode ORDER BY games DESC`,
    [since(7)],
  );
  const langs = await query(
    `SELECT lang, COUNT(*) AS games, COUNT(DISTINCT user_id) AS players
       FROM scores WHERE finished_at >= ? GROUP BY lang ORDER BY games DESC`,
    [since(7)],
  );

  return {
    totals: {
      users: n(totals.users),
      online: n(totals.online),
      games: n(totals.games),
      friendships: n(totals.friendships),
      feedback: n(totals.feedback),
      reports: n(totals.reports),
    },
    periods,
    days,
    modes: modes.map((r) => ({ mode: r.mode, games: n(r.games), players: n(r.players) })),
    langs: langs.map((r) => ({ lang: r.lang, games: n(r.games), players: n(r.players) })),
  };
}
