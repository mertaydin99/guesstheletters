// Kelime Kasırgası / Word Tornado: 8 rounds of 20 seconds, a new rule every round, type words that
// follow it. The rules are in tornado-rules.js; storage helpers in wordgames.js.
//
// Overtime ("Oyuncu bul" matches, where everyone starts together): if two or more players are tied
// on top after the 8 rounds, only they play on, 20-second rounds with a new rule each (words score
// as usual). The first round where one of them finds a word and another doesn't decides it: those
// who missed are out, the last one left wins (+TORNADO_OT_BONUS points). If that hasn't happened after
// TORNADO_OT_ROUNDS rounds, the one with the most points wins; equal points stay a draw. Like the
// rest of the room, it moves on lazily whenever the room or a game is looked at (settleTornadoRoom).

import { ApiError } from './errors.js';
import { query, withTransaction } from './db.js';
import { displayFor, isLettersFor, langOf, normalizeFor, onlyLettersMessage } from './lang.js';
import { isValidWordFor } from './validate.js';
import {
  TORNADO_MAX,
  TORNADO_MIN,
  TORNADO_OT_BONUS,
  TORNADO_OT_ROUNDS,
  TORNADO_OT_SECONDS,
  TORNADO_ROUND_SECONDS,
  TORNADO_ROUNDS,
} from './scoring.js';
import {
  checkTornadoWord,
  makeRules,
  otRoundAt,
  roundAt,
  ruleFactor,
  settleOvertimeRound,
  tornadoEndsAt,
  tornadoPoints,
} from './tornado-rules.js';
import { lettersPoints } from './scoring.js';
import { frequentLetters } from './letters-rules.js';
import { createModeGame, createModeRound, finishDueModeGames, finishModeGame, foundWords, loadModeRound, recordWord, sampleWords } from './wordgames.js';
import { applyFillers } from './fillers.js';

const LATE_MS = 1200; // a word sent just as the rule changed still counts for the rule it was typed for
const OT_GAP_MS = 3000; // "Overtime!" on screen before its first round
const FILLER_OT_HIT = 0.65; // how often a filled-in opponent answers an overtime round

/** The 8 rules (and the overtime ones) of a new game. Returns its id. */
export async function createTornadoRound(rawLang) {
  const lang = langOf(rawLang);
  const samples = await sampleWords(lang, { min: 4, max: 8, limit: 220 });
  if (samples.length < 8) throw new ApiError(500, 'Kelime listesi yüklenmemiş.');
  // 9-10 letter rules now and then: dictionary words of the Word builder seeds and meaning mode
  const long = await query(
    `SELECT word FROM words WHERE lang = ? AND word_length BETWEEN 9 AND 10 AND (letters_seed = 1 OR meaning_active = 1)
      ORDER BY RAND() LIMIT 30`,
    [lang],
  );
  samples.push(...long.map((r) => r.word));
  return createModeRound('tornado', lang, { rules: makeRules(samples, frequentLetters(lang), lang) });
}

export { tornadoEndsAt };

export async function createTornadoGame({ userId, lang, roomId = null, roundId = null }) {
  const round = roundId ?? (await createTornadoRound(lang));
  return createModeGame({ userId, mode: 'tornado', roundId: round, roomId, lang });
}

const otStartMs = (ot) => new Date(ot.started_at).getTime();
const otRoundEnd = (ot, k) => otStartMs(ot) + (k + 1) * TORNADO_OT_SECONDS * 1000;

/** players column: { all: tied game ids, left: still in } */
function parseOvertime(row) {
  const p = JSON.parse(row.players);
  return { ...row, all: p.all ?? [], players: p.left ?? [] };
}

async function loadOvertime(roomId) {
  const [row] = await query('SELECT * FROM tornado_overtime WHERE room_id = ?', [roomId]);
  return row ? parseOvertime(row) : null;
}

/**
 * Move a "Oyuncu bul" tornado room forward: after the 8 rounds, finish the games or start
 * overtime for the players tied on top; during overtime, settle every round that is over.
 * Invite rooms (everyone plays on their own clock) just close each game when its time is up.
 */
export async function settleTornadoRoom(roomId) {
  const [room] = await query('SELECT id, matchmaking, phase, round_id FROM rooms WHERE id = ?', [roomId]);
  if (!room) return;
  if (!room.matchmaking) {
    await finishDueModeGames(roomId, tornadoEndsAt);
    return;
  }
  if (room.phase === 'lobby') return;
  const games = await query(
    `SELECT g.id, g.started_at, r.ends_at AS room_ends_at FROM games g JOIN rooms r ON r.id = g.room_id WHERE g.room_id = ?`,
    [roomId],
  );
  if (!games.length) return;
  const now = Date.now();
  const mainEnd = Math.max(...games.map((g) => tornadoEndsAt(g).getTime()));
  if (now < mainEnd + LATE_MS) return; // the 8 rounds are still on
  const ot0 = await loadOvertime(roomId);
  if (ot0?.status === 'done') return;
  if (!ot0) await applyFillers(roomId); // final scores of filled-in opponents first
  const { data } = await loadModeRound(room.round_id);

  await withTransaction(async (conn) => {
    await conn.query('SELECT id FROM rooms WHERE id = ? FOR UPDATE', [roomId]);
    const [[row]] = await conn.query('SELECT * FROM tornado_overtime WHERE room_id = ?', [roomId]);
    const finish = (ids, at) =>
      ids.length
        ? conn.query(`UPDATE games SET status = 'finished', finished_at = ? WHERE id IN (?) AND status = 'playing'`, [new Date(at), ids])
        : null;

    if (!row) {
      const [list] = await conn.query('SELECT id, score FROM games WHERE room_id = ?', [roomId]);
      const top = Math.max(...list.map((g) => g.score));
      const tied = list.filter((g) => g.score === top).map((g) => g.id);
      if (top > 0 && tied.length >= 2) {
        const start = Math.ceil((mainEnd + OT_GAP_MS) / 1000) * 1000;
        await finish(list.filter((g) => !tied.includes(g.id)).map((g) => g.id), mainEnd);
        // the tied players play on (a filled-in opponent's plan may have closed its game already)
        await conn.query(`UPDATE games SET status = 'playing', finished_at = NULL WHERE id IN (?)`, [tied]);
        await conn.query('INSERT INTO tornado_overtime (room_id, started_at, players, next_round, status) VALUES (?, ?, ?, 0, ?)', [
          roomId,
          new Date(start),
          JSON.stringify({ all: tied, left: tied }),
          'on',
        ]);
      } else {
        await finish(list.map((g) => g.id), mainEnd);
        await conn.query('INSERT INTO tornado_overtime (room_id, started_at, players, next_round, status) VALUES (?, ?, ?, 0, ?)', [
          roomId,
          new Date(mainEnd),
          JSON.stringify({ all: [], left: [] }),
          'done',
        ]);
      }
      return;
    }
    if (row.status !== 'on') return;

    const ot = parseOvertime(row);
    let k = ot.next_round;
    let remaining = ot.players;
    let winner = null;
    let done = false;
    while (!done && now >= otRoundEnd(ot, k) + LATE_MS) {
      const from = new Date(otRoundEnd(ot, k) - TORNADO_OT_SECONDS * 1000);
      const to = new Date(otRoundEnd(ot, k));
      const [hits] = await conn.query(
        `SELECT DISTINCT lw.game_id FROM letter_words lw WHERE lw.game_id IN (?) AND lw.created_at >= ? AND lw.created_at < ?`,
        [remaining, from, to],
      );
      const [bots] = await conn.query('SELECT g.id FROM games g JOIN users u ON u.id = g.user_id WHERE g.id IN (?) AND u.is_bot = 1', [
        remaining,
      ]);
      const found = new Set(hits.map((h) => h.game_id));
      // filled-in opponents answer most rounds, with a word of the asked length
      const rule = data.rules[TORNADO_ROUNDS + k];
      const len = rule.parts.find((p) => p.k === 'len')?.n ?? 5;
      for (const b of bots) {
        if (Math.random() >= FILLER_OT_HIT) continue;
        found.add(b.id);
        await conn.query('UPDATE games SET score = score + ?, words_correct = LEAST(words_correct + 1, 255), word_count = LEAST(word_count + 1, 255) WHERE id = ?', [
          lettersPoints(len) * ruleFactor(rule),
          b.id,
        ]);
      }
      const result = settleOvertimeRound(remaining, found);
      await finish(result.out, otRoundEnd(ot, k));
      remaining = result.remaining;
      k += 1;
      if (result.winner) {
        winner = result.winner;
        await conn.query(`UPDATE games SET score = score + ?, status = 'finished', finished_at = ? WHERE id = ?`, [
          TORNADO_OT_BONUS,
          new Date(otRoundEnd(ot, k - 1)),
          winner,
        ]);
        done = true;
      } else if (k >= TORNADO_OT_ROUNDS) {
        // nobody knocked out: the most points wins (equal points: a draw)
        const [scores] = await conn.query('SELECT id, score FROM games WHERE id IN (?)', [remaining]);
        const top = Math.max(...scores.map((x) => x.score));
        const best = scores.filter((x) => x.score === top).map((x) => x.id);
        if (best.length === 1) {
          winner = best[0];
          await conn.query('UPDATE games SET score = score + ? WHERE id = ?', [TORNADO_OT_BONUS, winner]);
        }
        await finish(remaining, otRoundEnd(ot, k - 1));
        done = true;
      }
    }
    if (k === ot.next_round) return;
    await conn.query('UPDATE tornado_overtime SET players = ?, next_round = ?, status = ?, winner_game_id = ? WHERE room_id = ?', [
      JSON.stringify({ all: ot.all, left: remaining }),
      k,
      done ? 'done' : 'on',
      winner,
      roomId,
    ]);
  });
}

/** The game row again (after settling, its status may have changed). */
async function reloadGame(game) {
  const [row] = await query('SELECT status, finished_at, score, words_correct, word_count FROM games WHERE id = ?', [game.id]);
  return row ? { ...game, ...row } : game;
}

/** A rule for the screen: its parts with letters in display form. */
function showRule(rule, lang) {
  return { parts: rule.parts.map((p) => (p.l ? { ...p, l: displayFor(lang, p.l) } : p)) };
}

export async function tornadoState(game) {
  const matchRoom = Boolean(game.room_id) && (await isMatchRoom(game.room_id));
  if (matchRoom) {
    await settleTornadoRoom(game.room_id);
    game = await reloadGame(game);
  }
  const endsAt = tornadoEndsAt(game);
  if (!matchRoom && game.status === 'playing' && Date.now() >= endsAt.getTime()) {
    await finishModeGame(game.id, endsAt);
    game = { ...game, status: 'finished', finished_at: endsAt };
  }
  const lang = langOf(game.lang);
  const { data } = await loadModeRound(game.round_id);
  const found = await foundWords(game.id);
  const over = game.status === 'finished';
  const now = Date.now();
  const mainOver = over || now >= endsAt.getTime();
  const round = mainOver ? TORNADO_ROUNDS : roundAt(game.started_at);
  const startMs = new Date(game.started_at).getTime();

  // Overtime, if this match went into it.
  const ot = matchRoom ? await loadOvertime(game.room_id) : null;
  let overtime = null;
  let phase = over ? 'over' : mainOver ? 'wait' : 'main';
  if (ot && ot.all.includes(game.id)) {
    const inIt = ot.status === 'on' && ot.players.includes(game.id) && !over;
    const k = Math.max(0, Math.min(TORNADO_OT_ROUNDS - 1, otRoundAt(ot.started_at, now)));
    const started = now >= otStartMs(ot);
    if (inIt) phase = started ? 'overtime' : 'wait';
    const otWords = found.filter((f) => new Date(f.created_at).getTime() >= otStartMs(ot));
    overtime = {
      startsAt: new Date(otStartMs(ot)),
      round: k,
      roundSeconds: TORNADO_OT_SECONDS,
      roundEndsAt: inIt ? new Date(started ? otRoundEnd(ot, k) : otStartMs(ot)) : null,
      rule: inIt && started ? { ...showRule(data.rules[TORNADO_ROUNDS + k], lang), round: TORNADO_ROUNDS + k } : null,
      players: ot.players.length,
      found: otWords.filter((f) => Math.floor((new Date(f.created_at).getTime() - otStartMs(ot)) / (TORNADO_OT_SECONDS * 1000)) === k).length,
      // at the end: 'won' | 'lost' | 'draw' (only for the players who were in it)
      result:
        ot.status === 'done' && over
          ? ot.winner_game_id === game.id
            ? 'won'
            : ot.winner_game_id || !ot.players.includes(game.id)
              ? 'lost'
              : 'draw'
          : null,
      words: otWords.map((f) => displayFor(lang, f.word)),
    };
  }
  const shownEnd =
    phase === 'main' ? endsAt : phase === 'overtime' || phase === 'wait' ? (overtime?.roundEndsAt ?? new Date(now + 1500)) : endsAt;
  return {
    id: game.id,
    mode: 'tornado',
    lang,
    length: 0,
    type: 'single',
    status: game.status,
    roomCode: game.room_code ?? null,
    phase,
    endsAt: shownEnd,
    startedAt: game.started_at,
    finishedAt: game.finished_at,
    score: game.score,
    timeBonus: 0,
    wordsCorrect: game.words_correct,
    wordCount: game.word_count,
    serverNow: new Date(),
    rounds: TORNADO_ROUNDS,
    roundSeconds: TORNADO_ROUND_SECONDS,
    round,
    // Only the rules so far (the next one is a surprise); all 8 at the end, with an example.
    rules: data.rules
      .slice(0, mainOver ? TORNADO_ROUNDS : round + 1)
      .map((r, i) => ({ ...showRule(r, lang), round: i, example: null })),
    roundEndsAt: mainOver ? null : new Date(startMs + (round + 1) * TORNADO_ROUND_SECONDS * 1000),
    overtime,
    minLength: TORNADO_MIN,
    maxLength: TORNADO_MAX,
    found: found
      .filter((f) => !ot || !ot.all.includes(game.id) || new Date(f.created_at).getTime() < otStartMs(ot))
      .map((f) => ({
        word: displayFor(lang, f.word),
        points: f.points,
        round: Math.min(TORNADO_ROUNDS - 1, Math.max(0, Math.floor((new Date(f.created_at).getTime() - startMs) / (TORNADO_ROUND_SECONDS * 1000)))),
      })),
  };
}

async function isMatchRoom(roomId) {
  const [row] = await query('SELECT matchmaking FROM rooms WHERE id = ?', [roomId]);
  return Boolean(row?.matchmaking);
}

const REASONS = {
  short: `En az ${TORNADO_MIN} harfli bir kelime yazın.`,
  long: `En fazla ${TORNADO_MAX} harf kullanabilirsiniz.`,
  rule: 'Bu kelime bu turun kuralına uymuyor.',
  found: 'Bu kelimeyi zaten kullandınız.',
};

/** A word typed in a tornado game: checked against the rule of the round it was typed in. */
export async function submitTornadoWord(game, rawInput) {
  const arrived = Date.now();
  const lang = langOf(game.lang);
  const input = normalizeFor(lang, rawInput);
  const matchRoom = Boolean(game.room_id) && (await isMatchRoom(game.room_id));
  if (matchRoom) {
    await settleTornadoRoom(game.room_id);
    game = await reloadGame(game);
  }
  if (game.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
  const endsAt = tornadoEndsAt(game);
  const inMain = arrived <= endsAt.getTime() + LATE_MS;
  if (!inMain && !matchRoom) {
    await finishModeGame(game.id, endsAt);
    throw new ApiError(409, 'Süre doldu.');
  }
  if (!isLettersFor(lang, input)) throw new ApiError(400, onlyLettersMessage(lang));
  const { data } = await loadModeRound(game.round_id);
  const found = (await foundWords(game.id)).map((f) => f.word);
  const startMs = new Date(game.started_at).getTime();

  // Which rounds the word may be for: the current one first; just after a change, the previous too.
  // Each candidate: [rule, end of its round].
  let candidates = [];
  if (inMain) {
    const now = roundAt(game.started_at, arrived);
    const before = roundAt(game.started_at, arrived - LATE_MS);
    candidates = [...new Set([now, before])]
      .filter((r) => r < TORNADO_ROUNDS)
      .map((r) => [data.rules[r], startMs + (r + 1) * TORNADO_ROUND_SECONDS * 1000]);
  } else {
    const ot = await loadOvertime(game.room_id);
    if (!ot || ot.status !== 'on' || !ot.players.includes(game.id) || arrived < otStartMs(ot)) throw new ApiError(409, 'Süre doldu.');
    const now = otRoundAt(ot.started_at, arrived);
    const before = otRoundAt(ot.started_at, arrived - LATE_MS);
    // Just after a change, a word for the round that ended comes first, unless that round is
    // already answered (then the word is for the new rule).
    const words = await foundWords(game.id);
    const answered = (k) =>
      words.some((f) => {
        const t = new Date(f.created_at).getTime();
        return t >= otRoundEnd(ot, k) - TORNADO_OT_SECONDS * 1000 && t < otRoundEnd(ot, k);
      });
    const order = before < now && !answered(before) ? [before, now] : [now];
    candidates = order
      .filter((k) => k >= ot.next_round && k < TORNADO_OT_ROUNDS)
      .map((k) => [data.rules[TORNADO_ROUNDS + k], otRoundEnd(ot, k)]);
  }
  let checked = null;
  for (const [rule, end] of candidates) {
    checked = checkTornadoWord(rule, input, found);
    if (checked.word) {
      checked.rule = rule;
      checked.end = end;
      break;
    }
  }
  if (!checked) throw new ApiError(409, 'Süre doldu.');
  if (checked.reason) throw new ApiError(400, REASONS[checked.reason]);
  const word = checked.word;
  if (!(await isValidWordFor(lang, word))) throw new ApiError(422, `"${displayFor(lang, word)}" sözlükte bulunamadı.`);
  const points = tornadoPoints(checked.rule, word);
  // Stored at a time inside the round it counted for (a late word just after the change too).
  await recordWord(game.id, word, points, REASONS.found, new Date(Math.floor(Math.min(arrived, checked.end - 1000) / 1000) * 1000));
  return { word: displayFor(lang, word), points, overtime: !inMain };
}
