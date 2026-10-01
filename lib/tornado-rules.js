// Kelime Kasırgası / Word Tornado: pure rules (no database), so they can be tested on their own.
//
// 8 rounds of 15 seconds; every round has its own rule, picked at random for each game, and players
// type as many dictionary words as they can that follow it. Every rule has a word length (exactly
// 4-10 letters) and one or two more parts (so at most 3 at once):
//   contains X · doesn't contain X · starts with X · ends with X · X twice · a double letter
//   (LL, SS…) · type it backwards (KEDİ → İDEK)
// Letters include the language's own letters (Ş, Ğ, Ç… in Turkish, Ä Ö Ü ẞ in German, É È À Ç
// in French, Ñ Á É… in Spanish, À È Ò… in Italian). Every rule is built from one real word of the
// language (its example), so its parts never contradict each other and it can always be answered.
// Multiplayer ties are settled by overtime rounds (10 seconds each) with rules of their own
// (TORNADO_OT_ROUNDS of them, after the 8).
// A word counts once per game. Points: the Word builder points of its length × the number of parts
// besides the length (at least 1), ×2 when typed backwards.

import {
  TORNADO_MAX,
  TORNADO_MIN,
  TORNADO_OT_ROUNDS,
  TORNADO_OT_SECONDS,
  TORNADO_ROUND_SECONDS,
  TORNADO_ROUNDS,
  lettersPoints,
} from './scoring.js';
import { lettersOf } from './letters-rules.js';

/** Letters each language has beyond the plain a–z (the ones rules like to ask for now and then). */
export const SPECIAL_LETTERS = {
  tr: ['ç', 'ğ', 'ı', 'ö', 'ş', 'ü'],
  en: [],
  de: ['ä', 'ö', 'ü', 'ß'],
  fr: ['é', 'è', 'ê', 'à', 'ç', 'â', 'ô', 'î', 'û'],
  es: ['ñ', 'á', 'é', 'í', 'ó', 'ú'],
  it: ['à', 'è', 'é', 'ì', 'ò', 'ù'],
};

/**
 * Rule parts:  { k: 'has', l }  { k: 'not', l }  { k: 'len', n }  { k: 'min', n }  { k: 'max', n }
 *              { k: 'start', l }  { k: 'end', l }  { k: 'two', l } (the letter at least twice)
 *              { k: 'pair' } (the same letter twice in a row)  { k: 'rev' } (type it backwards)
 */
export function partOk(part, letters) {
  switch (part.k) {
    case 'has':
      return letters.includes(part.l);
    case 'not':
      return !letters.includes(part.l);
    case 'len':
      return letters.length === part.n;
    case 'min':
      return letters.length >= part.n;
    case 'max':
      return letters.length <= part.n;
    case 'start':
      return letters[0] === part.l;
    case 'end':
      return letters[letters.length - 1] === part.l;
    case 'two':
      return letters.filter((c) => c === part.l).length >= 2;
    case 'pair':
      return letters.some((c, i) => i > 0 && letters[i - 1] === c);
    case 'rev':
      return true; // checked by reading the input backwards
    default:
      return false;
  }
}

/** Does the (real, normalized) word follow every part of the rule? */
export function ruleOk(rule, word) {
  const letters = lettersOf(word);
  return rule.parts.every((p) => partOk(p, letters));
}

/** The word a player meant: backwards rounds read the input from the end. */
export function wordFromInput(rule, input) {
  return rule.parts.some((p) => p.k === 'rev') ? lettersOf(input).reverse().join('') : input;
}

/** A rule's points factor: its parts besides the length (at least 1), ×2 when typed backwards. */
export function ruleFactor(rule) {
  const parts = rule.parts.filter((p) => p.k !== 'rev' && p.k !== 'len').length;
  const rev = rule.parts.some((p) => p.k === 'rev');
  return Math.max(1, parts) * (rev ? 2 : 1);
}

/** Points for a word under a rule. */
export function tornadoPoints(rule, word) {
  return lettersPoints(lettersOf(word).length) * ruleFactor(rule);
}

const pick = (list, random) => list[Math.floor(random() * list.length)];
const shuffle = (list, random) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** A rule's identity, so a game never has the same rule twice. */
const keyOf = (parts) =>
  parts
    .map((p) => `${p.k}:${p.l ?? p.n ?? ''}`)
    .sort()
    .join('|');

/** How often each word length is asked for (longer words are harder to find in 15 seconds). */
const LENGTH_WEIGHTS = { 4: 3, 5: 4, 6: 4, 7: 3, 8: 2, 9: 1, 10: 1 };

/** The extra parts a word `s` ({ w, l: letters }) could be described by (each one true for it). */
function extrasFor(s, { common, special }, random) {
  const options = [
    { k: 'start', l: s.l[0] },
    { k: 'end', l: s.l.at(-1) },
  ];
  const own = [...new Set(s.l.filter((c) => special.includes(c)))];
  if (own.length) options.push({ k: 'has', l: pick(own, random) }, { k: 'has', l: pick(own, random) });
  const middle = s.l.slice(1, -1);
  if (middle.length) options.push({ k: 'has', l: pick(middle, random) });
  const double = s.l.find((c, i) => s.l.indexOf(c) !== i);
  if (double) options.push({ k: 'two', l: double });
  if (s.l.some((c, i) => i > 0 && s.l[i - 1] === c)) options.push({ k: 'pair' });
  const absent = common.filter((c) => !s.l.includes(c));
  if (absent.length) options.push({ k: 'not', l: pick(absent, random) }, { k: 'not', l: pick(absent, random) });
  return shuffle(options, random);
}

/** Can part `p` join `parts`? One of each kind, a letter once, never "starts with" and "ends with" together. */
function fits(p, parts) {
  if (parts.some((q) => q.k === p.k || (q.l && q.l === p.l))) return false;
  const ends = (q) => q.k === 'start' || q.k === 'end';
  if (ends(p) && parts.some(ends)) return false;
  return true;
}

/** How many parts besides the length round `i` (0-based) of 8 has: 1 at first, 2 at the end. */
const EXTRAS = [1, 1, 1, 1, 1, 2, 2, 2];

/**
 * The rules of a game: 8 rounds and then TORNADO_OT_ROUNDS overtime rules, from `samples` (words
 * of the language, normalized, 4-10 letters, the more the better), `common` (frequent letters, for
 * "doesn't contain") and the language code (for its own letters). Every rule = a length + 1-2 parts,
 * all true for its example word.
 */
export function makeRules(samples, common, lang = 'tr', random = Math.random) {
  const words = samples
    .map((w) => ({ w, l: lettersOf(w) }))
    .filter((s) => s.l.length >= 4 && s.l.length <= Math.min(10, TORNADO_MAX));
  if (words.length < 8) throw new Error('not enough sample words');
  const byLength = new Map();
  for (const s of words) byLength.set(s.l.length, [...(byLength.get(s.l.length) ?? []), s]);
  const lengths = [...byLength.keys()];
  const pickWord = () => {
    const total = lengths.reduce((t, n) => t + (LENGTH_WEIGHTS[n] ?? 1), 0);
    let r = random() * total;
    for (const n of lengths) {
      r -= LENGTH_WEIGHTS[n] ?? 1;
      if (r < 0) return pick(byLength.get(n), random);
    }
    return pick(words, random);
  };
  const ctx = { common, special: SPECIAL_LETTERS[lang] ?? [] };
  const used = new Set();
  let revs = 0;

  const make = (extras, { rev = false } = {}) => {
    for (let attempt = 0; attempt < 80; attempt++) {
      const s = pickWord();
      if (rev && s.l.length > 7) continue; // backwards: a shorter word
      const parts = [{ k: 'len', n: s.l.length }];
      if (rev) parts.push({ k: 'rev' });
      const want = rev ? Math.min(extras, 1) : extras;
      for (const p of extrasFor(s, ctx, random)) {
        if (parts.length - 1 - (rev ? 1 : 0) >= want) break;
        if (fits(p, parts.slice(1))) parts.push(p);
      }
      if (parts.length - 1 - (rev ? 1 : 0) < want) continue;
      const key = keyOf(parts);
      if (used.has(key)) continue;
      // wide enough: other sample words fit too (so the dictionary has plenty of answers)
      const hits = words.filter((x) => ruleOk({ parts }, x.w)).length;
      if (hits < (attempt < 60 ? 3 : 2) && attempt < 79) continue;
      used.add(key);
      return { parts, example: s.w };
    }
    return null;
  };

  const rules = [];
  // a backwards round somewhere in the middle of most games ("type a word backwards")
  const revAt = random() < 0.75 ? 2 + Math.floor(random() * 4) : -1;
  EXTRAS.forEach((n, i) => {
    let rule = null;
    if (i === revAt && revs < 1) {
      rule = make(random() < 0.5 ? 0 : 1, { rev: true });
      if (rule) revs += 1;
    }
    rule = rule ?? make(n) ?? make(1);
    rules.push(rule ?? { parts: [{ k: 'len', n: words[i].l.length }, { k: 'start', l: words[i].l[0] }], example: words[i].w });
  });
  // Overtime: 10 seconds each, a length and one more part.
  for (let i = 0; i < TORNADO_OT_ROUNDS; i++) {
    const rule = make(1);
    const s = words[i % words.length];
    rules.push(rule ?? { parts: [{ k: 'len', n: s.l.length }, { k: 'end', l: s.l.at(-1) }], example: s.w });
  }
  return rules;
}

/** Which round is on at `now` for a game started at `startedAt` (0-7), or TORNADO_ROUNDS when over. */
export function roundAt(startedAt, now = Date.now()) {
  const elapsed = (new Date(now).getTime() - new Date(startedAt).getTime()) / 1000;
  return Math.min(TORNADO_ROUNDS, Math.max(0, Math.floor(elapsed / TORNADO_ROUND_SECONDS)));
}

/** When the whole game ends: 8 rounds after its start (or earlier if its room closes first). */
export function tornadoEndsAt(game) {
  const own = new Date(game.started_at).getTime() + TORNADO_ROUNDS * TORNADO_ROUND_SECONDS * 1000;
  const room = game.room_ends_at ? new Date(game.room_ends_at).getTime() : Infinity;
  return new Date(Math.min(own, room));
}

/**
 * Check a typed word for a round, before the dictionary check. Returns { word } (the real word)
 * or { reason }: 'short' | 'long' | 'rule' | 'found'.
 */
export function checkTornadoWord(rule, input, found) {
  const word = wordFromInput(rule, input);
  const n = lettersOf(word).length;
  if (n < TORNADO_MIN) return { reason: 'short' };
  if (n > TORNADO_MAX) return { reason: 'long' };
  if (!ruleOk(rule, word)) return { reason: 'rule' };
  if (found.includes(word)) return { reason: 'found' };
  return { word };
}

/** Overtime round (0-based) at `now` for overtime starting at `startedAt` (negative before it). */
export function otRoundAt(startedAt, now = Date.now()) {
  return Math.floor((new Date(now).getTime() - new Date(startedAt).getTime()) / (TORNADO_OT_SECONDS * 1000));
}

/**
 * One overtime round: `remaining` game ids still in, `found` those who answered it (a Set or list).
 * If some answered and some didn't, the others are out. Returns { remaining, out, winner }.
 */
export function settleOvertimeRound(remaining, found) {
  const hit = remaining.filter((id) => (found instanceof Set ? found.has(id) : found.includes(id)));
  if (hit.length === 0 || hit.length === remaining.length) return { remaining, out: [], winner: null };
  return { remaining: hit, out: remaining.filter((id) => !hit.includes(id)), winner: hit.length === 1 ? hit[0] : null };
}
