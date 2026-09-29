// Pure helpers for turning TDK's entry list into game word lists.
// Used by scripts/build-wordlist.mjs; kept separate so they can be tested offline.
import { LENGTHS, isTurkishLetters, letterCount, normalizeWord } from './turkish.js';

/** TDK's autocomplete.json is an array of { madde: "..." } objects. Accept plain strings too. */
export function extractEntries(json) {
  const list = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
  // Some dumps store each lookup result as its own array of homonyms: flatten those.
  return list
    .flat(2)
    .map((item) => (typeof item === 'string' ? item : item?.madde ?? item?.word ?? ''))
    .filter((s) => typeof s === 'string' && s.length > 0);
}

/**
 * Read dictionary entries from any of the formats TDK data comes in:
 * a JSON array (autocomplete.json, or a full dictionary dump), one JSON object
 * per line (a MongoDB export), or a plain list with one word per line.
 * Throws a clear error when the text is an HTML page instead of data.
 */
export function parseTdkText(text) {
  return parseTdkRecords(text).map((r) => r.madde);
}

/**
 * Like parseTdkText, but keeps whole dictionary records ({ madde, anlamlarListe, ... })
 * when the source has them (the full dictionary dump), so meanings can be used.
 * Sources with only words (autocomplete.json, plain lists) give { madde } records.
 */
export function parseTdkRecords(text) {
  const t = String(text).replace(/^\uFEFF/, '').trim();
  if (/^<(!doctype|html)/i.test(t)) {
    throw new Error('Got an HTML web page instead of the word list (the address no longer serves the file).');
  }
  if (t.startsWith('[') || t.startsWith('{')) {
    try {
      return toRecords(JSON.parse(t));
    } catch {
      // not one JSON document: try one object per line below
    }
  }
  const lines = t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines[0]?.startsWith('{')) {
    const out = [];
    for (const line of lines) {
      try {
        const obj = JSON.parse(line.replace(/,$/, ''));
        if (typeof obj?.madde === 'string') out.push(obj);
      } catch {
        // skip broken lines
      }
    }
    return out;
  }
  return lines.map((madde) => ({ madde }));
}

function toRecords(json) {
  const list = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
  return list
    .flat(2)
    .map((item) => (typeof item === 'string' ? { madde: item } : item?.madde ? item : item?.word ? { madde: item.word } : null))
    .filter((r) => r && typeof r.madde === 'string' && r.madde.length > 0);
}

/** Group records by normalized game word (homonyms share one word). Only words of `lengths`. */
export function groupRecords(records, lengths) {
  const byWord = new Map();
  for (const r of records) {
    const w = toCandidate(r.madde, lengths);
    if (!w) continue;
    if (!byWord.has(w)) byWord.set(w, []);
    byWord.get(w).push(r);
  }
  return byWord;
}

/**
 * A TDK entry becomes a game word when it is a single lower-case word
 * (capitalized entries are proper nouns) made only of Turkish letters,
 * with one of the given lengths (default 5, 6, 7 or 8). Returns the normalized word or null.
 */
export function toCandidate(raw, lengths = LENGTHS) {
  const text = String(raw).normalize('NFC').trim();
  if (!text) return null;
  if (/[\s\-'’‘.,;:()/\d]/.test(text)) return null; // phrases, suffixes (-ci), abbreviations
  const first = text[0];
  if (first !== first.toLocaleLowerCase('tr-TR')) return null; // proper noun
  const word = normalizeWord(text);
  if (!isTurkishLetters(word)) return null;
  if (!lengths.includes(letterCount(word))) return null;
  return word;
}

/**
 * { 3: Set, …, 10: Set } of every valid dictionary word: 5-8 letters for the classic game,
 * 3-10 for Kelime türet (Word builder).
 */
export const VALID_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10];
/** Kelime türet boards are made from common words of this length. */
export const SEED_LENGTH = 10;

export function buildValidWords(entries, lengths = VALID_LENGTHS) {
  const byLength = Object.fromEntries(lengths.map((n) => [n, new Set()]));
  for (const raw of entries) {
    const w = toCandidate(raw, lengths);
    if (w) byLength[letterCount(w)].add(w);
  }
  return byLength;
}

/** Frequency list lines look like "kelime 12345", most frequent first. Returns word → rank. */
export function parseFrequencyList(text) {
  const rank = new Map();
  let i = 0;
  for (const line of text.split(/\r?\n/)) {
    const token = line.trim().split(/\s+/)[0];
    if (!token) continue;
    const w = normalizeWord(token);
    if (!isTurkishLetters(w)) continue;
    i += 1;
    if (!rank.has(w)) rank.set(w, i);
  }
  return rank;
}

/** One word per line; # starts a comment. */
export function parseWordLines(text) {
  return new Set(
    text
      .split(/\r?\n/)
      .map((l) => normalizeWord(l.replace(/#.*/, '')))
      .filter(Boolean),
  );
}

/**
 * The secret-word pool: dictionary words that also appear in the frequency list,
 * most common first, `perLength` per length, minus the blocklist and minus words
 * `isCommon` rejects (e.g. archaic or dialect-only entries).
 * Without a frequency list every dictionary word is used (alphabetical).
 */
export function pickAnswers(validByLength, freqRank, perLength, blocklist = new Set(), isCommon = () => true) {
  const out = {};
  for (const n of Object.keys(validByLength).map(Number)) {
    let words = [...validByLength[n]].filter((w) => !blocklist.has(w) && isCommon(w));
    if (freqRank) {
      words = words.filter((w) => freqRank.has(w)).sort((a, b) => freqRank.get(a) - freqRank.get(b));
      words = words.slice(0, perLength);
    }
    out[n] = words.sort((a, b) => a.localeCompare(b, 'tr'));
  }
  return out;
}
