// Per-language letter rules for the six game languages. Turkish rules live in turkish.js.
// Shared by the server, the browser and the word-list scripts (no dependencies).
//
// Every word is stored and compared in lower case, using exactly the letters of its language's
// alphabet. Accented letters are letters of their own: É is not E, so an E in the right place does
// not turn É green (and the keyboard has a key for each of them).
//   tr  Turkish alphabet (29 letters)                  â î û → a i u
//   en  a–z                                             accents dropped (café → cafe)
//   de  a–z + ä ö ü ß                                   shown as Ä Ö Ü ẞ
//   fr  a–z + é è ê ë à â î ï ô û ù ü ç                 œ → oe, æ → ae
//   es  a–z + ñ á é í ó ú ü
//   it  a–z + à è é ì ò ù
// A word with any other letter (e.g. Italian í, French ÿ) is left out of the word lists.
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

/** Letters each language adds to a–z. */
export const EXTRA_LETTERS = {
  en: '',
  de: 'äöüß',
  fr: 'éèêëàâîïôûùüç',
  es: 'ñáéíóúü',
  it: 'àèéìòù',
};
const LOWER = {};
for (const l of ['en', 'de', 'fr', 'es', 'it']) LOWER[l] = new Set('abcdefghijklmnopqrstuvwxyz' + EXTRA_LETTERS[l]);

/** Lower-case a word for comparing, with the language's rules (see the table above). */
export function normalizeFor(lang, input) {
  const l = langOf(lang);
  if (l === 'tr') return normalizeWord(String(input ?? ''));
  let t = String(input ?? '')
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase(LOCALES[l])
    .replace(/ẞ/g, 'ß')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');
  // English has no accented letters: café → cafe.
  if (l === 'en') t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return t.normalize('NFC');
}

/** Upper-case a word for showing on the board. */
export function displayFor(lang, word) {
  const l = langOf(lang);
  if (l === 'tr') return toDisplay(word);
  // ß has its own capital (ẞ), so STRAẞE keeps one card per letter (not STRASSE).
  return String(word).replace(/ß/g, 'ẞ').toLocaleUpperCase(LOCALES[l]);
}

const UPPER = {};
for (const l of ['en', 'de', 'fr', 'es', 'it']) UPPER[l] = new Set([...LOWER[l]].map((c) => displayFor(l, c)));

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
  // Accented keys type the accented letter (é → É, ß → ẞ) when the language has it.
  const norm = normalizeFor(l, key);
  const k = Array.from(norm).length === 1 ? displayFor(l, norm) : '';
  return UPPER[l].has(k) ? k : '';
}

/** On-screen keyboard rows, in each language's usual layout, with every letter of its alphabet. */
export function keyboardRows(lang) {
  switch (langOf(lang)) {
    case 'en':
      return [
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
        ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
      ];
    case 'it':
      return [
        ['À', 'È', 'É', 'Ì', 'Ò', 'Ù'],
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
        ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
      ];
    case 'de':
      return [
        ['Q', 'W', 'E', 'R', 'T', 'Z', 'U', 'I', 'O', 'P', 'Ü'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ö', 'Ä'],
        ['ENTER', 'Y', 'X', 'C', 'V', 'B', 'N', 'M', 'ẞ', 'BACK'],
      ];
    case 'fr':
      return [
        ['É', 'È', 'Ê', 'Ë', 'À', 'Â', 'Ç'],
        ['Î', 'Ï', 'Ô', 'Û', 'Ù', 'Ü'],
        ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
        ['ENTER', 'W', 'X', 'C', 'V', 'B', 'N', 'BACK'],
      ];
    case 'es':
      return [
        ['Á', 'É', 'Í', 'Ó', 'Ú', 'Ü'],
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

/** Is this keyboard row the accented letters (drawn smaller, above the main rows)? */
export function isAccentRow(row) {
  return row.every((k) => k.length === 1 && /[^A-Z]/.test(k));
}

/** Server message: "only letters of this language". */
export function onlyLettersMessage(lang) {
  const l = langOf(lang);
  if (l === 'tr') return 'Sadece Türkçe harfler kullanın.';
  if (l === 'en') return 'Sadece İngilizce harfler kullanın.';
  return 'Sadece bu dilin harflerini kullanın.';
}
