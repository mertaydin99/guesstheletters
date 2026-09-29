// Deyimler and atasözleri from TDK's Güncel Türkçe Sözlük, for the Deyim and Atasözü modes.
// Pure functions, shared by the word-list script and the tests.
//
// The dictionary lists idioms and proverbs as multi-word entries. Proverbs are recognizable by
// TDK's own wording of their meaning:  "…" anlamında kullanılan bir söz.  Other multi-word
// entries that TDK marks as phrases (cesit > 0) are idioms, except plain compound verbs like
// "bombardıman etmek".
//
// The puzzle: the phrase with one word hidden, plus its meaning. "Damlaya damlaya ___ olur".
// The hidden word is the player's answer (a normal game word, so the board and hints work as in
// Kelime anlamı modu).

import { isTurkishLetters, letterCount, normalizeWord } from './turkish.js';
import { isUsableMeaning, maskAnswer, meaningsOf } from './meaning.js';
import { isGuessableClue } from './clue-quality.js';

export const PHRASE_KINDS = ['idiom', 'proverb'];
export const HIDDEN_MIN = 3;
export const HIDDEN_MAX = 8;
const MAX_PHRASE_LENGTH = 80;
const MAX_MEANING_LENGTH = 220;
const PROVERB_CONTENT_RANK = 1500;

const PROVERB_MEANING = /^"(.+)"\s*anlamında (?:kullanılan )?(?:bir )?söz\.?$/;
// Verbs that only turn a noun into a verb ("bombardıman etmek"): two-word phrases with these are not idioms.
const LIGHT_VERBS = new Set(['etmek', 'olmak', 'yapmak', 'eylemek', 'kılmak', 'edilmek', 'olunmak', 'eyleme', 'etme']);
// Never hidden: too common to be a fair answer.
const STOP = new Set(
  `bir ve ile gibi için kadar çok daha de da ki mi mı mu mü ne bu şu o her hiç var yok değil ama fakat
   olur olmaz olmak etmek etmez eder yapmak kendi ise diye göre sonra önce en şey pek oh ah vay bile yine`.split(/\s+/),
);
// Meanings with these labels are not everyday language.
const SKIP_LABELS = new Set(['eskimiş', 'halk ağzında', 'argo', 'kaba konuşmada', 'ağızlardan']);

/** "ağıt yakmak (veya düzmek veya tutturmak)" → "ağıt yakmak". */
export function cleanPhrase(madde) {
  return String(madde ?? '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Words of a phrase with their place in the text (punctuation stays in the text). */
export function tokenize(phrase) {
  const out = [];
  const re = /[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû']+/g;
  let m;
  while ((m = re.exec(phrase))) out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  return out;
}

/** 'proverb', 'idiom' or null for a TDK record, with the meaning to show. */
export function classifyRecord(record) {
  const madde = String(record?.madde ?? '');
  if (!madde.includes(' ')) return null;
  if (String(record?.ozel_mi ?? '0') === '1') return null;
  if (/[A-ZÇĞİÖŞÜ]/.test(madde[0])) return null; // proper names
  const meanings = meaningsOf([record]);
  for (const m of meanings) {
    const p = m.text.match(PROVERB_MEANING);
    if (p && !m.labels.some((l) => SKIP_LABELS.has(l))) return { kind: 'proverb', meaning: p[1].trim() };
  }
  if (String(record?.cesit ?? '0') === '0') return null; // compound nouns, terms
  const words = cleanPhrase(madde).split(' ');
  // Idioms here are verb phrases ("göz atmak"); short sayings like "iyi ki" or "öyle ya" are not.
  if (!/m[ae]k$/.test(normalizeWord(words.at(-1)))) return null;
  if (words.length === 2 && LIGHT_VERBS.has(normalizeWord(words[1]))) return null;
  const usable = meanings.find(
    (m) => isUsableMeaning(m) && !m.labels.some((l) => SKIP_LABELS.has(l)) && !/\bsöz(ü)?$/.test(m.text),
  );
  return usable ? { kind: 'idiom', meaning: usable.text } : null;
}

const isInfinitive = (w) => /m[ae]k$/.test(w);

/**
 * Which word to hide: a content word of HIDDEN_MIN–HIDDEN_MAX letters. In idioms the noun rather
 * than the final verb ("___ atmak" → göz; the verb is easy to guess from the meaning); then 4+
 * letters, then the more specific (rarer) word, which carries the phrase. Token index or -1.
 */
export function pickHiddenIndex(tokens, freqRank) {
  let best = -1;
  let bestScore = -Infinity;
  tokens.forEach((t, i) => {
    const w = normalizeWord(t.text);
    const n = letterCount(w);
    if (n < HIDDEN_MIN || n > HIDDEN_MAX || !isTurkishLetters(w) || STOP.has(w) || w.includes("'")) return;
    if (i > 0 && /^[A-ZÇĞİÖŞÜ]/.test(t.text)) return; // a name ("Mehmet Ağa")
    if (tokens.some((o, j) => j !== i && normalizeWord(o.text) === w)) return; // "fırsat bu fırsat": shown elsewhere
    const rank = freqRank?.get(w) ?? 200000;
    const finalVerb = i === tokens.length - 1 && isInfinitive(w);
    const score = (finalVerb ? 0 : 1e7) + (n >= 4 ? 1e6 : 0) + Math.min(rank, 200000);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

/** "Damlaya damlaya ___ olur" (first letter capitalized for display). */
export function maskedPhrase(phrase, tokens, index) {
  const t = tokens[index];
  const text = phrase.slice(0, t.start) + '___' + phrase.slice(t.end);
  return text.charAt(0).toLocaleUpperCase('tr') + text.slice(1);
}

/** Every word of the phrase is in everyday use (in the frequency list), and how rare the rarest is. */
function commonness(tokens, freqRank) {
  if (!freqRank) return 0;
  let worst = 0;
  for (const t of tokens) {
    const rank = freqRank.get(normalizeWord(t.text).replace(/'.*$/, ''));
    if (!rank) return null;
    worst = Math.max(worst, rank);
  }
  return worst;
}

/**
 * All usable idioms and proverbs from TDK records:
 *   { idiom: [[phrase, hiddenWord, maskedPhrase, meaning], …], proverb: [...] }
 * most common first, `perKind` of each at most.
 */
export function buildPhraseLists(records, { freqRank = null, perKind = { idiom: 2000, proverb: 1000 }, blocklist = new Set() } = {}) {
  const seen = new Set();
  const found = { idiom: [], proverb: [] };
  for (const r of records ?? []) {
    const c = classifyRecord(r);
    if (!c) continue;
    const phrase = cleanPhrase(r.madde);
    if (phrase.length > MAX_PHRASE_LENGTH || seen.has(phrase) || /(^|\s)-/.test(phrase) || /\d/.test(phrase)) continue;
    const tokens = tokenize(phrase);
    if (tokens.length < (c.kind === 'proverb' ? 3 : 2)) continue;
    const rank = commonness(tokens, freqRank);
    if (rank === null) continue;
    const index = pickHiddenIndex(tokens, freqRank);
    if (index < 0) continue;
    // An idiom needs a word besides its verb ("göz atmak"); "pek söylemek", "oh demek" are too thin.
    if (c.kind === 'idiom' && index === tokens.length - 1) continue;
    // A proverb needs at least one real content word: "olur şey değil" is a saying, not a proverb.
    if (c.kind === 'proverb' && freqRank && !tokens.some((t) => (freqRank.get(normalizeWord(t.text)) ?? 1e9) > PROVERB_CONTENT_RANK)) continue;
    const answer = normalizeWord(tokens[index].text);
    if (blocklist.has(answer) || tokens.some((t) => blocklist.has(normalizeWord(t.text)))) continue;
    let meaning = maskAnswer(c.meaning, answer).replace(/\s+/g, ' ');
    if (!isGuessableClue(meaning, 'tr')) continue;
    if (meaning.length > MAX_MEANING_LENGTH) meaning = meaning.slice(0, MAX_MEANING_LENGTH - 1).replace(/\s+\S*$/, '') + '…';
    seen.add(phrase);
    found[c.kind].push({ rank, row: [phrase, answer, maskedPhrase(phrase, tokens, index), meaning] });
  }
  const out = {};
  for (const kind of PHRASE_KINDS) {
    out[kind] = found[kind]
      .sort((a, b) => a.rank - b.rank)
      .slice(0, perKind[kind] ?? 1000)
      .map((x) => x.row);
  }
  return out;
}
