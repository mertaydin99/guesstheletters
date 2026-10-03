// Secret words must be words of the game's language, not foreign words written as in their own
// language ("chat" in Turkish, "weekend" in Italian). The word lists already leave out what the
// dictionaries mark as borrowed with the same spelling; this catches the rest by spelling: letter
// groups the language itself never writes. Only secret words are filtered — such words are still
// accepted as guesses. No dependencies (scripts + tests).

const FOREIGN = {
  // Turkish writes ç / ş, never ch / ck; q, w, x aren't Turkish letters (sh and th are left alone:
  // ishal, ithal are Turkish)
  tr: /[qwx]|ch|ck|ph/,
  // Italian: j, k, w, x, y only in foreign words (jeans, kiwi, web, taxi, yoga)
  it: /[jkwxy]/,
  // Spanish: w, and English letter groups (not oo: cooperar, zoológico)
  es: /w|sh|ck|ph|th|tz/,
  // French: w, and English letter groups (ph is French: photo; oo too: alcool, coopérer)
  fr: /w|ck|sh/,
  // German: English letter groups (Shop, Couch, Tour; not ea: ideal, Theater)
  de: /sh|ou/,
};

/** Does this (normalized, lower-case) word look foreign in `lang`? English: never. */
export function looksForeignWord(word, lang) {
  const re = FOREIGN[lang];
  return Boolean(re && re.test(String(word ?? '')));
}
