// Yalancıyı bul modu (multiplayer only).
//
//   lobby → players join through the invite link; the host starts (3+ players)
//   round → everyone except the liar sees the secret word (2 liars when more than 6 players start;
//           they know each other); 2 minutes to talk in the chat
//   vote  → 60 seconds (ends early when everyone still in has voted); most votes is out,
//           a tie or no votes means nobody is out
//   → every liar out: crew wins · as many liars as others left (1-1, 2-2): liars win · otherwise next round
//   over  → points are written as finished games (mode 'liar') for the separate leaderboard
//
// There is no background timer, so the game moves forward whenever anyone
// loads the room, votes or chats: advanceLiar() applies every step that is due.

import { randomInt } from 'node:crypto';
import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { LENGTHS, letterCount } from './turkish.js';
import { displayFor, langOf } from './lang.js';
import { censorText } from './profanity.js';
import {
  LIAR_GAME_MINUTES,
  LIAR_MIN_PLAYERS,
  LIAR_ROUND_SECONDS,
  LIAR_VOTE_SECONDS,
  liarPoints,
} from './scoring.js';
import { liarCountFor, tallyVotes, winnerAfter } from './liar-rules.js';
import { hiddenAuthors } from './moderation.js';

const MAX_MESSAGE = 200;
const CHAT_HISTORY = 80;

const later = (date, seconds) => new Date(date.getTime() + seconds * 1000);

/** Host starts the game: pick the secret word and the imposter, begin round 1. */
export async function startLiar(roomId) {
  await withTransaction(async (conn) => {
    const [[room]] = await conn.query('SELECT * FROM rooms WHERE id = ? FOR UPDATE', [roomId]);
    await startLiarLocked(conn, room);
  });
}

/** Same, inside a transaction that already locked the room row (lobby matches use this). */
export async function startLiarLocked(conn, room) {
  if (room.phase !== 'lobby') throw new ApiError(409, 'Oyun zaten başladı.');
  const roomId = room.id;
  const lang = langOf(room.lang);
  const [players] = await conn.query('SELECT user_id FROM room_players WHERE room_id = ?', [roomId]);
  if (players.length < LIAR_MIN_PLAYERS) {
    throw new ApiError(409, `Başlamak için en az ${LIAR_MIN_PLAYERS} oyuncu gerekli.`);
  }
  // A random common word from the classic pool of the room's language: first a random length
  // (5, 6, 7 or 8, each equally likely), then a random word of that length.
  const length = LENGTHS[randomInt(LENGTHS.length)];
  let [[word]] = await conn.query(
    'SELECT id FROM words WHERE lang = ? AND active = 1 AND word_length = ? ORDER BY RAND() LIMIT 1',
    [lang, length],
  );
  if (!word) {
    // That length isn't loaded yet (e.g. before the 8-letter list): any classic word.
    [[word]] = await conn.query(
      `SELECT id FROM words WHERE lang = ? AND active = 1 AND word_length BETWEEN ${LENGTHS[0]} AND ${LENGTHS.at(-1)}
        ORDER BY RAND() LIMIT 1`,
      [lang],
    );
  }
  if (!word) throw new ApiError(500, 'Kelime listesi yüklenmemiş.');

  // One liar, or two when more than 6 players start.
  const pool = players.map((p) => p.user_id);
  const liars = [];
  for (let i = 0; i < liarCountFor(players.length); i++) liars.push(pool.splice(randomInt(pool.length), 1)[0]);
  const now = new Date();
  await conn.query(
    `INSERT INTO liar_state (room_id, word_id, imposter_id, imposter2_id, player_count, round_no, phase_ends_at, started_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    [roomId, word.id, liars[0], liars[1] ?? null, players.length, later(now, LIAR_ROUND_SECONDS), now],
  );
  await conn.query(`UPDATE rooms SET phase = 'round', ends_at = ? WHERE id = ?`, [
    later(now, LIAR_GAME_MINUTES * 60),
    roomId,
  ]);
}

/** Apply every phase change that is due (round → vote → result → next round or game over). */
export async function advanceLiar(roomId) {
  for (let i = 0; i < 20; i++) {
    if (!(await step(roomId))) return;
  }
}

async function step(roomId) {
  return withTransaction(async (conn) => {
    // Lock the game state first, then read the phase, so two requests can't both advance it.
    const [[state]] = await conn.query('SELECT * FROM liar_state WHERE room_id = ? FOR UPDATE', [roomId]);
    if (!state || state.winner) return false;
    const [[room]] = await conn.query('SELECT phase FROM rooms WHERE id = ?', [roomId]);
    const now = new Date();

    if (room.phase === 'round') {
      if (now < new Date(state.phase_ends_at)) return false;
      await conn.query('UPDATE liar_state SET phase_ends_at = ? WHERE room_id = ?', [
        later(now, LIAR_VOTE_SECONDS),
        roomId,
      ]);
      await conn.query(`UPDATE rooms SET phase = 'vote' WHERE id = ?`, [roomId]);
      return true;
    }
    if (room.phase !== 'vote') return false;

    const [aliveRows] = await conn.query(
      'SELECT user_id FROM room_players WHERE room_id = ? AND eliminated = 0',
      [roomId],
    );
    const alive = aliveRows.map((r) => r.user_id);
    const [votes] = await conn.query(
      'SELECT voter_id, target_id FROM liar_votes WHERE room_id = ? AND round_no = ?',
      [roomId, state.round_no],
    );
    const everyoneVoted = alive.every((id) => votes.some((v) => v.voter_id === id));
    if (now < new Date(state.phase_ends_at) && !everyoneVoted) return false;

    const tally = tallyVotes(votes, alive);
    if (tally.out !== null) {
      await conn.query('UPDATE room_players SET eliminated = 1 WHERE room_id = ? AND user_id = ?', [
        roomId,
        tally.out,
      ]);
    }
    const imposterIds = imposterIdsOf(state);
    const stillIn = alive.filter((id) => id !== tally.out);
    const winner = winnerAfter({ imposterIds, alive: stillIn });
    const event = JSON.stringify({
      round: state.round_no,
      out: tally.out,
      outWasImposter: tally.out !== null && imposterIds.includes(tally.out),
      liarsLeft: stillIn.filter((id) => imposterIds.includes(id)).length,
      tie: tally.tie,
      noVotes: tally.noVotes,
      counts: tally.counts,
    });

    if (!winner) {
      await conn.query(
        'UPDATE liar_state SET round_no = round_no + 1, phase_ends_at = ?, last_event = ? WHERE room_id = ?',
        [later(now, LIAR_ROUND_SECONDS), event, roomId],
      );
      await conn.query(`UPDATE rooms SET phase = 'round' WHERE id = ?`, [roomId]);
      return true;
    }

    // Game over: record everyone's result as a finished game for the Yalancıyı bul leaderboard.
    await conn.query('UPDATE liar_state SET winner = ?, last_event = ? WHERE room_id = ?', [winner, event, roomId]);
    await conn.query(`UPDATE rooms SET phase = 'over', ends_at = ? WHERE id = ?`, [now, roomId]);
    const [[w]] = await conn.query('SELECT word FROM words WHERE id = ?', [state.word_id]);
    const [players] = await conn.query('SELECT user_id FROM room_players WHERE room_id = ?', [roomId]);
    const [[room2]] = await conn.query('SELECT type, lang FROM rooms WHERE id = ?', [roomId]);
    const rows = players.map(({ user_id }) => {
      const isImposter = imposterIds.includes(user_id);
      const score = liarPoints({ winner, isImposter, playerCount: state.player_count, imposterCount: imposterIds.length });
      const won = (winner === 'imposter') === isImposter;
      return [user_id, roomId, letterCount(w.word), room2.type, 'liar', langOf(room2.lang), 'finished', 1, 1, won ? 1 : 0, score, state.started_at, now];
    });
    await conn.query(
      `INSERT IGNORE INTO games (user_id, room_id, word_length, type, mode, lang, status, word_count,
         current_position, words_correct, score, started_at, finished_at) VALUES ?`,
      [rows],
    );
    return true;
  });
}

/** The liar(s) of a game: one, or two when more than 6 players started. */
export function imposterIdsOf(state) {
  return [state.imposter_id, state.imposter2_id].filter((id) => id !== null && id !== undefined);
}

async function findRoomPlayer(roomId, userId) {
  const [me] = await query('SELECT user_id, eliminated FROM room_players WHERE room_id = ? AND user_id = ?', [
    roomId,
    userId,
  ]);
  return me ?? null;
}

/** Vote for a player (by username) during the voting phase. A vote can be changed until it ends. */
export async function castVote(room, userId, targetUsername) {
  await advanceLiar(room.id);
  const [{ phase }] = await query('SELECT phase FROM rooms WHERE id = ?', [room.id]);
  if (phase !== 'vote') throw new ApiError(409, 'Şu anda oylama yok.');
  const me = await findRoomPlayer(room.id, userId);
  if (!me) throw new ApiError(403, 'Bu oyunda değilsin.');
  if (me.eliminated) throw new ApiError(403, 'Oyundan çıktın; oy veremezsin.');

  const [target] = await query(
    `SELECT rp.user_id, rp.eliminated FROM room_players rp JOIN users u ON u.id = rp.user_id
      WHERE rp.room_id = ? AND u.username = ?`,
    [room.id, String(targetUsername ?? '')],
  );
  if (!target || target.eliminated) throw new ApiError(400, 'Bu oyuncuya oy veremezsin.');
  if (target.user_id === userId) throw new ApiError(400, 'Kendine oy veremezsin.');

  const [state] = await query('SELECT round_no FROM liar_state WHERE room_id = ?', [room.id]);
  await query(
    `INSERT INTO liar_votes (room_id, round_no, voter_id, target_id, created_at) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE target_id = VALUES(target_id), created_at = VALUES(created_at)`,
    [room.id, state.round_no, userId, target.user_id, new Date()],
  );
  await advanceLiar(room.id); // ends the vote right away if this was the last one
}

/**
 * Post a chat message. Anyone who joined the room can chat; a player who was voted out can't
 * until the game is over (then everyone can talk again).
 */
export async function sendMessage(room, userId, text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE);
  if (!clean) throw new ApiError(400, 'Boş mesaj gönderilemez.');
  // Swear words and slurs become asterisks before the message is stored (lib/profanity.js).
  const body = censorText(clean, langOf(room.lang));
  const me = await findRoomPlayer(room.id, userId);
  if (!me) throw new ApiError(403, 'Sohbete yazmak için oyuna katıl.');
  if (me.eliminated) {
    const [state] = await query('SELECT winner FROM liar_state WHERE room_id = ?', [room.id]);
    if (state && !state.winner) throw new ApiError(403, 'Oyundan çıktın; oyun bitene kadar sohbete yazamazsın.');
  }
  await query('INSERT INTO room_messages (room_id, user_id, body, created_at) VALUES (?, ?, ?, ?)', [
    room.id,
    userId,
    body,
    new Date(),
  ]);
}

/**
 * What one player sees. The secret word is hidden from the liars until the game ends, and nobody
 * learns who the liars are until then (except the liars themselves, who know each other).
 */
export async function liarView(room, userId) {
  // Votes and messages move the game on themselves; a view only needs to when a timer ran out.
  // (A cheap read first, so most views don't lock anything.)
  const [due] = await query('SELECT winner, phase_ends_at FROM liar_state WHERE room_id = ?', [room.id]);
  if (due && !due.winner && Date.now() >= new Date(due.phase_ends_at).getTime()) await advanceLiar(room.id);
  const [{ phase }] = await query('SELECT phase FROM rooms WHERE id = ?', [room.id]);
  const [state] = await query(
    'SELECT s.*, w.word FROM liar_state s JOIN words w ON w.id = s.word_id WHERE s.room_id = ?',
    [room.id],
  );
  const players = await query(
    `SELECT rp.user_id, u.username, rp.eliminated FROM room_players rp JOIN users u ON u.id = rp.user_id
      WHERE rp.room_id = ? ORDER BY rp.joined_at`,
    [room.id],
  );
  const votes = state
    ? await query('SELECT voter_id, target_id FROM liar_votes WHERE room_id = ? AND round_no = ?', [
        room.id,
        state.round_no,
      ])
    : [];
  const messages = await query(
    `SELECT m.id, u.username, m.user_id, m.body, m.created_at
       FROM room_messages m JOIN users u ON u.id = m.user_id
      WHERE m.room_id = ? ORDER BY m.id DESC LIMIT ?`,
    [room.id, CHAT_HISTORY],
  );

  const nameOf = new Map(players.map((p) => [p.user_id, p.username]));
  // Messages of players this viewer blocked (and of banned players) are not shown.
  const hidden = await hiddenAuthors(userId);
  const lang = langOf(room.lang);
  const me = players.find((p) => p.user_id === userId);
  const over = phase === 'over';
  const imposterIds = state ? imposterIdsOf(state) : [];
  const isImposter = Boolean(state && me && imposterIds.includes(userId));
  const myVote = votes.find((v) => v.voter_id === userId);

  let lastEvent = null;
  if (state?.last_event) {
    const e = JSON.parse(state.last_event);
    lastEvent = {
      round: e.round,
      out: e.out !== null ? nameOf.get(e.out) ?? 'silinmiş oyuncu' : null,
      outWasImposter: e.outWasImposter,
      liarsLeft: e.liarsLeft ?? null,
      tie: e.tie,
      noVotes: e.noVotes,
      counts: e.counts.map((c) => ({ username: nameOf.get(c.userId) ?? '?', votes: c.votes })),
    };
  }

  return {
    phase,
    round: state?.round_no ?? 0,
    phaseEndsAt: state && !over ? state.phase_ends_at : null,
    minPlayers: LIAR_MIN_PLAYERS,
    liarCount: state ? imposterIds.length : liarCountFor(players.length),
    joined: Boolean(me),
    me: me
      ? {
          alive: !me.eliminated,
          role: state ? (isImposter ? 'imposter' : 'crew') : null,
          // With two liars, each one knows the other.
          partner: isImposter ? imposterIds.filter((id) => id !== userId).map((id) => nameOf.get(id) ?? '?')[0] ?? null : null,
          // The word: crew always, the imposter only once the game is over.
          word: state && (!isImposter || over) ? displayFor(lang, state.word) : null,
        }
      : null,
    participants: players.map((p) => ({
      username: p.username,
      isMe: p.user_id === userId,
      isHost: p.user_id === room.host_id,
      alive: !p.eliminated,
      voted: votes.some((v) => v.voter_id === p.user_id),
    })),
    myVote: myVote ? nameOf.get(myVote.target_id) ?? null : null,
    lastEvent,
    result: over
      ? {
          winner: state.winner,
          imposter: imposterIds.map((id) => nameOf.get(id) ?? '—').join(', '),
          imposters: imposterIds.map((id) => nameOf.get(id) ?? '—'),
          word: displayFor(lang, state.word),
          myPoints: me
            ? liarPoints({ winner: state.winner, isImposter, playerCount: state.player_count, imposterCount: imposterIds.length })
            : 0,
          playerCount: state.player_count,
        }
      : null,
    messages: messages
      .reverse()
      .filter((m) => !hidden.has(m.user_id))
      .map((m) => ({
      id: m.id,
      username: m.username,
      isMe: m.user_id === userId,
      body: m.body,
      at: m.created_at,
    })),
  };
}
