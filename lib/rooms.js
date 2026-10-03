import { randomInt } from 'node:crypto';
import { query, withTransaction, isDuplicateError } from './db.js';
import { ApiError } from './errors.js';
import {
  LIAR_LOBBY_MINUTES,
  MATCH_KEEPALIVE_MINUTES,
  MAX_ROOM_PLAYERS,
  OPPONENT_GUESS_MINUTES,
  OPPONENT_SETUP_MINUTES,
  ROOM_MINUTES,
  wordCountFor,
} from './scoring.js';
import {
  joinLobby,
  leaveLobby,
  lobbyView,
  moveToBetterLobby,
  myLobbies,
  openLobbies,
  startMatchIfDue,
  touchLobby,
} from './matchmaking.js';
import { pickLobby, everyoneFinished, hasType, randomMatchSettings } from './match-rules.js';
import { lobbiesWithoutBlocked } from './moderation.js';
import { castVote, liarView, sendMessage, startLiar } from './liar.js';
import { createRoomGame, finishExpiredGame, insertGame, modeOf, phraseWordIds, pickWordIds } from './game.js';
import { WORDCALC_SERIAL_ROUNDS, isPhraseMode } from './scoring.js';
import { displayFor, isLettersFor, langOf, normalizeFor, onlyLettersMessage } from './lang.js';
import { isOffensiveWord } from './profanity.js';
import { letterCount } from './turkish.js';
import { isValidWordFor } from './validate.js';
import { planOpponentGames } from './opponent.js';
import { createLetterRound, createLettersGame, finishDueLettersGames } from './letters.js';
import { createGridGame, createGridRound, gridEndsAt } from './grid.js';
import { createTornadoGame, createTornadoRound, settleTornadoRoom } from './tornado.js';
import { advanceRoomWordcalc, createWordcalcGame, createWordcalcRound, scoreWordcalcRoom } from './wordcalc.js';
import { finishDueModeGames } from './wordgames.js';
import { applyFillers, fillLobby, fillerWords, planFillers } from './fillers.js';
import { addInvite } from './friends.js';
import { bumpStat } from './stats.js';

/** The newer timed modes: shared content in mode_rounds, every player plays it on their own clock. */
const CONTENT_MODES = ['grid', 'tornado', 'wordcalc'];

function createContentRound(mode, lang, type) {
  if (mode === 'grid') return createGridRound(lang);
  if (mode === 'tornado') return createTornadoRound(lang);
  return createWordcalcRound(lang, type);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I look-alikes
const MIN_OPPONENT_PLAYERS = 2;

function newCode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export function normalizeCode(code) {
  const c = String(code ?? '').toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(c)) throw new ApiError(404, 'Meydan okuma bulunamadı.');
  return c;
}

/** The rooms.word_length value for a choice: 0 when the length is mixed (meaning) or unused (liar). */
function roomLengthFor({ mode, length }) {
  return mode === 'opponent' || mode === 'classic' ? length : 0;
}

/**
 * Create a challenge.
 *   classic / meaning: the words are fixed now, so every player gets the same ones.
 *   opponent (Rakibine sor): starts in the lobby; players bring the words themselves.
 *   liar (Yalancıyı bul): starts in the lobby; the secret word is picked when the host starts.
 * With `matchmaking`, it's a lobby match: every mode waits in the lobby for other players
 * and starts on its own after the countdown (see matchmaking.js).
 */
export async function createRoom(userId, { mode = 'classic', length, type, lang = 'tr', matchmaking = false }) {
  const now = new Date();
  // Rakibine sor and Yalancıyı bul start in a lobby: players join first, words come later.
  const social = mode === 'opponent' || mode === 'liar';
  const letters = mode === 'letters';
  // Word builder rooms share one set of letters instead of secret words.
  const content = CONTENT_MODES.includes(mode);
  const roundId = letters ? await createLetterRound(lang) : content ? await createContentRound(mode, lang, type) : null;
  const wordIds = social || letters || content ? [] : await pickWordIds(length, wordCountFor(type), userId, mode, lang);
  const minutes = matchmaking
    ? MATCH_KEEPALIVE_MINUTES
    : mode === 'liar'
      ? LIAR_LOBBY_MINUTES
      : mode === 'opponent'
        ? OPPONENT_SETUP_MINUTES
        : ROOM_MINUTES[type];
  const roomLength = roomLengthFor({ mode, length });
  const endsAt = new Date(now.getTime() + minutes * 60 * 1000);
  const inLobby = social || matchmaking;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    try {
      await withTransaction(async (conn) => {
        const [res] = await conn.query(
          `INSERT INTO rooms (code, host_id, word_length, type, mode, lang, phase, status, matchmaking, round_id, created_at, ends_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`,
          [code, userId, roomLength, type, mode, langOf(lang), inLobby ? 'lobby' : 'play', matchmaking ? 1 : 0, roundId, now, endsAt],
        );
        if (inLobby) {
          await conn.query('INSERT INTO room_players (room_id, user_id, joined_at, last_seen) VALUES (?, ?, ?, ?)', [
            res.insertId,
            userId,
            now,
            now,
          ]);
        }
        if (wordIds.length) {
          // Deyim / Atasözü: the picked ids are phrases; each room word is a phrase's hidden word.
          const phrases = isPhraseMode(mode);
          const ids = phrases ? await phraseWordIds(conn, wordIds) : wordIds;
          await conn.query('INSERT INTO room_words (room_id, position, word_id, phrase_id) VALUES ?', [
            ids.map((wordId, i) => [res.insertId, i, wordId, phrases ? wordIds[i] : null]),
          ]);
        }
      });
      return code;
    } catch (err) {
      if (!isDuplicateError(err)) throw err; // code clash: try another one
    }
  }
  throw new ApiError(500, 'Meydan okuma oluşturulamadı, tekrar deneyin.');
}

export async function loadRoom(code) {
  const rows = await query(
    `SELECT r.*, u.username AS host_name FROM rooms r JOIN users u ON u.id = r.host_id WHERE r.code = ?`,
    [normalizeCode(code)],
  );
  if (!rows[0]) throw new ApiError(404, 'Meydan okuma bulunamadı.');
  return rows[0];
}

function isOver(room, now = new Date()) {
  return room.status === 'closed' || now >= new Date(room.ends_at);
}


/**
 * "Find players": join a waiting lobby of the same language — the chosen mode's first, otherwise any
 * other mode's lobby where players are waiting — or open a new one. Players only choose the mode: a
 * new lobby's word length and single/serial are picked at random (randomMatchSettings), and whoever
 * joins plays them. A player waits in one lobby at a time, so any other lobby they were waiting in
 * is left.   choice: { mode, lang }
 */
export async function findMatch(userId, choice) {
  const settings = { mode: choice.mode, lang: langOf(choice.lang) };
  const same = (r) => modeOf(r.mode) === settings.mode && langOf(r.lang) === settings.lang;

  for (const r of await myLobbies(userId)) {
    if (same(r) && new Date(r.ends_at) > new Date() && (await joinLobby(r.id, userId))) return r.code;
    await leaveLobby(r.id, userId).catch(() => {});
  }

  // Fullest lobby first; if it filled up or started meanwhile, try the next one. Lobbies with a
  // player blocked by (or blocking) this one are skipped.
  let lobbies = await lobbiesWithoutBlocked(userId, await openLobbies(settings));
  for (let i = 0; i < 5; i++) {
    const pick = pickLobby(lobbies);
    if (!pick) break;
    if (await joinLobby(pick.id, userId)) return pick.code;
    lobbies = lobbies.filter((l) => l.id !== pick.id);
  }
  // Nobody waiting in this mode: players waiting in another mode of the language (fullest first).
  let others = (await lobbiesWithoutBlocked(userId, await openLobbies({ lang: settings.lang }))).filter(
    (l) => l.mode !== settings.mode,
  );
  for (let i = 0; i < 5; i++) {
    const pick = pickLobby(others);
    if (!pick) break;
    if (await joinLobby(pick.id, userId)) return pick.code;
    others = others.filter((l) => l.id !== pick.id);
  }
  return createRoom(userId, { ...randomMatchSettings(settings.mode), lang: settings.lang, matchmaking: true });
}

/** Leave a lobby match before it starts. */
export async function leaveRoom(code, userId) {
  const room = await loadRoom(code);
  if (!room.matchmaking) throw new ApiError(400, 'Geçersiz istek.');
  await leaveLobby(room.id, userId);
}

/** Lobby matches only: invite-link rooms have no player limit. */
function roomFull() {
  return new ApiError(409, `Bu oda dolu (en fazla ${MAX_ROOM_PLAYERS} oyuncu).`);
}

/**
 * Join the challenge. Classic/meaning: creates (or re-opens) the player's game and returns its id.
 * Rakibine sor / Yalancıyı bul: adds the player to the lobby (only before the host starts); returns null.
 * Lobby match: joins the waiting lobby (only before it starts); returns null.
 * Invite-link rooms take any number of players; lobby matches at most MAX_ROOM_PLAYERS.
 */
export async function joinRoom(code, userId) {
  const room = await loadRoom(code);

  if (room.matchmaking) {
    if (room.phase !== 'lobby' || isOver(room)) {
      const [mine] = await query('SELECT id FROM games WHERE room_id = ? AND user_id = ?', [room.id, userId]);
      if (mine) return mine.id;
      throw new ApiError(409, 'Oyun başladı; artık katılamazsın.');
    }
    if (!(await joinLobby(room.id, userId))) throw roomFull();
    return null;
  }

  if (isSocial(room)) {
    const [me] = await query('SELECT 1 FROM room_players WHERE room_id = ? AND user_id = ?', [room.id, userId]);
    if (me) return null;
    if (isOver(room)) throw new ApiError(409, 'Bu meydan okuma sona erdi.');
    if (room.phase !== 'lobby') throw new ApiError(409, 'Oyun başladı; artık katılamazsın.');
    await query('INSERT IGNORE INTO room_players (room_id, user_id, joined_at) VALUES (?, ?, ?)', [
      room.id,
      userId,
      new Date(),
    ]);
    return null;
  }

  const existing = await query('SELECT id FROM games WHERE room_id = ? AND user_id = ?', [room.id, userId]);
  if (existing[0]) return existing[0].id;
  if (isOver(room)) throw new ApiError(409, 'Bu meydan okuma sona erdi.');

  if (modeOf(room.mode) === 'letters') {
    return createLettersGame({ userId, lang: room.lang, roomId: room.id, roundId: room.round_id });
  }
  if (modeOf(room.mode) === 'grid') return createGridGame({ userId, lang: room.lang, roomId: room.id, roundId: room.round_id });
  if (modeOf(room.mode) === 'tornado') return createTornadoGame({ userId, lang: room.lang, roomId: room.id, roundId: room.round_id });
  if (modeOf(room.mode) === 'wordcalc') {
    return createWordcalcGame({ userId, lang: room.lang, type: room.type, roomId: room.id, roundId: room.round_id });
  }
  // Deyim / Atasözü rooms hand out phrase ids (insertGame looks up their hidden words).
  const words = await query('SELECT word_id, phrase_id FROM room_words WHERE room_id = ? ORDER BY position', [room.id]);
  return createRoomGame({ userId, room, wordIds: words.map((w) => w.phrase_id ?? w.word_id) });
}

/**
 * Rakibine sor, host only:
 *   in the lobby  → start the word-entry phase (needs at least 2 players)
 *   in word entry → start guessing now with the words submitted so far (needs at least 2)
 */
export async function startRoom(code, userId) {
  const room = await loadRoom(code);
  if (!isSocial(room) || room.matchmaking) throw new ApiError(400, 'Bu meydan okumada başlatma adımı yok.');
  if (room.host_id !== userId) throw new ApiError(403, 'Sadece oluşturan kişi başlatabilir.');
  if (isOver(room)) throw new ApiError(409, 'Bu meydan okuma sona erdi.');
  if (modeOf(room.mode) === 'liar') {
    await startLiar(room.id);
    return;
  }

  if (room.phase === 'lobby') {
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM room_players WHERE room_id = ?', [room.id]);
    if (Number(n) < MIN_OPPONENT_PLAYERS) throw new ApiError(409, 'Başlamak için en az 2 oyuncu gerekli.');
    await query(`UPDATE rooms SET phase = 'submit' WHERE id = ? AND phase = 'lobby'`, [room.id]);
    return;
  }
  if (room.phase === 'submit') {
    await startGuessing(room.id, { force: true });
    return;
  }
  throw new ApiError(409, 'Oyun zaten başladı.');
}

/**
 * Rakibine sor: a player submits (or changes) their word during word entry.
 * The word must have the room's length and be in the TDK dictionary.
 * When the last player submits, guessing starts automatically.
 */
export async function submitRoomWord(code, userId, rawWord) {
  const room = await loadRoom(code);
  if (modeOf(room.mode) !== 'opponent') throw new ApiError(400, 'Bu meydan okumada kelime gönderilmez.');
  if (isOver(room)) throw new ApiError(409, 'Bu meydan okuma sona erdi.');
  if (room.phase === 'lobby') throw new ApiError(409, 'Oyun sahibi henüz başlatmadı.');
  if (room.phase !== 'submit') throw new ApiError(409, 'Kelime gönderme aşaması bitti.');

  const [me] = await query('SELECT 1 FROM room_players WHERE room_id = ? AND user_id = ?', [room.id, userId]);
  if (!me) throw new ApiError(403, 'Bu oyunda değilsin.');

  const lang = langOf(room.lang);
  const word = normalizeFor(lang, rawWord);
  if (!isLettersFor(lang, word)) {
    throw new ApiError(400, onlyLettersMessage(lang));
  }
  if (letterCount(word) !== room.word_length) throw new ApiError(400, `Kelime ${room.word_length} harfli olmalı.`);
  if (isOffensiveWord(word, lang)) throw new ApiError(422, 'Bu kelime kullanılamaz, başka bir kelime seç.');
  // Checked against the stored TDK dictionary copy first, then the TDK API.
  if (!(await isValidWordFor(lang, word))) {
    throw new ApiError(422, `"${displayFor(lang, word)}" sözlükte bulunamadı. Lütfen geçerli bir kelime girin.`);
  }

  await query('UPDATE room_players SET word = ?, submitted_at = ? WHERE room_id = ? AND user_id = ?', [
    word,
    new Date(),
    room.id,
    userId,
  ]);
  await startGuessing(room.id, { force: false });
}

/**
 * Move a Rakibine sor room to guessing: every player who submitted a word gets a game with
 * all the OTHER players' words (so the number of words = players − 1), in random order.
 * Without `force`, only happens once every player in the room has submitted.
 */
async function startGuessing(roomId, { force }) {
  await withTransaction(async (conn) => {
    const [[room]] = await conn.query('SELECT * FROM rooms WHERE id = ? FOR UPDATE', [roomId]);
    if (!room || room.phase !== 'submit') return; // someone else already started it

    const [players] = await conn.query(
      'SELECT user_id, word FROM room_players WHERE room_id = ? ORDER BY joined_at',
      [roomId],
    );
    const ready = players.filter((p) => p.word);
    if (!force && ready.length < players.length) return; // still waiting for someone
    if (ready.length < MIN_OPPONENT_PLAYERS) {
      if (force) throw new ApiError(409, 'Tahmin aşaması için en az 2 kelime gerekli.');
      return;
    }

    // Make sure every submitted word has a row in `words` (outside both random pools).
    const distinct = [...new Set(ready.map((p) => p.word))];
    const lang = langOf(room.lang);
    await conn.query('INSERT IGNORE INTO words (lang, word, word_length, active, meaning_active) VALUES ?', [
      distinct.map((w) => [lang, w, room.word_length, 0, 0]),
    ]);
    const [rows] = await conn.query('SELECT id, word FROM words WHERE lang = ? AND word IN (?)', [lang, distinct]);
    const idOf = new Map(rows.map((r) => [r.word, r.id]));

    for (const plan of planOpponentGames(ready, room.type)) {
      await insertGame(conn, {
        userId: plan.userId,
        roomId,
        length: room.word_length,
        type: room.type,
        mode: 'opponent',
        lang,
        wordIds: plan.words.map((w) => idOf.get(w)),
        authorIds: plan.authorIds,
      });
    }

    const endsAt = new Date(Date.now() + OPPONENT_GUESS_MINUTES * 60 * 1000);
    await conn.query(`UPDATE rooms SET phase = 'guess', ends_at = ? WHERE id = ?`, [endsAt, roomId]);
  });
}


function isSocial(room) {
  const m = modeOf(room.mode);
  return m === 'opponent' || m === 'liar';
}

/** Yalancıyı bul: vote and chat (the room must be a liar room and still running for votes). */
export async function voteInRoom(code, userId, target) {
  const room = await loadRoom(code);
  if (modeOf(room.mode) !== 'liar') throw new ApiError(400, 'Bu meydan okumada oylama yok.');
  if (room.status === 'closed') throw new ApiError(409, 'Bu meydan okuma sona erdi.');
  await castVote(room, userId, target);
}

export async function chatInRoom(code, userId, text) {
  const room = await loadRoom(code);
  if (modeOf(room.mode) !== 'liar') throw new ApiError(400, 'Bu meydan okumada sohbet yok.');
  await sendMessage(room, userId, text);
}

/** Room details and live standings. */
export async function getRoomView(code, userId) {
  let room = await loadRoom(code);
  if (room.matchmaking) {
    const next = await advanceMatch(room, userId, code);
    if (next.movedTo) return { movedTo: next.movedTo };
    room = next.room;
  }
  // Yalancıyı bul moves forward on its own clock: apply any due phase change before reading.
  const liar = modeOf(room.mode) === 'liar' ? await liarView(room, userId) : null;
  if (liar) room = await loadRoom(code);
  const now = new Date();
  let over = isOver(room, now);
  const mode = modeOf(room.mode);
  // "Oyuncu bul": filled-in opponents move forward along their plans.
  if (room.matchmaking && room.phase !== 'lobby') await applyFillers(room.id);
  // Word builder and the newer timed modes: close the games whose time is up, so standings show them as finished.
  if (mode === 'letters') await finishDueLettersGames(room.id);
  if (mode === 'grid') await finishDueModeGames(room.id, gridEndsAt);
  if (mode === 'tornado') await settleTornadoRoom(room.id);
  if (mode === 'wordcalc') await advanceRoomWordcalc(room.id);

  let players = await loadPlayers(room.id);
  // The challenge ends by itself once every player has finished their game (all words solved or
  // all guesses used, a Kelime türet round over, every opponent word in Rakibine sor guessed):
  // there is no "end for everyone" button. Invite rooms wait for at least 2 players, so the
  // creator finishing alone doesn't close the room before friends have joined.
  if (!over && !['lobby', 'submit'].includes(room.phase) && everyoneFinished(room, players)) {
    await query(`UPDATE rooms SET status = 'closed', ends_at = LEAST(ends_at, ?) WHERE id = ? AND status <> 'closed'`, [now, room.id]);
    room = await loadRoom(code);
    over = true;
  }
  if (over && players.some((p) => p.status === 'playing')) {
    for (const p of players.filter((p) => p.status === 'playing')) {
      await finishExpiredGame(p.id, room.ends_at);
    }
    players = await loadPlayers(room.id);
  }  // Bir kelime bir işlem: the room's scores are worked out together at the end (longest word, closest number).
  if (over && mode === 'wordcalc') {
    await scoreWordcalcRoom(room.id);
    players = await loadPlayers(room.id);
  }


  const standings = players
    .map((p) => {
      const end = p.finished_at ? new Date(p.finished_at) : now;
      return {
        username: p.username,
        isMe: p.user_id === userId,
        isHost: p.user_id === room.host_id,
        status: p.status,
        score: p.score,
        wordsCorrect: p.words_correct,
        wordCount: p.word_count,
        progress: p.current_position,
        seconds: Math.max(0, Math.round((end - new Date(p.started_at)) / 1000)),
      };
    })
    .sort((a, b) => b.score - a.score || b.wordsCorrect - a.wordsCorrect || a.seconds - b.seconds);

  // Rakibine sor: who is in the room and who has submitted (never the other players' words).
  let participants = [];
  let myWord = null;
  let joined = false;
  if (mode === 'opponent') {
    const rows = await query(
      `SELECT rp.user_id, u.username, rp.word IS NOT NULL AS submitted, rp.word
         FROM room_players rp JOIN users u ON u.id = rp.user_id
        WHERE rp.room_id = ? ORDER BY rp.joined_at`,
      [room.id],
    );
    participants = rows.map((r) => ({
      username: r.username,
      isMe: r.user_id === userId,
      isHost: r.user_id === room.host_id,
      submitted: Boolean(Number(r.submitted)),
    }));
    const me = rows.find((r) => r.user_id === userId);
    joined = Boolean(me);
    myWord = me?.word ? displayFor(langOf(room.lang), me.word) : null;
  }

  const mine = players.find((p) => p.user_id === userId);
  const isHost = room.host_id === userId;
  const submittedCount = participants.filter((p) => p.submitted).length;
  const match = room.matchmaking && room.phase === 'lobby' ? await lobbyView(room, userId) : null;
  return {
    match,
    room: {
      code: room.code,
      matchmaking: Boolean(room.matchmaking),
      deadline: room.deadline_at,
      mode,
      lang: langOf(room.lang),
      phase: room.phase,
      length: room.word_length,
      type: room.type,
      wordCount:
        mode === 'opponent'
          ? room.type === 'single'
            ? Math.min(1, Math.max(0, participants.length - 1))
            : Math.max(0, participants.length - 1)
          : mode === 'letters' || mode === 'grid' || mode === 'tornado'
            ? 0
            : mode === 'wordcalc'
              ? (room.type === 'serial' ? WORDCALC_SERIAL_ROUNDS : 1)
              : wordCountFor(room.type),
      status: over ? 'finished' : 'open',
      createdAt: room.created_at,
      endsAt: room.ends_at,
      host: room.host_name,
      isHost,
      canStart: !over && isHost && mode === 'opponent' && room.phase === 'lobby' && participants.length >= MIN_OPPONENT_PLAYERS,
      canForceGuess: !over && isHost && !room.matchmaking && mode === 'opponent' && room.phase === 'submit' && submittedCount >= MIN_OPPONENT_PLAYERS,
      // "Rövanş": invite rooms only, once the game is over (the same mode in a new room)
      canRematch: !room.matchmaking && (mode === 'liar' ? liar?.phase === 'over' : over),
      rematchCode: room.rematch_code ?? null,
    },
    participants,
    joined,
    myWord,
    liar,
    players: standings,
    myGameId: mine?.id ?? null,
    serverNow: now,
  };
}

/**
 * Lobby match housekeeping on every view: mark the viewer as still waiting, start the game when
 * the countdown is over, and in Rakibine sor start guessing when word entry time is up
 * (or end the match if fewer than 2 words came in). A player alone in a lobby may be moved to a
 * better one; then `movedTo` is its code.
 */
async function advanceMatch(room, userId, code) {
  const now = new Date();
  if (room.phase === 'lobby') {
    if (await touchLobby(room.id, userId)) {
      const movedTo = await moveToBetterLobby(room, userId);
      if (movedTo) return { movedTo };
      // Still short of players after a while: opponents are filled in (fillers.js), also during the
      // countdown (a second or third one may come a few seconds after the first).
      if (await fillLobby(room, joinLobby)) return { room: await loadRoom(code) };
    }
    // Only when the countdown is over (joining and leaving update it themselves).
    if (room.deadline_at && now >= new Date(room.deadline_at)) {
      await startMatchIfDue(room.id);
      await planFillers(room.id);
      return { room: await loadRoom(code) };
    }
    return { room };
  }
  // Rakibine sor word entry: filled-in opponents write their word too; guessing starts once all did.
  if (modeOf(room.mode) === 'opponent' && room.phase === 'submit' && (await fillerWords(room))) {
    await startGuessing(room.id, { force: false });
    await planFillers(room.id);
    room = await loadRoom(code);
  }
  if (modeOf(room.mode) === 'opponent' && room.phase === 'submit' && room.deadline_at && now >= new Date(room.deadline_at)) {
    try {
      await startGuessing(room.id, { force: true });
      await planFillers(room.id);
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      await query(`UPDATE rooms SET status = 'closed', ends_at = LEAST(ends_at, ?) WHERE id = ? AND phase = 'submit'`, [
        now,
        room.id,
      ]);
    }
    return { room: await loadRoom(code) };
  }
  return { room };
}

function loadPlayers(roomId) {
  return query(
    `SELECT g.id, g.user_id, u.username, g.status, g.score, g.words_correct, g.word_count,
            g.current_position, g.started_at, g.finished_at
       FROM games g JOIN users u ON u.id = g.user_id
      WHERE g.room_id = ?`,
    [roomId],
  );
}

/**
 * "Rövanş" after an invite-room game: a new room with the same mode (and single/serial; the word
 * length is picked at random again). The first player to ask opens it; everyone else who played
 * gets an invite (game_invites, shown by InviteWatcher) and sees a "join" button. Returns its code.
 */
export async function rematchRoom(code, userId) {
  const room = await loadRoom(code);
  if (room.matchmaking) throw new ApiError(400, 'Rövanş sadece arkadaşlarınla oynanan odalarda var.');
  if (room.rematch_code) return room.rematch_code;
  const [liar] = room.mode === 'liar' ? await query('SELECT winner FROM liar_state WHERE room_id = ?', [room.id]) : [];
  const finished = room.mode === 'liar' ? Boolean(liar?.winner) : isOver(room);
  if (!finished) throw new ApiError(409, 'Rövanş oyun bitince başlar.');
  const players = await query(
    `SELECT DISTINCT p.user_id FROM (
        SELECT user_id FROM games WHERE room_id = ? UNION SELECT user_id FROM room_players WHERE room_id = ?
      ) p JOIN users u ON u.id = p.user_id WHERE u.is_bot = 0`,
    [room.id, room.id],
  );
  if (!players.some((p) => p.user_id === userId)) throw new ApiError(403, 'Bu oyunda değilsin.');

  const settings = randomMatchSettings(room.mode, () => randomInt(1_000_000) / 1_000_000);
  if (hasType(room.mode)) settings.type = room.type;
  const next = await createRoom(userId, { ...settings, lang: langOf(room.lang) });
  const res = await query('UPDATE rooms SET rematch_code = ? WHERE id = ? AND rematch_code IS NULL', [next, room.id]);
  if (!res.affectedRows) {
    // someone else was a moment faster: join theirs (the room just made stays empty and is cleaned up)
    const [row] = await query('SELECT rematch_code FROM rooms WHERE id = ?', [room.id]);
    return row?.rematch_code ?? next;
  }
  await bumpStat('rematch');
  for (const p of players) {
    if (p.user_id === userId) continue;
    try {
      await addInvite(userId, p.user_id, next, 'rematch');
    } catch {
      // too many invites at once: they still see the button in the room
    }
  }
  return next;
}

/**
 * Rooms nobody is looking at: everything in a room moves forward when someone opens it (bots answer
 * along their plans, Kasırga rounds and overtime settle, Bir kelime bir işlem stages close, the room
 * closes once everyone is done). If the players left (e.g. the real player finished first), nothing
 * would happen until the room's time ran out. The cleanup (lib/sweep.js, every 5 minutes) calls this
 * for "Oyuncu bul" rooms that are still being played, so filled-in opponents finish on time and the
 * room — with their accounts — is cleaned up soon after. Returns how many rooms were moved forward.
 */
export async function advanceUnwatchedRooms(limit = 200) {
  const rows = await query(
    `SELECT r.code FROM rooms r
      WHERE r.matchmaking = 1 AND r.phase <> 'lobby' AND r.status = 'open'
        AND (EXISTS (SELECT 1 FROM games g WHERE g.room_id = r.id AND g.status = 'playing')
             OR EXISTS (SELECT 1 FROM tornado_overtime o WHERE o.room_id = r.id AND o.status = 'on')
             OR r.phase = 'submit')
      ORDER BY r.id LIMIT ?`,
    [limit],
  );
  let moved = 0;
  for (const { code } of rows) {
    try {
      await getRoomView(code, 0); // viewer 0: no player, just the room's own housekeeping
      moved += 1;
    } catch (err) {
      console.error('Moving room', code, 'forward failed:', err.message);
    }
  }
  return moved;
}
