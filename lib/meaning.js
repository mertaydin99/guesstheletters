// Word meanings from TDK's Güncel Türkçe Sözlük: choosing a clue, hiding the answer
// inside it, and telling common words from archaic/dialect/slang ones.
// Pure functions, shared by the word-list script and the server.
import { normalizeWord } from './turkish.js';
import { isGuessableClue } from './clue-quality.js';

/** Meanings with these labels are not used as clues, and a word with only such meanings is skipped. */
const UNCOMMON_LABELS = new Set(['eskimiş', 'halk ağzında', 'argo', 'kaba konuşmada']);

const MAX_CLUE_LENGTH = 220;

/** All meanings of a word, merged across homonym entries (TDK gives one record per homonym). */
export function meaningsOf(records) {
  const out = [];
  for (const r of records ?? []) {
    for (const m of r?.anlamlarListe ?? []) {
      const text = String(m?.anlam ?? '').replace(/\s+/g, ' ').trim();
      const labels = (m?.ozelliklerListe ?? []).map((o) => String(o?.tam_adi ?? '').trim()).filter(Boolean);
      if (text) out.push({ text, labels });
    }
  }
  return out;
}

function isReference(text) {
  // "bk. kalem", "→ kalem", "► kalem", or just a word or two: points elsewhere, useless as a clue
  return /^(bk\.|bakınız|→|►|▶)/i.test(text) || text.split(' ').length < 2;
}

export function isUsableMeaning(m) {
  return !isReference(m.text) && !m.labels.some((l) => UNCOMMON_LABELS.has(l));
}

function isProperNoun(records) {
  return (records ?? []).some((r) => String(r?.ozel_mi ?? '0') === '1');
}

/**
 * Is the word in everyday use, judging by its dictionary entry? When there is no
 * meaning data (only the entry list), assume yes and let word frequency decide.
 */
export function isCommonEntry(records) {
  if (isProperNoun(records)) return false;
  const meanings = meaningsOf(records);
  if (meanings.length === 0) return true;
  return meanings.some(isUsableMeaning);
}

/** The Turkish consonant softening seen before a vowel suffix: kitap → kitab-ı, ağaç → ağac-ı. */
function softenedStem(word) {
  const last = word.at(-1);
  const soft = { p: 'b', ç: 'c', t: 'd', k: 'ğ' }[last];
  return soft ? word.slice(0, -1) + soft : null;
}

/** Replace the answer and its suffixed forms in a text with "___". */
export function maskAnswer(text, word) {
  const stems = [word, softenedStem(word)].filter((s) => s && s.length >= 3);
  return text.replace(/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]+/g, (token) => {
    const t = normalizeWord(token);
    return stems.some((s) => t.startsWith(s)) ? '___' : token;
  });
}

/**
 * The clue shown to the player: the first usable meaning that still says something once the
 * answer is hidden ("Açmak işi" → "___ işi" doesn't). Null if there is none: the word is then
 * left out of Kelime anlamı modu.
 */
export function pickClue(records, word) {
  const usable = meaningsOf(records).filter(isUsableMeaning);
  let clue = usable.map((m) => maskAnswer(m.text, word)).find((c) => isGuessableClue(c, 'tr'));
  if (!clue) return null;
  if (clue.length > MAX_CLUE_LENGTH) clue = clue.slice(0, MAX_CLUE_LENGTH - 1).replace(/\s+\S*$/, '') + '…';
  return clue;
}
