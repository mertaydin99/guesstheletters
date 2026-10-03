// German, French, Spanish, Italian (and extra English) word lists from Wiktionary, the way the
// Turkish lists come from TDK. The data is kaikki.org's machine-readable copy of each language's
// own Wiktionary (wiktextract, CC BY-SA), one JSON object per line. Used only by
// scripts/build-wordlist-wikt.mjs. Pure functions, no network or files.
//
//   collect(entry)   feed every JSON line; keeps what the game needs from entries of one language
//   pickWords()      common 4-8-letter head words (by frequency) → classic secret words
//   pickMeanings()   the same with a clear, non-circular definition → Kelime anlamı mode
//   pickSeeds()      common 10-letter words → Kelime türet boards
//   validWords()     every word and inflected form of 3-10 letters → accepted guesses
//   pickPhrases()    idioms and proverbs with a hidden word → Deyim / Atasözü modes
//
// "Common" = in the language's frequency list (OpenSubtitles, hermitdave/FrequencyWords) and with
// at least one sense Wiktionary doesn't label archaic, rare, regional, slang, vulgar …

import { looksForeignWord } from './foreign-words.js';
import { isLettersFor, normalizeFor } from './lang.js';
import { MEANING_WORDS_PER_LANGUAGE, isFitClue, isGuessableClue, MASK, mostCommonOverall } from './clue-quality.js';

export const HIDDEN_MIN = 3;
export const HIDDEN_MAX = 8;
const MAX_CLUE = 220;

/** Sense / entry tags (wiktextract's English tag names) that make a sense unusable as a clue. */
const BAD_TAGS = new Set(
  `form-of alt-of archaic obsolete dated outdated historical rare dialectal regional slang vulgar offensive
   derogatory pejorative ethnic-slur misspelling abbreviation initialism acronym obsolete-spelling
   nonstandard proscribed euphemistic humorous jocular poetic literary childish baby-talk
   uncommon Internet leet cant jargon`.split(/\s+/),
);
/** Tags that mark a sense as figurative or idiomatic (used to find French / Spanish / Italian idioms). */
const IDIOM_TAGS = new Set(['idiomatic', 'figuratively', 'figurative', 'metaphorically']);

// Labels that stay in the language's own words (raw_tags) in some editions.
const BAD_RAW =
  /veraltet|selten|regional|mundartlich|landschaftlich|österreich|schweiz|süddeutsch|norddeutsch|vulgär|derb|abwertend|jugendsprach|gehoben|dichterisch|désuet|vieilli|archaï|régional|populaire|vulgaire|argot|littéraire|anticuado|desusado|obsoleto|arcaico|poco usado|antiquato|obsoleto|letterario|dialettale|volgare|regionale|raro\b/i;

// Words that can't be the hidden word of an idiom or proverb: articles, pronouns, prepositions,
// auxiliaries and placeholders ("jemandem", "quelqu'un", "alguien", "qualcuno").
const STOP = {
  de: `der die das den dem des ein eine einer eines einem einen und oder aber doch nicht kein keine keinen keinem
       ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen mein dein sein ihr unser euer seine
       seinen seinem seiner ist sind war waren sein haben hat hatte wird werden wurde kann muss soll will man
       zu zum zur im in am an auf aus bei mit nach von vom vor über unter um durch für gegen ohne bis als wie wo
       was wer wen wem so da dann auch noch nur schon sehr mehr jemand jemanden jemandem jemandes etwas etwa
       alles alle allem jeder jede jedes jedem nichts viel wenig sich selbst`,
  fr: `le la les l un une des du de d et ou mais ne pas plus que qui quoi dont où à au aux en y dans par pour
       sur sous avec sans chez vers entre je tu il elle on nous vous ils elles me te se lui leur leurs mon ma mes
       ton ta tes son sa ses notre nos votre vos ce cet cette ces est sont être avoir a ont fait faire quelqu
       quelque chose rien tout tous toute toutes comme si bien`,
  es: `el la los las lo un una unos unas y o u pero no ni que quien quién de del al a en con por para sin sobre
       entre hasta desde hacia yo tú él ella nosotros vosotros ellos ellas me te se nos os le les mi mis tu tus su
       sus es son ser estar está están haber ha hay tener hacer alguien algo nada todo todos toda todas como si
       muy más menos ya`,
  it: `il lo la i gli le l un uno una e o ma non né che chi di del dello della dei degli delle a al allo alla ai
       agli alle da dal dallo dalla dai in nel nello nella nei con su sul sulla per tra fra io tu lui lei noi voi
       loro mi ti si ci vi gli ne mio mia tuo tua suo sua è sono essere avere ha hanno fare qualcuno qualcosa
       niente tutto tutti tutta come se più molto già`,
  en: `a an the of to in on at for with by from and or but nor is are be been being was were am it its this that
       these those as one ones oneself someone somebody something everything nothing anything your you yours his
       her hers their theirs our ours my me mine we they he she him them us not no do does did done have has had
       will would can could should shall may might must all every any some more most less than then there here
       who whom whose what which when where why how so if up down out off over into onto upon about after
       before again very just only also too get got make made take give go goes come put let keep set`,
};
const STOP_SETS = Object.fromEntries(Object.entries(STOP).map(([l, s]) => [l, new Set(s.split(/\s+/).filter(Boolean))]));

// ── frequency list ────────────────────────────────────────────────────────────────────────

/** "word count" lines (most frequent first) → Map normalizedWord → rank (1 = most frequent). */
export function parseFrequency(text, lang) {
  const rank = new Map();
  let n = 0;
  for (const line of String(text).split(/\r?\n/)) {
    const w = line.trim().split(/\s+/)[0];
    if (!w) continue;
    n += 1;
    const k = normalizeFor(lang, w);
    if (k && !rank.has(k)) rank.set(k, n);
  }
  return rank;
}

// ── reading entries ───────────────────────────────────────────────────────────────────────

const tagsOf = (x) => [...(x?.tags ?? []), ...(x?.raw_tags ?? [])].map(String);
const isRegionTag = (t) => /^[A-Z][a-z]/.test(t) && !/^(Sense|Plural|Singular)/.test(t); // "Argentina", "Chile"

// Idioms are often labelled colloquial, humorous or euphemistic ("kick the bucket"): fine for phrases.
const PHRASE_OK = new Set(['euphemistic', 'humorous', 'jocular', 'colloquial', 'literary', 'poetic']);

/** A sense a player could learn the word from: not a form, not archaic / rare / regional … */
export function isGoodSense(sense, entry, { phrase = false } = {}) {
  const tags = [...tagsOf(sense), ...tagsOf(entry)];
  if (tags.some((t) => (BAD_TAGS.has(t) && !(phrase && PHRASE_OK.has(t))) || isRegionTag(t) || BAD_RAW.test(t))) return false;
  if (sense?.form_of || sense?.alt_of) return false;
  const gloss = glossOf(sense);
  return gloss.length >= 4;
}

export function glossOf(sense) {
  const g = (sense?.glosses ?? []).map(String).filter(Boolean);
  // Some editions put the general meaning first and the specific one after it: use the last.
  return (g[g.length - 1] ?? '').replace(/\s+/g, ' ').trim();
}

const WORD_POS = new Set(['noun', 'verb', 'adj', 'adv']);
const FORM_TITLE = /form|flexion|flexiv|flektiert|dekliniert|konjugiert|voce verbale|participio|partizip|plural/i;

function translationCount(entry) {
  const langs = new Set((entry?.translations ?? []).map((t) => t?.lang_code || t?.lang).filter(Boolean));
  for (const s of entry?.senses ?? []) for (const t of s?.translations ?? []) langs.add(t?.lang_code || t?.lang);
  return langs.size;
}

/** What kind of phrase an entry is: 'proverb', 'idiom' or null (compound nouns, names, greetings …). */
export function phraseKind(entry, lang) {
  const title = String(entry?.pos_title ?? '');
  const cats = (entry?.categories ?? []).map((c) => (typeof c === 'string' ? c : c?.name ?? '')).join(' | ');
  const pos = String(entry?.pos ?? '');
  if (pos === 'name' || pos === 'abbrev' || pos === 'character' || pos === 'symbol') return null;
  if (pos === 'proverb' || /sprichwort|proverb|refr[aá]n/i.test(title) || /sprichw|proverbe|proverbi|refranes|proverbs/i.test(cats)) {
    return 'proverb';
  }
  const senseTags = (entry?.senses ?? []).flatMap((s) => tagsOf(s));
  const figurative = senseTags.some((t) => IDIOM_TAGS.has(t));
  if (lang === 'de') {
    if (/redewendung|redensart|idiom/i.test(title) || /redewendung/i.test(cats)) return 'idiom';
    return null;
  }
  if (lang === 'en') return figurative ? 'idiom' : null;
  // French "Locution verbale", Spanish "Locución verbal", Italian "Locuzione verbale" …
  if (/locu(tion|ci[oó]n|zione)/i.test(title) || /locu(tions|ciones|zioni)/i.test(cats)) {
    const nominal = /nominal|sustantiv|nominale|noun/i.test(title);
    if (lang === 'fr') return figurative ? 'idiom' : null; // French lists every compound as a locution
    if (nominal && !figurative) return null; // "fin de semana", "aceto balsamico": plain compounds
    return 'idiom';
  }
  return null;
}

const BORROWING = new Set(['bor', 'bor+', 'borrowed', 'lbor', 'learned borrowing', 'ubor', 'unadapted borrowing']);
const LOANWORD_CATEGORY = /anglizism|anglicism|anglicisme|anglicismo|anglicismi|fremdwort|xénisme|extranjerismo|forestierism/i;

/**
 * A foreign word written as in its language (German "Laptop", French "week-end" → "weekend",
 * Spanish "software"): borrowed with the same spelling, or filed as an anglicism / foreign word.
 * Kelime anlamı leaves these out, like Turkish "dancing".
 */
export function isForeignSpelled(entry, lang, normalized) {
  for (const t of entry?.etymology_templates ?? []) {
    if (!BORROWING.has(String(t?.name ?? ''))) continue;
    const source = String(t?.args?.['2'] ?? '');
    const original = String(t?.args?.['3'] ?? '');
    if (source && source !== lang && original && normalizeFor(lang, original).replace(/[^\p{L}]/gu, '') === normalized) return true;
  }
  const cats = (entry?.categories ?? []).map((c) => (typeof c === 'string' ? c : c?.name ?? '')).join(' | ');
  return LOANWORD_CATEGORY.test(cats);
}

/**
 * Collects what the game needs from one language's entries. Call add(entry) for every JSON line
 * of the dump (other languages are skipped), then use the pick*() functions.
 */
export function createCollector(lang) {
  const words = new Map(); // normalized head word → { spelling, rank helper data, clues: [] }
  const forms = new Set(); // every normalized spelling (head words and inflected forms)
  const phrases = new Map(); // normalized phrase → { text, kind, gloss, score }
  const addForm = (w) => {
    const n = normalizeFor(lang, w);
    const len = [...n].length;
    if (len >= 3 && len <= 10 && isLettersFor(lang, n)) forms.add(n);
  };

  function add(entry) {
    if (!entry || entry.lang_code !== lang) return;
    const word = String(entry.word ?? '').trim();
    if (!word) return;
    const pos = String(entry.pos ?? '');
    if (/\s/.test(word)) {
      const kind = phraseKind(entry, lang);
      if (!kind) return;
      const good = (entry.senses ?? []).find((s) => isGoodSense(s, entry, { phrase: true }));
      if (!good) return;
      const key = normalizeFor(lang, word).replace(/[^\p{L}]+/gu, ' ').trim();
      const prev = phrases.get(key);
      const score = translationCount(entry);
      if (!prev || score > prev.score) phrases.set(key, { text: word, kind, gloss: glossOf(good), score });
      return;
    }
    if (pos !== 'name') addForm(word);
    for (const f of entry.forms ?? []) {
      const form = String(f?.form ?? '').trim();
      if (form && !/\s/.test(form)) addForm(form);
    }
    if (!WORD_POS.has(pos) || FORM_TITLE.test(String(entry.pos_title ?? ''))) return;
    // French, Spanish and Italian nouns are written in lower case; a capital means a name.
    if (lang !== 'de' && word[0] !== word[0].toLowerCase()) return;
    const good = (entry.senses ?? []).filter((s) => isGoodSense(s, entry));
    if (!good.length) return;
    const n = normalizeFor(lang, word);
    if (!isLettersFor(lang, n)) return;
    const rec = words.get(n) ?? { spelling: word, glosses: [] };
    for (const s of good) rec.glosses.push(glossOf(s));
    if (isForeignSpelled(entry, lang, n)) rec.foreign = true;
    words.set(n, rec);
  }

  return { lang, words, forms, phrases, add };
}

// ── picking ───────────────────────────────────────────────────────────────────────────────

const len = (w) => [...w].length;

/** Head words of each length, most frequent first, only words in the frequency list. */
export function pickWords(collector, freqRank, { lengths, perLength, maxRank = Infinity, blocklist = new Set() }) {
  const out = {};
  for (const n of lengths) {
    out[n] = [...collector.words.keys()]
      .filter((w) => len(w) === n && freqRank.has(w) && freqRank.get(w) <= maxRank && !blocklist.has(w))
      // not a foreign word written as in its language (Wiktionary: borrowed / anglicism, or spelled like one)
      .filter((w) => !collector.words.get(w).foreign && !looksForeignWord(w, collector.lang))
      .sort((a, b) => freqRank.get(a) - freqRank.get(b))
      .slice(0, perLength);
  }
  return out;
}

/** Replace the word and forms of it (same beginning) in a text with ___. */
export function maskWord(lang, text, word) {
  const w = normalizeFor(lang, word);
  const stem = len(w) > 5 ? [...w].slice(0, len(w) - 2).join('') : w;
  return String(text).replace(/\p{L}+/gu, (token) => {
    const t = normalizeFor(lang, token);
    return t === w || (len(stem) >= 4 && t.startsWith(stem)) ? MASK : token;
  });
}

/** The first definition that is still a real clue with the word hidden (see clue-quality.js). */
export function clueFor(lang, word, glosses) {
  for (const g of glosses) {
    let clue = maskWord(lang, g, word).replace(/\s*\[\d+\]\s*/g, ' ').trim();
    if (!clue || clue.includes(MASK)) continue; // a definition through the word itself gives it away
    if (!isGuessableClue(clue, lang) || !isFitClue(clue, word, lang)) continue;
    return clue[0].toLocaleUpperCase(lang) + clue.slice(1);
  }
  return null;
}

/**
 * Kelime anlamı: [word, clue] pairs per length, most frequent first; only the `total` most frequent
 * over all lengths are kept (MEANING_WORDS_PER_LANGUAGE, 2000), so they are everyday words.
 */
export function pickMeanings(collector, freqRank, { lengths, perLength, maxRank = Infinity, blocklist = new Set(), total = MEANING_WORDS_PER_LANGUAGE }) {
  const out = {};
  for (const n of lengths) {
    const list = [];
    const candidates = [...collector.words.keys()]
      .filter((w) => len(w) === n && freqRank.has(w) && freqRank.get(w) <= maxRank && !blocklist.has(w))
      .sort((a, b) => freqRank.get(a) - freqRank.get(b));
    for (const w of candidates) {
      if (list.length >= perLength) break;
      if (collector.words.get(w).foreign || looksForeignWord(w, collector.lang)) continue; // written as in another language
      const clue = clueFor(collector.lang, collector.words.get(w).spelling, collector.words.get(w).glosses);
      if (clue) list.push([w, clue]);
    }
    out[n] = list;
  }
  return mostCommonOverall(out, (w) => freqRank.get(w), total);
}

/** Every accepted guess of 3-10 letters, grouped by length. */
export function validWords(collector, lengths) {
  const out = Object.fromEntries(lengths.map((n) => [n, []]));
  for (const w of collector.forms) if (out[len(w)]) out[len(w)].push(w);
  for (const n of lengths) out[n].sort();
  return out;
}

// ── idioms and proverbs ───────────────────────────────────────────────────────────────────

/** The words of a phrase with their positions: [{ text, start, end }]. */
export function tokenize(phrase) {
  return [...String(phrase).matchAll(/\p{L}+/gu)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
}

/**
 * Which word of an idiom or proverb to hide: a content word of 3-8 letters (no articles, pronouns,
 * prepositions, auxiliaries), found in the frequency list, not repeated in the phrase. German nouns
 * (capitalized) are preferred, the verb an idiom starts with ("tomar el pelo") is avoided, and among
 * the rest the less frequent word wins: it is the one that makes the phrase recognizable.
 */
export function pickHidden(lang, phrase, freqRank, kind = 'idiom') {
  const tokens = tokenize(phrase);
  const stop = STOP_SETS[lang] ?? new Set();
  const counts = new Map();
  for (const t of tokens) {
    const k = normalizeFor(lang, t.text);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let best = null;
  tokens.forEach((t, i) => {
    const w = normalizeFor(lang, t.text);
    const n = len(w);
    if (n < HIDDEN_MIN || n > HIDDEN_MAX || !isLettersFor(lang, w) || stop.has(w) || counts.get(w) > 1) return;
    const rank = freqRank.get(w);
    if (!rank) return;
    // Names inside a phrase (Rom, Paris, Hans) are not guessable: skip capitals except German nouns.
    if (lang !== 'de' && i > 0 && t.text[0] !== t.text[0].toLowerCase()) return;
    let score = Math.log10(rank);
    if (lang === 'de' && i > 0 && t.text[0] !== t.text[0].toLowerCase()) score += 2;
    if (kind === 'idiom' && i === 0 && lang !== 'de') score -= 2; // the leading verb
    if (lang === 'de' && kind === 'idiom' && i === tokens.length - 1) score -= 1; // German infinitive at the end
    if (n >= 4) score += 0.5;
    if (!best || score > best.score) best = { index: i, token: t, score };
  });
  return best;
}

/** The phrase with the hidden word replaced by ___. */
export function maskPhrase(phrase, token) {
  const masked = phrase.slice(0, token.start) + MASK + phrase.slice(token.end);
  return masked[0].toLocaleUpperCase() + masked.slice(1);
}

/**
 * Idiom / proverb rows [phrase, hiddenWord, maskedPhrase, meaning], most widely known first (known
 * idioms are translated into many languages on Wiktionary, and use only frequent words).
 */
export function pickPhrases(collector, freqRank, { kind, max, maxWords = kind === 'proverb' ? 14 : 8, blocklist = new Set(), skipPhrases = new Set(), commonRank = 50000 }) {
  const { lang } = collector;
  const rows = [];
  for (const [key, p] of collector.phrases) {
    if (p.kind !== kind || skipPhrases.has(key)) continue;
    const text = p.text.replace(/\s+/g, ' ').trim();
    if (/[0-9()[\]{}…/+=]|\.\.\./.test(text) || text.length > (kind === 'proverb' ? 110 : 70)) continue;
    const tokens = tokenize(text);
    if (tokens.length < 2 || tokens.length > maxWords) continue;
    const norms = tokens.map((t) => normalizeFor(lang, t.text));
    if (norms.some((w) => blocklist.has(w))) continue;
    // Every word must be an everyday word (placeholders like "jemandem" / "quelqu'un" are fine).
    const stop = STOP_SETS[lang] ?? new Set();
    const rare = commonRank === Infinity ? 0 : norms.filter((w) => !stop.has(w) && !(freqRank.get(w) <= commonRank)).length;
    if (rare > 0) continue;
    const hidden = pickHidden(lang, text, freqRank, kind);
    if (!hidden) continue;
    const answer = normalizeFor(lang, hidden.token.text);
    let meaning = maskWord(lang, p.gloss, hidden.token.text).replace(/\s*\[\d+\]\s*/g, ' ').trim();
    if (!meaning || meaning.includes(MASK) || meaning.length < 5) continue;
    if (meaning.length > MAX_CLUE) meaning = meaning.slice(0, MAX_CLUE - 1).replace(/\s+\S*$/, '') + '…';
    meaning = meaning[0].toLocaleUpperCase() + meaning.slice(1);
    const avgRank = norms.reduce((s, w) => s + Math.log10(freqRank.get(w) ?? 10), 0) / norms.length;
    rows.push({ row: [text, answer, maskPhrase(text, hidden.token), meaning], score: p.score * 2 - avgRank });
  }
  rows.sort((a, b) => b.score - a.score || a.row[0].localeCompare(b.row[0]));
  // Keep the hidden words varied: at most 6 phrases hide the same word.
  const perWord = new Map();
  const out = [];
  for (const { row } of rows) {
    if (out.length >= max) break;
    const c = perWord.get(row[1]) ?? 0;
    if (c >= 6) continue;
    perWord.set(row[1], c + 1);
    out.push(row);
  }
  return out;
}

/**
 * pickPhrases with a floor: up to `max` phrases made only of common words; when fewer than `min`
 * qualify, the "common word" limit is widened step by step (50k → 100k → 200k most frequent words,
 * then any word) until `min` is reached. Returns { rows, commonRank } (the limit that was used).
 */
export function pickPhrasesAtLeast(collector, freqRank, { min = 0, commonRank = 50000, ...opts }) {
  let rows = [];
  let used = commonRank;
  for (const rank of [commonRank, commonRank * 2, commonRank * 4, Infinity]) {
    used = rank;
    rows = pickPhrases(collector, freqRank, { ...opts, commonRank: rank });
    if (rows.length >= min) break;
  }
  return { rows, commonRank: used };
}
