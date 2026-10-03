// Lobby matches: players who pick "Find players" choose a mode and are put in a waiting room with
// others of the same language; the lobby's word length and single/serial were picked at random
// when it opened. Always within the same language (findMatch in rooms.js, pickFallback):
//   from the start  the chosen mode's lobbies first; if nobody waits there, a lobby of any other
//                   mode (Klasik, Yalancıyı bul, Kelime anlamı, Deyim, Atasözü, ...) where players
//                   wait; a player waiting alone also moves to another mode's lobby that has more
//                   players (or as many, opened earlier)
//   after 30 s      opponents are filled in (fillers.js; never in Yalancıyı bul); real players can
//                   still join until the game starts
// The player who moves joins the other lobby and plays its settings.
//
//   lobby → waiting; once the minimum is reached (2, or 3 for Yalancıyı bul) a 15-second
//           countdown runs and more players can join, up to 10 (at 10 it starts at once)
//   then  → classic / meaning / word builder: everyone's game starts at the same moment
//           Rakibine sor: word entry (90 seconds), then guessing
//           Yalancıyı bul: round 1
//
// Waiting players poll the room every few seconds; anyone who hasn't for MATCH_STALE_SECONDS
// (closed the tab, lost connection) is dropped from the lobby. As in the rest of the game, nothing
// runs in the background: the countdown is applied whenever someone loads the room.

import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { insertGame, modeOf } from './game.js';
import { startLiarLocked } from './liar.js';
import { insertLettersGame } from './letters.js';
import { insertModeGame } from './wordgames.js';
import { refreshFillers } from './fillers.js';
import { langOf } from './lang.js';
import { lobbiesWithoutBlocked } from './moderation.js';
import { matchTier, minPlayersFor, nextDeadline, pickFallback, pickLobby, shouldMove } from './match-rules.js';
import {
  MATCH_KEEPALIVE_MINUTES,
  MATCH_STALE_SECONDS,
  MATCH_WORD_ENTRY_SECONDS,
  MAX_ROOM_PLAYERS,
  OPPONENT_SETUP_MINUTES,
  ROOM_MINUTES,
  WORDCALC_SERIAL_ROUNDS,
} from './scoring.js';
import { bumpStat } from './stats.js';

const secondsLater = (date, s) => new Date(date.getTime() + s * 1000);
const staleBefore = (now) => secondsLater(now, -MATCH_STALE_SECONDS);
const sameTime = (a, b) => (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);

/** Drop waiting players who stopped polling, then recount and fix the countdown. Room row must be locked. */
async function recount(conn, room, now) {
  await refreshFillers(conn, room.id, now, staleBefore(now));
  await conn.query('DELETE FROM room_players WHERE room_id = ? AND (last_seen IS NULL OR last_seen < ?)', [
    room.id,
    staleBefore(now),
  ]);
  const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM room_players WHERE room_id = ?', [room.id]);
  const count = Number(n);
  const deadline = nextDeadline({ count, mode: modeOf(room.mode), current: room.deadline_at, now });
  if (!sameTime(deadline, room.deadline_at)) {
    await conn.query('UPDATE rooms SET deadline_at = ? WHERE id = ?', [deadline, room.id]);
  }
  return { count, deadline };
}

/**
 * Put a player in a waiting lobby. Returns false when it can't take them any more
 * (full, already started or closed), so the caller can try another lobby.
 */
export async function joinLobby(roomId, userId) {
  return withTransaction(async (conn) => {
    const now = new Date();
    const [[room]] = await conn.query('SELECT * FROM rooms WHERE id = ? FOR UPDATE', [roomId]);
    if (!room || !room.matchmaking || room.phase !== 'lobby' || room.status !== 'open' || new Date(room.ends_at) <= now) {
      return false;
    }
    const [[mine]] = await conn.query('SELECT 1 AS x FROM room_players WHERE room_id = ? AND user_id = ?', [roomId, userId]);
    if (mine) {
      await conn.query('UPDATE room_players SET last_seen = ? WHERE room_id = ? AND user_id = ?', [now, roomId, userId]);
      return true;
    }
    const before = await recount(conn, room, now);
    if (before.count >= MAX_ROOM_PLAYERS) return false;
    await conn.query('INSERT INTO room_players (room_id, user_id, joined_at, last_seen) VALUES (?, ?, ?, ?)', [
      roomId,
      userId,
      now,
      now,
    ]);
    await recount(conn, { ...room, deadline_at: before.deadline }, now);
    await keepAlive(conn, roomId, now);
    return true;
  });
}

function keepAlive(conn, roomId, now) {
  return conn.query(`UPDATE rooms SET ends_at = GREATEST(ends_at, ?) WHERE id = ? AND phase = 'lobby'`, [
    secondsLater(now, MATCH_KEEPALIVE_MINUTES * 60),
    roomId,
  ]);
}

/**
 * A lobby still below the minimum looks for a better one: first another lobby of the same mode and
 * language (players who searched at the same moment can each open one; word length and single/
 * serial never matter), then after 30 seconds any mode of its language. Returns the code moved to,
 * or null.
 */
export async function moveToBetterLobby(room, userId) {
  if (room.deadline_at) return null; // countdown running here: stay
  const lobbies = await openLobbies({ mode: room.mode, lang: room.lang });
  const mine = lobbies.find((l) => l.id === room.id);
  if (!mine) return null;
  let best = pickLobby(await lobbiesWithoutBlocked(userId, lobbies.filter((l) => l.id !== room.id)));
  if (!shouldMove(mine, best)) best = null;
  if (!best && matchTier(mine) > 0) {
    const others = await openLobbies({ lang: room.lang });
    best = pickFallback(mine, await lobbiesWithoutBlocked(userId, others.filter((l) => l.id !== room.id)));
  }
  if (!best) return null;
  if (!(await joinLobby(best.id, userId))) return null;
  await leaveLobby(room.id, userId).catch(() => {});
  return best.code;
}

/** A waiting player polled: they're still here, and the lobby stays open. Returns false if they aren't in it. */
export async function touchLobby(roomId, userId) {
  const now = new Date();
  const res = await query('UPDATE room_players SET last_seen = ? WHERE room_id = ? AND user_id = ?', [
    now,
    roomId,
    userId,
  ]);
  if (res.affectedRows > 0) {
    // Keep the lobby open; written only when less than a minute is left (not on every check).
    await query(`UPDATE rooms SET ends_at = ? WHERE id = ? AND phase = 'lobby' AND ends_at < ?`, [
      secondsLater(now, MATCH_KEEPALIVE_MINUTES * 60),
      roomId,
      secondsLater(now, 60),
    ]);
  }
  return res.affectedRows > 0;
}

/** Leave a waiting lobby (only before the game starts). */
export async function leaveLobby(roomId, userId) {
  await withTransaction(async (conn) => {
    const [[room]] = await conn.query('SELECT * FROM rooms WHERE id = ? FOR UPDATE', [roomId]);
    if (!room || room.phase !== 'lobby') throw new ApiError(409, 'Oyun başladı; artık ayrılamazsın.');
    await conn.query('DELETE FROM room_players WHERE room_id = ? AND user_id = ?', [roomId, userId]);
    await recount(conn, room, new Date());
  });
}

/**
 * Start the match if its countdown has run out (and enough players are still here).
 * Safe to call from many requests at once: the room row is locked and re-checked.
 */
export async function startMatchIfDue(roomId) {
  await withTransaction(async (conn) => {
    const now = new Date();
    const [[room]] = await conn.query('SELECT * FROM rooms WHERE id = ? FOR UPDATE', [roomId]);
    if (!room || !room.matchmaking || room.phase !== 'lobby' || room.status !== 'open') return;
    const { deadline } = await recount(conn, room, now);
    if (!deadline || deadline > now) return;

    // admin statistics: matches that started, and how many had filled-in opponents
    const [[lineup]] = await conn.query(
      'SELECT COUNT(*) AS n, COALESCE(SUM(u.is_bot), 0) AS bots FROM room_players rp JOIN users u ON u.id = rp.user_id WHERE rp.room_id = ?',
      [roomId],
    );
    await bumpStat('match_started', 1, conn);
    if (Number(lineup?.bots ?? 0) > 0) await bumpStat('match_with_bots', 1, conn);

    const mode = modeOf(room.mode);
    if (mode === 'liar') {
      await startLiarLocked(conn, room);
      await conn.query('UPDATE rooms SET deadline_at = NULL WHERE id = ?', [roomId]);
      return;
    }
    if (mode === 'opponent') {
      await conn.query(`UPDATE rooms SET phase = 'submit', deadline_at = ?, ends_at = ? WHERE id = ?`, [
        secondsLater(now, MATCH_WORD_ENTRY_SECONDS),
        secondsLater(now, OPPONENT_SETUP_MINUTES * 60),
        roomId,
      ]);
      return;
    }

    // Kelime Avı, Kelime Kasırgası, Bir kelime bir işlem: everyone plays the room's content, starting now.
    if (['grid', 'tornado', 'wordcalc'].includes(mode)) {
      const [players] = await conn.query('SELECT user_id FROM room_players WHERE room_id = ? ORDER BY joined_at', [roomId]);
      for (const p of players) {
        await insertModeGame(conn, {
          userId: p.user_id,
          mode,
          roundId: room.round_id,
          roomId,
          lang: langOf(room.lang),
          type: room.type,
          wordCount: mode === 'wordcalc' ? (room.type === 'serial' ? WORDCALC_SERIAL_ROUNDS : 1) : 0,
        });
      }
      await conn.query(`UPDATE rooms SET phase = 'play', deadline_at = NULL, ends_at = ? WHERE id = ?`, [
        secondsLater(now, ROOM_MINUTES[room.type === 'serial' ? 'serial' : 'single'] * 60),
        roomId,
      ]);
      return;
    }

    // Word builder: everyone plays the room's letters, starting now.
    if (mode === 'letters') {
      const [players] = await conn.query('SELECT user_id FROM room_players WHERE room_id = ? ORDER BY joined_at', [roomId]);
      for (const p of players) {
        await insertLettersGame(conn, { userId: p.user_id, roundId: room.round_id, roomId, lang: langOf(room.lang) });
      }
      await conn.query(`UPDATE rooms SET phase = 'play', deadline_at = NULL, ends_at = ? WHERE id = ?`, [
        secondsLater(now, ROOM_MINUTES.single * 60),
        roomId,
      ]);
      return;
    }

    // Classic / meaning / Deyim / Atasözü: everyone's game starts now, with the room's words
    // (phrase ids for Deyim / Atasözü; insertGame looks up their hidden words).
    const [words] = await conn.query('SELECT word_id, phrase_id FROM room_words WHERE room_id = ? ORDER BY position', [roomId]);
    const [players] = await conn.query('SELECT user_id FROM room_players WHERE room_id = ? ORDER BY joined_at', [roomId]);
    for (const p of players) {
      await insertGame(conn, {
        userId: p.user_id,
        roomId,
        length: room.word_length,
        type: room.type,
        mode,
        lang: langOf(room.lang),
        wordIds: words.map((w) => w.phrase_id ?? w.word_id),
      });
    }
    await conn.query(`UPDATE rooms SET phase = 'play', deadline_at = NULL, ends_at = ? WHERE id = ?`, [
      secondsLater(now, ROOM_MINUTES[room.type] * 60),
      roomId,
    ]);
  });
}

/** What the waiting screen shows. */
export async function lobbyView(room, userId) {
  const now = new Date();
  const rows = await query(
    `SELECT rp.user_id, u.username FROM room_players rp JOIN users u ON u.id = rp.user_id
      WHERE rp.room_id = ? AND rp.last_seen >= ? ORDER BY rp.joined_at`,
    [room.id, staleBefore(now)],
  );
  const min = minPlayersFor(modeOf(room.mode));
  return {
    players: rows.map((r) => ({ username: r.username, isMe: r.user_id === userId })),
    joined: rows.some((r) => r.user_id === userId),
    count: rows.length,
    min,
    max: MAX_ROOM_PLAYERS,
    // Someone left and fewer than the minimum are here: no countdown shown (it's cancelled when due).
    startsAt: rows.length >= min ? room.deadline_at : null,
    // Short of players for a while: 1 = every mode of the language is matched too.
    widened: rows.length < min ? matchTier({ createdAt: room.created_at }, now) : 0,
  };
}

/**
 * Lobbies of a language that are waiting for players, with their live player counts. `mode`,
 * `length`, `type`: null (or left out) = any (for the widened matching).
 */
export async function openLobbies({ lang, mode = null, length = null, type = null }) {
  const now = new Date();
  const where = [];
  const params = [staleBefore(now), now, lang];
  for (const [col, value] of [['r.mode', mode], ['r.word_length', length], ['r.type', type]]) {
    if (value === null || value === undefined) continue;
    where.push(`${col} = ?`);
    params.push(value);
  }
  const rows = await query(
    `SELECT r.id, r.code, r.created_at, r.mode, r.type, r.word_length, COUNT(rp.user_id) AS n
       FROM rooms r JOIN room_players rp ON rp.room_id = r.id AND rp.last_seen >= ?
      WHERE r.matchmaking = 1 AND r.phase = 'lobby' AND r.status = 'open' AND r.ends_at > ? AND r.lang = ?
        ${where.map((w) => `AND ${w}`).join(' ')}
      GROUP BY r.id, r.code, r.created_at, r.mode, r.type, r.word_length
      ORDER BY n DESC, r.created_at
      LIMIT 50`,
    params,
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    createdAt: r.created_at,
    mode: modeOf(r.mode),
    type: r.type,
    length: Number(r.word_length),
    count: Number(r.n),
  }));
}

/**
 * How many players are waiting right now in each lobby queue of a language, for the menu:
 * [{ mode, length, type, count }]. One small grouped query (only open lobbies are read).
 */
export async function waitingCounts(lang) {
  const now = new Date();
  const rows = await query(
    `SELECT r.mode, r.word_length, r.type, COUNT(*) AS n
       FROM rooms r JOIN room_players rp ON rp.room_id = r.id AND rp.last_seen >= ?
      WHERE r.matchmaking = 1 AND r.phase = 'lobby' AND r.status = 'open' AND r.ends_at > ? AND r.lang = ?
      GROUP BY r.mode, r.word_length, r.type`,
    [staleBefore(now), now, langOf(lang)],
  );
  return rows.map((r) => ({ mode: modeOf(r.mode), length: Number(r.word_length), type: r.type, count: Number(r.n) }));
}

/** The lobbies this player is waiting in right now. */
export function myLobbies(userId) {
  return query(
    `SELECT r.id, r.code, r.mode, r.lang, r.word_length, r.type, r.ends_at
       FROM room_players rp JOIN rooms r ON r.id = rp.room_id
      WHERE rp.user_id = ? AND r.matchmaking = 1 AND r.phase = 'lobby' AND r.status = 'open'`,
    [userId],
  );
}
