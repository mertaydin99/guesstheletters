// Bir kelime bir işlem: pure rules (no database), so they can be tested on their own.
//
// A game is 1 round (single) or 3 rounds (serial). Every round has two stages of 2 minutes:
//   word     8 letters (from a real 7-8 letter word of the language, topped up with frequent letters,
//            so the letters suit the language and a long word always exists) plus a joker letter the
//            player chooses. The longest dictionary word made with them (each letter once) scores its
//            number of letters.
//   numbers  6 numbers (4-5 digits 1-9 and 1-2 of 10, 25, 50, 75, 100) and a 3 or 4 digit target that
//            can always be reached exactly. Players combine numbers with + − × ÷, step by step: each
//            number once, every step's result a whole number above 0, results usable in later steps;
//            the last result is the answer. Exact: 10 points; otherwise fewer as the distance grows.
// Alone the player scores every stage by itself. In a room, at the end, each round's word stage goes
// to the longest word(s) only, and the numbers stage to the closest answer(s) only (at the same
// distance, fewer steps scores more).

import { WORDCALC_EXACT_POINTS, WORDCALC_LETTERS } from './scoring.js';
import { canMake, extraLetters, lettersOf, shuffleLetters } from './letters-rules.js';

export const OPS = ['+', '-', '*', '/'];
export const BIG_NUMBERS = [10, 25, 50, 75, 100];

/** The 8 letters of a word stage, from a common 7-8 letter seed word. */
export function makeLetters(seedWord, lang, random = Math.random) {
  const base = lettersOf(seedWord).slice(0, WORDCALC_LETTERS);
  const letters = [...base, ...extraLetters(lang, WORDCALC_LETTERS - base.length, random)];
  return shuffleLetters(letters, random);
}

/** Can the word be made from the letters plus (optionally) the joker, each used once? */
export function canMakeWithJoker(word, letters, joker) {
  return canMake(word, joker ? [...letters, joker] : letters);
}

/** One step: a op b, or null when the result isn't a whole number above 0. */
export function applyOp(a, op, b) {
  let r;
  if (op === '+') r = a + b;
  else if (op === '-') r = a - b;
  else if (op === '*') r = a * b;
  else if (op === '/') r = b !== 0 && a % b === 0 ? a / b : NaN;
  else return null;
  return Number.isInteger(r) && r > 0 ? r : null;
}

/**
 * Replay a player's steps on the numbers. Tiles 0-5 are the numbers; step k makes tile 6 + k.
 *   steps: [{ a: tileIndex, op, b: tileIndex }]
 * Returns { ok: true, value, ops, tiles } (value: the last step's result, or null without steps)
 * or { ok: false, error: 'used' | 'op' | 'tile' }.
 */
export function applySteps(numbers, steps) {
  const tiles = [...numbers];
  const used = new Set();
  for (const s of steps ?? []) {
    const a = Number(s?.a);
    const b = Number(s?.b);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || a < 0 || b < 0 || a >= tiles.length || b >= tiles.length) {
      return { ok: false, error: 'tile' };
    }
    if (used.has(a) || used.has(b)) return { ok: false, error: 'used' };
    const r = applyOp(tiles[a], s.op, tiles[b]);
    if (r === null) return { ok: false, error: 'op' };
    used.add(a);
    used.add(b);
    tiles.push(r);
  }
  const ops = (steps ?? []).length;
  return { ok: true, value: ops ? tiles.at(-1) : null, ops, tiles };
}

/**
 * The 6 numbers and a target that can be reached exactly (found by combining them at random),
 * with one way to reach it. Returns { numbers, target, solution: [{ a, op, b, r }] } (values).
 */
export function makeNumbers(random = Math.random) {
  const rint = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  for (let attempt = 0; attempt < 500; attempt++) {
    const bigCount = random() < 0.35 ? 2 : 1;
    const bigs = [...BIG_NUMBERS].sort(() => random() - 0.5).slice(0, bigCount);
    const numbers = [...Array.from({ length: 6 - bigCount }, () => rint(1, 9)), ...bigs].sort(() => random() - 0.5);
    const wantFour = random() < 0.4;
    const [lo, hi] = wantFour ? [1000, 9999] : [100, 999];
    // random combination: pick two of the available values, apply a random operation, repeat
    const pool = numbers.map((v) => ({ v }));
    const solution = [];
    const steps = rint(2, 5);
    for (let k = 0; k < steps && pool.length > 1; k++) {
      const i = Math.floor(random() * pool.length);
      let j = Math.floor(random() * (pool.length - 1));
      if (j >= i) j++;
      const [x, y] = pool[i].v >= pool[j].v ? [pool[i].v, pool[j].v] : [pool[j].v, pool[i].v];
      const op = random() < 0.45 ? '*' : pick(['+', '+', '-', '/'], random);
      const r = applyOp(x, op, y);
      if (r === null || (op === '*' && (x === 1 || y === 1)) || (op === '/' && y === 1)) continue;
      pool.splice(Math.max(i, j), 1);
      pool.splice(Math.min(i, j), 1);
      pool.push({ v: r });
      solution.push({ a: x, op, b: y, r });
      if (r >= lo && r <= hi && !numbers.includes(r) && !oneStepReaches(numbers, r)) {
        return { numbers, target: r, solution: [...solution] };
      }
    }
  }
  // practically never: a simple product
  const numbers = [5, 7, 3, 2, 25, 100];
  return { numbers, target: 525, solution: [{ a: 25, op: '*', b: 7, r: 175 }, { a: 175, op: '*', b: 3, r: 525 }] };
}

/** Can two of the numbers make the target with a single operation (e.g. 100 × 5 = 500)? Too easy. */
export function oneStepReaches(numbers, target) {
  for (let i = 0; i < numbers.length; i++) {
    for (let j = 0; j < numbers.length; j++) {
      if (i === j) continue;
      for (const op of OPS) if (applyOp(numbers[i], op, numbers[j]) === target) return true;
    }
  }
  return false;
}

function pick(list, random) {
  return list[Math.floor(random() * list.length)];
}

/** Numbers-stage points by distance from the target (alone, or the closest player in a room). */
export function calcPoints(distance) {
  if (distance === null || distance === undefined) return 0;
  if (distance === 0) return WORDCALC_EXACT_POINTS;
  if (distance <= 2) return 8;
  if (distance <= 5) return 7;
  if (distance <= 10) return 6;
  if (distance <= 20) return 5;
  if (distance <= 50) return 3;
  if (distance <= 100) return 1;
  return 0;
}

/** Word-stage points alone: the word's letters (0 without a valid word). */
export function wordPoints(length) {
  return length > 0 ? length : 0;
}

/**
 * A room, one round's word stage: only the longest word(s) score, their number of letters.
 *   entries: [{ id, length }] (0 = no valid word) → Map id → points
 */
export function roomWordScores(entries) {
  const best = Math.max(0, ...entries.map((e) => e.length || 0));
  return new Map(entries.map((e) => [e.id, best > 0 && e.length === best ? best : 0]));
}

/**
 * A room, one round's numbers stage: only the closest answer(s) score (calcPoints of that distance);
 * at the same distance, the fewest steps get the full points and more steps one point less.
 *   entries: [{ id, distance (null = no answer), ops }] → Map id → points
 */
export function roomCalcScores(entries) {
  const answered = entries.filter((e) => e.distance !== null && e.distance !== undefined);
  const out = new Map(entries.map((e) => [e.id, 0]));
  if (!answered.length) return out;
  const best = Math.min(...answered.map((e) => e.distance));
  const top = answered.filter((e) => e.distance === best);
  const fewest = Math.min(...top.map((e) => e.ops));
  const full = calcPoints(best);
  for (const e of top) out.set(e.id, e.ops === fewest ? full : Math.max(0, full - 1));
  return out;
}

/** Stage `index` (0-based: round i word = 2i, round i numbers = 2i + 1) of a game with `rounds`. */
export function stageOf(index) {
  return { round: Math.floor(index / 2), stage: index % 2 === 0 ? 'word' : 'calc' };
}
