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
