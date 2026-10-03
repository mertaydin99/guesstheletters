#!/usr/bin/env node
// Build the game's word lists from the TDK Güncel Türkçe Sözlük.
// Run before launch and whenever you want to refresh the lists:
//
//   npm run words:build
//
// Writes:
//   data/valid-words.json    every 3-10-letter TDK entry → accepted guesses (classic mode: 4-8,
//                            Kelime türet: 3-10)
//   data/letters-seeds.json  common 10-letter words → Kelime türet boards (shuffled letters)
//   data/answer-words.json   common 4-8-letter words → random secret words (classic mode)
//   data/meaning-words.json  the 2000 most common 4–8-letter words with a good TDK meaning (Kelime anlamı modu)
//   data/phrases.json        deyimler and atasözleri with a hidden word and their meaning (Deyim / Atasözü modes)
//   data/answer-words.txt    both pools, one word per line, for a manual review
//
// "Common" = among the most frequent words in everyday Turkish (frequency list) AND having
// at least one meaning TDK doesn't mark as archaic (eskimiş), dialect (halk ağzında) or slang.
//
// Options:
//   --per-length=N             classic secret words per length (default: lib/word-counts.js,
//                              4: 1000, 5–6: 1500, 7: 1250, 8: 1000)
//   --four-per-length=N        4-letter classic secret words (default 1000, the most frequent)
//   --meaning-per-length=2000  meaning-mode words per length at most, 4–8 letters (default 2000)
//   --meaning-total=2000       meaning-mode words in all, the most frequent over every length (default 2000)
//   --seeds=2000               Kelime türet 10-letter board words (default 2000)
//   --idioms=2000 --proverbs=1000   Deyim and Atasözü mode phrases (most common first)
//   --tdk-file=path            use a saved copy instead of downloading (v12.gts.json.tar.gz from
//                              github.com/ogun/guncel-turkce-sozluk, or a .json/.jsonl/.txt/.gz list)
//   --freq=50k                 rank with the top-50k frequency list only (default: the full list,
//                              so enough common words qualify for 2000 per length)
//   --freq-file=path           use a saved frequency list instead of downloading
//   --no-freq                  skip the frequency list (every dictionary word qualifies)
//   --refresh                  download again even if a copy is saved in data/.cache

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bytesToText } from '../lib/archive.js';
import {
  buildValidWords,
  SEED_LENGTH,
  VALID_LENGTHS,
  groupRecords,
  parseFrequencyList,
  parseTdkRecords,
  parseWordLines,
  pickAnswers,
} from '../lib/wordlist.js';
import { isCommonEntry, isDerivedWord, isForeignSpelling, pickClue } from '../lib/meaning.js';
import { buildPhraseLists } from '../lib/phrases.js';
import { looksForeignWord } from '../lib/foreign-words.js';
import { secretWordsFor } from '../lib/word-counts.js';
import { MEANING_WORDS_PER_LANGUAGE, mostCommonOverall } from '../lib/clue-quality.js';
import { LENGTHS, letterCount } from '../lib/turkish.js';

const MEANING_LENGTHS = [4, 5, 6, 7, 8];

// Where the TDK data is fetched from, in order. The full dictionary copy comes first because it
// includes meanings and labels; TDK's own entry list (words only) is a fallback.
//   https://github.com/ogun/guncel-turkce-sozluk: TDK Güncel Türkçe Sözlük, 12th edition, MIT license
const TDK_SOURCES = [
  {
    url: 'https://raw.githubusercontent.com/ogun/guncel-turkce-sozluk/master/sozluk/v12/v12.gts.json.tar.gz',
    cache: 'v12.gts.json.tar.gz',
  },
  { url: 'https://sozluk.gov.tr/autocomplete.json', cache: 'autocomplete.json' },
];
// Word frequencies from Turkish subtitles (OpenSubtitles 2018), most frequent first.
const FREQ_BASE = 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/tr/';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');
const cacheDir = path.join(dataDir, '.cache');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);
const perLength = Number(args['per-length'] ?? 2000);
// 4-letter secret words: fewer, because past the ~1000 most frequent ones they get obscure (abak, acur).
const fourPerLength = Number(args['four-per-length'] ?? 1000);
const meaningPerLength = Number(args['meaning-per-length'] ?? 2000);
const meaningTotal = Number(args['meaning-total'] ?? MEANING_WORDS_PER_LANGUAGE);
const seedCount = Number(args.seeds ?? 2000);
const idiomCount = Number(args.idioms ?? 2000);
const proverbCount = Number(args.proverbs ?? 1000);
const freqName = args.freq === '50k' ? 'tr_50k.txt' : 'tr_full.txt';

async function download(url, cacheName) {
  const cachePath = path.join(cacheDir, cacheName);
  if (!args.refresh) {
    try {
      const saved = await fs.readFile(cachePath);
      console.log(`Using saved copy ${path.relative(root, cachePath)} (add --refresh to download again)`);
      return bytesToText(saved);
    } catch {
      // not saved yet
    }
  }
  console.log(`Downloading ${url} ...`);
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (kelime-oyunu word list builder)',
      Accept: 'application/json, text/plain, */*',
    },
  });
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const text = bytesToText(bytes); // check it unpacks before saving
  await fs.mkdir(cacheDir, { recursive: true });
  await fs.writeFile(cachePath, bytes);
  console.log(`  saved a copy to ${path.relative(root, cachePath)} (${(bytes.length / 1e6).toFixed(1)} MB)`);
  return text;
}

async function readOrDownload(fileArg, url, cacheName) {
  if (typeof fileArg === 'string') {
    console.log(`Reading ${fileArg}`);
    return bytesToText(await fs.readFile(fileArg));
  }
  return download(url, cacheName);
}

/** Try each TDK source until one gives a real entry list. */
async function loadTdkRecords() {
  if (typeof args['tdk-file'] === 'string') {
    const records = parseTdkRecords(await readOrDownload(args['tdk-file']));
    if (records.length < 1000) throw new Error(`Only ${records.length} entries found in ${args['tdk-file']}.`);
    return records;
  }
  const problems = [];
  for (const source of TDK_SOURCES) {
    try {
      const records = parseTdkRecords(await download(source.url, source.cache));
      if (records.length < 1000) throw new Error(`only ${records.length} entries in the file`);
      return records;
    } catch (err) {
      console.log(`  ✗ ${err.message}${err.cause?.message ? ` (${err.cause.message})` : ''}`);
      problems.push(source.url);
    }
  }
  throw new Error(
    `Could not get the TDK entry list from:\n  ${problems.join('\n  ')}\n` +
      'Download v12.gts.json.tar.gz from https://github.com/ogun/guncel-turkce-sozluk (folder sozluk/v12)\n' +
      'and run:  npm run words:build -- --tdk-file=path/to/v12.gts.json.tar.gz',
  );
}

async function main() {
  // 1. TDK entries → valid words, and each word's dictionary records (meanings, labels).
  const records = await loadTdkRecords();
  const valid = buildValidWords(records.map((r) => r.madde));
  const byWord = groupRecords(records, [...new Set([...LENGTHS, ...MEANING_LENGTHS, SEED_LENGTH])]);
  const hasMeanings = records.some((r) => Array.isArray(r.anlamlarListe));
  console.log(`TDK entries: ${records.length}${hasMeanings ? ' (with meanings)' : ' (words only, no meanings)'}`);
  for (const n of VALID_LENGTHS) console.log(`  ${n}-letter dictionary words: ${valid[n].size}`);
  if (!hasMeanings) {
    console.log('  Note: this source has no meanings. Meaning-mode clues will be fetched from TDK during play.');
  }

  // 2. Frequency list → keep the words people actually use.
  let freqRank = null;
  if (!args['no-freq']) {
    try {
      const freqText = await readOrDownload(args['freq-file'], FREQ_BASE + freqName, freqName);
      freqRank = parseFrequencyList(freqText);
      console.log(`Frequency list: ${freqRank.size} words`);
    } catch (err) {
      console.error(`\nCould not load the frequency list: ${err.message}`);
      console.error('Download it yourself and pass --freq-file=path, or use --no-freq to use every dictionary word.');
      process.exit(1);
    }
  }

  // 3. Blocklist (offensive or unwanted words) and allowlist (extra secret words).
  const blocklist = await readOptional(path.join(dataDir, 'blocklist.txt'));
  const extra = await readOptional(path.join(dataDir, 'extra-answers.txt'));
  // Secret words and Kelime türet boards: common, and not a foreign word written as in its language
  // (TDK marks "chat" as English chat; ch / ck / q / w / x never occur in Turkish words).
  const isCommon = (w) => isCommonEntry(byWord.get(w)) && !isForeignSpelling(byWord.get(w), w) && !looksForeignWord(w, 'tr');

  // 4. Classic mode: common 4-8-letter words.
  // Secret words are 4-8 letters; 3, 9 and 10-letter words are only accepted guesses (Kelime türet).
  const classicValid = Object.fromEntries(LENGTHS.map((n) => [n, valid[n]]));
  // Per length: SECRET_WORDS_PER_LENGTH (lib/word-counts.js) — 4: 1000, 5–6: 1500, 7: 1250, 8: 1000.
  const answers = Object.fromEntries(
    LENGTHS.filter((n) => classicValid[n]).map((n) => [
      n,
      pickAnswers({ [n]: classicValid[n] }, freqRank, n === 4 ? secretWordsFor(4, args['four-per-length']) : secretWordsFor(n, args['per-length']), blocklist, isCommon)[n],
    ]),
  );
  for (const w of extra) {
    const n = letterCount(w);
    if (valid[n]?.has(w) && !answers[n].includes(w)) answers[n].push(w);
  }

  // 5. Meaning mode: common 4–8-letter words that have a usable clue (or no meaning data at all),
  //    leaving out words made from another word with a deriving suffix (sakız → sakızlı: "Sakızı
  //    olan") and foreign words written as in their language (dancing, hamburger). The most
  //    frequent of the rest fill the 2000 places per length.
  const meaningCandidates = Object.fromEntries(MEANING_LENGTHS.map((n) => [n, new Set()]));
  // every dictionary word of 2+ letters, to recognize roots (huy → huysuz, ev → evli)
  const rootWords = new Set(groupRecords(records, [2, 3, 4, 5, 6, 7, 8, 9]).keys());
  let derived = 0;
  let foreign = 0;
  for (const [w, recs] of byWord) {
    const n = letterCount(w);
    if (!meaningCandidates[n]) continue;
    const clue = hasMeanings ? pickClue(recs, w) : null;
    if (isDerivedWord(w, (root) => rootWords.has(root), clue ?? '')) {
      derived++;
      continue;
    }
    if (isForeignSpelling(recs, w)) {
      foreign++;
      continue;
    }
    if (hasMeanings && !clue) continue;
    meaningCandidates[n].add(w);
  }
  console.log(`Meaning mode: left out ${derived} derived words (sakızlı…) and ${foreign} foreign-spelled words (dancing…).`);
  // the most frequent ones over all lengths (MEANING_WORDS_PER_LANGUAGE, 2000), so all of them are
  // everyday words; --meaning-per-length still caps a single length
  const meaningPicked = freqRank
    ? mostCommonOverall(pickAnswers(meaningCandidates, freqRank, meaningPerLength, blocklist, isCommon), (w) => freqRank.get(w), meaningTotal)
    : pickAnswers(meaningCandidates, freqRank, meaningPerLength, blocklist, isCommon);
  const meaningWords = Object.fromEntries(
    MEANING_LENGTHS.map((n) => [n, meaningPicked[n].map((w) => [w, hasMeanings ? pickClue(byWord.get(w), w) : null])]),
  );

  // 6. Kelime türet: common 10-letter words; each board is one of them, shuffled.
  const seeds = pickAnswers({ [SEED_LENGTH]: valid[SEED_LENGTH] }, freqRank, seedCount, blocklist, isCommon)[SEED_LENGTH];

  // 7. Deyim / Atasözü modes: idioms and proverbs with their meanings (needs the full TDK file).
  const phrases = hasMeanings
    ? buildPhraseLists(records, { freqRank, blocklist, perKind: { idiom: idiomCount, proverb: proverbCount } })
    : null;

  // 8. Write the files.
  const sortTr = (list) => [...list].sort((a, b) => a.localeCompare(b, 'tr'));
  const validOut = Object.fromEntries(VALID_LENGTHS.map((n) => [n, sortTr(valid[n])]));
  await fs.writeFile(path.join(dataDir, 'valid-words.json'), JSON.stringify(validOut));
  await fs.writeFile(path.join(dataDir, 'answer-words.json'), JSON.stringify(answers, null, 1));
  await fs.writeFile(path.join(dataDir, 'meaning-words.json'), JSON.stringify(meaningWords, null, 1));
  await fs.writeFile(path.join(dataDir, 'letters-seeds.json'), JSON.stringify(seeds, null, 1));
  if (phrases) await fs.writeFile(path.join(dataDir, 'phrases.json'), JSON.stringify(phrases, null, 1));
  await fs.writeFile(
    path.join(dataDir, 'answer-words.txt'),
    [
      ...LENGTHS.map((n) => `# Klasik mod, ${n} harfli (${answers[n].length})\n${answers[n].join('\n')}`),
      ...MEANING_LENGTHS.map(
        (n) =>
          `# Kelime anlamı modu, ${n} harfli (${meaningWords[n].length})\n` +
          meaningWords[n].map(([w, clue]) => (clue ? `${w}  —  ${clue}` : w)).join('\n'),
      ),
      ...(phrases
        ? [
            ['idiom', 'Deyim modu'],
            ['proverb', 'Atasözü modu'],
          ].map(
            ([kind, title]) =>
              `# ${title} (${phrases[kind].length}): gizli kelime — ifade — anlam\n` +
              phrases[kind].map(([, answer, masked, meaning]) => `${answer}  —  ${masked}  —  ${meaning}`).join('\n'),
          )
        : []),
    ].join('\n\n') + '\n',
  );

  const total = (obj) => Object.values(obj).reduce((sum, list) => sum + list.length, 0);
  console.log('\nClassic secret words:');
  for (const n of LENGTHS) console.log(`  ${n} letters: ${answers[n].length}`);
  console.log(`  total: ${total(answers)}`);
  console.log('Meaning-mode words:');
  for (const n of MEANING_LENGTHS) console.log(`  ${n} letters: ${meaningWords[n].length}`);
  console.log(`  total: ${total(meaningWords)}`);
  console.log(`Kelime türet: ${seeds.length} common ${SEED_LENGTH}-letter words for the boards.`);
  if (phrases) console.log(`Deyim modu: ${phrases.idiom.length} idioms · Atasözü modu: ${phrases.proverb.length} proverbs.`);
  else console.log('Deyim / Atasözü modes: skipped (this TDK source has no meanings; use the full v12.gts.json.tar.gz).');
  console.log('\nWrote data/valid-words.json, data/answer-words.json, data/meaning-words.json and data/answer-words.txt.');
  console.log('Skim data/answer-words.txt, add anything unwanted to data/blocklist.txt and re-run.');
  console.log('Then load everything into the database with:  npm run db:setup');
}

async function readOptional(file) {
  try {
    return parseWordLines(await fs.readFile(file, 'utf8'));
  } catch {
    return new Set();
  }
}

main().catch((err) => {
  console.error(`\nFailed: ${err.message}`);
  process.exit(1);
});
