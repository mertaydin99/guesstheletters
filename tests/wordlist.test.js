import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildValidWords,
  extractEntries,
  parseFrequencyList,
  parseWordLines,
  pickAnswers,
  toCandidate,
} from '../lib/wordlist.js';

// Shaped like sozluk.gov.tr/autocomplete.json: [{ "madde": "..." }, ...]
const SAMPLE = [
  { madde: 'kalem' },
  { madde: 'kitap' },
  { madde: 'kâğıt' },
  { madde: 'masa' }, // 4 letters
  { madde: 'bilgisayar' }, // 10 letters
  { madde: 'Ankara' }, // proper noun
  { madde: 'ak akçe' }, // phrase
  { madde: '-cilik' }, // suffix
  { madde: 'pencere' },
  { madde: 'ışıklı' },
  { madde: 'taksi' },
  { madde: 'wafer' }, // not Turkish letters
  { madde: 'kalem' }, // duplicate
  { madde: 'elmas' },
];

test('extractEntries reads { madde } objects and plain strings', () => {
  assert.deepEqual(extractEntries([{ madde: 'a' }, 'b', {}, null]), ['a', 'b']);
});

test('toCandidate filters phrases, proper nouns, lengths and letters', () => {
  assert.equal(toCandidate('kalem'), 'kalem');
  assert.equal(toCandidate('kâğıt'), 'kağıt');
  assert.equal(toCandidate('Ankara'), null);
  assert.equal(toCandidate('ak akçe'), null);
  assert.equal(toCandidate('-cilik'), null);
  assert.equal(toCandidate('masa'), 'masa'); // 4 letters: a classic length now
  assert.equal(toCandidate('ev'), null);
  assert.equal(toCandidate('wafer'), null);
});

test('buildValidWords groups by length with no duplicates', () => {
  const v = buildValidWords(extractEntries(SAMPLE));
  assert.deepEqual([...v[5]].sort(), ['elmas', 'kalem', 'kağıt', 'kitap', 'taksi'].sort());
  assert.deepEqual([...v[6]], ['ışıklı']);
  assert.deepEqual([...v[7]], ['pencere']);
});

test('pickAnswers keeps the most frequent dictionary words and skips the blocklist', () => {
  const v = buildValidWords(extractEntries(SAMPLE));
  const freq = parseFrequencyList('bir 900\nkitap 500\nKALEM 400\nelmas 300\nbilmem 200\ntaksi 100\npencere 50\n');
  const answers = pickAnswers(v, freq, 2, parseWordLines('# comment\nkalem\n'));
  assert.deepEqual(answers[5], ['elmas', 'kitap']); // kalem blocked, taksi cut by perLength=2
  assert.deepEqual(answers[6], []); // ışıklı not in the frequency list
  assert.deepEqual(answers[7], ['pencere']);
});

test('pickAnswers without a frequency list uses every dictionary word', () => {
  const v = buildValidWords(extractEntries(SAMPLE));
  assert.equal(pickAnswers(v, null, 2)[5].length, 5);
});

test('parseTdkText reads JSON arrays, one-object-per-line exports and plain lists', async () => {
  const { parseTdkText } = await import('../lib/wordlist.js');
  assert.deepEqual(parseTdkText('[{"madde":"kalem"},{"madde":"kitap"}]'), ['kalem', 'kitap']);
  assert.deepEqual(parseTdkText('[[{"madde":"kalem"}],[{"madde":"kitap"}]]'), ['kalem', 'kitap']);
  assert.deepEqual(parseTdkText('{"_id":1,"madde":"kalem"}\n{"_id":2,"madde":"kitap"}\n'), ['kalem', 'kitap']);
  assert.deepEqual(parseTdkText('kalem\nkitap\n'), ['kalem', 'kitap']);
  assert.throws(() => parseTdkText('<!DOCTYPE html><html></html>'), /HTML/);
});

test('bytesToText unpacks gzip', async () => {
  const { gzipSync } = await import('node:zlib');
  const { bytesToText } = await import('../lib/archive.js');
  assert.equal(bytesToText(gzipSync(Buffer.from('[{"madde":"kalem"}]'))), '[{"madde":"kalem"}]');
});
