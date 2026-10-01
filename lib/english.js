// English words: lookups in the Free Dictionary API (https://dictionaryapi.dev), choosing a
// meaning clue, and hiding the answer inside it. No database here, so it can be tested alone.

import { isGuessableClue } from './clue-quality.js';

const API = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const TIMEOUT_MS = 3000; // a guess shouldn't wait longer than this for a dictionary
const MAX_CLUE_LENGTH = 220;

/**
 * Look a word up. Returns { status, entries }:
 *   'found'       → the API has an entry for exactly this word
 *   'not_found'   → the API answered "No Definitions Found" (HTTP 404)
 *   'unavailable' → no usable answer (rate limit 429, server error, timeout, network)
 */
export async function lookupEnglish(word, { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(API + encodeURIComponent(word), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return { status: 'not_found', entries: [] };
    if (!res.ok) return { status: 'unavailable', entries: [] };
    const data = await res.json();
    if (!Array.isArray(data)) return { status: 'unavailable', entries: [] };
    const entries = data.filter((e) => String(e?.word ?? '').toLowerCase() === word);
    // Like TDK, only real dictionary words count: an entry whose every definition is just
    // "plural of …" / "past tense of …" is an inflected form, not a word of its own.
    if (!entries.length || isInflectionOnly(entries)) return { status: 'not_found', entries: [] };
    return { status: 'found', entries };
  } catch {
    return { status: 'unavailable', entries: [] };
  } finally {
    clearTimeout(timer);
  }
}

const INFLECTION_DEFINITION =
  /^\(?(the )?(plural|(simple )?past tense|past participle|present participle|gerund|third[- ]person singular|comparative|superlative|alternative (form|spelling|letter-case form)|obsolete (form|spelling)|misspelling|archaic (form|spelling))\b[^.;]*\bof\b/i;

/** True when the entries have definitions and every one of them only names an inflected form. */
export function isInflectionOnly(entries) {
  const defs = allDefinitions(entries);
  return defs.length > 0 && defs.every((d) => INFLECTION_DEFINITION.test(d.text));
}

// Definitions that only point to another word, or mark it as rare, are not useful clues.
const SKIP_DEFINITION =
  /^(\(?(obsolete|archaic|dated|rare|slang|vulgar|offensive|dialectal|nonstandard)\b|(plural|alternative (form|spelling)|obsolete (form|spelling)|misspelling|past tense|past participle|present participle|simple past|third-person singular|comparative form|superlative form|abbreviation|initialism|acronym) of\b)/i;

function allDefinitions(entries) {
  const out = [];
  for (const entry of entries ?? []) {
    for (const meaning of entry?.meanings ?? []) {
      for (const d of meaning?.definitions ?? []) {
        const text = String(d?.definition ?? '').replace(/\s+/g, ' ').trim();
        if (text) out.push({ text, partOfSpeech: String(meaning?.partOfSpeech ?? '') });
      }
    }
  }
  return out;
}

/** Replace the answer and its common forms (plural, -ed, -ing …) in a text with "___". */
export function maskEnglish(text, word) {
  const stems = new Set([word]);
  if (word.endsWith('e')) stems.add(word.slice(0, -1)); // bake → bak(ing)
  if (word.endsWith('y')) stems.add(word.slice(0, -1) + 'i'); // city → citi(es)
  return text.replace(/[A-Za-z]+/g, (token) => {
    const t = token.toLowerCase();
    return [...stems].some((s) => s.length >= 3 && t.startsWith(s)) ? '___' : token;
  });
}

/** The clue for meaning mode: the first useful definition, with its part of speech, answer hidden. */
export function pickEnglishClue(entries, word) {
  let clue = allDefinitions(entries)
    .filter((d) => !SKIP_DEFINITION.test(d.text) && d.text.split(' ').length >= 2)
    .map((d) => (d.partOfSpeech ? `(${d.partOfSpeech}) ` : '') + maskEnglish(d.text, word))
    .find((c) => isGuessableClue(c, 'en')); // not "the act of ___"
  if (!clue) return null;
  if (clue.length > MAX_CLUE_LENGTH) clue = clue.slice(0, MAX_CLUE_LENGTH - 1).replace(/\s+\S*$/, '') + '…';
  return clue;
}
