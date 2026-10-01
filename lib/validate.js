import { query } from './db.js';
import { lookupTdkWord } from './tdk.js';
import { lookupEnglish } from './english.js';
import { baseForms } from './wordlist-en.js';
import { lookupWiktionary } from './wiktionary.js';

const REJECT_DAYS = 30;

/** Did a dictionary API already say this isn't a word (in the last 30 days)? */
async function knownRejected(lang, word) {
  const rows = await query('SELECT checked_at FROM rejected_words WHERE lang = ? AND word = ? LIMIT 1', [lang, word]);
  return rows.length > 0 && Date.now() - new Date(rows[0].checked_at).getTime() < REJECT_DAYS * 86400000;
}

/** Remember an API's "not a word" (only real answers; an unreachable API is never stored). */
async function rememberRejected(lang, word) {
  await query(
    'INSERT INTO rejected_words (lang, word, checked_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE checked_at = VALUES(checked_at)',
    [lang, word, new Date()],
  ).catch(() => {});
}

/**
 * Is this (normalized) word a real Turkish word, i.e. a head word in TDK's dictionary?
 * 1. Look it up in valid_words: every TDK entry of 3-10 letters, loaded at setup,
 *    plus words the TDK API has confirmed before. This answers almost every word instantly.
 * 2. Otherwise ask TDK (one request) and remember a positive answer.
 * Inflected forms ("kalemler", "kalemlerim") are not TDK entries, so they are rejected.
 * If TDK can't be reached, a word that isn't stored is rejected.
 */
export async function isValidWord(word) {
  const rows = await query('SELECT 1 FROM valid_words WHERE word = ? LIMIT 1', [word]);
  if (rows.length > 0) return true;
  if (await knownRejected('tr', word)) return false;

  const status = await lookupTdkWord(word);
  if (status === 'found') {
    await query("INSERT IGNORE INTO valid_words (word, source) VALUES (?, 'tdk-api')", [word]);
    return true;
  }
  if (status === 'not_found') await rememberRejected('tr', word);
  return false;
}

/**
 * Is this (lower-case a–z) word a real English word? Like the other languages: the local word list
 * first, the API only for what it can't answer.
 * 1. the local list answers at once: every word of the English list loaded at setup ('dict', 'list')
 *    and words the API confirmed before ('api'). Like TDK, plain inflections of another word
 *    ("cats", "walked") aren't words of their own, so those few are left to the API (step 2).
 * 2. anything else is asked to English Wiktionary (dictionaryapi.dev if Wiktionary can't be
 *    reached); the word needs a meaning of its own, not just "plural of …". A yes is stored, and so
 *    is a no (rejected_words), so it's asked once
 */
export async function isValidEnglishWord(word) {
  const [row] = await query('SELECT source FROM valid_words_en WHERE word = ? LIMIT 1', [word]);
  if (row && (row.source === 'dict' || row.source === 'api')) return true;
  if (row) {
    const bases = baseForms(word);
    if (bases.length === 0) return true;
    const baseListed = await query('SELECT 1 FROM valid_words_en WHERE word IN (?) LIMIT 1', [bases]);
    if (baseListed.length === 0) return true; // in the list and not just a form of another word
  }
  if (await knownRejected('en', word)) return false;

  // English Wiktionary first (fast, run by Wikimedia); dictionaryapi.dev only if it can't be reached
  let { status } = await lookupWiktionary('en', word);
  if (status === 'unavailable') ({ status } = await lookupEnglish(word));
  if (status === 'found') {
    await query(
      "INSERT INTO valid_words_en (word, source) VALUES (?, 'api') ON DUPLICATE KEY UPDATE source = 'api'",
      [word],
    );
    return true;
  }
  if (status === 'not_found') await rememberRejected('en', word);
  return false;
}

/**
 * German, French, Spanish, Italian: any real word counts, inflected forms too ("Hunde", "maisons").
 * 1. the word list from the language's Wiktionary (every word and form, loaded by db:setup) and
 *    words the API confirmed before
 * 2. otherwise the language's Wiktionary is asked (free API); a yes is stored for next time, and
 *    so is a no (rejected_words), so a repeated wrong guess doesn't wait for the API again
 */
export async function isValidIntlWord(lang, word, { lookup = lookupWiktionary } = {}) {
  const rows = await query('SELECT 1 FROM valid_words_intl WHERE lang = ? AND word = ? LIMIT 1', [lang, word]);
  if (rows.length > 0) return true;
  if (await knownRejected(lang, word)) return false;
  const { status } = await lookup(lang, word);
  if (status === 'not_found') await rememberRejected(lang, word);
  if (status !== 'found') return false;
  await query("INSERT IGNORE INTO valid_words_intl (lang, word, source) VALUES (?, ?, 'api')", [lang, word]);
  return true;
}

/** Dictionary check for any game language. */
export function isValidWordFor(lang, word) {
  if (lang === 'en') return isValidEnglishWord(word);
  if (lang === 'tr' || !lang) return isValidWord(word);
  return isValidIntlWord(lang, word);
}
