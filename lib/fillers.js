// "Oyuncu bul": filled-in opponents when a lobby is still short of players after MATCH_FILL_SECONDS
// (never in Yalancıyı bul). They are accounts flagged users.is_bot (no login, never on a leaderboard)
// that join the lobby like anyone else; when the game starts, each gets a plan (filler-rules.js)
// that fillers.js applies step by step whenever the room is looked at, so its progress and points
// appear over time like a real player's.

import bcrypt from 'bcryptjs';
import { randomBytes, randomInt } from 'node:crypto';
import { query, withTransaction, isDuplicateError } from './db.js';
import { langOf } from './lang.js';
import { letterCount } from './turkish.js';
import { isOffensiveUsername } from './profanity.js';
import { minPlayersFor } from './match-rules.js';
import { MATCH_FILL_SECONDS, MATCH_WORD_ENTRY_SECONDS, TORNADO_ROUNDS, WORDCALC_SERIAL_ROUNDS, authorPoints } from './scoring.js';
import { loadModeRound } from './wordgames.js';
import { ruleFactor } from './tornado-rules.js';
import { fillerName, foundWordsPlan, randomSkill, wordcalcPlan, wordsPlan } from './filler-rules.js';

const POOL_TARGET = 40; // accounts per language kept for reuse
const NO_FILL_MODES = ['liar'];

/** Is this lobby due a filled-in opponent? (short of players for 50+ seconds, not Yalancıyı bul) */
export function needsFiller(room, count, now = new Date()) {
  if (NO_FILL_MODES.includes(room.mode) || room.phase !== 'lobby' || !room.matchmaking) return false;
  if (count < 1 || count >= minPlayersFor(room.mode)) return false;
  return now - new Date(room.created_at) >= MATCH_FILL_SECONDS * 1000;
}

/** An account to fill in with: a free one of the pool, or a new one. */
async function pickFillerUser(lang) {
  const free = await query(
    `SELECT u.id FROM users u
      WHERE u.is_bot = 1
        AND NOT EXISTS (SELECT 1 FROM room_players rp JOIN rooms r ON r.id = rp.room_id
                         WHERE rp.user_id = u.id AND r.status = 'open' AND r.ends_at > ?)
        AND u.email LIKE ?
      ORDER BY RAND() LIMIT 1`,
    [new Date(), `%.${langOf(lang)}@players.invalid`],
  );
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM users WHERE is_bot = 1 AND email LIKE ?', [`%.${langOf(lang)}@players.invalid`]);
  if (free[0] && (Number(n) >= POOL_TARGET || randomInt(3) > 0)) return free[0].id;
  for (let attempt = 0; attempt < 8; attempt++) {
    const username = fillerName(langOf(lang));
    if (isOffensiveUsername(username)) continue;
    try {
      const hash = await bcrypt.hash(randomBytes(24).toString('hex'), 8);
      const res = await query(
        'INSERT INTO users (email, username, password_hash, created_at, is_bot) VALUES (?, ?, ?, ?, 1)',
        [`p${randomBytes(6).toString('hex')}.${langOf(lang)}@players.invalid`, username, hash, new Date(Date.now() - randomInt(30, 400) * 86400000)],
      );
      return res.insertId;
    } catch (err) {
      if (!isDuplicateError(err)) throw err; // name taken: try another
    }
  }
  return free[0]?.id ?? null;
}

/** Fill a lobby that has waited long enough. `join(roomId, userId)` puts the account in it. */
export async function fillLobby(room, count, join) {
  if (!needsFiller(room, count)) return false;
  const userId = await pickFillerUser(room.lang);
  if (!userId) return false;
  return join(room.id, userId);
}

/** Keep filled-in opponents in a lobby while a real player is still waiting there. */
export async function refreshFillers(conn, roomId, now, staleBefore) {
  const [[{ humans }]] = await conn.query(
    `SELECT COUNT(*) AS humans FROM room_players rp JOIN users u ON u.id = rp.user_id
      WHERE rp.room_id = ? AND u.is_bot = 0 AND rp.last_seen >= ?`,
    [roomId, staleBefore],
  );
  if (Number(humans) === 0) return;
  await conn.query(
    'UPDATE room_players rp JOIN users u ON u.id = rp.user_id SET rp.last_seen = ? WHERE rp.room_id = ? AND u.is_bot = 1',
    [now, roomId],
  );
}

/** Rakibine sor: filled-in opponents write their word during word entry, after a human-like pause. */
export async function fillerWords(room) {
  if (room.phase !== 'submit' || !room.deadline_at) return false;
  const start = new Date(room.deadline_at).getTime() - MATCH_WORD_ENTRY_SECONDS * 1000;
  const rows = await query(
    `SELECT rp.user_id FROM room_players rp JOIN users u ON u.id = rp.user_id
      WHERE rp.room_id = ? AND u.is_bot = 1 AND rp.word IS NULL`,
    [room.id],
  );
  let wrote = false;
  for (const r of rows) {
    const pause = 18 + (r.user_id % 37); // 18-54 seconds, different per account
    if (Date.now() < start + pause * 1000) continue;
    const [w] = await query('SELECT word FROM words WHERE lang = ? AND active = 1 AND word_length = ? ORDER BY RAND() LIMIT 1', [
      langOf(room.lang),
      room.word_length,
    ]);
    if (!w) continue;
    await query('UPDATE room_players SET word = ?, submitted_at = ? WHERE room_id = ? AND user_id = ? AND word IS NULL', [
      w.word,
      new Date(),
      room.id,
      r.user_id,
    ]);
    wrote = true;
  }
  return wrote;
}

/** When a match's games exist: a plan for every filled-in opponent's game that has none yet. */
export async function planFillers(roomId) {
  const games = await query(
    `SELECT g.* FROM games g JOIN users u ON u.id = g.user_id
      LEFT JOIN filler_plans f ON f.game_id = g.id
      WHERE g.room_id = ? AND u.is_bot = 1 AND f.game_id IS NULL`,
    [roomId],
  );
  for (const g of games) {
    const skill = randomSkill();
    let events;
    if (['classic', 'meaning', 'idiom', 'proverb', 'opponent'].includes(g.mode)) {
      const words = await query(
        `SELECT w.word, gw.author_id FROM game_words gw JOIN words w ON w.id = gw.word_id WHERE gw.game_id = ? ORDER BY gw.position`,
        [g.id],
      );
      events = wordsPlan({
        mode: g.mode,
        type: g.type,
        words: words.map((w) => ({ length: letterCount(w.word), authorId: w.author_id })),
        skill,
      });
    } else if (g.mode === 'wordcalc') {
      events = wordcalcPlan({ rounds: g.type === 'serial' ? WORDCALC_SERIAL_ROUNDS : 1, skill });
    } else if (g.mode === 'tornado') {
      const data = g.round_id ? (await loadModeRound(g.round_id).catch(() => null))?.data : null;
      const main = data?.rules.slice(0, TORNADO_ROUNDS);
      const factors = main?.map(ruleFactor);
      const lengths = main?.map((r) => r.parts.find((p) => p.k === 'len')?.n ?? null);
      events = foundWordsPlan({ mode: g.mode, skill, factors, lengths });
    } else {
      events = foundWordsPlan({ mode: g.mode, skill });
    }
    await query('INSERT IGNORE INTO filler_plans (game_id, plan, step) VALUES (?, ?, 0)', [g.id, JSON.stringify({ events })]);
  }
}

/** Apply every due step of the room's filled-in opponents' plans. */
export async function applyFillers(roomId) {
  const plans = await query(
    `SELECT f.game_id, f.plan, f.step, g.started_at, g.status, g.room_id FROM filler_plans f JOIN games g ON g.id = f.game_id
      WHERE g.room_id = ?`,
    [roomId],
  );
  const now = Date.now();
  for (const p of plans) {
    const { events } = JSON.parse(p.plan);
    if (p.step >= events.length || p.status !== 'playing') continue;
    const start = new Date(p.started_at).getTime();
    const due = events.slice(p.step).filter((e) => start + e.at * 1000 <= now);
    if (!due.length) continue;
    const awards = [];
    await withTransaction(async (conn) => {
      const [[f]] = await conn.query('SELECT step FROM filler_plans WHERE game_id = ? FOR UPDATE', [p.game_id]);
      if (f.step !== p.step) return; // another request applied them
      for (const e of due) {
        const at = new Date(start + e.at * 1000);
        if (e.answer) {
          await conn.query(
            `INSERT IGNORE INTO wordcalc_answers (game_id, round_no, stage, word_len, distance, ops, points, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [p.game_id, e.answer.round_no, e.answer.stage, e.answer.word_len ?? 0, e.answer.distance ?? null, e.answer.ops ?? 0, e.answer.points, at],
          );
        }
        const set = { ...e.set };
        if (set.stage_started_at) set.stage_started_at = at;
        if (set.status === 'finished') set.finished_at = at;
        const cols = Object.keys(set);
        await conn.query(`UPDATE games SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND status = 'playing'`, [
          ...cols.map((c) => set[c]),
          p.game_id,
        ]);
        if (e.missAuthor) awards.push(e.missAuthor);
      }
      await conn.query('UPDATE filler_plans SET step = ? WHERE game_id = ?', [p.step + due.length, p.game_id]);
    });
    // Rakibine sor: a word the filled-in opponent missed scores for its author.
    for (const a of awards) {
      await query('UPDATE games SET score = score + ? WHERE room_id = ? AND user_id = ?', [authorPoints(a.length), p.room_id, a.authorId]);
    }
  }
}
