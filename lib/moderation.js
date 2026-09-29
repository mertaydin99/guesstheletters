// Reporting, blocking and banning (user-generated content: the Yalancıyı bul chat and usernames).
// Google Play requires players to be able to report objectionable content and block other players,
// and the developer to act on reports; this is the server side of that.
//
//   report  → a player reports a chat message or another player (reason + optional note); the
//             message text is copied into the report so it can be reviewed even if deleted later
//   block   → the blocked player's chat messages are hidden from the blocker, and the two are never
//             put in the same lobby match (both directions)
//   admin   → users named in ADMIN_USERNAMES (.env) see /yonetim: open reports, and can dismiss a
//             report, delete the reported message, or ban the player (logs them out, can't log in)

import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { REPORT_REASONS, cleanNote } from './moderation-rules.js';

export { REPORT_REASONS };

const REPORTS_PER_DAY = 30;
const BAN_CACHE_MS = 60 * 1000;

async function userByName(username) {
  const [u] = await query('SELECT id, username FROM users WHERE username = ?', [String(username ?? '').trim()]);
  if (!u) throw new ApiError(404, 'Oyuncu bulunamadı.');
  return u;
}

/** A player reports another player, optionally one of their chat messages. */
export async function reportPlayer(reporterId, { username, messageId, reason, note }) {
  if (!REPORT_REASONS.includes(reason)) throw new ApiError(400, 'Geçersiz istek.');
  const target = await userByName(username);
  if (target.id === reporterId) throw new ApiError(400, 'Kendini bildiremezsin.');

  let message = null;
  if (messageId) {
    [message] = await query('SELECT id, room_id, user_id, body FROM room_messages WHERE id = ?', [Number(messageId)]);
    if (!message || message.user_id !== target.id) throw new ApiError(404, 'Mesaj bulunamadı.');
  }
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ? AND created_at >= ?', [reporterId, since]);
  if (Number(n) >= REPORTS_PER_DAY) throw new ApiError(429, 'Bugün çok fazla bildirim gönderdin, lütfen yarın tekrar dene.');

  await query(
    `INSERT INTO reports (reporter_id, reported_id, reported_name, room_id, message_id, message_body, reason, note, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
    [
      reporterId,
      target.id,
      target.username,
      message?.room_id ?? null,
      message?.id ?? null,
      message?.body ?? null,
      reason,
      cleanNote(note),
      new Date(),
    ],
  );
  return { ok: true };
}

export async function blockPlayer(blockerId, username) {
  const target = await userByName(username);
  if (target.id === blockerId) throw new ApiError(400, 'Kendini engelleyemezsin.');
  await query('INSERT IGNORE INTO user_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)', [blockerId, target.id, new Date()]);
  return { ok: true };
}

export async function unblockPlayer(blockerId, username) {
  const target = await userByName(username);
  await query('DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?', [blockerId, target.id]);
  return { ok: true };
}

/** Usernames this player has blocked (account page). */
export async function blockedNames(userId) {
  const rows = await query(
    `SELECT u.username FROM user_blocks b JOIN users u ON u.id = b.blocked_id WHERE b.blocker_id = ? ORDER BY u.username`,
    [userId],
  );
  return rows.map((r) => r.username);
}

/** Ids of players whose messages this player doesn't see: blocked by them, or banned. */
export async function hiddenAuthors(userId) {
  const rows = await query(
    `SELECT blocked_id AS id FROM user_blocks WHERE blocker_id = ?
     UNION SELECT id FROM users WHERE banned_at IS NOT NULL`,
    [userId],
  );
  return new Set(rows.map((r) => r.id));
}

/** Ids of players never matched with this player (blocked in either direction). */
export async function blockedEitherWay(userId) {
  const rows = await query(
    'SELECT blocked_id AS id FROM user_blocks WHERE blocker_id = ? UNION SELECT blocker_id AS id FROM user_blocks WHERE blocked_id = ?',
    [userId, userId],
  );
  return new Set(rows.map((r) => r.id));
}

/** Of these lobbies, the ones where nobody is blocked with this player. */
export async function lobbiesWithoutBlocked(userId, lobbies) {
  if (!lobbies.length) return lobbies;
  const blocked = await blockedEitherWay(userId);
  if (!blocked.size) return lobbies;
  const rows = await query('SELECT room_id, user_id FROM room_players WHERE room_id IN (?)', [lobbies.map((l) => l.id)]);
  const bad = new Set(rows.filter((r) => blocked.has(r.user_id)).map((r) => r.room_id));
  return lobbies.filter((l) => !bad.has(l.id));
}

// ── bans ──────────────────────────────────────────────────────────────────────────────────

const banCache = new Map(); // userId → { banned, at }

/** Is this player banned? Cached for a minute, so pages don't ask the database every time. */
export async function isBanned(userId) {
  const hit = banCache.get(userId);
  if (hit && Date.now() - hit.at < BAN_CACHE_MS) return hit.banned;
  const [row] = await query('SELECT banned_at FROM users WHERE id = ?', [userId]);
  const banned = Boolean(row?.banned_at);
  banCache.set(userId, { banned, at: Date.now() });
  return banned;
}

// ── admin ─────────────────────────────────────────────────────────────────────────────────

/** Admins: the usernames listed in ADMIN_USERNAMES (comma separated) in the server's .env. */
export function isAdmin(user) {
  if (!user) return false;
  const names = String(process.env.ADMIN_USERNAMES ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return names.includes(String(user.username).toLowerCase());
}

export function requireAdmin(user) {
  if (!isAdmin(user)) throw new ApiError(403, 'Bu sayfa sadece yöneticiler içindir.');
}

/** Open reports (newest first) with who reported whom, for /yonetim. */
export async function openReports() {
  return query(
    `SELECT r.id, r.reported_id, r.reported_name, r.message_id, r.message_body, r.reason, r.note, r.created_at,
            ru.username AS reporter, u.banned_at,
            (SELECT COUNT(*) FROM reports x WHERE x.reported_id = r.reported_id) AS total_reports
       FROM reports r
       LEFT JOIN users ru ON ru.id = r.reporter_id
       LEFT JOIN users u ON u.id = r.reported_id
      WHERE r.status = 'open'
      ORDER BY r.created_at DESC
      LIMIT 200`,
  );
}

/**
 * Act on a report:
 *   dismiss         nothing wrong
 *   delete_message  remove the reported chat message
 *   ban             ban the player (they're logged out and can't log in again); their open
 *                   reports are closed too
 */
export async function handleReport(reportId, action) {
  if (!['dismiss', 'delete_message', 'ban'].includes(action)) throw new ApiError(400, 'Geçersiz istek.');
  const [report] = await query('SELECT * FROM reports WHERE id = ?', [Number(reportId)]);
  if (!report) throw new ApiError(404, 'Bildirim bulunamadı.');
  const now = new Date();
  await withTransaction(async (conn) => {
    if (action === 'delete_message' || action === 'ban') {
      if (report.message_id) await conn.query('DELETE FROM room_messages WHERE id = ?', [report.message_id]);
    }
    if (action === 'ban' && report.reported_id) {
      await conn.query('UPDATE users SET banned_at = ? WHERE id = ?', [now, report.reported_id]);
      await conn.query(`UPDATE reports SET status = 'done', handled_at = ? WHERE reported_id = ? AND status = 'open'`, [
        now,
        report.reported_id,
      ]);
      banCache.delete(report.reported_id);
    }
    await conn.query(`UPDATE reports SET status = 'done', handled_at = ? WHERE id = ?`, [now, report.id]);
  });
  return { ok: true };
}
