// How many secret words each length gets in Klasik (every language), the most frequent first.
// Past these numbers the words get less familiar (4 letters: abak, acur after ~1000; long words are
// rarer in everyday speech, so 7 and 8 letters stop earlier too). Not a hard target: a language with
// fewer common words of a length simply has fewer. No dependencies (scripts + tests).
// English (checked word by word against subtitle frequency): its tail stays familiar longer
// (4 letters: cola, grin, rift at 1000–1400; scud, flab, rend only past ~1500).
export const SECRET_WORDS_PER_LENGTH = { 4: 1000, 5: 1500, 6: 1500, 7: 1250, 8: 1000 };
const BY_LANG = { en: { 4: 1400, 5: 1600, 6: 1600, 7: 1500, 8: 1400 } };

/** The count for a length (and language); `override` (a --per-length option) wins when given. */
export function secretWordsFor(length, override, lang) {
  if (override !== undefined && override !== null && override !== true && Number.isFinite(Number(override))) return Number(override);
  return (BY_LANG[lang] ?? SECRET_WORDS_PER_LENGTH)[length] ?? 1500;
}
