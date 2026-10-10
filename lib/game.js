import { query, withTransaction, isDuplicateError } from './db.js';
import { ApiError } from './errors.js';
import { randomInt } from 'node:crypto';
import { LENGTHS, evaluateGuess, letterCount } from './turkish.js';
import { displayFor, isLettersFor, langOf, normalizeFor, onlyLettersMessage } from './lang.js';
import {
  MIX_LENGTH,
  authorPoints,
  hintFactor,
  isClueMode,
  isPhraseMode,
  maxGuessesFor,
  meaningTimeBonus,
  parseRevealed,
  pointsFor,
  serialTimeBonus,
} from './scoring.js';
import { isValidWordFor } from './validate.js';
import { ensureClue, lookupEnglishClue } from './clue.js';
import { t } from './i18n.js';
import { finishLettersGame, lettersState, submitLettersWord } from './letters.js';
import { gridState, submitGridWord } from './grid.js';
import { submitTornadoWord, tornadoState } from './tornado.js';
import { passWordcalcStage, submitWordcalcCalc, submitWordcalcWord, wordcalcState } from './wordcalc.js';
import { finishModeGame } from './wordgames.js';

const RECENT_DAYS = 30;

/** 'classic' (4-8 letters, or mixed), 'meaning', 'idiom' (Deyim), 'proverb' (Atasözü) (Kelime anlamı), 'opponent' (Rakibine sor) or 'liar' (Yalancıyı bul). */
export function modeOf(value) {
  return ['meaning', 'idiom', 'proverb', 'opponent', 'liar', 'letters', 'grid', 'tornado', 'wordcalc'].includes(value)
    ? value
    : 'classic';
}

/**
 * Pick `count` different random secret words in the given language.
 *   classic mode: words of the given length from the classic pool; length 0 (Karışık) → each
 *                 word gets a random length of 4-8 letters
 *   meaning mode: 4-8 letter words that have a meaning clue
 * Words this user played in the last 30 days are skipped while enough others remain.
 */
export async function pickWordIds(length, count, userId, mode = 'classic', lang = 'tr') {
  if (isPhraseMode(mode)) return pickPhraseIds(mode, count, userId, lang); // phrase ids, see insertGame
  if (mode === 'meaning' && lang === 'en') return pickEnglishMeaningWords(count, userId);
  // German, French, Spanish, Italian: every meaning-mode word has its Wiktionary definition stored.
  if (mode === 'meaning' && lang !== 'tr') return pickFromPool(0, count, userId, 'meaning', lang, ' AND clue IS NOT NULL');
  if (mode === 'classic' && length === MIX_LENGTH) return pickMixedWords(count, userId, lang);
  return pickFromPool(length, count, userId, mode, lang);
}

/** Karışık: a random length (4-8, each equally likely) for every word, then words of those lengths. */
async function pickMixedWords(count, userId, lang) {
  const lengths = Array.from({ length: count }, () => LENGTHS[randomInt(LENGTHS.length)]);
  const byLength = new Map();
  for (const n of new Set(lengths)) {
    byLength.set(n, await pickFromPool(n, lengths.filter((x) => x === n).length, userId, 'classic', lang));
  }
  return lengths.map((n) => byLength.get(n).shift());
}

async function pickFromPool(length, count, userId, mode, lang, extraWhere = '') {
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000);
  const [base, baseParams] =
    mode === 'meaning' ? ['meaning_active = 1', []] : ['word_length = ? AND active = 1', [length]];
  const pool = `lang = ? AND ${base}${extraWhere}`;
  const poolParams = [langOf(lang), ...baseParams];
  // Meaning mode prefers words whose clue is already stored (no live TDK call needed).
  const order = mode === 'meaning' ? 'ORDER BY (clue IS NULL), RAND()' : 'ORDER BY RAND()';

  let rows = await query(
    `SELECT id FROM words
      WHERE ${pool}
        AND id NOT IN (
          SELECT item_id FROM seen_words WHERE user_id = ? AND kind = 'w' AND seen_at >= ?)
      ${order} LIMIT ?`,
    [...poolParams, userId, since, count],
  );
  if (rows.length < count) {
    rows = await query(`SELECT id FROM words WHERE ${pool} ${order} LIMIT ?`, [...poolParams, count]);
  }
  if (rows.length < count) {
    throw new ApiError(500, 'Kelime listesi yüklenmemiş. "npm run words:build" ve "npm run db:setup" çalıştırın.');
  }
  return rows.map((r) => r.id);
}

/**
 * Deyim / Atasözü (Idiom / Proverb): random active phrases of that kind and language, skipping the
 * ones this player had in the last 30 days while enough others remain. Returns phrase ids.
 */
async function pickPhraseIds(kind, count, userId, lang) {
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000);
  let rows = await query(
    `SELECT id FROM phrases
      WHERE kind = ? AND lang = ? AND active = 1
        AND id NOT IN (
          SELECT item_id FROM seen_words WHERE user_id = ? AND kind = 'p' AND seen_at >= ?)
      ORDER BY RAND() LIMIT ?`,
    [kind, langOf(lang), userId, since, count],
  );
  if (rows.length < count) {
    rows = await query('SELECT id FROM phrases WHERE kind = ? AND lang = ? AND active = 1 ORDER BY RAND() LIMIT ?', [
      kind,
      langOf(lang),
      count,
    ]);
  }
  if (rows.length < count) {
    throw new ApiError(500, 'Deyim ve atasözü listesi yüklenmemiş. "npm run words:build" ve "npm run db:setup" çalıştırın.');
  }
  return rows.map((r) => r.id);
}

/** Phrase ids → the hidden words' ids, in the same order (inside a transaction). */
export async function phraseWordIds(conn, phraseIds) {
  if (!phraseIds.length) return [];
  const [rows] = await conn.query('SELECT id, word_id FROM phrases WHERE id IN (?)', [phraseIds]);
  const byId = new Map(rows.map((r) => [r.id, r.word_id]));
  return phraseIds.map((id) => {
    if (!byId.has(id)) throw new ApiError(500, 'Deyim bulunamadı.');
    return byId.get(id);
  });
}

/**
 * English meaning mode. Every word normally has its definition stored (Open English WordNet,
 * loaded by db:setup), so no dictionary request is needed. Only for words without a stored
 * definition (older data) is dictionaryapi.dev asked, at most a few times; a word leaves the
 * meaning pool only when the dictionary really has no usable definition, never because the
 * service was slow or down.
 */
async function pickEnglishMeaningWords(count, userId) {
  try {
    return await pickFromPool(0, count, userId, 'meaning', 'en', ' AND clue IS NOT NULL');
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
  }
  const rows = await query(
    `SELECT id, word, clue FROM words WHERE lang = 'en' AND meaning_active = 1
      ORDER BY (clue IS NULL), RAND() LIMIT ?`,
    [count + 4],
  );
  const chosen = [];
  for (const r of rows) {
    if (chosen.length >= count) break;
    if (r.clue) {
      chosen.push(r.id);
      continue;
    }
    const { status, clue } = await lookupEnglishClue(r.word);
    if (clue) {
      await query('UPDATE words SET clue = ? WHERE id = ?', [clue, r.id]);
      chosen.push(r.id);
    } else if (status !== 'unavailable') {
      await query('UPDATE words SET meaning_active = 0 WHERE id = ?', [r.id]);
    }
  }
  if (chosen.length < count) throw new ApiError(503, 'İngilizce anlamlar şu anda yüklenemedi, lütfen tekrar deneyin.');
  return chosen;
}

/** Create a game with the given secret words. Returns the new game id. */
export async function createGame(options) {
  return withTransaction((conn) => insertGame(conn, options));
}

/**
 * Insert a game inside an open transaction. `authorIds` (Rakibine sor modu) records
 * which player submitted each word, in the same order as `wordIds`.
 * Deyim / Atasözü: `wordIds` are phrase ids (pickWordIds); each game word is the phrase's hidden word.
 */
export async function insertGame(
  conn,
  { userId, length, type, wordIds, roomId = null, mode = 'classic', authorIds = null, lang = 'tr' },
) {
  const phrases = isPhraseMode(mode);
  const ids = phrases ? await phraseWordIds(conn, wordIds) : wordIds;
  const [res] = await conn.query(
    `INSERT INTO games (user_id, room_id, word_length, type, mode, lang, status, word_count, started_at)
     VALUES (?, ?, ?, ?, ?, ?, 'playing', ?, ?)`,
    [userId, roomId, isClueMode(mode) ? 0 : length, type, mode, langOf(lang), ids.length, new Date()],
  );
  const gameId = res.insertId;
  await conn.query('INSERT INTO game_words (game_id, position, word_id, author_id, phrase_id) VALUES ?', [
    ids.map((wordId, i) => [gameId, i, wordId, authorIds?.[i] ?? null, phrases ? wordIds[i] : null]),
  ]);
  // Remember what this player had, so their next games pick other words for a while (seen_words;
  // games are deleted right after they end, this short list stays 30 days). Rakibine sor words are players'.
  if (mode !== 'opponent' && ids.length) {
    const now = new Date();
    await conn.query('INSERT INTO seen_words (user_id, kind, item_id, seen_at) VALUES ? ON DUPLICATE KEY UPDATE seen_at = VALUES(seen_at)', [
      (phrases ? wordIds : ids).map((id) => [userId, phrases ? 'p' : 'w', id, now]),
    ]);
  }
  return gameId;
}

/** Create the player's game for a room, or return the one they already have. */
export async function createRoomGame({ userId, room, wordIds }) {
  try {
    return await createGame({
      userId,
      length: room.word_length,
      type: room.type,
      mode: room.mode,
      lang: room.lang,
      wordIds,
      roomId: room.id,
    });
  } catch (err) {
    if (!isDuplicateError(err)) throw err;
    const [existing] = await query('SELECT id FROM games WHERE room_id = ? AND user_id = ?', [room.id, userId]);
    return existing.id;
  }
}

async function loadGame(gameId, userId) {
  const id = Number(gameId);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'Oyun bulunamadı.');
  const rows = await query(
    `SELECT g.*, r.code AS room_code, r.ends_at AS room_ends_at
       FROM games g LEFT JOIN rooms r ON r.id = g.room_id
      WHERE g.id = ?`,
    [id],
  );
  const game = rows[0];
  if (!game || game.user_id !== userId) throw new ApiError(404, 'Oyun bulunamadı.');
  return game;
}

function roomExpired(game, now = new Date()) {
  return Boolean(game.room_ends_at) && now >= new Date(game.room_ends_at);
}

/**
 * End a game whose multiplayer challenge ran out of time. Words not finished
 * count as missed; there is no time bonus.
 */
export async function finishExpiredGame(gameId, endsAt) {
  const awards = [];
  await withTransaction(async (conn) => {
    const [[game]] = await conn.query('SELECT * FROM games WHERE id = ? FOR UPDATE', [gameId]);
    if (!game || game.status !== 'playing') return;
    if (modeOf(game.mode) === 'opponent') {
      // Words this player never solved count as "not guessed": their authors get points.
      const [open] = await conn.query(
        'SELECT author_id FROM game_words WHERE game_id = ? AND finished = 0 AND author_id IS NOT NULL',
        [gameId],
      );
      for (const { author_id } of open) awards.push([game.room_id, author_id, game.word_length]);
    }
    await conn.query('UPDATE game_words SET finished = 1 WHERE game_id = ? AND finished = 0', [gameId]);
    await conn.query(
      `UPDATE games SET status = 'finished', finished_at = ?, current_position = word_count WHERE id = ?`,
      [new Date(Math.min(Date.now(), new Date(endsAt).getTime())), gameId],
    );
  });
  for (const award of awards) await awardAuthor(...award);
}

/** Everything the board needs. Secret words are only included once that word is over. */
export async function getGameState(gameId, userId) {
  let game = await loadGame(gameId, userId);
  if (modeOf(game.mode) === 'letters') return lettersState(game);
  if (modeOf(game.mode) === 'grid') return gridState(game);
  if (modeOf(game.mode) === 'tornado') return tornadoState(game);
  if (modeOf(game.mode) === 'wordcalc') return wordcalcState(game);
  if (game.status === 'playing' && roomExpired(game)) {
    await finishExpiredGame(game.id, game.room_ends_at);
    game = await loadGame(gameId, userId);
  }

  const mode = modeOf(game.mode);
  const lang = langOf(game.lang);
  const words = await query(
    `SELECT gw.position, gw.finished, gw.solved, gw.guesses_used, gw.revealed, gw.free_revealed, gw.extra_guesses,
            w.id AS word_id, w.word, w.clue,
            ua.username AS author, p.masked AS phrase, p.meaning AS phrase_meaning
       FROM game_words gw JOIN words w ON w.id = gw.word_id
       LEFT JOIN users ua ON ua.id = gw.author_id
       LEFT JOIN phrases p ON p.id = gw.phrase_id
      WHERE gw.game_id = ? ORDER BY gw.position`,
    [game.id],
  );
  const guesses = await query(
    'SELECT position, guess, pattern FROM guesses WHERE game_id = ? ORDER BY id',
    [game.id],
  );
  const gameOver = game.status === 'finished';
  const visible = words.filter((w) => gameOver || w.position <= game.current_position);
  // Tries depend on each word's length (Karışık games mix lengths); the top-level value is the current word's.
  const current = words.find((w) => w.position === game.current_position) ?? words.at(-1);

  // Meaning mode: every visible word needs its clue (stored, or fetched once from TDK / dictionaryapi.dev).
  if (mode === 'meaning') {
    for (const w of visible) w.clue = await ensureClue(w.word_id, w.word, w.clue, lang);
  }
  const noClue = t(lang, 'noClue');

  return {
    id: game.id,
    mode,
    lang,
    length: game.word_length,
    type: game.type,
    status: game.status,
    roomCode: game.room_code ?? null,
    endsAt: game.room_ends_at ?? null,
    startedAt: game.started_at,
    finishedAt: game.finished_at,
    score: game.score,
    timeBonus: game.time_bonus,
    wordsCorrect: game.words_correct,
    wordCount: game.word_count,
    currentPosition: game.current_position,
    maxGuesses: maxGuessesFor(mode, current ? letterCount(current.word) : game.word_length) + Number(current?.extra_guesses ?? 0),
    serverNow: new Date(),
    words: visible.map((w) => {
      const finished = Boolean(w.finished) || gameOver;
      const length = letterCount(w.word);
      const shown = parseRevealed(w.revealed).filter((i) => i < length);
      const paid = Math.max(0, shown.length - Number(w.free_revealed ?? 0)); // free letters (ads) cost nothing
      const extra = Number(w.extra_guesses ?? 0);
      const open = !finished && game.status === 'playing';
      const letters = [...displayFor(lang, w.word)];
      return {
        position: w.position,
        length,
        clue: mode === 'meaning' ? w.clue ?? noClue : isPhraseMode(mode) ? w.phrase_meaning ?? noClue : null,
        phrase: isPhraseMode(mode) ? w.phrase ?? null : null,
        // "Harf al": the letters bought so far, in their places ('' = still hidden).
        hint: isClueMode(mode) ? letters.map((ch, i) => (shown.includes(i) ? ch : '')) : null,
        // Klasik (and Karışık), Android app, games alone: the first letter bought with an ad, then fixed
        // in the row being typed.
        firstLetter: mode === 'classic' && shown.includes(0) ? letters[0] ?? null : null,
        canAdFirst: mode === 'classic' && open && !game.room_id && !shown.includes(0),
        // the first letter without an ad (website, app buyers, and every Klasik room)
        canBuyFirst: mode === 'classic' && open && !shown.includes(0),
        revealed: shown.length,
        // Every letter was bought: the word ended with 0 points.
        allRevealed: isClueMode(mode) && shown.length >= length,
        canHint: isClueMode(mode) && open && shown.length < length,
        // Android app, games played alone: watch an ad for a free letter (never the last one) or,
        // in Klasik / Karışık, one more guess (once per word).
        canAdHint: isClueMode(mode) && open && !game.room_id && length - shown.length > 1,
        canAdGuess: mode === 'classic' && open && !game.room_id && extra < MAX_EXTRA_GUESSES,
        freeRevealed: Math.min(shown.length, Number(w.free_revealed ?? 0)),
        author: mode === 'opponent' ? w.author ?? '—' : null,
        finished,
        solved: Boolean(w.solved),
        maxGuesses: maxGuessesFor(mode, length) + extra,
        guessesUsed: w.guesses_used,
        points: pointsFor(mode, length, w.guesses_used, Boolean(w.solved), paid, extra),
        answer: finished ? displayFor(lang, w.word) : null,
        guesses: guesses
          .filter((g) => g.position === w.position)
          .map((g) => ({ guess: displayFor(lang, g.guess), pattern: g.pattern })),
      };
    }),
  };
}

/** Check a guess, record it, and move the game forward. */
export async function submitGuess(gameId, userId, rawGuess) {
  const game = await loadGame(gameId, userId);
  if (modeOf(game.mode) === 'letters') {
    const result = await submitLettersWord(game, rawGuess);
    return { result, state: await getGameState(game.id, userId) };
  }
  if (modeOf(game.mode) === 'grid' || modeOf(game.mode) === 'tornado') {
    const submit = modeOf(game.mode) === 'grid' ? submitGridWord : submitTornadoWord;
    const result = await submit(game, rawGuess);
    return { result, state: await getGameState(game.id, userId) };
  }
  const lang = langOf(game.lang);
  const guess = normalizeFor(lang, rawGuess);
  const mode = modeOf(game.mode);

  if (game.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
  if (roomExpired(game)) {
    await finishExpiredGame(game.id, game.room_ends_at);
    throw new ApiError(409, 'Süre doldu, meydan okuma bitti.');
  }
  if (!isLettersFor(lang, guess)) {
    throw new ApiError(400, onlyLettersMessage(lang));
  }

  // Classic and Rakibine sor: the guess has the word's length and must be in the dictionary
  // (Karışık games: the length of the current word). Clue modes (Kelime anlamı, Deyim, Atasözü):
  // any word is accepted, only the right one counts; only the length has to match.
  if (!isClueMode(mode)) {
    let expected = game.word_length;
    if (expected === MIX_LENGTH) {
      const [cur] = await query(
        'SELECT w.word FROM game_words gw JOIN words w ON w.id = gw.word_id WHERE gw.game_id = ? AND gw.position = ?',
        [game.id, game.current_position],
      );
      expected = cur ? letterCount(cur.word) : 0;
    }
    if (letterCount(guess) !== expected) throw new ApiError(400, `Kelime ${expected} harfli olmalı.`);
    if (!(await isValidWordFor(lang, guess))) {
      throw new ApiError(422, `"${displayFor(lang, guess)}" sözlükte bulunamadı.`);
    }
  }

  const result = await withTransaction(async (conn) => {
    const now = new Date();
    // Lock the game row so two quick submissions can't both count.
    const [[g]] = await conn.query('SELECT * FROM games WHERE id = ? FOR UPDATE', [game.id]);
    if (g.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');

    const pos = g.current_position;
    const [[gw]] = await conn.query(
      `SELECT w.word, gw.author_id, gw.revealed, gw.free_revealed, gw.extra_guesses FROM game_words gw JOIN words w ON w.id = gw.word_id
        WHERE gw.game_id = ? AND gw.position = ?`,
      [g.id, pos],
    );
    const length = letterCount(gw.word);
    const maxGuesses = maxGuessesFor(mode, length) + Number(gw.extra_guesses ?? 0);
    if (letterCount(guess) !== length) {
      throw new ApiError(400, `Kelime ${length} harfli olmalı.`);
    }
    const [[{ n }]] = await conn.query(
      'SELECT COUNT(*) AS n FROM guesses WHERE game_id = ? AND position = ?',
      [g.id, pos],
    );
    const attempt = Number(n) + 1;
    if (attempt > maxGuesses) throw new ApiError(409, 'Tahmin hakkınız kalmadı.');

    const solved = guess === gw.word;
    // Classic: green/yellow/gray per letter. Clue modes: all green when right, all gray when wrong.
    const pattern = isClueMode(mode) ? (solved ? 'g' : 'b').repeat(length) : evaluateGuess(guess, gw.word);
    await conn.query(
      'INSERT INTO guesses (game_id, position, guess, pattern, created_at) VALUES (?, ?, ?, ?, ?)',
      [g.id, pos, guess, pattern, now],
    );

    const out = {
      pattern,
      solved,
      wordFinished: false,
      gameFinished: false,
      points: 0,
      timeBonus: 0,
      answer: null,
      triesLeft: maxGuesses - attempt,
    };
    if (!solved && attempt < maxGuesses) return out;

    // This word is over (solved, or all guesses used). Bought letters lower the points; a word
    // whose letters were all bought is worth 0 and doesn't count as found.
    // (free_revealed: letters from ads before v1.43 cost nothing; since then every letter costs points)
    const revealed = Math.max(0, parseRevealed(gw.revealed).length - Number(gw.free_revealed ?? 0));
    const points = pointsFor(mode, length, attempt, solved, revealed, Number(gw.extra_guesses ?? 0));
    const earned = solved && hintFactor(revealed, length) > 0;
    await closeWord(conn, g, mode, { solved, attempt, points, earned, now }, out);
    Object.assign(out, { wordFinished: true, points, answer: displayFor(lang, gw.word) });
    // Rakibine sor: the word's author scores when an opponent fails to guess it
    // (credited after this transaction, so two players' games are never locked together).
    if (mode === 'opponent' && !solved && gw.author_id) {
      out.authorAward = [g.room_id, gw.author_id, length];
    }
    return out;
  });

  if (result.authorAward) {
    await awardAuthor(...result.authorAward);
    delete result.authorAward;
  }
  return { result, state: await getGameState(game.id, userId) };
}

/**
 * The current word is over: store it, add its points, move to the next word, and finish the game
 * (with the series time bonus) after the last one. Sets gameFinished / timeBonus on `out`.
 */
async function closeWord(conn, g, mode, { solved, attempt, points, earned, now }, out) {
  const pos = g.current_position;
  const nextPos = pos + 1;
  const wordsCorrect = g.words_correct + (earned ? 1 : 0);
  await conn.query(
    'UPDATE game_words SET finished = 1, solved = ?, guesses_used = ? WHERE game_id = ? AND position = ?',
    [solved ? 1 : 0, attempt, g.id, pos],
  );
  await conn.query(
    'UPDATE games SET current_position = ?, words_correct = ?, score = score + ? WHERE id = ?',
    [nextPos, wordsCorrect, points, g.id],
  );
  if (nextPos < g.word_count) return;
  const seconds = Math.round((now.getTime() - new Date(g.started_at).getTime()) / 1000);
  let bonus = 0;
  if (g.type === 'serial' && mode !== 'opponent') {
    bonus = isClueMode(mode)
      ? meaningTimeBonus(seconds, await foundShare(conn, g.id), g.word_count, [].concat(await gameWordLengths(conn, g)))
      : serialTimeBonus(await gameWordLengths(conn, g), seconds, wordsCorrect, g.word_count);
  }
  await conn.query(
    `UPDATE games SET status = 'finished', finished_at = ?, time_bonus = ?, score = score + ? WHERE id = ?`,
    [now, bonus, bonus, g.id],
  );
  Object.assign(out, { gameFinished: true, timeBonus: bonus });
}

/**
 * Clue modes: how many words were found, counting a word found after buying letters only partly
 * (2 of 5 letters bought → 0.6). Used for the series time bonus, so buying letters can't earn it.
 */
async function foundShare(conn, gameId) {
  const [rows] = await conn.query(
    'SELECT gw.solved, gw.revealed, gw.free_revealed, w.word FROM game_words gw JOIN words w ON w.id = gw.word_id WHERE gw.game_id = ?',
    [gameId],
  );
  return rows.reduce(
    (sum, r) =>
      sum + (r.solved ? hintFactor(Math.max(0, parseRevealed(r.revealed).length - Number(r.free_revealed ?? 0)), letterCount(r.word)) : 0),
    0,
  );
}

/**
 * "Harf al": show one more letter of the current word, at a random hidden position.
 * Clue modes only (Kelime anlamı, Deyim, Atasözü). Taking the last hidden letter ends the word
 * at once with 0 points (and the game, after its last word). Returns { result, state }.
 */
export async function revealLetter(gameId, userId) {
  const game = await loadGame(gameId, userId);
  const mode = modeOf(game.mode);
  if (!isClueMode(mode)) throw new ApiError(400, 'Bu modda harf alınamaz.');
  if (game.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
  if (roomExpired(game)) {
    await finishExpiredGame(game.id, game.room_ends_at);
    throw new ApiError(409, 'Süre doldu, meydan okuma bitti.');
  }
  const result = await withTransaction(async (conn) => {
    const [[g]] = await conn.query('SELECT * FROM games WHERE id = ? FOR UPDATE', [game.id]);
    if (g.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
    const [[gw]] = await conn.query(
      `SELECT w.word, gw.revealed, gw.finished FROM game_words gw JOIN words w ON w.id = gw.word_id
        WHERE gw.game_id = ? AND gw.position = ?`,
      [game.id, g.current_position],
    );
    if (!gw || gw.finished) throw new ApiError(409, 'Bu kelime bitti.');
    const length = letterCount(gw.word);
    const shown = parseRevealed(gw.revealed).filter((i) => i < length);
    const hidden = Array.from({ length }, (_, i) => i).filter((i) => !shown.includes(i));
    if (hidden.length === 0) throw new ApiError(409, 'Bütün harfler açıldı.');
    const pick = hidden[randomInt(hidden.length)];
    await conn.query('UPDATE game_words SET revealed = ? WHERE game_id = ? AND position = ?', [
      [...shown, pick].sort((a, b) => a - b).join(','),
      game.id,
      g.current_position,
    ]);
    const out = { wordFinished: false, gameFinished: false, allRevealed: false, points: 0, timeBonus: 0, answer: null };
    if (hidden.length > 1) return out;

    // That was the last hidden letter: the word is over, worth 0 and not found; no more guesses.
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM guesses WHERE game_id = ? AND position = ?', [
      g.id,
      g.current_position,
    ]);
    await closeWord(conn, g, mode, { solved: false, attempt: Number(n), points: 0, earned: false, now: new Date() }, out);
    Object.assign(out, { wordFinished: true, allRevealed: true, answer: displayFor(langOf(game.lang), gw.word) });
    return out;
  });
  return { result, state: await getGameState(game.id, userId) };
}

/** Lengths of the game's words (one length, or each word's own in Karışık). */
async function gameWordLengths(conn, g) {
  if (g.word_length !== MIX_LENGTH) return g.word_length;
  const [rows] = await conn.query(
    'SELECT w.word FROM game_words gw JOIN words w ON w.id = gw.word_id WHERE gw.game_id = ? ORDER BY gw.position',
    [g.id],
  );
  return rows.map((r) => letterCount(r.word));
}

/** Word builder, Kelime Avı, Kelime Kasırgası: the player ends their game early. */
export async function finishGame(gameId, userId) {
  const game = await loadGame(gameId, userId);
  const mode = modeOf(game.mode);
  if (mode === 'letters') await finishLettersGame(game.id);
  else if (mode === 'grid' || mode === 'tornado') await finishModeGame(game.id);
  else throw new ApiError(400, 'Geçersiz istek.');
  return getGameState(game.id, userId);
}

/** Bir kelime bir işlem: { action: 'word', word, joker } | { action: 'calc', steps } | { action: 'pass' }. */
export async function playWordcalc(gameId, userId, body) {
  const game = await loadGame(gameId, userId);
  if (modeOf(game.mode) !== 'wordcalc') throw new ApiError(400, 'Geçersiz istek.');
  let result = null;
  if (body?.action === 'word') result = await submitWordcalcWord(game, body.word, body.joker);
  else if (body?.action === 'calc') result = await submitWordcalcCalc(game, body.steps);
  else if (body?.action === 'pass') await passWordcalcStage(game);
  else throw new ApiError(400, 'Geçersiz istek.');
  return { result, state: await getGameState(game.id, userId) };
}

/** Rakibine sor: add author points to the author's own game in the same room (one atomic update). */
async function awardAuthor(roomId, authorId, length) {
  await query('UPDATE games SET score = score + ? WHERE room_id = ? AND user_id = ?', [
    authorPoints(length),
    roomId,
    authorId,
  ]);
}

/**
 * Klasik's first letter or one more guess without an ad: the first letter on the website and in
 * rooms, both in the Android app with "Reklamları kaldır" (the page decides what it offers). One more
 * guess only in games alone. Costs points like the ad versions.
 */
export async function buyHelp(gameId, userId, kind) {
  if (kind !== 'first' && kind !== 'guess') throw new ApiError(400, 'Geçersiz istek.');
  // the first letter also in Klasik rooms ("Arkadaşlarınla oyna", "Oyuncu bul"): same for everyone, no ads
  const position = await adRewardPosition(gameId, userId, kind, { allowRoom: kind === 'first' });
  const given = await withTransaction((conn) => applyAdReward(conn, Number(gameId), position, kind));
  if (!given) throw new ApiError(409, 'Bu kelime bitti.');
  return { result: { given: true }, state: await getGameState(gameId, userId) };
}

/** One more guess per word for a watched ad (Klasik / Karışık, games played alone). */
export const MAX_EXTRA_GUESSES = 1;

/**
 * Can the current word of this game get an ad reward of `kind` ('hint' | 'guess' | 'first')? Returns its
 * position, or throws. Games played alone only (in a room it would be unfair to the others).
 */
export async function adRewardPosition(gameId, userId, kind, { allowRoom = false } = {}) {
  const game = await loadGame(gameId, userId);
  const mode = modeOf(game.mode);
  if (game.room_id && !allowRoom) throw new ApiError(400, 'Reklam ödülü sadece tek oyunculu oyunlarda var.');
  if (game.room_id && roomExpired(game)) {
    await finishExpiredGame(game.id, game.room_ends_at);
    throw new ApiError(409, 'Süre doldu, meydan okuma bitti.');
  }
  if (game.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
  if (kind === 'hint' ? !isClueMode(mode) : kind === 'guess' || kind === 'first' ? mode !== 'classic' : true) {
    throw new ApiError(400, 'Geçersiz istek.');
  }
  const [gw] = await query(
    `SELECT w.word, gw.revealed, gw.finished, gw.extra_guesses FROM game_words gw JOIN words w ON w.id = gw.word_id
      WHERE gw.game_id = ? AND gw.position = ?`,
    [game.id, game.current_position],
  );
  if (!gw || gw.finished) throw new ApiError(409, 'Bu kelime bitti.');
  if (kind === 'hint' && letterCount(gw.word) - parseRevealed(gw.revealed).length <= 1) throw new ApiError(409, 'Bütün harfler açıldı.');
  if (kind === 'guess' && Number(gw.extra_guesses) >= MAX_EXTRA_GUESSES) throw new ApiError(409, 'Bu kelime için ek tahmin zaten alındı.');
  if (kind === 'first' && parseRevealed(gw.revealed).includes(0)) throw new ApiError(409, 'İlk harf zaten açık.');
  return game.current_position;
}

/**
 * Give help on word `position` (still the current word), for a watched ad or (Android app with
 * "Reklamları kaldır") directly: a letter (never the last hidden one), Klasik's first letter or one
 * more guess. All of them lower the word's points (pointsFor). Runs inside the caller's transaction.
 * Returns false when it no longer applies (the word moved on or ended meanwhile).
 */
export async function applyAdReward(conn, gameId, position, kind) {
  const [[g]] = await conn.query('SELECT * FROM games WHERE id = ? FOR UPDATE', [gameId]);
  if (!g || g.status !== 'playing' || g.current_position !== position) return false;
  const [[gw]] = await conn.query(
    `SELECT w.word, gw.revealed, gw.free_revealed, gw.extra_guesses, gw.finished FROM game_words gw JOIN words w ON w.id = gw.word_id
      WHERE gw.game_id = ? AND gw.position = ?`,
    [gameId, position],
  );
  if (!gw || gw.finished) return false;
  if (kind === 'guess') {
    if (Number(gw.extra_guesses) >= MAX_EXTRA_GUESSES) return false;
    await conn.query('UPDATE game_words SET extra_guesses = extra_guesses + 1 WHERE game_id = ? AND position = ?', [gameId, position]);
    return true;
  }
  const length = letterCount(gw.word);
  const shown = parseRevealed(gw.revealed).filter((i) => i < length);
  const hidden = Array.from({ length }, (_, i) => i).filter((i) => !shown.includes(i));
  if (hidden.length <= 1) return false;
  // Klasik: the first letter (once per word); clue modes: a random hidden letter
  if (kind === 'first' && shown.includes(0)) return false;
  const pick = kind === 'first' ? 0 : hidden[randomInt(hidden.length)];
  await conn.query('UPDATE game_words SET revealed = ? WHERE game_id = ? AND position = ?', [
    [...shown, pick].sort((a, b) => a - b).join(','),
    gameId,
    position,
  ]);
  return true;
}
