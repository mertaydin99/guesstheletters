import bcrypt from 'bcryptjs';
import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';

export async function getAccount(userId) {
  const rows = await query('SELECT id, email, username, created_at, has_password FROM users WHERE id = ?', [userId]);
  return rows[0] ?? null;
}

/** Change the password: the current one must be right (Account page). */
export async function changePassword(userId, current, next) {
  const password = String(next ?? '');
  if (password.length < 8 || password.length > 72) throw new ApiError(400, 'Şifre 8-72 karakter olmalı.');
  const rows = await query('SELECT password_hash, has_password FROM users WHERE id = ?', [userId]);
  if (!rows[0]) throw new ApiError(404, 'Hesap bulunamadı.');
  // An account made with Google sets its first password without a current one.
  if (rows[0].has_password && !(await bcrypt.compare(String(current ?? ''), rows[0].password_hash))) {
    throw new ApiError(403, 'Şifre hatalı.');
  }
  if (rows[0].has_password && (await bcrypt.compare(password, rows[0].password_hash))) {
    throw new ApiError(400, 'Yeni şifre eskisiyle aynı olamaz.');
  }
  await query('UPDATE users SET password_hash = ?, has_password = 1 WHERE id = ?', [await bcrypt.hash(password, 10), userId]);
  return { ok: true };
}

/**
 * Permanently delete a user and everything stored about them: guesses, games and scores.
 * Multiplayer challenges they created are handed to another player in that challenge
 * (so the other players keep their results), or removed if nobody else played.
 */
export async function deleteAccount(userId, password) {
  const rows = await query('SELECT password_hash, has_password FROM users WHERE id = ?', [userId]);
  if (!rows[0]) throw new ApiError(404, 'Hesap bulunamadı.');
  // Google accounts without a password: being logged in (and the confirm box) is enough.
  if (rows[0].has_password && !(await bcrypt.compare(String(password ?? ''), rows[0].password_hash))) {
    throw new ApiError(403, 'Şifre hatalı.');
  }
  await withTransaction((conn) => removeUser(conn, userId));
}

/** Delete a user and all their data inside a transaction (own deletion, or an admin's ban). */
export async function removeUser(conn, userId) {
  await conn.query(
    'DELETE g FROM guesses g JOIN games ga ON ga.id = g.game_id WHERE ga.user_id = ?',
    [userId],
  );
  await conn.query('DELETE lw FROM letter_words lw JOIN games ga ON ga.id = lw.game_id WHERE ga.user_id = ?', [
    userId,
  ]);
  await conn.query(
    'DELETE gw FROM game_words gw JOIN games ga ON ga.id = gw.game_id WHERE ga.user_id = ?',
    [userId],
  );
  await conn.query('DELETE a FROM wordcalc_answers a JOIN games ga ON ga.id = a.game_id WHERE ga.user_id = ?', [userId]);
  await conn.query('DELETE f FROM filler_plans f JOIN games ga ON ga.id = f.game_id WHERE ga.user_id = ?', [userId]);
  await conn.query('DELETE FROM games WHERE user_id = ?', [userId]);
  // Their leaderboard results and the list of words they had lately.
  await conn.query('DELETE FROM scores WHERE user_id = ?', [userId]);
  await conn.query('DELETE FROM seen_words WHERE user_id = ?', [userId]);
  // Başarımlar (also when banned: a ban deletes the account through here)
  await conn.query('DELETE FROM achievements WHERE user_id = ?', [userId]);
  // Rakibine sor modu: leave the player's submitted words in opponents' games, but forget who wrote them.
  await conn.query('UPDATE game_words SET author_id = NULL WHERE author_id = ?', [userId]);
  await conn.query('DELETE FROM room_players WHERE user_id = ?', [userId]);
  // Yalancıyı bul: the player's chat messages and votes.
  await conn.query('DELETE FROM room_messages WHERE user_id = ?', [userId]);
  await conn.query('DELETE FROM liar_votes WHERE voter_id = ? OR target_id = ?', [userId, userId]);
  // Blocks either way; reports keep the (copied) message for review but forget the account.
  await conn.query('DELETE FROM user_blocks WHERE blocker_id = ? OR blocked_id = ?', [userId, userId]);
  await conn.query('DELETE FROM friends WHERE user_id = ? OR friend_id = ?', [userId, userId]);
  await conn.query('DELETE FROM game_invites WHERE from_id = ? OR to_id = ?', [userId, userId]);
  await conn.query('DELETE FROM ad_rewards WHERE user_id = ?', [userId]);
  await conn.query('UPDATE feedback SET user_id = NULL WHERE user_id = ?', [userId]);
  await conn.query('UPDATE reports SET reporter_id = NULL WHERE reporter_id = ?', [userId]);
  await conn.query('UPDATE reports SET reported_id = NULL WHERE reported_id = ?', [userId]);

  const [rooms] = await conn.query('SELECT id FROM rooms WHERE host_id = ?', [userId]);
  for (const { id } of rooms) {
    const [[other]] = await conn.query(
      `SELECT user_id FROM (
         SELECT user_id, started_at AS t FROM games WHERE room_id = ?
         UNION ALL SELECT user_id, joined_at AS t FROM room_players WHERE room_id = ?
       ) p ORDER BY t LIMIT 1`,
      [id, id],
    );
    if (other) {
      await conn.query('UPDATE rooms SET host_id = ? WHERE id = ?', [other.user_id, id]);
    } else {
      for (const table of ['room_words', 'room_messages', 'liar_votes', 'liar_state', 'room_players', 'tornado_overtime']) {
        await conn.query(`DELETE FROM ${table} WHERE room_id = ?`, [id]);
      }
      await conn.query('DELETE FROM rooms WHERE id = ?', [id]);
    }
  }

  await conn.query('DELETE FROM users WHERE id = ?', [userId]);
}
