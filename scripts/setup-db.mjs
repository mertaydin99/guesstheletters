#!/usr/bin/env node
// Create the tables and load the word lists into MySQL.
//
//   npm run db:setup            (reads DATABASE_URL etc. from .env.local)
//
// Safe to run again: tables are only created if missing, valid words are added,
// and the secret-word pool is synced (words dropped from the list are deactivated,
// not deleted, so old games keep working).

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { connectionOptions } from '../lib/db-config.js';
import { LENGTHS, isTurkishLetters, letterCount, normalizeWord } from '../lib/turkish.js';
import { isLettersFor, normalizeFor } from '../lib/lang.js';
import { hasProfanity, isOffensiveWord } from '../lib/profanity.js';
import { looksForeignWord } from '../lib/foreign-words.js';
import { isFunctionWord } from '../lib/function-words.js';
import { removeUser } from '../lib/account.js';
import { WON_SQL } from '../lib/scores.js';
import { MEANING_WORDS_PER_LANGUAGE, isFitClue } from '../lib/clue-quality.js';

/** Secret words, clues, boards and hidden idiom words never include swear words (lib/profanity.js). */
// Secret words: never offensive, never a foreign word written as in its language ("chat" in Turkish),
// never a grammar word (what, they, from) or, in English, a past form (went, took).
const polite = (lang) => (w) => !isOffensiveWord(w, lang) && !looksForeignWord(w, lang) && !isFunctionWord(w, lang);

const WIKT_LANGS = { de: 'German', fr: 'French', es: 'Spanish', it: 'Italian' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHUNK = 1000;

async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(path.join(root, file), 'utf8'));
  } catch {
    return null;
  }
}

function clean(list, n) {
  return [...new Set((list ?? []).map(normalizeWord))].filter(
    (w) => isTurkishLetters(w) && letterCount(w) === n,
  );
}

async function insertChunks(conn, sql, rows) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    await conn.query(sql, [rows.slice(i, i + CHUNK)]);
  }
}

// Columns added after the first version. Databases created earlier get them here.
const MIGRATIONS = [
  ['users', 'is_bot', 'ALTER TABLE users ADD COLUMN is_bot TINYINT(1) NOT NULL DEFAULT 0'],
  ['games', 'stage_started_at', 'ALTER TABLE games ADD COLUMN stage_started_at DATETIME NULL'],
  ['words', 'meaning_active', 'ALTER TABLE words ADD COLUMN meaning_active TINYINT(1) NOT NULL DEFAULT 0'],
  ['words', 'clue', 'ALTER TABLE words ADD COLUMN clue TEXT NULL'],
  ['rooms', 'mode', "ALTER TABLE rooms ADD COLUMN mode VARCHAR(10) NOT NULL DEFAULT 'classic'"],
  ['games', 'mode', "ALTER TABLE games ADD COLUMN mode VARCHAR(10) NOT NULL DEFAULT 'classic'"],
  ['rooms', 'phase', "ALTER TABLE rooms ADD COLUMN phase VARCHAR(10) NOT NULL DEFAULT 'play'"],
  ['game_words', 'author_id', 'ALTER TABLE game_words ADD COLUMN author_id INT UNSIGNED NULL'],
  ['room_players', 'eliminated', 'ALTER TABLE room_players ADD COLUMN eliminated TINYINT(1) NOT NULL DEFAULT 0'],
  ['words', 'lang', "ALTER TABLE words ADD COLUMN lang VARCHAR(2) NOT NULL DEFAULT 'tr' AFTER id"],
  ['games', 'lang', "ALTER TABLE games ADD COLUMN lang VARCHAR(2) NOT NULL DEFAULT 'tr'"],
  ['rooms', 'lang', "ALTER TABLE rooms ADD COLUMN lang VARCHAR(2) NOT NULL DEFAULT 'tr'"],
  ['rooms', 'matchmaking', 'ALTER TABLE rooms ADD COLUMN matchmaking TINYINT(1) NOT NULL DEFAULT 0'],
  ['rooms', 'deadline_at', 'ALTER TABLE rooms ADD COLUMN deadline_at DATETIME NULL'],
  ['room_players', 'last_seen', 'ALTER TABLE room_players ADD COLUMN last_seen DATETIME NULL'],
  ['rooms', 'round_id', 'ALTER TABLE rooms ADD COLUMN round_id INT UNSIGNED NULL'],
  ['games', 'round_id', 'ALTER TABLE games ADD COLUMN round_id INT UNSIGNED NULL'],
  ['words', 'letters_seed', 'ALTER TABLE words ADD COLUMN letters_seed TINYINT(1) NOT NULL DEFAULT 0'],
  ['users', 'banned_at', 'ALTER TABLE users ADD COLUMN banned_at DATETIME NULL'],
  ['users', 'last_seen', 'ALTER TABLE users ADD COLUMN last_seen DATETIME NULL'],
  ['users', 'has_password', 'ALTER TABLE users ADD COLUMN has_password TINYINT(1) NOT NULL DEFAULT 1'],
  ['users', 'google_sub', 'ALTER TABLE users ADD COLUMN google_sub VARCHAR(64) NULL'],
  ['game_words', 'phrase_id', 'ALTER TABLE game_words ADD COLUMN phrase_id INT UNSIGNED NULL'],
  ['game_words', 'revealed', 'ALTER TABLE game_words ADD COLUMN revealed VARCHAR(40) NULL'],
  ['room_words', 'phrase_id', 'ALTER TABLE room_words ADD COLUMN phrase_id INT UNSIGNED NULL'],
  ['liar_state', 'imposter2_id', 'ALTER TABLE liar_state ADD COLUMN imposter2_id INT UNSIGNED NULL AFTER imposter_id'],
  ['phrases', 'lang', "ALTER TABLE phrases ADD COLUMN lang VARCHAR(2) NOT NULL DEFAULT 'tr' AFTER kind"],
  ['rooms', 'rematch_code', 'ALTER TABLE rooms ADD COLUMN rematch_code CHAR(6) NULL AFTER round_id'],
  ['game_words', 'free_revealed', 'ALTER TABLE game_words ADD COLUMN free_revealed TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER revealed'],
  ['game_words', 'extra_guesses', 'ALTER TABLE game_words ADD COLUMN extra_guesses TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER free_revealed'],
  ['scores', 'won', 'ALTER TABLE scores ADD COLUMN won TINYINT(1) NOT NULL DEFAULT 0 AFTER word_count'],
];

/**
 * Deyim / Atasözü (Idiom / Proverb) modes: data/phrases.json (Turkish, built by "npm run words:build"
 * from the full TDK file) and data/en/phrases.json (English, already built).
 */
async function loadPhrases(conn, lang, file, normalize, isLetters) {
  const phrases = await readJson(file);
  if (!phrases) {
    console.log(`No ${file} yet: run "npm run words:build${lang === 'tr' ? '' : ':' + lang}" to fill the ${lang === 'tr' ? 'Deyim and Atasözü' : 'Idiom and Proverb'} modes.`);
    return;
  }
  for (const kind of ['idiom', 'proverb']) {
    const list = (phrases[kind] ?? [])
      .map(([phrase, answer, masked, meaning]) => [String(phrase), normalize(answer), String(masked), String(meaning)])
      .filter(([phrase, answer]) => phrase.length <= 191 && isLetters(answer) && polite(lang)(answer) && !hasProfanity(phrase, lang));
    // The hidden words are ordinary game words (not in the classic or meaning pools).
    const answers = [...new Set(list.map(([, a]) => a))];
    await insertChunks(
      conn,
      'INSERT IGNORE INTO words (lang, word, word_length, active, meaning_active) VALUES ?',
      answers.map((a) => [lang, a, letterCount(a), 0, 0]),
    );
    const idOf = new Map();
    for (let i = 0; i < answers.length; i += CHUNK) {
      const [rows] = await conn.query('SELECT id, word FROM words WHERE lang = ? AND word IN (?)', [lang, answers.slice(i, i + CHUNK)]);
      for (const r of rows) idOf.set(r.word, r.id);
    }
    await conn.query('UPDATE phrases SET active = 0 WHERE kind = ? AND lang = ?', [kind, lang]);
    await insertChunks(
      conn,
      'INSERT INTO phrases (kind, lang, phrase, word_id, masked, meaning, active) VALUES ? ' +
        'ON DUPLICATE KEY UPDATE lang = VALUES(lang), word_id = VALUES(word_id), masked = VALUES(masked), meaning = VALUES(meaning), active = 1',
      list.filter(([, a]) => idOf.has(a)).map(([phrase, a, masked, meaning]) => [kind, lang, phrase, idOf.get(a), masked, meaning, 1]),
    );
    console.log(`${lang} ${kind === 'idiom' ? 'idioms' : 'proverbs'}: ${list.length}.`);
  }
}

/** Kelime türet boards: common 10-letter words (data/letters-seeds.json, data/en/letters-seeds.json). */
async function loadSeeds(conn, lang, file, normalize) {
  const list = await readJson(file);
  if (!Array.isArray(list)) {
    console.log(`No ${file} yet: Kelime türet (${lang}) makes boards from an 8-letter word plus 2 letters.`);
    return;
  }
  const words = [...new Set(list.map(normalize))].filter((w) => [...w].length === 10).filter(polite(lang));
  await conn.query('UPDATE words SET letters_seed = 0 WHERE lang = ?', [lang]);
  await insertChunks(
    conn,
    'INSERT INTO words (lang, word, word_length, active, letters_seed) VALUES ? ON DUPLICATE KEY UPDATE letters_seed = 1',
    words.map((w) => [lang, w, 10, 0, 1]),
  );
  console.log(`Kelime türet (${lang}): ${words.length} 10-letter board words.`);
}

async function hasIndex(conn, table, index) {
  const [rows] = await conn.query(
    'SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1',
    [table, index],
  );
  return rows.length > 0;
}

/** Words are unique per language now (the same spelling can be a Turkish and an English word). */
async function migrateWordKey(conn) {
  if (!(await hasIndex(conn, 'words', 'uq_words_lang_word'))) {
    await conn.query('ALTER TABLE words ADD UNIQUE KEY uq_words_lang_word (lang, word)');
    console.log('Added unique key words(lang, word).');
  }
  if (await hasIndex(conn, 'words', 'uq_words_word')) {
    await conn.query('ALTER TABLE words DROP INDEX uq_words_word');
    console.log('Removed old unique key words(word).');
  }
}

async function migrate(conn) {
  for (const [table, column, ddl] of MIGRATIONS) {
    const [rows] = await conn.query(
      'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      [table, column],
    );
    if (rows.length === 0) {
      await conn.query(ddl);
      console.log(`Added column ${table}.${column}.`);
    }
  }
}

/**
 * Accounts closed from a report before v1.5 were only marked banned_at, so their games still
 * counted on the leaderboards. Delete them now like a ban does today (data gone, email and
 * username kept in banned_accounts so they can't sign up again).
 */
async function purgeBannedAccounts(conn) {
  const [users] = await conn.query('SELECT id, email, username, banned_at FROM users WHERE banned_at IS NOT NULL');
  for (const u of users) {
    await conn.beginTransaction();
    try {
      await conn.query(
        `INSERT INTO banned_accounts (email, username, banned_by, banned_at) VALUES (?, ?, 'report', ?)
         ON DUPLICATE KEY UPDATE username = VALUES(username)`,
        [u.email, u.username, u.banned_at],
      );
      await conn.query(`UPDATE reports SET status = 'done', handled_at = NOW() WHERE reported_id = ? AND status = 'open'`, [u.id]);
      await removeUser(conn, u.id);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    }
  }
  if (users.length) console.log(`Deleted ${users.length} closed (banned) account(s) and their data.`);
}

/**
 * Leaderboards come from the `scores` table now, and games are deleted minutes after they end
 * (lib/cleanup.js). Before the first cleanup: copy every finished game of a real player into
 * scores (so all past results stay on the boards) and the last 30 days' secret words into
 * seen_words (so players don't get the same words again soon); then clean up old records.
 */
async function keepResultsAndClean(conn) {
  // close games whose time ran out while nobody was looking, so their points are kept too
  try {
    const { finishOverdueGames } = await import('../lib/sweep.js');
    let closed = 0;
    for (let i = 0; i < 20; i++) {
      const n = await finishOverdueGames();
      closed += n;
      if (n === 0) break;
    }
    if (closed) console.log(`Closed ${closed} game(s) whose time had run out.`);
  } catch (err) {
    console.warn('Closing overdue games skipped:', err.message);
  }
  const [res] = await conn.query(
    `INSERT INTO scores (game_id, user_id, mode, lang, type, word_length, score, words_correct, word_count, won, finished_at)
     SELECT g.id, g.user_id, g.mode, g.lang, g.type, g.word_length, g.score, g.words_correct, g.word_count, ${WON_SQL}, g.finished_at
       FROM games g JOIN users u ON u.id = g.user_id
      WHERE g.status = 'finished' AND g.finished_at IS NOT NULL AND u.is_bot = 0
     ON DUPLICATE KEY UPDATE score = VALUES(score), words_correct = VALUES(words_correct),
       word_count = VALUES(word_count), won = VALUES(won), finished_at = VALUES(finished_at)`,
  );
  console.log(`Leaderboard results kept: ${res.affectedRows} row(s) written to scores.`);
  const since = new Date(Date.now() - 30 * 86400000);
  await conn.query(
    `INSERT IGNORE INTO seen_words (user_id, kind, item_id, seen_at)
     SELECT g.user_id, IF(gw.phrase_id IS NULL, 'w', 'p'), COALESCE(gw.phrase_id, gw.word_id), g.started_at
       FROM game_words gw JOIN games g ON g.id = gw.game_id
      WHERE g.started_at >= ? AND g.mode <> 'opponent'`,
    [since],
  );
  const { cleanupDatabase } = await import('../lib/cleanup.js');
  const { closePool } = await import('../lib/db.js');
  try {
    let total = {};
    // a big backlog needs several runs (each one deletes in limited batches)
    for (let i = 0; i < 20; i++) {
      const done = await cleanupDatabase();
      const n = Object.values(done).reduce((a, b) => a + b, 0);
      for (const [k, v] of Object.entries(done)) total[k] = (total[k] ?? 0) + v;
      if (n === 0) break;
    }
    const removed = Object.entries(total).filter(([, n]) => n > 0);
    console.log(removed.length ? `Cleaned up old records: ${removed.map(([k, n]) => `${k} ${n}`).join(', ')}.` : 'Nothing old to clean up.');
  } finally {
    await closePool();
  }
}

async function main() {
  const conn = await mysql.createConnection(connectionOptions({ multipleStatements: true }));
  console.log('Connected.');

  const schema = await fs.readFile(path.join(root, 'sql', 'schema.sql'), 'utf8');
  await conn.query(schema);
  await migrate(conn);
  await migrateWordKey(conn);
  // The same idiom can exist in two languages ("carpe diem"): phrases are unique per language.
  if (!(await hasIndex(conn, 'phrases', 'uq_phrases_lang'))) {
    await conn.query('ALTER TABLE phrases ADD UNIQUE KEY uq_phrases_lang (kind, lang, phrase)');
    console.log('Added unique key phrases(kind, lang, phrase).');
  }
  if (await hasIndex(conn, 'phrases', 'uq_phrases')) {
    await conn.query('ALTER TABLE phrases DROP INDEX uq_phrases');
    console.log('Removed old unique key phrases(kind, phrase).');
  }
  if (!(await hasIndex(conn, 'rooms', 'idx_rooms_match'))) {
    await conn.query('ALTER TABLE rooms ADD KEY idx_rooms_match (matchmaking, phase, mode, lang)');
    console.log('Added index rooms(matchmaking, phase, mode, lang).');
  }
  if (!(await hasIndex(conn, 'users', 'idx_users_last_seen'))) {
    await conn.query('ALTER TABLE users ADD KEY idx_users_last_seen (last_seen)');
    console.log('Added index users(last_seen).');
  }
  if (!(await hasIndex(conn, 'room_players', 'idx_room_players_user'))) {
    await conn.query('ALTER TABLE room_players ADD KEY idx_room_players_user (user_id)');
    console.log('Added index room_players(user_id).');
  }
  for (const [table, index, ddl] of [
    ['users', 'idx_users_bot', 'ALTER TABLE users ADD KEY idx_users_bot (is_bot)'],
    ['rooms', 'idx_rooms_ends', 'ALTER TABLE rooms ADD KEY idx_rooms_ends (ends_at)'],
    ['rooms', 'idx_rooms_round', 'ALTER TABLE rooms ADD KEY idx_rooms_round (round_id)'],
    ['games', 'idx_games_cleanup', 'ALTER TABLE games ADD KEY idx_games_cleanup (status, started_at)'],
    ['games', 'idx_games_round', 'ALTER TABLE games ADD KEY idx_games_round (round_id)'],
    ['scores', 'idx_scores_finished', 'ALTER TABLE scores ADD KEY idx_scores_finished (finished_at)'],
    ['users', 'idx_users_created', 'ALTER TABLE users ADD KEY idx_users_created (created_at)'],
    ['users', 'uq_users_google', 'ALTER TABLE users ADD UNIQUE KEY uq_users_google (google_sub)'],
  ]) {
    if (!(await hasIndex(conn, table, index))) {
      await conn.query(ddl);
      console.log(`Added index ${table}.${index}.`);
    }
  }
  await purgeBannedAccounts(conn);
  await keepResultsAndClean(conn);
  console.log('Tables are ready.');

  const valid = await readJson('data/valid-words.json');
  const answers = await readJson('data/answer-words.json');
  if (!valid || !answers) {
    console.log('\nNo word lists in data/ yet. Run "npm run words:build" first, then run this again.');
    await conn.end();
    return;
  }

  for (const n of LENGTHS) {
    const validWords = clean(valid[n], n);
    const answerWords = clean(answers[n], n).filter(polite('tr'));

    // Every secret word must also be accepted as a guess.
    await insertChunks(
      conn,
      'INSERT IGNORE INTO valid_words (word, source) VALUES ?',
      [...new Set([...validWords, ...answerWords])].map((w) => [w, 'tdk-list']),
    );

    await conn.query(`UPDATE words SET active = 0 WHERE word_length = ? AND lang = 'tr'`, [n]);
    await insertChunks(
      conn,
      'INSERT INTO words (word, word_length, active) VALUES ? ON DUPLICATE KEY UPDATE active = 1',
      answerWords.map((w) => [w, n, 1]),
    );
    console.log(`${n} letters: ${validWords.length} valid words, ${answerWords.length} secret words.`);
  }

  // Kelime türet (Word builder) also accepts 3, 9 and 10-letter words.
  for (const [len, list] of Object.entries(valid)) {
    const n = Number(len);
    if (LENGTHS.includes(n)) continue;
    const words = clean(list, n);
    await insertChunks(conn, 'INSERT IGNORE INTO valid_words (word, source) VALUES ?', words.map((w) => [w, 'tdk-list']));
    console.log(`${n} letters: ${words.length} valid words (Kelime türet).`);
  }

  // Kelime anlamı modu: 4-8 letter words with their clue.
  const meaning = await readJson('data/meaning-words.json');
  if (meaning) {
    await conn.query(`UPDATE words SET meaning_active = 0 WHERE lang = 'tr'`);
    for (const [len, list] of Object.entries(fitMeaningLists(meaning, 'tr'))) {
      const n = Number(len);
      const rows = (list ?? [])
        .map(([w, clue]) => [normalizeWord(w), clue])
        .filter(([w]) => isTurkishLetters(w) && letterCount(w) === n && polite('tr')(w))
        .map(([w, clue]) => [w, n, 0, 1, clue ?? null]);
      // New words join with active = 0 (not in the classic pool); existing words keep their classic flag.
      await insertChunks(
        conn,
        'INSERT INTO words (word, word_length, active, meaning_active, clue) VALUES ? ' +
          'ON DUPLICATE KEY UPDATE meaning_active = 1, clue = COALESCE(VALUES(clue), clue)',
        rows,
      );
      console.log(`Meaning mode, ${n} letters: ${rows.length} words.`);
    }
  } else {
    console.log('No data/meaning-words.json yet: run "npm run words:build" to fill Kelime anlamı modu.');
  }

  await loadPhrases(conn, 'tr', 'data/phrases.json', normalizeWord, isTurkishLetters);
  await loadPhrases(conn, 'en', 'data/en/phrases.json', (w) => String(w).toLowerCase(), (w) => /^[a-z]+$/.test(w));
  await loadEnglish(conn);
  await loadSeeds(conn, 'tr', 'data/letters-seeds.json', normalizeWord);
  await loadSeeds(conn, 'en', 'data/en/letters-seeds.json', (w) => String(w).toLowerCase());
  for (const lang of Object.keys(WIKT_LANGS)) await loadWiktionaryLanguage(conn, lang);

  for (const lang of ['tr', 'en', ...Object.keys(WIKT_LANGS)]) {
    const [[{ total }]] = await conn.query('SELECT COUNT(*) AS total FROM words WHERE active = 1 AND lang = ?', [lang]);
    const [[{ meaningTotal }]] = await conn.query(
      'SELECT COUNT(*) AS meaningTotal FROM words WHERE meaning_active = 1 AND lang = ?',
      [lang],
    );
    const [[{ phraseTotal }]] = await conn.query('SELECT COUNT(*) AS phraseTotal FROM phrases WHERE active = 1 AND lang = ?', [lang]);
    const name = { tr: 'Turkish', en: 'English', ...WIKT_LANGS }[lang];
    console.log(`${name}: ${total} classic secret words, ${meaningTotal} meaning-mode words, ${phraseTotal} idioms and proverbs.`);
  }
  console.log('\nDone.');
  await conn.end();
}

/**
 * German, French, Spanish, Italian word lists from data/<lang> (built from that language's Wiktionary
 * by "npm run words:build:<lang>"): accepted guesses, secret words, meaning clues, idioms, proverbs, boards.
 */
/** Letters that only lists built with accented letters contain. */
const NEW_LETTERS = { de: 'ß', fr: 'éèêëàâîïôûùç', es: 'áéíóú', it: 'àèéìòù' };

async function loadWiktionaryLanguage(conn, lang) {
  const dir = `data/${lang}`;
  const valid = await readJson(`${dir}/valid-words.json`);
  const answers = await readJson(`${dir}/answer-words.json`);
  if (!valid || !answers) {
    console.log(`No ${WIKT_LANGS[lang]} word lists yet (${dir}). Run "npm run words:build:${lang}" to add ${WIKT_LANGS[lang]}.`);
    return;
  }
  const norm = (w) => normalizeFor(lang, w);
  const cleanLang = (list, n) => [...new Set((list ?? []).map(norm))].filter((w) => isLettersFor(lang, w) && letterCount(w) === n);

  // Lists built before accented letters became letters of their own (école was stored as ecole) have
  // no accented word at all: loading them would give words that can't be typed the new way.
  // (Letters the old lists already had — German ä ö ü, Spanish ñ — don't count.)
  const accented = new RegExp(`[${NEW_LETTERS[lang]}]`);
  if (!Object.values(valid).some((list) => (list ?? []).some((w) => accented.test(norm(w))))) {
    console.log(
      `\n⚠ ${WIKT_LANGS[lang]}: the word lists in ${dir} are from before accented letters were added.\n` +
        `  Rebuild them first: npm run words:build:${lang} (uses the saved download in data/.cache), then run db:setup again.\n` +
        `  ${WIKT_LANGS[lang]} keeps its current words in the database until then.`,
    );
    return;
  }
  // Accepted guesses are loaded fresh (old accent-free forms like "ecole" must go); words found
  // through the Wiktionary API during play are simply asked again when needed.
  await conn.query('DELETE FROM valid_words_intl WHERE lang = ?', [lang]);

  let accepted = 0;
  for (const [len, list] of Object.entries(valid)) {
    const words = cleanLang(list, Number(len));
    accepted += words.length;
    await insertChunks(conn, 'INSERT IGNORE INTO valid_words_intl (lang, word, source) VALUES ?', words.map((w) => [lang, w, 'list']));
  }
  console.log(`${WIKT_LANGS[lang]}: ${accepted} accepted guesses (other words are checked with Wiktionary during play).`);

  for (const [len, list] of Object.entries(answers)) {
    const n = Number(len);
    const words = cleanLang(list, n).filter(polite(lang));
    await conn.query('UPDATE words SET active = 0 WHERE word_length = ? AND lang = ?', [n, lang]);
    await insertChunks(
      conn,
      'INSERT INTO words (lang, word, word_length, active) VALUES ? ON DUPLICATE KEY UPDATE active = 1',
      words.map((w) => [lang, w, n, 1]),
    );
    await insertChunks(conn, 'INSERT IGNORE INTO valid_words_intl (lang, word, source) VALUES ?', words.map((w) => [lang, w, 'list']));
    console.log(`${WIKT_LANGS[lang]} ${n} letters: ${words.length} secret words.`);
  }

  const meaning = await readJson(`${dir}/meaning-words.json`);
  if (meaning) {
    await conn.query('UPDATE words SET meaning_active = 0 WHERE lang = ?', [lang]);
    for (const [len, list] of Object.entries(fitMeaningLists(meaning, lang))) {
      const n = Number(len);
      const rows = (list ?? [])
        .map(([w, clue]) => [norm(w), clue])
        .filter(([w, clue]) => clue && isLettersFor(lang, w) && letterCount(w) === n && polite(lang)(w));
      await insertChunks(
        conn,
        'INSERT INTO words (lang, word, word_length, active, meaning_active, clue) VALUES ? ' +
          'ON DUPLICATE KEY UPDATE meaning_active = 1, clue = VALUES(clue)',
        rows.map(([w, clue]) => [lang, w, n, 0, 1, clue]),
      );
      console.log(`${WIKT_LANGS[lang]} meaning mode, ${n} letters: ${rows.length} words.`);
    }
  }
  await loadPhrases(conn, lang, `${dir}/phrases.json`, norm, (w) => isLettersFor(lang, w));
  await loadSeeds(conn, lang, `${dir}/letters-seeds.json`, norm);
}

/**
 * Kelime anlamı lists as loaded: only meanings that fit (isFitClue: short, no stray numbers, not
 * built on the answer's root, not referring back), and at most MEANING_WORDS_PER_LANGUAGE (2000)
 * words. A list built before that limit (2000 per length, most frequent first) is cut down evenly,
 * keeping the most frequent of each length.
 */
function fitMeaningLists(meaning, lang) {
  const fit = Object.fromEntries(
    Object.entries(meaning).map(([n, list]) => [n, (list ?? []).filter(([w, clue]) => clue == null || isFitClue(clue, w, lang))]),
  );
  const total = Object.values(fit).reduce((t, l) => t + l.length, 0);
  if (total <= MEANING_WORDS_PER_LANGUAGE) return fit;
  return Object.fromEntries(
    Object.entries(fit).map(([n, l]) => [n, l.slice(0, Math.floor((MEANING_WORDS_PER_LANGUAGE * l.length) / total))]),
  );
}

/** English word lists from data/en (built by "npm run words:build:en"). */
async function loadEnglish(conn) {
  const valid = await readJson('data/en/valid-words.json');
  const answers = await readJson('data/en/answer-words.json');
  const meaning = await readJson('data/en/meaning-words.json');
  if (!valid || !answers) {
    console.log('\nNo English word lists yet (data/en). Run "npm run words:build:en" to add English.');
    return;
  }
  const clean = (list, n) => [...new Set((list ?? []).map((w) => String(w).toLowerCase()))].filter((w) => /^[a-z]+$/.test(w) && w.length === n);

  // The local list for guesses (asked first; the API only for words not in it, see lib/validate.js).
  const all = Object.entries(valid).flatMap(([n, list]) => clean(list, Number(n)));
  await insertChunks(conn, "INSERT IGNORE INTO valid_words_en (word, source) VALUES ?", all.map((w) => [w, 'list']));

  // Words accepted instantly (no dictionaryapi.dev request): source 'dict'.
  const dict = await readJson('data/en/dict-words.json');
  if (dict) {
    await conn.query("UPDATE valid_words_en SET source = 'list' WHERE source = 'dict'");
    const words = Object.entries(dict).flatMap(([n, list]) => clean(list, Number(n)));
    await insertChunks(
      conn,
      "INSERT INTO valid_words_en (word, source) VALUES ? ON DUPLICATE KEY UPDATE source = IF(source = 'api', 'api', 'dict')",
      words.map((w) => [w, 'dict']),
    );
    console.log(`English: ${all.length} words in the local list; others are checked with dictionaryapi.dev.`);
  }

  for (const [len, list] of Object.entries(answers)) {
    const n = Number(len);
    const words = clean(list, n).filter(polite('en'));
    await conn.query(`UPDATE words SET active = 0 WHERE word_length = ? AND lang = 'en'`, [n]);
    await insertChunks(
      conn,
      'INSERT INTO words (lang, word, word_length, active) VALUES ? ON DUPLICATE KEY UPDATE active = 1',
      words.map((w) => ['en', w, n, 1]),
    );
    console.log(`English ${n} letters: ${words.length} secret words.`);
  }
  if (meaning) {
    await conn.query(`UPDATE words SET meaning_active = 0 WHERE lang = 'en'`);
    for (const [len, list] of Object.entries(fitMeaningLists(meaning, 'en'))) {
      const n = Number(len);
      const rows = (list ?? []).map(([w, clue]) => [String(w).toLowerCase(), clue]).filter(([w]) => /^[a-z]+$/.test(w) && w.length === n && polite('en')(w));
      // Clues are filled in from dictionaryapi.dev the first time each word is played.
      await insertChunks(
        conn,
        'INSERT INTO words (lang, word, word_length, active, meaning_active, clue) VALUES ? ' +
          'ON DUPLICATE KEY UPDATE meaning_active = 1, clue = COALESCE(VALUES(clue), clue)',
        rows.map(([w, clue]) => ['en', w, n, 0, 1, clue ?? null]),
      );
      console.log(`English meaning mode, ${n} letters: ${rows.length} words.`);
    }
  }
}

main().catch((err) => {
  console.error(`\nFailed: ${err.message}`);
  process.exit(1);
});
