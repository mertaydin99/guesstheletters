import { query } from './db.js';
import { pickClue } from './meaning.js';
import { lookupEnglish, pickEnglishClue } from './english.js';

const TDK_GTS = 'https://sozluk.gov.tr/gts?ara=';
const TIMEOUT_MS = 5000;

/**
 * The meaning clue for a word. Clues are normally stored by `npm run db:setup` (Turkish from
 * TDK, English from Open English WordNet). A missing one is fetched once (TDK /
 * dictionaryapi.dev) and stored for next time.
 */
export async function ensureClue(wordId, word, storedClue, lang = 'tr') {
  if (storedClue) return storedClue;
  // German, French, Spanish, Italian clues are always stored (from Wiktionary, by db:setup).
  if (lang !== 'tr' && lang !== 'en') return null;
  const clue = lang === 'en' ? await fetchEnglishClue(word) : await fetchClueFromTdk(word);
  if (clue) await query('UPDATE words SET clue = ? WHERE id = ?', [clue, wordId]);
  return clue;
}

export async function fetchClueFromTdk(word) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(TDK_GTS + encodeURIComponent(word), {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (kelime-oyunu)' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? pickClue(data, word) : null; // TDK answers { error } for unknown words
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** { status: 'found' | 'not_found' | 'unavailable', clue } from dictionaryapi.dev. */
export async function lookupEnglishClue(word) {
  const { status, entries } = await lookupEnglish(word);
  return { status, clue: status === 'found' ? pickEnglishClue(entries, word) : null };
}

export async function fetchEnglishClue(word) {
  return (await lookupEnglishClue(word)).clue;
}
