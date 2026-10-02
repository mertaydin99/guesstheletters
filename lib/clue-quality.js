// Is a meaning clue still guessable once the answer is hidden in it?
//
// Dictionary meanings often define a word through itself: "açma" → "Açmak işi", which becomes
// "___ işi" once the answer is hidden. Clues like that (or "► ___", "the act of ___") leave
// nothing to guess from, so they are skipped and the next meaning is tried instead.
// No dependencies (used by the word-list scripts, the server and the tests).

export const MASK = '___';

// Words that carry no meaning on their own in a definition.
const FILLER = {
  tr: new Set(
    `bir ve veya ya da ile gibi için olan olarak olmak olma etmek etme yapmak yapma yapan eden
     işi iş işlemi eylemi durumu durum durumda hâli hali hâl hal şey şeyi şeyler yer yeri
     biçimde biçimi şekilde şekli aynı türlü türü kimse kimseye kişi özelliği niteliği vb bk
     bu şu o en çok daha`.split(/\s+/),
  ),
  en: new Set(
    `a an the of or and to in on for with by from as at into be is are being been that which who
     someone something somebody one ones act acts process relating related characteristic
     condition state quality having make makes made give do does cause become get
     especially etc`.split(/\s+/),
  ),
  de: new Set(
    `ein eine einer eines einem einen der die das des dem den und oder zu im in am an auf für mit von vom zum zur
     aus als bei durch ist sind sein wird werden wurde haben hat etwas jemand jemanden jemandem jemandes man sich
     art weise form zustand vorgang tätigkeit handlung eigenschaft sache person dinge ding bzw usw etc`.split(/\s+/),
  ),
  fr: new Set(
    `un une des du de la le les l d et ou à au aux en pour par avec sur dans qui que est sont être avoir fait
     faire action fait état qualité manière façon chose personne quelqu quelque quelqu'un celui celle ce cette
     se sa son ses etc`.split(/\s+/),
  ),
  es: new Set(
    `un una unos unas el la los las lo de del al y o a en para por con sobre que es son ser estar hacer tener
     acción efecto estado cualidad modo manera cosa persona alguien algo se su sus etc`.split(/\s+/),
  ),
  it: new Set(
    `un uno una il lo la i gli le l di del della dei degli delle a al alla ai agli alle da dal dalla in nel nella
     e o per con su che è sono essere avere fare azione atto effetto stato qualità modo maniera cosa persona
     qualcuno qualcosa si suo sua suoi sue etc`.split(/\s+/),
  ),
};

/** Words of the clue that tell the player something (not the hidden answer, not filler). */
export function informativeWords(clue, lang = 'tr') {
  const filler = FILLER[lang] ?? FILLER.tr;
  const text = String(clue ?? '')
    .replace(/^\([a-z ]+\)\s*/i, '') // "(noun) " part of speech in English clues
    .toLocaleLowerCase(lang === 'tr' ? 'tr' : lang);
  return text
    .split(/[^\p{L}_]+/u)
    .filter((w) => w && !w.includes('_') && !filler.has(w));
}

/**
 * At least two meaningful words besides the hidden answer, and the definition itself (the part
 * before the first ";") isn't circular: "___ işi; izah, tavzih" is skipped, because the actual
 * definition is just "___ işi" and only the rare synonyms after it are left to guess from.
 */
export function isGuessableClue(clue, lang = 'tr') {
  if (informativeWords(clue, lang).length < 2) return false;
  const main = String(clue ?? '').split(';')[0];
  if (main.includes(MASK) && informativeWords(main, lang).length < 2) return false;
  return true;
}

/** The longest meaning shown in Kelime anlamı (longer ones don't fit a phone screen well). */
export const FIT_CLUE_LENGTH = 110;

const lower = (lang, s) => (lang === 'tr' ? s.toLocaleLowerCase('tr-TR') : s.toLowerCase());

/**
 * Does the clue give the answer away through its root? "sakızlı" → "Sakızı olan", "darkness" →
 * "the state of being dark": a clue word sharing the answer's first 4+ letters, at least half of it.
 */
export function givesRootAway(clue, word, lang) {
  const w = [...lower(lang, String(word).normalize('NFC'))];
  for (const token of String(clue).normalize('NFC').match(/\p{L}+/gu) ?? []) {
    const t = [...lower(lang, token)];
    let n = 0;
    while (n < t.length && n < w.length && t[n] === w[n]) n++;
    if (n >= 4 && n >= Math.ceil(w.length / 2)) return true;
  }
  return false;
}

/**
 * A meaning good enough for Kelime anlamı, besides being guessable (isGuessableClue): short enough
 * to fit the screen, no stray numbers from the source ("343 dans salonu"), not built on the
 * answer's own root, and not one that only refers back to an earlier meaning.
 */
export function isFitClue(clue, word, lang) {
  const c = String(clue ?? '');
  return (
    c.length > 0 && c.length <= FIT_CLUE_LENGTH && !/\d/.test(c) && !givesRootAway(c, word, lang) && !BACK_REFERENCE[lang]?.test(c)
  );
}

/** Meanings that only make sense after the one before them ("fırın" → "Bu ocakta pişirilmiş"). */
const BACK_REFERENCE = {
  tr: /^(bu|bunun|buna|bunda|bundan|bunlar|bunları|böyle|öyle|onun|ona|ondan)\s/iu,
  en: /^(\(\w+\)\s*)?(this|these|such|the same|the above)\b/i,
  de: /^(dies|diese|dieser|dieses|solche|solcher|derselbe|dieselbe)\b/i,
  fr: /^(ce|cet|cette|ces|le même|la même)\b/i,
  es: /^(este|esta|estos|estas|dicho|dicha|el mismo|la misma)\b/i,
  it: /^(questo|questa|questi|queste|lo stesso|la stessa)\b/i,
};

/** Meaning-mode words per language: the most common ones (all lengths together). */
export const MEANING_WORDS_PER_LANGUAGE = 2000;

/**
 * Keep the `total` most frequent words over all lengths. `byLength`: { n: [word or [word, …]] };
 * `rank(word)`: its frequency rank (lower = more common).
 */
export function mostCommonOverall(byLength, rank, total = MEANING_WORDS_PER_LANGUAGE) {
  const key = (x) => (Array.isArray(x) ? x[0] : x);
  const all = Object.entries(byLength).flatMap(([n, list]) => list.map((x) => ({ n, x, r: rank(key(x)) ?? Infinity })));
  all.sort((a, b) => a.r - b.r);
  const keep = new Set(all.slice(0, total).map((e) => e.x));
  return Object.fromEntries(Object.entries(byLength).map(([n, list]) => [n, list.filter((x) => keep.has(x))]));
}
