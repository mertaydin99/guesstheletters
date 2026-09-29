import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupTdkWord } from '../lib/tdk.js';
import { isInflectionOnly, lookupEnglish } from '../lib/english.js';

const reply = (status, body) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });

test('TDK: head words are found, inflected forms are not', async () => {
  // what sozluk.gov.tr/gts answers
  assert.equal(await lookupTdkWord('kalem', { fetchImpl: reply(200, [{ madde: 'kalem' }, { madde: 'kalem' }]) }), 'found');
  assert.equal(await lookupTdkWord('kalemlerim', { fetchImpl: reply(200, { error: 'Sonuç bulunamadı' }) }), 'not_found');
  assert.equal(await lookupTdkWord('kalemler', { fetchImpl: reply(200, { error: 'Sonuç bulunamadı' }) }), 'not_found');
  assert.equal(await lookupTdkWord('kağıt', { fetchImpl: reply(200, [{ madde: 'kâğıt' }]) }), 'found');
  assert.equal(await lookupTdkWord('kale', { fetchImpl: reply(200, [{ madde: 'kalem' }]) }), 'not_found');
});

test('TDK: outages are "unavailable", never "found"', async () => {
  assert.equal(await lookupTdkWord('kalem', { fetchImpl: reply(503, {}) }), 'unavailable');
  assert.equal(await lookupTdkWord('kalem', { fetchImpl: reply(200, '<html>') }), 'unavailable');
  const boom = async () => {
    throw new Error('network');
  };
  assert.equal(await lookupTdkWord('kalem', { fetchImpl: boom }), 'unavailable');
  const slow = (url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('x'))));
  assert.equal(await lookupTdkWord('kalem', { fetchImpl: slow, timeoutMs: 20 }), 'unavailable');
});

const entry = (word, defs) => [{ word, meanings: [{ partOfSpeech: 'noun', definitions: defs.map((d) => ({ definition: d })) }] }];

test('English: inflected forms without a meaning of their own are rejected', async () => {
  assert.equal((await lookupEnglish('planes', { fetchImpl: reply(200, entry('planes', ['plural of plane'])) })).status, 'not_found');
  assert.equal(
    (await lookupEnglish('running', { fetchImpl: reply(200, entry('running', ['present participle and gerund of run'])) })).status,
    'not_found',
  );
  assert.equal(
    (await lookupEnglish('trained', { fetchImpl: reply(200, entry('trained', ['simple past tense and past participle of train', 'Having been instructed.'])) })).status,
    'found',
  );
  assert.equal((await lookupEnglish('plane', { fetchImpl: reply(200, entry('plane', ['A flat surface.'])) })).status, 'found');
  assert.equal(isInflectionOnly(entry('x', ['Third-person singular simple present indicative form of run'])), true);
  assert.equal(isInflectionOnly(entry('x', ['A run of something.'])), false);
});
