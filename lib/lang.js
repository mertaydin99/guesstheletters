// Per-language letter rules for the six game languages. Turkish rules live in turkish.js.
// Shared by the server, the browser and the word-list scripts (no dependencies).
//
// Every word is stored and compared in a normalized, lower-case form that only uses the letters
// of its language's game keyboard:
//   tr  Turkish alphabet (29 letters)            â î û → a i u
//   en  a–z                                       accents dropped
//   de  a–z + ä ö ü                               ß → ss, other accents dropped
//   fr  a–z                                       accents dropped, œ → oe, æ → ae
//   es  a–z + ñ                                   accents dropped (á → a, ü → u)
//   it  a–z                                       accents dropped
import { isTurkishLetters, normalizeWord, toDisplay, UPPER_LETTER_SET } from './turkish.js';

export const LANGUAGES = ['tr', 'en', 'de', 'fr', 'es', 'it'];

/** Language names in their own language (the language picker). */
export const LANGUAGE_NAMES = {
  tr: 'Türkçe',
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  it: 'Italiano',
};

/** BCP 47 locale for number formatting and case rules. */
export const LOCALES = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', it: 'it-IT' };

/** A known language code, or Turkish (the default). */
export function langOf(value) {
  return LANGUAGES.includes(value) ? value : 'tr';
}

const EXTRA = { de: 'äöü', es: 'ñ' };
const LOWER = {};
for (const l of ['en', 'de', 'fr', 'es', 'it']) LOWER[l] = new Set('abcdefghijklmnopqrstuvwxyz' + (EXTRA[l] ?? ''));
const UPPER = {};
for (const l of ['en', 'de', 'fr', 'es', 'it']) UPPER[l] = new Set([...LOWER[l]].map((c) => c.toUpperCase()));

const KEEP = { de: ['ä', 'ö', 'ü'], es: ['ñ'] };

/** Lower-case a word for comparing, with the language's rules (see the table above). */
export function normalizeFor(lang, input) {
  const l = langOf(lang);
  if (l === 'tr') return normalizeWord(String(input ?? ''));
  let t = String(input ?? '')
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase(LOCALES[l]);
  if (l === 'de') t = t.replace(/ß/g, 'ss');
  t = t.replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  const keep = KEEP[l] ?? [];
  keep.forEach((ch, i) => {
    t = t.split(ch).join(String.fromCharCode(1 + i));
  });
  t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  keep.forEach((ch, i) => {
    t = t.split(String.fromCharCode(1 + i)).join(ch);
  });
  return t;
}

/** Upper-case a word for showing on the board. */
export function displayFor(lang, word) {
  const l = langOf(lang);
  return l === 'tr' ? toDisplay(word) : String(word).toLocaleUpperCase(LOCALES[l]);
}

/** Only letters of the language's game alphabet (after normalizing). */
export function isLettersFor(lang, word) {
  const l = langOf(lang);
  if (l === 'tr') return isTurkishLetters(word);
  const chars = Array.from(String(word));
  return chars.length > 0 && chars.every((c) => LOWER[l].has(c));
}

/** Upper-case letters the on-screen keyboard accepts. */
export function upperLettersFor(lang) {
  const l = langOf(lang);
  return l === 'tr' ? UPPER_LETTER_SET : UPPER[l];
}

/** A key typed on a physical keyboard → the upper-case letter for this language (or ''). */
export function keyToLetter(lang, key) {
  if (typeof key !== 'string' || key.length !== 1) return '';
  const l = langOf(lang);
  if (l === 'tr') {
    const k = key.toLocaleUpperCase('tr-TR');
    return UPPER_LETTER_SET.has(k) ? k : '';
  }
  if (l === 'en') {
    const k = key.toUpperCase();
    return UPPER.en.has(k) ? k : '';
  }
  // Accented keys on French / Spanish / Italian / German keyboards type the plain letter (é → E).
  const norm = normalizeFor(l, key);
  const k = norm.length === 1 ? norm.toUpperCase() : '';
  return UPPER[l].has(k) ? k : '';
}

/** On-screen keyboard rows, in each language's usual layout. */
export function keyboardRows(lang) {
  switch (langOf(lang)) {
    case 'en':
    case 'it':
      return [
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
        ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
      ];
    case 'de':
      return [
        ['Q', 'W', 'E', 'R', 'T', 'Z', 'U', 'I', 'O', 'P', 'Ü'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ö', 'Ä'],
        ['ENTER', 'Y', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
      ];
    case 'fr':
      return [
        ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
        ['ENTER', 'W', 'X', 'C', 'V', 'B', 'N', 'BACK'],
      ];
    case 'es':
      return [
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
        ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
      ];
    default:
      return [
        ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
        ['ENTER', 'Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'BACK'],
      ];
  }
}

/** Server message: "only letters of this language". */
export function onlyLettersMessage(lang) {
  const l = langOf(lang);
  if (l === 'tr') return 'Sadece Türkçe harfler kullanın.';
  if (l === 'en') return 'Sadece İngilizce harfler kullanın.';
  return 'Sadece bu dilin harflerini kullanın.';
}
