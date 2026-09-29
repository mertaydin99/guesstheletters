// Reading Open English WordNet (https://github.com/globalwordnet/english-wordnet, CC BY 4.0,
// based on Princeton WordNet) for English meaning-mode clues. Used only when building the word
// lists (scripts/build-wordlist-en.mjs). A small line-based reader for its YAML files, no packages.
import { maskEnglish } from './english.js';
import { isGuessableClue } from './clue-quality.js';

const POS_NAME = { n: 'noun', v: 'verb', a: 'adjective', s: 'adjective', r: 'adverb' };
const POS_PREFERENCE = ['n', 'v', 'a', 's', 'r'];
const MAX_CLUE_LENGTH = 220;

const unquote = (s) => {
  const t = s.trim();
  if (t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
  if (t.startsWith('"') && t.endsWith('"')) return t.slice(1, -1).replace(/\\"/g, '"');
  return t;
};

/**
 * entries-*.yaml → Map word → { n: [synsetId, …], v: […], … } with senses in WordNet order
 * (most common first). Only plain lower-case a–z words are kept.
 */
export function parseEntries(text, out = new Map()) {
  let word = null;
  let pos = null;
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.startsWith(' ') && line.endsWith(':')) {
      const w = unquote(line.slice(0, -1));
      word = /^[a-z]+$/.test(w) ? w : null;
      pos = null;
      if (word && !out.has(word)) out.set(word, {});
      continue;
    }
    if (!word) continue;
    const p = line.match(/^ {2}([nvasr]):\s*$/);
    if (p) {
      pos = p[1];
      out.get(word)[pos] ??= [];
      continue;
    }
    const s = pos && line.match(/^\s+(?:- )?synset:\s*(\S+)\s*$/);
    if (s) out.get(word)[pos].push(unquote(s[1]));
  }
  return out;
}

/** noun.*.yaml, verb.*.yaml, adj.*.yaml, adv.*.yaml → Map synsetId → first definition. */
export function parseSynsets(text, out = new Map()) {
  let id = null;
  let inDefinition = false;
  let current = null;
  const finish = () => {
    if (id && current !== null && !out.has(id)) out.set(id, unquote(current.replace(/\s+/g, ' ')));
  };
  for (const line of String(text).split(/\r?\n/)) {
    const head = line.match(/^(\d{8}-[nvasr]):\s*$/);
    if (head) {
      finish();
      id = head[1];
      inDefinition = false;
      current = null;
      continue;
    }
    if (!id) continue;
    if (/^ {2}definition:\s*$/.test(line)) {
      inDefinition = true;
      continue;
    }
    if (!inDefinition) continue;
    if (/^ {2}- /.test(line)) {
      if (current !== null) {
        inDefinition = false; // only the first definition
        continue;
      }
      current = line.replace(/^ {2}- /, '');
    } else if (/^ {4}\S/.test(line) && current !== null) {
      current += ' ' + line.trim(); // long definitions continue on the next line
    } else {
      inDefinition = false;
    }
  }
  finish();
  return out;
}

// Senses that are insults or crude are never used as clues.
const OFFENSIVE = /\b(slur|offensive|vulgar|obscene|derogatory|disparaging|taboo)\b/i;

/** Hide the word everywhere, also inside longer words (kilo___ for "gram"). */
function hideWord(text, word) {
  const masked = maskEnglish(text, word);
  return masked.replace(new RegExp(word, 'gi'), '___');
}

/**
 * The clue for a word: its main part of speech (the one with most senses; nouns first on a tie),
 * first suitable sense, with the word itself hidden. Senses whose definition doesn't contain the
 * word at all are preferred. Null when there is no usable definition.
 */
export function wordnetClue(word, entry, synsets) {
  if (!entry) return null;
  const parts = POS_PREFERENCE.filter((p) => entry[p]?.length);
  if (!parts.length) return null;
  parts.sort((a, b) => entry[b].length - entry[a].length || POS_PREFERENCE.indexOf(a) - POS_PREFERENCE.indexOf(b));
  const candidates = [];
  for (const pos of parts) {
    for (const id of entry[pos]) {
      const def = synsets.get(id);
      if (!def || def.split(/\s+/).length < 2 || OFFENSIVE.test(def)) continue;
      candidates.push({ pos, def });
    }
  }
  // Prefer a definition without the word in it; never one that is empty once the word is hidden.
  const ordered = [
    ...candidates.filter((c) => !c.def.toLowerCase().includes(word)),
    ...candidates.filter((c) => c.def.toLowerCase().includes(word)),
  ];
  const clues = ordered.map(({ pos, def }) => `(${POS_NAME[pos]}) ${hideWord(def, word)}`);
  let clue = clues.find((c) => isGuessableClue(c, 'en'));
  if (!clue) return null;
  if (clue.length > MAX_CLUE_LENGTH) clue = clue.slice(0, MAX_CLUE_LENGTH - 1).replace(/\s+\S*$/, '') + '…';
  return clue;
}
