// Turkish letter handling and the green / yellow / gray guess check.
// Shared by the server, the browser and the word-list scripts (no dependencies).

export const LETTERS = 'abcçdefgğhıijklmnoöprsştuüvyz'; // the 29 letters of the Turkish alphabet
export const LETTERS_UPPER = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
const LETTER_SET = new Set(LETTERS);
export const UPPER_LETTER_SET = new Set(LETTERS_UPPER);

/** Word lengths of the classic game and Rakibine sor. */
export const LENGTHS = [4, 5, 6, 7, 8];

/** Lower-case with Turkish rules (I → ı, İ → i) and fold circumflexes (â → a, î → i, û → u). */
export function normalizeWord(input) {
  if (typeof input !== 'string') return '';
  return input
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u');
}

/** Upper-case for display, with Turkish rules (i → İ, ı → I). */
export function toDisplay(word) {
  return String(word).toLocaleUpperCase('tr-TR');
}

export function letterCount(word) {
  return Array.from(word).length;
}

export function isTurkishLetters(word) {
  const chars = Array.from(word);
  return chars.length > 0 && chars.every((c) => LETTER_SET.has(c));
}

/**
 * Compare a guess with the answer (both normalized, same length).
 * Returns one character per letter: g = right place (green), y = in the word
 * but elsewhere (yellow), b = not in the word (gray).
 *
 * Two passes, so repeated letters are handled correctly: exact matches use up
 * their letter first, and a letter is only yellow while unused copies remain.
 */
export function evaluateGuess(guess, answer) {
  const g = Array.from(guess);
  const a = Array.from(answer);
  if (g.length !== a.length) throw new Error('Guess and answer lengths differ');

  const result = new Array(g.length).fill('b');
  const remaining = new Map();

  for (let i = 0; i < g.length; i++) {
    if (g[i] === a[i]) result[i] = 'g';
    else remaining.set(a[i], (remaining.get(a[i]) || 0) + 1);
  }
  for (let i = 0; i < g.length; i++) {
    if (result[i] === 'g') continue;
    const left = remaining.get(g[i]) || 0;
    if (left > 0) {
      result[i] = 'y';
      remaining.set(g[i], left - 1);
    }
  }
  return result.join('');
}
