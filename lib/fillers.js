// "Oyuncu bul": filled-in opponents when a lobby is still short of players after MATCH_FILL_SECONDS
// (never in Yalancıyı bul). They are accounts flagged users.is_bot (no login, never on a leaderboard)
// that join the lobby like anyone else — one, and sometimes one or two more a little later. Real
// players come first: with two real players in a lobby nobody is filled in. In the game, whenever
// the room is looked at, each one takes the steps that are due (applyFillers), paced and sized on
// the real players in the room (filler-rules.js), so its progress and points appear over time like a
// real player's.

import bcrypt from 'bcryptjs';
import { randomBytes, randomInt } from 'node:crypto';
import { query, withTransaction, isDuplicateError } from './db.js';
import { langOf } from './lang.js';
import { letterCount } from './turkish.js';
import { isOffensiveUsername } from './profanity.js';
import { MATCH_WORD_ENTRY_SECONDS, TORNADO_ROUND_SECONDS, TORNADO_ROUNDS, WORDCALC_SERIAL_ROUNDS, authorPoints, lettersPoints } from './scoring.js';
import { loadModeRound } from './wordgames.js';
import { ruleFactor } from './tornado-rules.js';
import { stageOf } from './wordcalc-rules.js';
import {
  fillerName,
  fillerProfile,
  nameBase,
  needsFiller,
  foundStep,
  humanWordStats,
  seriesBonus,
  timedSeconds,
  wordStep,
  wordcalcStep,
} from './filler-rules.js';

export { needsFiller };

const POOL_TARGET = 2000; // accounts per language: below this, new ones are made more often (names rarely come round again)

/**
 * An account to fill `room` with, in the room's language (the language the player chose): a free one
 * of the pool, or a new one. Never one with the same first name as someone already in the lobby.
 * While the pool is small, new accounts are made more often, so names don't come round again soon.
 */
async function pickFillerUser(room) {
  const lang = langOf(room.lang);
  const inLobby = await query(
    'SELECT u.username FROM room_players rp JOIN users u ON u.id = rp.user_id WHERE rp.room_id = ?',
    [room.id],
  );
  const avoid = inLobby.map((u) => nameBase(u.username));
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM users WHERE is_bot = 1 AND email LIKE ?', [`%.${lang}@players.invalid`]);
  const reuse = Math.random() < Math.min(0.85, Number(n) / POOL_TARGET);
  if (reuse) {
    const free = await query(
      `SELECT u.id, u.username FROM users u
        WHERE u.is_bot = 1 AND u.email LIKE ?
          AND NOT EXISTS (SELECT 1 FROM room_players rp JOIN rooms r ON r.id = rp.room_id
                           WHERE rp.user_id = u.id AND r.status = 'open' AND r.ends_at > ?)
        ORDER BY RAND() LIMIT 20`,
      [`%.${lang}@players.invalid`, new Date()],
    );
    const pick = free.find((u) => !avoid.includes(nameBase(u.username)));
    if (pick) return pick.id;
  }
  for (let attempt = 0; attempt < 10; attempt++) {
    const username = fillerName(lang, Math.random, avoid);
    if (isOffensiveUsername(username) || avoid.includes(nameBase(username))) continue;
    try {
      const hash = await bcrypt.hash(randomBytes(24).toString('hex'), 8);
      const res = await query(
        'INSERT INTO users (email, username, password_hash, created_at, is_bot) VALUES (?, ?, ?, ?, 1)',
        [`p${randomBytes(6).toString('hex')}.${lang}@players.invalid`, username, hash, new Date(Date.now() - randomInt(30, 400) * 86400000)],
      );
      return res.insertId;
    } catch (err) {
      if (!isDuplicateError(err)) throw err; // name taken: try another
    }
  }
  return null;
}

/** Fill a lobby that has waited long enough. `join(roomId, userId)` puts the account in it. */
export async function fillLobby(room, join) {
  const [c] = await query(
    `SELECT COUNT(*) AS total, SUM(u.is_bot = 0) AS humans, SUM(u.is_bot = 1) AS bots,
            MAX(CASE WHEN u.is_bot = 1 THEN rp.joined_at END) AS lastBotAt
       FROM room_players rp JOIN users u ON u.id = rp.user_id WHERE rp.room_id = ?`,
    [room.id],
  );
  const counts = { total: Number(c?.total ?? 0), humans: Number(c?.humans ?? 0), bots: Number(c?.bots ?? 0), lastBotAt: c?.lastBotAt ?? null };
  if (!needsFiller(room, counts)) return false;
  const userId = await pickFillerUser(room);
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

/** When a match's games exist: a profile for every filled-in opponent's game that has none yet. */
export async function planFillers(roomId) {
  const games = await query(
    `SELECT g.id FROM games g JOIN users u ON u.id = g.user_id
      LEFT JOIN filler_plans f ON f.game_id = g.id
      WHERE g.room_id = ? AND u.is_bot = 1 AND f.game_id IS NULL`,
    [roomId],
  );
  for (const g of games) {
    await query('INSERT IGNORE INTO filler_plans (game_id, plan, step) VALUES (?, ?, 0)', [
      g.id,
      JSON.stringify({ v: 2, ...fillerProfile(), at: 0 }),
    ]);
  }
}

const WORD_MODES = ['classic', 'meaning', 'idiom', 'proverb', 'opponent'];
const TIMED_MODES = ['letters', 'grid', 'tornado'];
const secs = (from, to) => Math.max(0, (new Date(to).getTime() - new Date(from).getTime()) / 1000);

/** Take every due step of the room's filled-in opponents (see filler-rules.js). */
export async function applyFillers(roomId) {
  const bots = await query(
    `SELECT f.game_id FROM filler_plans f JOIN games g ON g.id = f.game_id WHERE g.room_id = ? AND g.status = 'playing'`,
    [roomId],
  );
  if (!bots.length) return;
  const now = new Date();
  const games = await query(
    `SELECT g.id, g.user_id, g.mode, g.type, g.status, g.score, g.words_correct, g.word_count, g.current_position,
            g.started_at, g.finished_at, u.is_bot
       FROM games g JOIN users u ON u.id = g.user_id WHERE g.room_id = ?`,
    [roomId],
  );
  const humans = games.filter((g) => !Number(g.is_bot));
  for (const { game_id: gameId } of bots) {
    const awards = [];
    await withTransaction(async (conn) => {
      const [[f]] = await conn.query('SELECT plan, step FROM filler_plans WHERE game_id = ? FOR UPDATE', [gameId]);
      const [[g]] = await conn.query('SELECT * FROM games WHERE id = ?', [gameId]);
      if (!f || !g || g.status !== 'playing') return;
      const plan = JSON.parse(f.plan);
      if (plan.v !== 2 || plan.done) return;
      // when the real players last moved on (to tell an idle player from one who is thinking)
      const tNow = (now.getTime() - new Date(g.started_at).getTime()) / 1000;
      const key = humans.reduce((t, h) => t + (WORD_MODES.includes(g.mode) ? h.current_position : h.word_count), 0);
      let changed = false;
      if (plan.hk !== key) {
        plan.hk = key;
        plan.ht = tNow;
        changed = true;
      }
      const activity = { idleFor: tNow - (plan.ht ?? 0), lastProgress: key > 0 ? plan.ht : null };
      let stepped = false;
      if (WORD_MODES.includes(g.mode)) stepped = await wordSteps(conn, g, plan, humans, now, awards, activity);
      else if (TIMED_MODES.includes(g.mode)) stepped = await timedSteps(conn, g, plan, humans, now, activity);
      else if (g.mode === 'wordcalc') stepped = await wordcalcSteps(conn, g, plan, humans, now);
      if (changed || stepped) await conn.query('UPDATE filler_plans SET plan = ?, step = step + 1 WHERE game_id = ?', [JSON.stringify(plan), gameId]);
    });
    // Rakibine sor: a word the filled-in opponent missed scores for its author.
    for (const a of awards) {
      await query('UPDATE games SET score = score + ? WHERE room_id = ? AND user_id = ?', [authorPoints(a.length), roomId, a.authorId]);
    }
  }
}

/** Klasik, Kelime anlamı, Deyim, Atasözü, Rakibine sor: word after word, at the real players' pace. */
async function wordSteps(conn, g, plan, humans, now, awards, activity) {
  const [words] = await conn.query(
    'SELECT w.word, gw.author_id FROM game_words gw JOIN words w ON w.id = gw.word_id WHERE gw.game_id = ? ORDER BY gw.position',
    [g.id],
  );
  const lengths = words.map((w) => letterCount(w.word));
  const start = new Date(g.started_at).getTime();
  const human = humans.map((h) => ({
    position: h.current_position,
    correct: h.words_correct,
    score: h.score,
    elapsed: secs(h.started_at, h.finished_at ?? now),
    finished: h.status !== 'playing',
  }));
  let pos = g.current_position;
  let correct = g.words_correct;
  let add = 0;
  let changed = false;
  while (pos < lengths.length) {
    const step = wordStep({
      mode: g.mode,
      i: pos,
      length: lengths[pos],
      profile: plan,
      stats: humanWordStats(g.mode, human, activity),
      bot: { score: g.score + add },
    });
    const due = plan.at + step.seconds;
    if (start + due * 1000 > now.getTime()) break;
    plan.at = due;
    add += step.points;
    if (step.solved) correct += 1;
    else if (g.mode === 'opponent' && words[pos].author_id) awards.push({ authorId: words[pos].author_id, length: lengths[pos] });
    pos += 1;
    changed = true;
  }
  if (!changed) return false;
  let finished = null;
  let bonus = 0;
  if (pos >= lengths.length) {
    bonus = seriesBonus({ mode: g.mode, type: g.type, lengths, seconds: plan.at, correct });
    finished = new Date(start + plan.at * 1000);
    plan.done = true;
  }
  await conn.query(
    `UPDATE games SET score = score + ?, words_correct = ?, current_position = ?, time_bonus = ?, status = ?, finished_at = ?
      WHERE id = ? AND status = 'playing'`,
    [add + bonus, correct, pos, bonus, finished ? 'finished' : 'playing', finished, g.id],
  );
  return true;
}

/** Kelime türet, Kelime Avı, Kelime Kasırgası: words found one by one, about as often as the real players find theirs. */
async function timedSteps(conn, g, plan, humans, now, activity) {
  const total = timedSeconds(g.mode);
  const start = new Date(g.started_at).getTime();
  const tNow = Math.min(total, (now.getTime() - start) / 1000);
  let rules = null;
  if (g.mode === 'tornado' && g.round_id) rules = (await loadModeRound(g.round_id).catch(() => null))?.data.rules ?? null;
  const roundAtT = (t) => {
    if (!rules) return null;
    const r = rules[Math.min(TORNADO_ROUNDS - 1, Math.floor(t / TORNADO_ROUND_SECONDS))];
    return { length: r.parts.find((p) => p.k === 'len')?.n ?? 5, factor: ruleFactor(r) };
  };
  const human = humans.map((h) => ({
    words: h.word_count,
    score: h.score,
    elapsed: Math.min(total, secs(h.started_at, h.finished_at ?? now)),
    finished: h.status !== 'playing',
  }));
  let count = g.word_count;
  let add = 0;
  let changed = false;
  for (let guard = 0; guard < 200; guard++) {
    const step = foundStep({ mode: g.mode, i: plan.n ?? 0, profile: plan, humans: human, bot: { score: g.score + add }, round: roundAtT(plan.at), activity });
    const t = plan.at + step.gap;
    if (t > tNow || t >= total) break;
    plan.at = t;
    plan.n = (plan.n ?? 0) + 1;
    changed = true;
    if (step.skip) continue;
    // Kasırga: the word counts under the rule of the round it lands in
    const r = g.mode === 'tornado' ? roundAtT(t) : null;
    const points = r ? lettersPoints(r.length) * r.factor : step.points;
    add += points;
    count += 1;
  }
  const over = tNow >= total;
  if (!changed && !over) return false;
  if (over) plan.done = true;
  await conn.query(
    `UPDATE games SET score = score + ?, words_correct = ?, word_count = ?, status = ?, finished_at = ? WHERE id = ? AND status = 'playing'`,
    [add, Math.min(255, count), Math.min(255, count), over ? 'finished' : 'playing', over ? new Date(start + total * 1000) : null, g.id],
  );
  return true;
}

/** Bir kelime bir işlem: each stage answered after about as long as the real players took, about as well. */
async function wordcalcSteps(conn, g, plan, humans, now) {
  const total = (g.type === 'serial' ? WORDCALC_SERIAL_ROUNDS : 1) * 2;
  const ids = humans.map((h) => h.id);
  const [answers] = ids.length
    ? await conn.query('SELECT * FROM wordcalc_answers WHERE game_id IN (?) ORDER BY game_id, round_no, stage DESC', [ids])
    : [[]];
  // how long each real player took for each stage (from their previous answer, or their start)
  const took = new Map();
  for (const h of humans) {
    const mine = answers.filter((a) => a.game_id === h.id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    let prev = h.started_at;
    for (const a of mine) {
      took.set(`${h.id}:${a.round_no}:${a.stage}`, { seconds: secs(prev, a.created_at), a });
      prev = a.created_at;
    }
  }
  const leader = Math.max(0, ...humans.map((h) => h.score));
  let pos = g.current_position;
  let stageStart = new Date(g.stage_started_at ?? g.started_at).getTime();
  let add = 0;
  let correct = g.words_correct;
  let changed = false;
  while (pos < total) {
    const { round, stage } = stageOf(pos);
    const human = humans
      .map((h) => took.get(`${h.id}:${round}:${stage}`))
      .filter(Boolean)
      .map(({ seconds, a }) => ({ seconds, wordLen: a.word_len || null, distance: a.distance }));
    const step = wordcalcStep({ r: round, stage, profile: plan, human, behind: leader - (g.score + add) > 5 });
    const due = stageStart + step.seconds * 1000;
    if (due > now.getTime()) break;
    await conn.query(
      `INSERT IGNORE INTO wordcalc_answers (game_id, round_no, stage, word_len, distance, ops, points, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [g.id, round, stage, stage === 'word' ? step.wordLen : 0, stage === 'calc' ? step.distance : null, step.ops ?? 0, step.points, new Date(due)],
    );
    add += step.points;
    if (stage === 'word') correct += 1;
    pos += 1;
    stageStart = due;
    changed = true;
  }
  if (!changed) return false;
  const finished = pos >= total;
  if (finished) plan.done = true;
  await conn.query(
    `UPDATE games SET score = score + ?, words_correct = ?, current_position = ?, stage_started_at = ?, status = ?, finished_at = ?
      WHERE id = ? AND status = 'playing'`,
    [add, correct, pos, new Date(stageStart), finished ? 'finished' : 'playing', finished ? new Date(stageStart) : null, g.id],
  );
  return true;
}
