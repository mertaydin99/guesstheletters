import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupEnglish, maskEnglish, pickEnglishClue } from '../lib/english.js';
import { baseForms, isInflection, parseEnglishFrequency, parseWordList, pickEnglishAnswers } from '../lib/wordlist-en.js';
import { displayFor, isLettersFor, keyToLetter, keyboardRows, normalizeFor } from '../lib/lang.js';
import { evaluateGuess } from '../lib/turkish.js';
import { gameLabelFor, t, translateServerMessage } from '../lib/i18n.js';

const fakeFetch = (status, body) => async () => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body,
});

const APPLE = [
  {
    word: 'apple',
    meanings: [
      {
        partOfSpeech: 'noun',
        definitions: [
          { definition: 'Obsolete: any fruit.' },
          { definition: 'A common, round fruit produced by the tree Malus domestica; apples are often red.' },
        ],
      },
    ],
  },
];

test('lookupEnglish: found / not found / unavailable', async () => {
  assert.equal((await lookupEnglish('apple', { fetchImpl: fakeFetch(200, APPLE) })).status, 'found');
  assert.equal((await lookupEnglish('xqzzy', { fetchImpl: fakeFetch(404, { title: 'No Definitions Found' }) })).status, 'not_found');
  assert.equal((await lookupEnglish('apple', { fetchImpl: fakeFetch(429, {}) })).status, 'unavailable');
  assert.equal((await lookupEnglish('apple', { fetchImpl: fakeFetch(500, {}) })).status, 'unavailable');
  const throwing = async () => {
    throw new Error('network');
  };
  assert.equal((await lookupEnglish('apple', { fetchImpl: throwing })).status, 'unavailable');
  // An entry for a different word (e.g. the API redirecting) doesn't count.
  assert.equal((await lookupEnglish('apples', { fetchImpl: fakeFetch(200, APPLE) })).status, 'not_found');
});

test('lookupEnglish: times out as unavailable', async () => {
  const slow = (url, { signal }) =>
    new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
  assert.equal((await lookupEnglish('apple', { fetchImpl: slow, timeoutMs: 20 })).status, 'unavailable');
});

test('pickEnglishClue skips obsolete definitions and hides the answer', () => {
  const clue = pickEnglishClue(APPLE, 'apple');
  assert.equal(clue, '(noun) A common, round fruit produced by the tree Malus domestica; ___ are often red.');
  assert.equal(pickEnglishClue([], 'apple'), null);
  assert.equal(
    pickEnglishClue([{ word: 'geese', meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'plural of goose' }] }] }], 'geese'),
    null,
  );
});

test('maskEnglish hides word forms', () => {
  assert.equal(maskEnglish('To bake bread; baking is fun. Baked goods.', 'bake'), 'To ___ bread; ___ is fun. ___ goods.');
  assert.equal(maskEnglish('Cities and a city.', 'city'), '___ and a ___.');
  assert.equal(maskEnglish('A basket.', 'bake'), 'A basket.');
});

test('word list parsing and inflection filter', () => {
  const dict = parseWordList('Apple\napples\nwalk\nwalked\nmorning\nmorn\nnews\nnew\nrun\nrunning\ncity\ncities\nhello-there\n');
  assert.ok(dict.has('apple') && !dict.has('hello-there'));
  const freq = parseEnglishFrequency('the 100\napple 50\napples 40\nwalk 30\nwalked 20\nmorning 19\nnews 18\nnew 17\nrun 16\nrunning 15\ncity 14\ncities 13\nmorn 1\n');
  assert.equal(freq.get('the'), 1);
  assert.ok(baseForms('stopped').includes('stop'));
  assert.ok(baseForms('tried').includes('try'));
  assert.ok(baseForms('knives').includes('knife') && baseForms('elves').includes('elf'));
  assert.ok(isInflection('apples', dict, freq));
  assert.ok(isInflection('walked', dict, freq));
  assert.ok(isInflection('running', dict, freq));
  assert.ok(isInflection('cities', dict, freq));
  assert.ok(!isInflection('morning', dict, freq)); // "morn" is rarer
  const answers = pickEnglishAnswers({ dictionary: dict, freqRank: freq, lengths: [5, 6, 7], perLength: 10, blocklist: new Set(['walked']) });
  const popularOnly = pickEnglishAnswers({ dictionary: dict, freqRank: freq, lengths: [5], perLength: 10, popular: new Set(['other']) });
  assert.deepEqual(popularOnly[5], []);
  assert.deepEqual(answers[5], ['apple']);
  assert.ok(answers[7].includes('morning') && !answers[7].includes('running'));
  assert.ok(!answers[6].includes('cities') && !answers[6].includes('walked'));
});

test('English letters, keyboard and evaluation', () => {
  assert.equal(normalizeFor('en', '  Café '), 'cafe');
  assert.equal(displayFor('en', 'river'), 'RIVER');
  assert.ok(isLettersFor('en', 'river'));
  assert.ok(!isLettersFor('en', 'rıver'));
  assert.equal(keyToLetter('en', 'i'), 'I');
  assert.equal(keyToLetter('tr', 'i'), 'İ');
  assert.equal(keyToLetter('en', 'ş'), '');
  assert.equal(keyToLetter('tr', 'q'), '');
  const letters = keyboardRows('en').flat().filter((k) => k.length === 1);
  assert.equal(new Set(letters).size, 26);
  assert.equal(evaluateGuess('speed', 'abide'), 'bbyby');
  assert.equal(evaluateGuess('crane', 'crane'), 'ggggg');
  assert.equal(evaluateGuess('eerie', 'melee'), 'ygbbg');
});

test('i18n: translations and server messages', () => {
  assert.equal(t('en', 'nLetters', { n: 6 }), '6 letters');
  assert.equal(t('tr', 'nLetters', { n: 6 }), '6 harf');
  assert.equal(gameLabelFor('en', { mode: 'liar' }), t('en', 'labelLiar'));
  assert.equal(translateServerMessage('Kelime 6 harfli olmalı.', 'en'), 'The word must have 6 letters.');
  assert.equal(translateServerMessage('Kelime 6 harfli olmalı.', 'tr'), 'Kelime 6 harfli olmalı.');
  assert.equal(translateServerMessage('Sadece İngilizce harfler kullanın.', 'en'), 'Use English letters only (A–Z).');
});

test('instant English list: head words and common words, no plain inflections', async () => {
  const { strictEnglishWords } = await import('../lib/wordlist-en.js');
  const dictionary = new Set(['plane', 'planes', 'their', 'about', 'walk', 'walked', 'running', 'run', 'zebra', 'zebras']);
  const lemmas = new Set(['plane', 'walk', 'running', 'run', 'zebra']);
  const popular = new Set(['planes', 'their', 'about', 'walked', 'zebras']);
  const freqRank = new Map([['their', 1], ['about', 2], ['plane', 3], ['planes', 4], ['walk', 5], ['walked', 6], ['zebra', 7], ['zebras', 8]]);
  const out = strictEnglishWords({ dictionary, lemmas, popular, freqRank, lengths: [3, 4, 5, 6, 7] });
  assert.deepEqual(Object.values(out).flat().sort(), ['about', 'plane', 'run', 'running', 'their', 'walk', 'zebra']);
});
