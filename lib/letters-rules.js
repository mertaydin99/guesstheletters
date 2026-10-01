// Kelime türet / Word builder rules without a database, so they can be tested alone.
import { LETTERS_COUNT, LETTERS_MIN, LETTERS_SECONDS, lettersPoints } from './scoring.js';

/** Letters of a word (Turkish ç, ğ, ı, ö, ş, ü are one letter each). */
export const lettersOf = (word) => Array.from(String(word).normalize('NFC'));

/** Can `word` be written with `letters`, using each letter at most once? */
export function canMake(word, letters) {
  const left = new Map();
  for (const ch of letters) left.set(ch, (left.get(ch) ?? 0) + 1);
  for (const ch of lettersOf(word)) {
    const n = left.get(ch) ?? 0;
    if (n === 0) return false;
    left.set(ch, n - 1);
  }
  return true;
}

/** Shuffle letters into the board order (never the seed word itself, when avoidable). */
export function shuffleLetters(word, random = Math.random) {
  const original = Array.isArray(word) ? word : lettersOf(word);
  let out = original;
  for (let attempt = 0; attempt < 10; attempt++) {
    out = [...original];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.join('') !== original.join('')) break;
  }
  return out;
}

// Letters roughly as often as they appear in each language (used to top up a shorter seed word).
const COMMON_LETTERS = {
  tr: 'aaaaaaeeeeeiiiiıııınnnnrrrrllllkkkmmmdddssstttyyuuoobbüüşşzzggççhvcöp',
  en: 'eeeeeeaaaaiiiiooooonnnnrrrrttttssssllllddduuccmmppgghhbbyyffwkv',
  de: 'eeeeeeennnnniiiiisssssrrrrraaaattttddhhuullggccmmooobbwwffkkzzpväöü',
  fr: 'eeeeeeeaaaaiiiiissssnnnnrrrrtttttuuuullloooddccmmppvvgbbffhqj',
  es: 'eeeeeaaaaaaoooooossssrrrrnnnniiiiiillldddttuuuccmmppbbggvyqhfzñ',
  it: 'eeeeeaaaaaiiiiiiooooonnnnllllrrrrtttttssscccddpppuummvvggzzbbf',
};

/** The language's most frequent letters (most frequent first), e.g. for "doesn't contain" rules. */
export function frequentLetters(lang, count = 8) {
  const counts = new Map();
  for (const ch of lettersOf(COMMON_LETTERS[lang] ?? COMMON_LETTERS.tr)) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, count).map(([ch]) => ch);
}

/** Extra board letters when no 10-letter seed word is available (e.g. an 8-letter word + 2). */
export function extraLetters(lang, count, random = Math.random) {
  const pool = lettersOf(COMMON_LETTERS[lang] ?? COMMON_LETTERS.tr);
  return Array.from({ length: count }, () => pool[Math.floor(random() * pool.length)]);
}

/**
 * Check a submitted word against the round (before the dictionary check).
 * Returns null when fine, otherwise the reason: 'short' | 'long' | 'letters' | 'found'.
 */
export function checkWord(word, letters, found) {
  const n = lettersOf(word).length;
  if (n < LETTERS_MIN) return 'short';
  if (n > LETTERS_COUNT) return 'long';
  if (!canMake(word, letters)) return 'letters';
  if (found.includes(word)) return 'found';
  return null;
}

/** When a round ends: 3 minutes after its start, or earlier if its room closes first. */
export function lettersEndsAt(game) {
  const own = new Date(game.started_at).getTime() + LETTERS_SECONDS * 1000;
  const room = game.room_ends_at ? new Date(game.room_ends_at).getTime() : Infinity;
  return new Date(Math.min(own, room));
}

export { lettersPoints };
