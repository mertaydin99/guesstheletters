// Building the English word lists (used by scripts/build-wordlist-en.mjs). No dependencies.
//
//   dictionary: the ENABLE word list (public domain; lower-case words only, no proper nouns)
//   frequency:  word frequencies from English subtitles (OpenSubtitles 2018), most common first
//
//   popular:    dolph/dictionary popular.txt (ENABLE words that appear in Wiktionary's TV and
//               movie script frequency lists); drops names and rare words that slip in
//
// Secret words = dictionary words that are among the most frequent AND in the popular list,
// minus plurals and plain inflections (apples, walked, running), minus a blocklist.

/** One word per line → Set of lower-case a–z words. */
export function parseWordList(text) {
  const set = new Set();
  for (const line of String(text).split(/\r?\n/)) {
    const w = line.trim().toLowerCase();
    if (/^[a-z]+$/.test(w)) set.add(w);
  }
  return set;
}

/** "word 12345" lines, most frequent first → Map word → rank (1 = most frequent). */
export function parseEnglishFrequency(text) {
  const rank = new Map();
  let i = 0;
  for (const line of String(text).split(/\r?\n/)) {
    const token = line.trim().split(/\s+/)[0]?.toLowerCase();
    if (!token || !/^[a-z]+$/.test(token)) continue;
    i += 1;
    if (!rank.has(token)) rank.set(token, i);
  }
  return rank;
}

/** Possible base forms of a word if it is a plural (kind 'plural') or a past tense / -ing form ('verb'). */
export function baseForms(word, kind = 'all') {
  const out = [];
  const add = (w) => w.length >= 2 && out.push(w);
  if (kind !== 'verb') {
    if (word.endsWith('ies')) add(word.slice(0, -3) + 'y'); // cities → city
    if (word.endsWith('ves')) {
      add(word.slice(0, -3) + 'f'); // elves → elf
      add(word.slice(0, -3) + 'fe'); // knives → knife
    }
    if (word.endsWith('es')) add(word.slice(0, -2)); // boxes → box
    if (word.endsWith('s') && !word.endsWith('ss')) add(word.slice(0, -1)); // apples → apple
  }
  if (kind !== 'plural') {
    if (word.endsWith('ed')) {
      add(word.slice(0, -2)); // walked → walk
      add(word.slice(0, -1)); // baked → bake
      if (word.at(-3) === word.at(-4)) add(word.slice(0, -3)); // stopped → stop
      if (word.endsWith('ied')) add(word.slice(0, -3) + 'y'); // tried → try
    }
    if (word.endsWith('ing')) {
      add(word.slice(0, -3)); // walking → walk
      add(word.slice(0, -3) + 'e'); // baking → bake
      if (word.at(-4) === word.at(-5)) add(word.slice(0, -4)); // running → run
    }
  }
  return out;
}

/**
 * Is this word just an inflected form of another word?
 *   Plurals (apples, shards): yes whenever the singular is a dictionary word that people
 *   actually use (it is in the frequency list), like Wordle, which has no plural answers.
 *   -ed / -ing forms: only when the base form is MORE frequent, so everyday words that
 *   look inflected (morning, building, tired) are kept.
 */
export function isInflection(word, dictionary, freqRank) {
  const own = freqRank?.get(word) ?? Infinity;
  const plural = baseForms(word, 'plural').some((b) => dictionary.has(b) && freqRank?.has(b));
  if (plural) return true;
  return baseForms(word, 'verb').some((b) => dictionary.has(b) && (freqRank?.get(b) ?? Infinity) < own);
}

/**
 * The secret-word pool per length: frequent dictionary words, most common first,
 * `perLength` of each length, without inflections and blocklisted words.
 */
export function pickEnglishAnswers({ dictionary, freqRank, lengths, perLength, blocklist = new Set(), popular = null }) {
  const byLength = Object.fromEntries(lengths.map((n) => [n, []]));
  const ranked = [...freqRank.entries()].sort((a, b) => a[1] - b[1]);
  for (const [word] of ranked) {
    const list = byLength[word.length];
    if (!list || list.length >= perLength) continue;
    if (!dictionary.has(word) || blocklist.has(word)) continue;
    if (popular && !popular.has(word)) continue; // not a well-known word (names, rare words)
    if (isInflection(word, dictionary, freqRank)) continue;
    list.push(word);
  }
  for (const n of lengths) byLength[n].sort();
  return byLength;
}

/**
 * The words accepted instantly in English games (stored with source 'dict'): dictionary words that
 * are head words in WordNet, plus common everyday words WordNet doesn't cover (the, their, about),
 * minus plain inflections (planes, walked). Everything else is asked to dictionaryapi.dev.
 */
export function strictEnglishWords({ dictionary, lemmas, popular, freqRank, lengths }) {
  const out = Object.fromEntries(lengths.map((n) => [n, []]));
  for (const w of [...dictionary].sort()) {
    const list = out[w.length];
    if (!list) continue;
    if (lemmas.has(w) || (popular?.has(w) && !isInflection(w, dictionary, freqRank))) list.push(w);
  }
  return out;
}
