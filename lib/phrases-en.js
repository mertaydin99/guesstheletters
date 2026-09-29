// English idioms and proverbs for the Idiom and Proverb modes (the English side of Deyim / Atasözü).
// Used only when building the word lists (scripts/build-wordlist-en.mjs). Pure functions.
//
//   idioms   → Open English WordNet (CC BY 4.0): its multi-word verb phrases of 3+ words
//              ("kick the bucket", "pull someone's leg", "bring home the bacon") with their definition
//   proverbs → MAPS: Multicultural Proverbs and Sayings (Apache 2.0), English proverbs with an explanation
//              (data/en/sources/maps-proverbs.json)
//
// The puzzle is the same as in Turkish: one word hidden, find it from the phrase and its meaning.
// Output rows: [phrase, hiddenWord, maskedPhrase, meaning].

import { maskEnglish } from './english.js';
import { isGuessableClue } from './clue-quality.js';

const HIDDEN_MIN = 3;
const HIDDEN_MAX = 8;
const MAX_PHRASE_LENGTH = 80;
const MAX_MEANING_LENGTH = 220;

const STOP = new Set(
  `a an the of to in on at for with by from and or but nor is are be been being was were am it its this that
   these those as one ones oneself someone somebody something everything nothing anything your you yours his her
   hers their theirs our ours my me mine we they he she him them us not no do does did done have has had will
   would can could should shall may might must all every any some more most less than then there here who whom
   whose what which when where why how so if up down out off over into onto upon about after before again very
   just only also too get got make made take give go goes come put let keep set`.split(/\s+/),
);
const PARTICLES = new Set(
  'up down in out on off over away back around about through into onto with for to by along across after upon at from of'.split(' '),
);
const OFFENSIVE = /\b(slur|offensive|vulgar|obscene|derogatory|disparaging|taboo)\b/i;

const unquote = (s) => {
  const t = s.trim();
  if (t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
  if (t.startsWith('"') && t.endsWith('"')) return t.slice(1, -1).replace(/\\"/g, '"');
  return t;
};

/** entries-*.yaml → Map "multi word lemma" → [verb synset ids] (verbs only, WordNet sense order). */
export function parseMultiwordVerbs(text, out = new Map()) {
  let lemma = null;
  let pos = null;
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.startsWith(' ') && line.endsWith(':')) {
      const l = unquote(line.slice(0, -1));
      lemma = l.includes(' ') ? l : null;
      pos = null;
      continue;
    }
    if (!lemma) continue;
    const p = line.match(/^ {2}([nvasr]):\s*$/);
    if (p) {
      pos = p[1];
      continue;
    }
    const s = pos === 'v' && line.match(/^\s+(?:- )?synset:\s*(\S+)\s*$/);
    if (s) {
      if (!out.has(lemma)) out.set(lemma, []);
      out.get(lemma).push(unquote(s[1]));
    }
  }
  return out;
}

export function tokenizeEn(phrase) {
  const out = [];
  const re = /[A-Za-z']+/g;
  let m;
  while ((m = re.exec(phrase))) out.push({ text: m[0], start: m.index, end: m.index + m[0].length, word: m[0].toLowerCase() });
  return out;
}

/**
 * The hidden word: a content word of 3–8 letters that appears only once. In idioms not the first
 * word (the verb: "kick the ___" is easier to guess than "___ the bucket"); the more specific
 * (rarer) word first. Token index or -1.
 */
export function pickHiddenIndexEn(tokens, freqRank, { skipFirst = false } = {}) {
  let best = -1;
  let bestScore = -Infinity;
  tokens.forEach((t, i) => {
    const w = t.word;
    if (skipFirst && i === 0) return;
    if (!/^[a-z]+$/.test(w) || w.length < HIDDEN_MIN || w.length > HIDDEN_MAX || STOP.has(w)) return;
    if (tokens.some((o, j) => j !== i && o.word === w)) return;
    const score = Math.min(freqRank?.get(w) ?? 200000, 200000) + (w.length >= 4 ? 1e6 : 0);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

function maskedPhraseEn(phrase, tokens, index) {
  const t = tokens[index];
  const text = phrase.slice(0, t.start) + '___' + phrase.slice(t.end);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The rarest word's frequency rank, or null when a word isn't in everyday use at all. */
function commonness(tokens, freqRank) {
  if (!freqRank) return 0;
  let worst = 0;
  for (const t of tokens) {
    const w = t.word.replace(/'s$/, '');
    if (STOP.has(w) || /^(one|someone|somebody)'s$/.test(t.word)) continue;
    const rank = freqRank.get(w);
    if (!rank) return null;
    worst = Math.max(worst, rank);
  }
  return worst;
}

function cleanMeaning(text, answer) {
  let m = String(text ?? '')
    .replace(/^\((?:idiomatic|figuratively|proverb)\)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!m || /^(ellipsis|alternative|synonym|clipping|short for|abbreviation|contraction|used |of |see )/i.test(m)) return null;
  m = maskEnglish(m, answer).replace(new RegExp(answer, 'gi'), '___');
  if (!isGuessableClue(m, 'en')) return null;
  if (m.length > MAX_MEANING_LENGTH) m = m.slice(0, MAX_MEANING_LENGTH - 1).replace(/\s+\S*$/, '') + '…';
  return m.charAt(0).toUpperCase() + m.slice(1);
}

function toRow(phrase, meaning, { freqRank, blocklist, skipFirst, skipPhrases }) {
  const p = String(phrase ?? '').replace(/\s+/g, ' ').trim();
  if (!p || p.length > MAX_PHRASE_LENGTH || /\d/.test(p) || skipPhrases?.has(p.toLowerCase())) return null;
  const tokens = tokenizeEn(p);
  if (tokens.length < 3) return null;
  if (tokens.some((t) => blocklist?.has(t.word))) return null;
  const rank = commonness(tokens, freqRank);
  if (rank === null) return null;
  const index = pickHiddenIndexEn(tokens, freqRank, { skipFirst });
  if (index < 0) return null;
  const answer = tokens[index].word;
  const m = cleanMeaning(meaning, answer);
  if (!m || OFFENSIVE.test(meaning)) return null;
  return { rank, row: [p, answer, maskedPhraseEn(p, tokens, index), m] };
}

/** WordNet verb phrases of 3+ words that aren't just a verb with particles ("put up with"). */
export function englishIdioms(multiwordVerbs, synsets, { freqRank = null, blocklist = new Set(), skipPhrases = new Set(), max = 1000 } = {}) {
  const found = [];
  for (const [lemma, ids] of multiwordVerbs) {
    if (lemma !== lemma.toLowerCase()) continue; // names
    const words = lemma.split(' ');
    if (words.length < 3 || words.slice(1).every((w) => PARTICLES.has(w))) continue;
    const definition = ids.map((id) => synsets.get(id)).find(Boolean);
    if (!definition) continue;
    const r = toRow(lemma, definition, { freqRank, blocklist, skipPhrases, skipFirst: true });
    if (r) found.push(r);
  }
  return found
    .sort((a, b) => a.rank - b.rank)
    .slice(0, max)
    .map((x) => x.row);
}

/** MAPS proverbs [[proverb, explanation], …]. */
export function englishProverbs(pairs, { freqRank = null, blocklist = new Set(), skipPhrases = new Set(), max = 1000 } = {}) {
  const found = [];
  const seen = new Set();
  for (const [proverb, explanation] of pairs ?? []) {
    const key = String(proverb).toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    const r = toRow(proverb, explanation, { freqRank, blocklist, skipPhrases, skipFirst: false });
    if (r) found.push(r);
  }
  return found
    .sort((a, b) => a.rank - b.rank)
    .slice(0, max)
    .map((x) => x.row);
}
