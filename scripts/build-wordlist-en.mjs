#!/usr/bin/env node
// Build the English word lists. Run before launch and whenever you want to refresh them:
//
//   npm run words:build:en
//
// Writes (in data/en/):
//   letters-seeds.json  common 10-letter words → Word builder boards
//   dict-words.json     (with --wordnet-dir) words accepted instantly: WordNet head words + common
//                       everyday words, no plain plurals / verb forms; other words ask dictionaryapi.dev
//   valid-words.json    every 3-10-letter ENABLE word → fallback check for guesses when the
//                       dictionary API (dictionaryapi.dev) can't be reached or is rate-limited
//   answer-words.json   common 4-8-letter words → random secret words (classic, Rakibine sor, Yalancıyı bul)
//   meaning-words.json  common 4-8-letter words → Kelime anlamı modu (meanings come from dictionaryapi.dev
//                       the first time each word is played, then are stored in the database)
//   phrases.json        (with --wordnet-dir) Idiom mode: WordNet verb phrases; Proverb mode: MAPS proverbs
//                       (data/en/sources/maps-proverbs.json, Apache 2.0), each with a hidden word and meaning
//   answer-words.txt    both pools, one word per line, for a manual review
//
// Sources:
//   ENABLE word list (public domain): https://github.com/dolph/dictionary
//   English word frequencies (OpenSubtitles 2018): https://github.com/hermitdave/FrequencyWords
//   Popular-word filter: popular.txt from https://github.com/dolph/dictionary
//
// Options:
//   --per-length=2000          classic secret words per length (default 2000)
//   --meaning-per-length=2000  meaning-mode words per length, 4-8 letters (default 2000)
//   --freq=full                use the full frequency list instead of the top 50k words
//   --no-popular               don't filter secret words through popular.txt
//   --dict-file=path  --freq-file=path  --popular-file=path   use saved copies instead of downloading
//   --wordnet-dir=path         meaning-mode clues from Open English WordNet: clone
//                              https://github.com/globalwordnet/english-wordnet and pass its src/yaml folder.
//                              Without it, meanings are fetched from dictionaryapi.dev during play.
//   --refresh                  download again even if a copy is saved in data/.cache

import { MEANING_WORDS_PER_LANGUAGE, mostCommonOverall } from '../lib/clue-quality.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnglishFrequency, parseWordList, pickEnglishAnswers, strictEnglishWords } from '../lib/wordlist-en.js';
import { parseEntries, parseSynsets, wordnetClue } from '../lib/wordnet.js';
import { englishIdioms, englishProverbs, parseMultiwordVerbs } from '../lib/phrases-en.js';

const DICT_URL = 'https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt';
const POPULAR_URL = 'https://raw.githubusercontent.com/dolph/dictionary/master/popular.txt';
const FREQ_BASE = 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/';
const CLASSIC_LENGTHS = [4, 5, 6, 7, 8];
const MEANING_LENGTHS = [4, 5, 6, 7, 8];
const VALID_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10]; // every length a guess can have (classic 4–8, meaning 4–8, word builder 3–10)
const SEED_LENGTH = 10; // Word builder boards are shuffled common 10-letter words

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'data', 'en');
const cacheDir = path.join(root, 'data', '.cache');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);
const perLength = Number(args['per-length'] ?? 2000);
const meaningPerLength = Number(args['meaning-per-length'] ?? 2000);
const freqName = args.freq === 'full' ? 'en_full.txt' : 'en_50k.txt';

async function getText(fileArg, url, cacheName) {
  if (typeof fileArg === 'string') {
    console.log(`Reading ${fileArg}`);
    return fs.readFile(fileArg, 'utf8');
  }
  const cachePath = path.join(cacheDir, cacheName);
  if (!args.refresh) {
    try {
      const saved = await fs.readFile(cachePath, 'utf8');
      console.log(`Using saved copy ${path.relative(root, cachePath)} (add --refresh to download again)`);
      return saved;
    } catch {
      // not saved yet
    }
  }
  console.log(`Downloading ${url} ...`);
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (kelime-oyunu word list builder)' } });
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  const text = await res.text();
  await fs.mkdir(cacheDir, { recursive: true });
  await fs.writeFile(cachePath, text);
  return text;
}

async function readBlocklist() {
  try {
    return parseWordList((await fs.readFile(path.join(outDir, 'blocklist.txt'), 'utf8')).replace(/#.*/g, ''));
  } catch {
    return new Set();
  }
}

/** Open English WordNet's YAML folder → { entries, synsets }. */
async function loadWordnet(dir) {
  const entries = new Map();
  const synsets = new Map();
  const phraseVerbs = new Map(); // multi-word verb phrases, for the Idiom mode
  const files = await fs.readdir(dir);
  for (const f of files) {
    if (f.startsWith('entries-')) {
      const text = await fs.readFile(path.join(dir, f), 'utf8');
      parseEntries(text, entries);
      parseMultiwordVerbs(text, phraseVerbs);
    }
    else if (/^(noun|verb|adj|adv)\..*\.yaml$/.test(f)) parseSynsets(await fs.readFile(path.join(dir, f), 'utf8'), synsets);
  }
  if (!entries.size || !synsets.size) throw new Error(`No WordNet files in ${dir} (expected entries-*.yaml, noun.*.yaml …).`);
  console.log(`WordNet: ${entries.size} words, ${synsets.size} meanings`);
  return { entries, synsets, phraseVerbs };
}

async function main() {
  const dictionary = parseWordList(await getText(args['dict-file'], DICT_URL, 'enable1.txt'));
  if (dictionary.size < 10000) throw new Error(`Only ${dictionary.size} words in the dictionary file.`);
  const freqRank = parseEnglishFrequency(await getText(args['freq-file'], FREQ_BASE + freqName, `en-${freqName}`));
  const popular = args['no-popular']
    ? null
    : parseWordList(await getText(args['popular-file'], POPULAR_URL, 'popular.txt'));
  console.log(
    `Dictionary: ${dictionary.size} words · frequency list: ${freqRank.size} words` +
      (popular ? ` · popular list: ${popular.size} words` : ''),
  );

  const blocklist = await readBlocklist();
  const valid = Object.fromEntries(VALID_LENGTHS.map((n) => [n, [...dictionary].filter((w) => w.length === n).sort()]));
  const answers = pickEnglishAnswers({ dictionary, freqRank, lengths: CLASSIC_LENGTHS, perLength, blocklist, popular });
  // Meaning mode: with WordNet, only words that have a definition, and the clue is stored now.
  const wordnet = args['wordnet-dir'] ? await loadWordnet(args['wordnet-dir']) : null;
  const clueOf = (w) => (wordnet ? wordnetClue(w, wordnet.entries.get(w), wordnet.synsets) : null);
  const meaningPopular = wordnet ? new Set([...(popular ?? dictionary)].filter((w) => clueOf(w))) : popular;
  // 4-letter secret words: the popular list has many short names, abbreviations and interjections
  // (alec, awol, ahem, bach), so with WordNet only its lower-case head words are used.
  if (wordnet) {
    const lemmaPopular = new Set([...(popular ?? dictionary)].filter((w) => wordnet.entries.has(w)));
    answers[4] = pickEnglishAnswers({ dictionary, freqRank, lengths: [4], perLength, blocklist, popular: lemmaPopular })[4];
  }
  const meaning = pickEnglishAnswers({ dictionary, freqRank, lengths: MEANING_LENGTHS, perLength: meaningPerLength, blocklist, popular: meaningPopular });
  const seeds = pickEnglishAnswers({ dictionary, freqRank, lengths: [SEED_LENGTH], perLength: 2000, blocklist, popular })[SEED_LENGTH];
  // Meanings are fetched from dictionaryapi.dev during play (then stored), so the clue is empty here.
  // Only the most common over all lengths (MEANING_WORDS_PER_LANGUAGE, 2000) are kept.
  const meaningOut = mostCommonOverall(
    Object.fromEntries(MEANING_LENGTHS.map((n) => [n, meaning[n].map((w) => [w, clueOf(w)])])),
    (w) => freqRank.get(w),
    Number(args['meaning-total'] ?? MEANING_WORDS_PER_LANGUAGE),
  );
  // Words accepted at once, without asking dictionaryapi.dev (needs WordNet for the head words).
  const strict = wordnet
    ? strictEnglishWords({ dictionary, lemmas: new Set(wordnet.entries.keys()), popular, freqRank, lengths: VALID_LENGTHS })
    : null;

  // Idiom mode: WordNet verb phrases; Proverb mode: MAPS proverbs (data/en/sources/maps-proverbs.json).
  let phrases = null;
  if (wordnet) {
    const maps = JSON.parse(await fs.readFile(path.join(outDir, 'sources', 'maps-proverbs.json'), 'utf8').catch(() => '{}'));
    // data/en/phrase-blocklist.txt: whole idioms / proverbs to leave out, one per line.
    const skipPhrases = new Set(
      (await fs.readFile(path.join(outDir, 'phrase-blocklist.txt'), 'utf8').catch(() => ''))
        .split(/\r?\n/)
        .map((l) => l.replace(/#.*/, '').trim().toLowerCase())
        .filter(Boolean),
    );
    phrases = {
      idiom: englishIdioms(wordnet.phraseVerbs, wordnet.synsets, { freqRank, blocklist, skipPhrases }),
      proverb: englishProverbs(maps.proverbs ?? [], { freqRank, blocklist, skipPhrases }),
    };
  }

  await fs.mkdir(outDir, { recursive: true });
  if (phrases) await fs.writeFile(path.join(outDir, 'phrases.json'), JSON.stringify(phrases, null, 1));
  await fs.writeFile(path.join(outDir, 'valid-words.json'), JSON.stringify(valid));
  if (strict) await fs.writeFile(path.join(outDir, 'dict-words.json'), JSON.stringify(strict));
  await fs.writeFile(path.join(outDir, 'answer-words.json'), JSON.stringify(answers, null, 1));
  await fs.writeFile(path.join(outDir, 'meaning-words.json'), JSON.stringify(meaningOut, null, 1));
  await fs.writeFile(path.join(outDir, 'letters-seeds.json'), JSON.stringify(seeds, null, 1));
  await fs.writeFile(
    path.join(outDir, 'answer-words.txt'),
    [
      ...CLASSIC_LENGTHS.map((n) => `# Classic, ${n} letters (${answers[n].length})\n${answers[n].join('\n')}`),
      ...MEANING_LENGTHS.map((n) => `# Word meaning mode, ${n} letters (${meaning[n].length})\n${meaning[n].join('\n')}`),
      ...(phrases
        ? [
            ['idiom', 'Idiom mode'],
            ['proverb', 'Proverb mode'],
          ].map(
            ([kind, title]) =>
              `# ${title} (${phrases[kind].length}): hidden word — phrase — meaning\n` +
              phrases[kind].map(([, answer, masked, m]) => `${answer}  —  ${masked}  —  ${m}`).join('\n'),
          )
        : []),
    ].join('\n\n') + '\n',
  );

  const total = (o) => Object.values(o).reduce((s, l) => s + l.length, 0);
  console.log('\nClassic secret words:');
  for (const n of CLASSIC_LENGTHS) console.log(`  ${n} letters: ${answers[n].length}`);
  console.log(`  total: ${total(answers)}`);
  console.log('Meaning-mode words:');
  for (const n of MEANING_LENGTHS) console.log(`  ${n} letters: ${meaning[n].length}`);
  console.log(`  total: ${total(meaning)} → kept ${total(meaningOut)}, the most common`);
  console.log(`Word builder: ${seeds.length} common ${SEED_LENGTH}-letter words for the boards.`);
  if (phrases) console.log(`Idiom mode: ${phrases.idiom.length} idioms · Proverb mode: ${phrases.proverb.length} proverbs.`);
  console.log('\nWrote data/en/*.json and data/en/answer-words.txt.');
  console.log('Skim data/en/answer-words.txt, add unwanted words to data/en/blocklist.txt and re-run.');
  console.log('Then load everything into the database with:  npm run db:setup');
}

main().catch((err) => {
  console.error(`\nFailed: ${err.message}`);
  process.exit(1);
});
