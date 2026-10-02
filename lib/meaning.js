// Word meanings from TDK's Güncel Türkçe Sözlük: choosing a clue, hiding the answer
// inside it, and telling common words from archaic/dialect/slang ones.
// Pure functions, shared by the word-list script and the server.
import { normalizeWord } from './turkish.js';
import { isFitClue, isGuessableClue } from './clue-quality.js';

/** Meanings with these labels are not used as clues, and a word with only such meanings is skipped. */
const UNCOMMON_LABELS = new Set(['eskimiş', 'halk ağzında', 'argo', 'kaba konuşmada']);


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
  // the first meaning that is guessable, fits the screen and doesn't lean on the answer's root
  return usable.map((m) => maskAnswer(m.text, word)).find((c) => isGuessableClue(c, 'tr') && isFitClue(c, word, 'tr')) ?? null;
}

/**
 * Suffixes that make a new word from another one (yapım ekleri): -lı (sakızlı), -lık (kitaplık),
 * -sız (tuzsuz), -cı (kapıcı), -ca (bence), -daş (yoldaş), -sal (tarihsel), -msı (ekşimsi),
 * -cık (kuzucuk). Kelime anlamı leaves such words out: their meaning is just "<root>-ı olan" etc.
 */
const DERIVING = [
  'lı', 'li', 'lu', 'lü', 'lık', 'lik', 'luk', 'lük', 'sız', 'siz', 'suz', 'süz',
  'cı', 'ci', 'cu', 'cü', 'çı', 'çi', 'çu', 'çü', 'ca', 'ce', 'ça', 'çe', 'daş', 'deş',
  'sal', 'sel', 'msı', 'msi', 'msu', 'msü', 'cık', 'cik', 'cuk', 'cük', 'çık', 'çik', 'çuk', 'çük',
];
const UNSOFTEN = { b: 'p', c: 'ç', d: 't', ğ: 'k', g: 'k' };

/**
 * Is this word another dictionary word plus a deriving suffix (sakız + lı)? `isWord(w)` says
 * whether TDK has the root. A root of 3+ letters counts when it is a dictionary word; a 2-letter
 * root (ev → evli, su → sulu) only when the meaning names it too ("Suyu olan"), so keçi, deli
 * (not "ke"/"de" + i) stay.
 */
export function isDerivedWord(word, isWord, clue = '') {
  const letters = [...word];
  const clueWords = String(clue).match(/[\p{L}]+/gu)?.map((t) => normalizeWord(t)) ?? [];
  for (const suffix of DERIVING) {
    if (!word.endsWith(suffix)) continue;
    const root = letters.slice(0, letters.length - [...suffix].length).join('');
    const n = [...root].length;
    if (n < 2) continue;
    const last = [...root].at(-1);
    const hard = UNSOFTEN[last] ? [...root].slice(0, -1).join('') + UNSOFTEN[last] : null;
    const roots = [root, hard].filter(Boolean);
    if (n >= 3 && roots.some(isWord)) return true;
    if (roots.some((r) => clueWords.some((t) => t.startsWith(r))) && roots.some(isWord)) return true;
  }
  return false;
}

/**
 * Is the word written the way the foreign language writes it, not adapted to Turkish? TDK gives
 * the source of a loanword ("İngilizce dancing", "Almanca Hamburger"); when that is the word
 * itself, it is a foreign word (dancing, hamburger), unlike adapted ones (kamyon ← camion).
 */
export function isForeignSpelling(records, word) {
  for (const r of records ?? []) {
    const lisan = String(r?.lisan ?? '').trim();
    if (!lisan) continue;
    const source = lisan.split(/\s+/).slice(1).join('');
    if (source && normalizeWord(source) === word) return true;
  }
  return false;
}
