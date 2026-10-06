// Friends: requests (accepted by the other player), the friends list with who's online, and game
// invites. A friendship is one row in `friends` (either direction) with status 'accepted'; a
// request is the same row with status 'pending'. Blocking a player removes the friendship.
//
// Invites (game_invites): a friend invited to a room ("Arkadaşlarınla oyna"), or the players of a
// finished room invited to its rematch. Every open page polls /api/friends/poll (InviteWatcher),
// which also marks the player online (lib/presence.js).

import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { ONLINE_WINDOW_SECONDS, touchPresence } from './presence.js';
import { bumpStat } from './stats.js';

export const MAX_FRIENDS = 200;
const MAX_PENDING = 50; // requests a player can have open at once
const INVITE_MINUTES = 10; // an invite is shown if it's at most this old
const MAX_INVITES_PER_10_MIN = 30;

const onlineSince = (now = new Date()) => new Date(now.getTime() - ONLINE_WINDOW_SECONDS * 1000);

/** A real (not bot) player by username, or an error. */
async function findPlayer(username) {
  const name = String(username ?? '').trim();
  if (!name) throw new ApiError(400, 'Kullanıcı adı yaz.');
  const [u] = await query('SELECT id, username FROM users WHERE username = ? AND is_bot = 0 AND banned_at IS NULL', [name]);
  if (!u) throw new ApiError(404, 'Bu kullanıcı adıyla bir oyuncu bulunamadı.');
  return u;
}

async function blockedBetween(a, b) {
  const rows = await query(
    'SELECT 1 FROM user_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1',
    [a, b, b, a],
  );
  return rows.length > 0;
}

/** The row between two players (either direction), or null. */
async function relation(a, b) {
  const [row] = await query(
    'SELECT user_id, friend_id, status FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?) LIMIT 1',
    [a, b, b, a],
  );
  return row ?? null;
}

export async function areFriends(a, b) {
  const r = await relation(a, b);
  return r?.status === 'accepted';
}

/** The friends page: friends (online first), requests to me, my requests. */
export async function friendsOverview(userId, now = new Date()) {
  const since = onlineSince(now);
  const friends = await query(
    `SELECT u.username, (u.last_seen IS NOT NULL AND u.last_seen >= ?) AS online
       FROM friends f JOIN users u ON u.id = IF(f.user_id = ?, f.friend_id, f.user_id)
      WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted'
      ORDER BY online DESC, u.username`,
    [since, userId, userId, userId],
  );
  const incoming = await query(
    `SELECT u.username FROM friends f JOIN users u ON u.id = f.user_id
      WHERE f.friend_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
    [userId],
  );
  const outgoing = await query(
    `SELECT u.username FROM friends f JOIN users u ON u.id = f.friend_id
      WHERE f.user_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
    [userId],
  );
  return {
    friends: friends.map((f) => ({ username: f.username, online: Boolean(Number(f.online)) })),
    incoming: incoming.map((r) => r.username),
    outgoing: outgoing.map((r) => r.username),
    max: MAX_FRIENDS,
  };
}

async function friendCount(userId) {
  const [row] = await query(
    "SELECT COUNT(*) AS n FROM friends WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'",
    [userId, userId],
  );
  return Number(row?.n ?? 0);
}

/**
 * Friend actions by username: request, accept, decline (a request to me), cancel (my request),
 * remove (a friend). Returns a short result: 'sent' | 'accepted' | 'removed'.
 */
export async function friendAction(userId, action, username, now = new Date()) {
  if (action === 'request') {
    // A filled-in "Oyuncu bul" opponent: looks like any player (the request just never gets an answer).
    const [bot] = await query('SELECT 1 FROM users WHERE username = ? AND is_bot = 1', [String(username ?? '').trim()]);
    if (bot) return 'sent';
  }
  const other = await findPlayer(username);
  if (other.id === userId) throw new ApiError(400, 'Kendini arkadaş olarak ekleyemezsin.');
  const rel = await relation(userId, other.id);

  if (action === 'request') {
    if (await blockedBetween(userId, other.id)) throw new ApiError(403, 'Bu oyuncuyu arkadaş olarak ekleyemezsin.');
    if (rel?.status === 'accepted') throw new ApiError(409, 'Zaten arkadaşsınız.');
    if (rel && rel.user_id === userId) throw new ApiError(409, 'Arkadaşlık isteği zaten gönderildi.');
    if (rel && rel.user_id === other.id) return friendAction(userId, 'accept', username, now); // they asked first
    if ((await friendCount(userId)) >= MAX_FRIENDS) throw new ApiError(409, `En fazla ${MAX_FRIENDS} arkadaşın olabilir.`);
    const [pending] = await query("SELECT COUNT(*) AS n FROM friends WHERE user_id = ? AND status = 'pending'", [userId]);
    if (Number(pending?.n ?? 0) >= MAX_PENDING) throw new ApiError(429, 'Çok fazla bekleyen isteğin var; önce yanıtlanmalarını bekle.');
    await query("INSERT IGNORE INTO friends (user_id, friend_id, status, notified, created_at) VALUES (?, ?, 'pending', 0, ?)", [
      userId,
      other.id,
      now,
    ]);
    return 'sent';
  }

  if (action === 'accept') {
    if (!rel || rel.status !== 'pending' || rel.user_id !== other.id) throw new ApiError(404, 'Bu oyuncudan bekleyen bir istek yok.');
    if ((await friendCount(userId)) >= MAX_FRIENDS) throw new ApiError(409, `En fazla ${MAX_FRIENDS} arkadaşın olabilir.`);
    await query("UPDATE friends SET status = 'accepted', notified = 1 WHERE user_id = ? AND friend_id = ?", [other.id, userId]);
    return 'accepted';
  }

  if (action === 'decline' || action === 'cancel' || action === 'remove') {
    await removeFriendship(userId, other.id);
    return 'removed';
  }
  throw new ApiError(400, 'Geçersiz istek.');
}

/** Remove any request or friendship between two players (also used when one blocks the other). */
export async function removeFriendship(a, b) {
  await withTransaction(async (conn) => {
    await conn.query('DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)', [a, b, b, a]);
    await conn.query('DELETE FROM game_invites WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)', [a, b, b, a]);
  });
}

/** Invite a friend to a room (an "Arkadaşlarınla oyna" room that is still open). */
export async function inviteFriend(userId, username, code, now = new Date()) {
  const other = await findPlayer(username);
  if (!(await areFriends(userId, other.id))) throw new ApiError(403, 'Sadece arkadaşlarını davet edebilirsin.');
  const [room] = await query('SELECT code, matchmaking, status, ends_at FROM rooms WHERE code = ?', [String(code ?? '').toUpperCase()]);
  if (!room || room.matchmaking) throw new ApiError(404, 'Meydan okuma bulunamadı.');
  if (room.status !== 'open' || new Date(room.ends_at) <= now) throw new ApiError(409, 'Bu meydan okuma sona erdi.');
  await addInvite(userId, other.id, room.code, 'invite', now);
  await bumpStat('invite_sent');
}

/** Store an invite (once per sender, player and room), with a limit per sender. */
export async function addInvite(fromId, toId, code, kind, now = new Date()) {
  const [recent] = await query('SELECT COUNT(*) AS n FROM game_invites WHERE from_id = ? AND created_at >= ?', [
    fromId,
    new Date(now.getTime() - 10 * 60 * 1000),
  ]);
  if (Number(recent?.n ?? 0) >= MAX_INVITES_PER_10_MIN) throw new ApiError(429, 'Çok fazla davet gönderdin; biraz bekle.');
  await query('INSERT IGNORE INTO game_invites (from_id, to_id, room_code, kind, seen, created_at) VALUES (?, ?, ?, ?, 0, ?)', [
    fromId,
    toId,
    code,
    kind,
    now,
  ]);
}

// A room an invite can still be accepted for: open, its time not over, and (Rakibine sor /
// Yalancıyı bul) still in the lobby: once those start nobody can join (lib/rooms.js joinRoom).
const JOINABLE = `r.status = 'open' AND r.ends_at > ? AND (r.mode NOT IN ('opponent', 'liar') OR r.phase = 'lobby')`;

/**
 * The open page's check (every ~15 s): marks the player online, and returns the invites and friend
 * requests not shown yet (then marks them shown). queued: the room codes of invites the page still
 * holds (not answered yet); those that can no longer be joined come back in `expired`, so the
 * page drops them instead of showing an invite that only ends in "sona erdi".
 */
export async function pollFriends(userId, now = new Date(), queued = []) {
  await touchPresence(userId, now);
  const invites = await query(
    `SELECT i.id, i.kind, i.room_code AS code, u.username AS from_name, r.mode, r.lang
       FROM game_invites i
       JOIN users u ON u.id = i.from_id
       JOIN rooms r ON r.code = i.room_code
      WHERE i.to_id = ? AND i.seen = 0 AND i.created_at >= ? AND ${JOINABLE}
      ORDER BY i.created_at LIMIT 5`,
    [userId, new Date(now.getTime() - INVITE_MINUTES * 60 * 1000), now],
  );
  // never shown: invites seen = 0 whose room can't be joined any more are simply never shown
  const codes = [...new Set((Array.isArray(queued) ? queued : []).map((c) => String(c).toUpperCase()).filter((c) => /^[A-Z0-9]{6}$/.test(c)))].slice(0, 10);
  let expired = [];
  if (codes.length) {
    const open = await query(`SELECT r.code FROM rooms r WHERE r.code IN (?) AND ${JOINABLE}`, [codes, now]);
    const still = new Set(open.map((r) => r.code));
    expired = codes.filter((c) => !still.has(c));
  }
  if (invites.length) await query('UPDATE game_invites SET seen = 1 WHERE id IN (?)', [invites.map((i) => i.id)]);
  const requests = await query(
    `SELECT f.user_id, u.username FROM friends f JOIN users u ON u.id = f.user_id
      WHERE f.friend_id = ? AND f.status = 'pending' AND f.notified = 0 LIMIT 5`,
    [userId],
  );
  if (requests.length) {
    await query('UPDATE friends SET notified = 1 WHERE friend_id = ? AND user_id IN (?)', [userId, requests.map((r) => r.user_id)]);
  }
  const [pending] = await query("SELECT COUNT(*) AS n FROM friends WHERE friend_id = ? AND status = 'pending'", [userId]);
  return {
    invites: invites.map((i) => ({ kind: i.kind, code: i.code, from: i.from_name, mode: i.mode, lang: i.lang })),
    expired, // queued invites (room codes) that can no longer be joined
    inviteMinutes: INVITE_MINUTES,
    requests: requests.map((r) => r.username),
    pending: Number(pending?.n ?? 0), // friend requests waiting for an answer (badge in the top bar)
  };
}
