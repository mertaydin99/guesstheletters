// Kelime türet / Word builder: 10 letters, 3 minutes, make as many dictionary words as you can.
//
//   round  → 10 letters from a shuffled common 10-letter word of the game's language, so a
//            10-letter word is always possible. (Until the 10-letter list is loaded: a common
//            8-letter word plus 2 frequent letters.)
//   words  → 3-10 letters, each board letter used at most once per word, and every word is checked
//            in the dictionary (Turkish: stored TDK copy, then the TDK API; English: dictionaryapi.dev,
//            with the ENABLE list as fallback). Points by length (LETTERS_POINTS in scoring.js).
//            A word counts once per player.
//   rooms  → everyone in a room gets the same round; each player scores their own words.
//
// Like the rest of the game there is no background timer: a game whose 3 minutes are over
// is closed the next time it's loaded.

import { query, withTransaction, isDuplicateError } from './db.js';
import { ApiError } from './errors.js';
import { displayFor, isLettersFor, langOf, normalizeFor, onlyLettersMessage } from './lang.js';
import { isValidWordFor } from './validate.js';
import { LETTERS_COUNT, LETTERS_MIN, lettersPoints } from './scoring.js';
import { checkWord, extraLetters, lettersEndsAt, lettersOf, shuffleLetters } from './letters-rules.js';

const GRACE_MS = 2000; // a word sent in the last second still counts

/** Pick the letters for a new round. Returns the round id. */
export async function createLetterRound(rawLang) {
  const lang = langOf(rawLang);
  let [seed] = await query('SELECT word FROM words WHERE lang = ? AND letters_seed = 1 ORDER BY RAND() LIMIT 1', [lang]);
  let letters;
  if (seed) {
    letters = shuffleLetters(seed.word);
  } else {
    // No 10-letter list loaded yet: a common 8-letter word plus two frequent letters.
    [seed] = await query(
      `SELECT word FROM words WHERE lang = ? AND word_length = 8 AND (active = 1 OR meaning_active = 1)
        ORDER BY RAND() LIMIT 1`,
      [lang],
    );
    if (!seed) throw new ApiError(500, 'Kelime listesi yüklenmemiş.');
    const base = lettersOf(seed.word);
    letters = shuffleLetters([...base, ...extraLetters(lang, LETTERS_COUNT - base.length)]);
  }

  const res = await query(
    'INSERT INTO letter_rounds (lang, letters, seed_word, possible, created_at) VALUES (?, ?, ?, NULL, ?)',
    [lang, letters.join(''), seed.word, new Date()],
  );
  return res.insertId;
}

async function loadRound(roundId) {
  const [row] = await query('SELECT * FROM letter_rounds WHERE id = ?', [roundId]);
  if (!row) throw new ApiError(404, 'Oyun bulunamadı.');
  return { id: row.id, lang: langOf(row.lang), letters: lettersOf(row.letters) };
}

/** Insert a Word builder game inside an open transaction. */
export async function insertLettersGame(conn, { userId, roundId, roomId = null, lang }) {
  const [res] = await conn.query(
    `INSERT INTO games (user_id, room_id, word_length, type, mode, lang, status, word_count, round_id, started_at)
     VALUES (?, ?, ?, 'single', 'letters', ?, 'playing', 0, ?, ?)`,
    [userId, roomId, LETTERS_COUNT, langOf(lang), roundId, new Date()],
  );
  return res.insertId;
}

/** Single player: new round + game. In a room: the room's round (returns the existing game if any). */
export async function createLettersGame({ userId, lang, roomId = null, roundId = null }) {
  const round = roundId ?? (await createLetterRound(lang));
  try {
    return await withTransaction((conn) => insertLettersGame(conn, { userId, roundId: round, roomId, lang }));
  } catch (err) {
    if (!roomId || !isDuplicateError(err)) throw err;
    const [existing] = await query('SELECT id FROM games WHERE room_id = ? AND user_id = ?', [roomId, userId]);
    return existing.id;
  }
}

export { lettersEndsAt };

/** Close the game (time up, or the player pressed "Finish"). */
export async function finishLettersGame(gameId, at = new Date()) {
  await query(`UPDATE games SET status = 'finished', finished_at = ? WHERE id = ? AND status = 'playing'`, [at, gameId]);
}

/** Close every game in the room whose time is up (for the room standings). */
export async function finishDueLettersGames(roomId) {
  const rows = await query(
    `SELECT g.id, g.started_at, r.ends_at AS room_ends_at FROM games g JOIN rooms r ON r.id = g.room_id
      WHERE g.room_id = ? AND g.status = 'playing'`,
    [roomId],
  );
  const now = Date.now();
  for (const g of rows) {
    const end = lettersEndsAt(g);
    if (now >= end.getTime()) await finishLettersGame(g.id, end);
  }
}

/** Everything the Word builder screen needs. `game` is a row from loadGame (with room fields). */
export async function lettersState(game) {
  const endsAt = lettersEndsAt(game);
  if (game.status === 'playing' && Date.now() >= endsAt.getTime()) {
    await finishLettersGame(game.id, endsAt);
    game = { ...game, status: 'finished', finished_at: endsAt };
  }
  const lang = langOf(game.lang);
  const round = await loadRound(game.round_id);
  const found = await query('SELECT word, points FROM letter_words WHERE game_id = ? ORDER BY created_at, word', [
    game.id,
  ]);

  return {
    id: game.id,
    mode: 'letters',
    lang,
    length: LETTERS_COUNT,
    type: 'single',
    status: game.status,
    roomCode: game.room_code ?? null,
    endsAt,
    startedAt: game.started_at,
    finishedAt: game.finished_at,
    score: game.score,
    timeBonus: 0,
    wordsCorrect: game.words_correct,
    wordCount: game.word_count,
    currentPosition: 0,
    maxGuesses: 0,
    words: [],
    serverNow: new Date(),
    letters: round.letters.map((ch) => displayFor(lang, ch)),
    minLength: LETTERS_MIN,
    maxLength: LETTERS_COUNT,
    found: found.map((f) => ({ word: displayFor(lang, f.word), points: f.points })),
  };
}

const REASONS = {
  short: `En az ${LETTERS_MIN} harfli bir kelime yazın.`,
  long: `En fazla ${LETTERS_COUNT} harf kullanabilirsiniz.`,
  letters: 'Bu kelime verilen harflerle yazılamaz.',
  found: 'Bu kelimeyi zaten buldunuz.',
};

/** A word submitted in a Word builder game. Returns { result, state } like classic guesses. */
export async function submitLettersWord(game, rawWord) {
  const lang = langOf(game.lang);
  const word = normalizeFor(lang, rawWord);
  if (game.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
  const endsAt = lettersEndsAt(game);
  if (Date.now() > endsAt.getTime() + GRACE_MS) {
    await finishLettersGame(game.id, endsAt);
    throw new ApiError(409, 'Süre doldu.');
  }
  if (!isLettersFor(lang, word)) {
    throw new ApiError(400, onlyLettersMessage(lang));
  }

  const round = await loadRound(game.round_id);
  const foundRows = await query('SELECT word FROM letter_words WHERE game_id = ?', [game.id]);
  const reason = checkWord(word, round.letters, foundRows.map((r) => r.word));
  if (reason) throw new ApiError(400, REASONS[reason]);

  // Every word is checked in the dictionary of the game's language.
  if (!(await isValidWordFor(lang, word))) {
    throw new ApiError(422, `"${displayFor(lang, word)}" sözlükte bulunamadı.`);
  }

  const points = lettersPoints(lettersOf(word).length);
  await withTransaction(async (conn) => {
    const [[g]] = await conn.query('SELECT status FROM games WHERE id = ? FOR UPDATE', [game.id]);
    if (g.status !== 'playing') throw new ApiError(409, 'Bu oyun bitti.');
    try {
      await conn.query('INSERT INTO letter_words (game_id, word, points, created_at) VALUES (?, ?, ?, ?)', [
        game.id,
        word,
        points,
        new Date(),
      ]);
    } catch (err) {
      if (isDuplicateError(err)) throw new ApiError(400, REASONS.found);
      throw err;
    }
    await conn.query(
      `UPDATE games SET score = score + ?, words_correct = LEAST(words_correct + 1, 255),
              word_count = LEAST(word_count + 1, 255) WHERE id = ?`,
      [points, game.id],
    );
  });
  return { word: displayFor(lang, word), points, length: lettersOf(word).length };
}
