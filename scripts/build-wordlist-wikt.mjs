#!/usr/bin/env node
// Build the German, French, Spanish and Italian word lists from each language's own Wiktionary
// (and more English idioms and proverbs from English Wiktionary), like the Turkish lists come from TDK.
//
//   npm run words:build:de      (also :fr :es :it, or words:build:intl for all four)
//   npm run words:build:en-phrases
//
// Sources (downloaded once, kept in data/.cache):
//   Wiktionary data by kaikki.org (wiktextract, CC BY-SA 4.0): https://kaikki.org/dictionary/rawdata.html
//     de/fr/es/it: the whole edition of that language's Wiktionary ({lang}-extract.jsonl.gz: German
//     295 MB, French 700 MB, Spanish 97 MB, Italian 42 MB). Only entries of the language itself are used.
//     en: English Wiktionary's phrase, prepositional-phrase, verb, adjective, adverb, interjection and
//     proverb lists (verbs: 420 MB, adjectives ~300 MB): idioms are the multi-word entries tagged
//     idiomatic / figurative.
//   Word frequencies (OpenSubtitles 2018): https://github.com/hermitdave/FrequencyWords
//
// Writes data/<lang>/:
//   answer-words.json   common 4-8-letter head words → classic, Karışık, Rakibine sor, Yalancıyı bul
//   meaning-words.json  common 4-8-letter words with their Wiktionary definition → Kelime anlamı
//   letters-seeds.json  common 10-letter words → Kelime türet boards
//   valid-words.json    every word and inflected form of 3-10 letters → accepted guesses (anything
//                       else is asked to Wiktionary's API during play, see lib/wiktionary.js)
//   phrases.json        idioms and proverbs, each with a hidden word and its meaning
//   answer-words.txt    everything above in one file, for a manual review
//
// Options:
//   --lang=de|fr|es|it|en      which language (required)
//   --per-length=N             classic secret words per length (default: lib/word-counts.js,
//                              4: 1000, 5–6: 1500, 7: 1250, 8: 1000; 4 letters: --four-per-length)
//   --meaning-per-length=2000  meaning-mode words per length
//   --max-rank=60000           only words among the N most frequent (smaller = more common)
//   --idioms=1500 --proverbs=700   (English: --idioms=2000 and at least --min-idioms=1000)
//   --dump-file=path           a saved Wiktionary file instead of downloading (.jsonl or .jsonl.gz)
//   --freq-file=path           a saved frequency list instead of downloading
//   --refresh                  download again even if a copy is saved in data/.cache

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { normalizeFor } from '../lib/lang.js';
import { createCollector, parseFrequency, pickMeanings, pickPhrases, pickPhrasesAtLeast, pickWords, validWords } from '../lib/wiktextract.js';
import { secretWordsFor } from '../lib/word-counts.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = path.join(root, 'data', '.cache');
const CLASSIC_LENGTHS = [4, 5, 6, 7, 8];
const VALID_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10];
const SEED_LENGTH = 10;
const NAMES = { de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', en: 'English' };

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);
const lang = args.lang;
if (!NAMES[lang]) {
  console.error('Usage: node scripts/build-wordlist-wikt.mjs --lang=de|fr|es|it|en');
  process.exit(1);
}
const outDir = path.join(root, 'data', lang);
const num = (k, d) => Number(args[k] ?? d);

const DUMP_URLS =
  lang === 'en'
    ? ['phrase', 'prep_phrase', 'proverb', 'verb', 'adj', 'adv', 'intj'].map(
        (pos) => `https://kaikki.org/dictionary/English/pos-${pos}/kaikki.org-dictionary-English-by-pos-${pos}.jsonl`,
      )
    : [`https://kaikki.org/dictionary/downloads/${lang}/${lang}-extract.jsonl.gz`];
const FREQ_URL = `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${lang}/${lang}_full.txt`;

/** Download a URL into data/.cache (streamed, so big files are fine) and return the local path. */
async function cached(url) {
  const file = path.join(cacheDir, `${lang}-${path.basename(new URL(url).pathname)}`);
  if (!args.refresh && fs.existsSync(file) && fs.statSync(file).size > 0) {
    console.log(`Using saved copy ${path.relative(root, file)} (add --refresh to download again)`);
    return file;
  }
  await fsp.mkdir(cacheDir, { recursive: true });
  console.log(`Downloading ${url} … (large files take a few minutes)`);
  const res = await fetch(url, { headers: { 'User-Agent': 'kelime-oyunu word list builder' } });
  if (!res.ok || !res.body) throw new Error(`${url} answered HTTP ${res.status}`);
  const part = file + '.part';
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(part));
  await fsp.rename(part, file);
  return file;
}

/** Feed every JSON line of a .jsonl / .jsonl.gz file to the collector. */
async function readDump(file, collector) {
  let stream = fs.createReadStream(file);
  if (file.endsWith('.gz')) stream = stream.pipe(zlib.createGunzip());
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  const marker = new RegExp(`"lang_code":\\s*"${lang}"`);
  let lines = 0;
  for await (const line of rl) {
    lines += 1;
    if (lines % 500000 === 0) process.stdout.write(`  ${lines.toLocaleString('en')} lines read…\r`);
    if (!marker.test(line)) continue; // entries of other languages
    try {
      collector.add(JSON.parse(line));
    } catch {
      // a broken line: skip it
    }
  }
  console.log(`  ${path.basename(file)}: ${lines.toLocaleString('en')} lines`);
}

async function readList(file) {
  try {
    return new Set(
      (await fsp.readFile(path.join(outDir, file), 'utf8'))
        .split(/\r?\n/)
        .map((l) => l.replace(/#.*/, '').trim())
        .filter(Boolean)
        .map((l) => normalizeFor(lang, l)),
    );
  } catch {
    return new Set();
  }
}

async function main() {
  const freqFile = typeof args['freq-file'] === 'string' ? args['freq-file'] : await cached(FREQ_URL);
  const freqRank = parseFrequency(await fsp.readFile(freqFile, 'utf8'), lang);
  console.log(`Frequency list: ${freqRank.size.toLocaleString('en')} words`);

  const collector = createCollector(lang);
  const dumps = typeof args['dump-file'] === 'string' ? String(args['dump-file']).split(',') : [];
  if (!dumps.length) {
    for (const url of DUMP_URLS) {
      try {
        dumps.push(await cached(url));
      } catch (err) {
        console.warn(`  ${err.message}${lang === 'en' ? ' (skipped)' : ''}`);
        if (lang !== 'en') throw err;
      }
    }
  }
  for (const f of dumps) await readDump(f, collector);
  console.log(`${NAMES[lang]} Wiktionary: ${collector.words.size.toLocaleString('en')} head words, ${collector.forms.size.toLocaleString('en')} spellings, ${collector.phrases.size.toLocaleString('en')} idioms/proverbs`);

  const blocklist = await readList('blocklist.txt');
  const skipPhrases = await readList('phrase-blocklist.txt');
  const maxRank = num('max-rank', 60000);
  await fsp.mkdir(outDir, { recursive: true });

  const phraseOpts = { blocklist, skipPhrases };
  let idioms = pickPhrases(collector, freqRank, { kind: 'idiom', max: num('idioms', 1500), ...phraseOpts });
  let proverbs = pickPhrases(collector, freqRank, { kind: 'proverb', max: num('proverbs', 700), ...phraseOpts });

  if (lang === 'en') {
    // English idioms: up to 2000 made of common words; at least 1000, widening "common" if needed.
    const maxIdioms = num('idioms', 2000);
    const minIdioms = num('min-idioms', 1000);
    const picked = pickPhrasesAtLeast(collector, freqRank, { kind: 'idiom', max: maxIdioms, min: minIdioms, ...phraseOpts });
    idioms = picked.rows;
    console.log(`English idioms from Wiktionary: ${idioms.length} (words among the ${Number.isFinite(picked.commonRank) ? picked.commonRank.toLocaleString('en') : 'all'} most frequent)`);
    // English: add to the existing lists (WordNet idioms, MAPS proverbs) instead of replacing them.
    const old = JSON.parse(await fsp.readFile(path.join(outDir, 'phrases.json'), 'utf8').catch(() => '{}'));
    const merge = (fresh, previous = [], max) => {
      const seen = new Set(fresh.map((r) => r[0].toLowerCase()));
      return [...fresh, ...previous.filter((r) => !seen.has(String(r[0]).toLowerCase()))].slice(0, max);
    };
    idioms = merge(idioms, old.idiom, maxIdioms);
    proverbs = merge(proverbs, old.proverb, num('proverbs', 700));
    await fsp.writeFile(path.join(outDir, 'phrases.json'), JSON.stringify({ idiom: idioms, proverb: proverbs }, null, 1));
    console.log(`\nIdiom mode: ${idioms.length} idioms · Proverb mode: ${proverbs.length} proverbs.`);
    if (idioms.length < minIdioms) console.warn(`WARNING: only ${idioms.length} English idioms (${minIdioms} wanted).`);
    console.log('Wrote data/en/phrases.json. Run "npm run db:setup" to load it.');
    return;
  }

  const perLength = num('per-length', 2000);
  // Per length: SECRET_WORDS_PER_LENGTH (lib/word-counts.js) — 4: 1000, 5–6: 1500, 7: 1250, 8: 1000.
  const answers = Object.fromEntries(
    CLASSIC_LENGTHS.map((n) => [
      n,
      pickWords(collector, freqRank, { lengths: [n], perLength: n === 4 ? secretWordsFor(4, args['four-per-length']) : secretWordsFor(n, args['per-length']), maxRank, blocklist })[n],
    ]),
  );
  const meaning = pickMeanings(collector, freqRank, {
    lengths: CLASSIC_LENGTHS,
    perLength: num('meaning-per-length', 2000),
    maxRank,
    blocklist,
  });
  const seeds = pickWords(collector, freqRank, { lengths: [SEED_LENGTH], perLength: num('seeds', 2000), maxRank, blocklist })[SEED_LENGTH];
  const valid = validWords(collector, VALID_LENGTHS);
  // Secret words are always accepted as guesses, whatever the dictionary forms say.
  for (const n of CLASSIC_LENGTHS) for (const w of answers[n]) if (!valid[n].includes(w)) valid[n].push(w);

  const write = (name, data, pretty = true) =>
    fsp.writeFile(path.join(outDir, name), JSON.stringify(data, null, pretty ? 1 : undefined));
  await write('answer-words.json', answers);
  await write('meaning-words.json', meaning);
  await write('letters-seeds.json', seeds);
  await write('valid-words.json', valid, false);
  await write('phrases.json', { idiom: idioms, proverb: proverbs });
  await fsp.writeFile(
    path.join(outDir, 'answer-words.txt'),
    [
      ...CLASSIC_LENGTHS.map((n) => `# Classic, ${n} letters (${answers[n].length})\n${answers[n].join('\n')}`),
      ...CLASSIC_LENGTHS.map((n) => `# Meaning mode, ${n} letters (${meaning[n].length})\n${meaning[n].map(([w, c]) => `${w}  —  ${c}`).join('\n')}`),
      `# Idioms (${idioms.length}): hidden word — phrase — meaning\n${idioms.map(([, a, m, d]) => `${a}  —  ${m}  —  ${d}`).join('\n')}`,
      `# Proverbs (${proverbs.length}): hidden word — phrase — meaning\n${proverbs.map(([, a, m, d]) => `${a}  —  ${m}  —  ${d}`).join('\n')}`,
    ].join('\n\n') + '\n',
  );

  const total = (o) => Object.values(o).reduce((s, l) => s + l.length, 0);
  console.log(`\n${NAMES[lang]}:`);
  console.log(`  classic secret words: ${CLASSIC_LENGTHS.map((n) => `${n}: ${answers[n].length}`).join(' · ')} (total ${total(answers)})`);
  console.log(`  meaning-mode words:   ${CLASSIC_LENGTHS.map((n) => `${n}: ${meaning[n].length}`).join(' · ')} (total ${total(meaning)})`);
  console.log(`  idioms: ${idioms.length} · proverbs: ${proverbs.length} · word builder boards: ${seeds.length}`);
  console.log(`  accepted guesses: ${total(valid).toLocaleString('en')} words and forms`);
  console.log(`\nWrote data/${lang}/*.json and data/${lang}/answer-words.txt (for a manual review). Run "npm run db:setup" to load them.`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
