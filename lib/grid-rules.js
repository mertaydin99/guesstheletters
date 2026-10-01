// Kelime Avı / Word grid: pure rules (no database), so they can be tested on their own.
//
// A 10×10 grid of letters with words of the language hidden in it (left to right, top to bottom
// and both diagonals); the other cells get letters at the language's own frequencies. Players type
// words: a word counts when it is in the dictionary and can be read in a straight line in the grid,
// in any of the 8 directions (so backwards too). Longer words score more (the Word builder points).

import { GRID_MAX, GRID_MIN, GRID_SIZE, lettersPoints } from './scoring.js';
import { extraLetters, lettersOf } from './letters-rules.js';

/** The 8 straight directions: [row step, column step]. */
export const DIRECTIONS = [
  [0, 1], [1, 0], [1, 1], [-1, 1], // →  ↓  ↘  ↗  (hidden words are placed this way)
  [0, -1], [-1, 0], [-1, -1], [1, -1], // ←  ↑  ↖  ↙  (found words may also be read backwards)
];

/**
 * Hide `words` in an empty size×size grid (forward directions only), then fill the rest.
 * Returns { cells: [letters, row by row], placed: [{ word, path: [cell index] }] }.
 * A word that doesn't fit after many tries is left out.
 */
export function makeGrid(words, lang, random = Math.random, size = GRID_SIZE) {
  const cells = new Array(size * size).fill('');
  const placed = [];
  const longestFirst = [...words].sort((a, b) => lettersOf(b).length - lettersOf(a).length);
  for (const word of longestFirst) {
    const letters = lettersOf(word);
    if (letters.length > size) continue;
    for (let attempt = 0; attempt < 120; attempt++) {
      const [dr, dc] = DIRECTIONS[Math.floor(random() * 4)];
      const r0 = Math.floor(random() * size);
      const c0 = Math.floor(random() * size);
      const path = [];
      let ok = true;
      for (let k = 0; k < letters.length; k++) {
        const r = r0 + dr * k;
        const c = c0 + dc * k;
        if (r < 0 || c < 0 || r >= size || c >= size) {
          ok = false;
          break;
        }
        const i = r * size + c;
        if (cells[i] && cells[i] !== letters[k]) {
          ok = false;
          break;
        }
        path.push(i);
      }
      if (!ok) continue;
      path.forEach((i, k) => (cells[i] = letters[k]));
      placed.push({ word, path });
      break;
    }
  }
  const empty = cells.map((ch, i) => (ch ? null : i)).filter((i) => i !== null);
  const fill = extraLetters(lang, empty.length, random);
  empty.forEach((i, k) => (cells[i] = fill[k]));
  return { cells, placed };
}

/** Where `word` can be read in the grid (a straight line, any direction): its cell indices, or null. */
export function findPath(cells, word, size = GRID_SIZE) {
  const letters = lettersOf(word);
  if (!letters.length) return null;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== letters[0]) continue;
    const r0 = Math.floor(i / size);
    const c0 = i % size;
    for (const [dr, dc] of DIRECTIONS) {
      const path = [i];
      for (let k = 1; k < letters.length; k++) {
        const r = r0 + dr * k;
        const c = c0 + dc * k;
        if (r < 0 || c < 0 || r >= size || c >= size || cells[r * size + c] !== letters[k]) break;
        path.push(r * size + c);
      }
      if (path.length === letters.length) return path;
    }
  }
  return null;
}

/**
 * Check a typed word before the dictionary check: null when fine, otherwise the reason:
 * 'short' | 'long' | 'grid' (not in the grid) | 'found' (already found).
 */
export function checkGridWord(word, cells, found) {
  const n = lettersOf(word).length;
  if (n < GRID_MIN) return 'short';
  if (n > GRID_MAX) return 'long';
  if (found.includes(word)) return 'found';
  if (!findPath(cells, word)) return 'grid';
  return null;
}

export const gridPoints = lettersPoints;
