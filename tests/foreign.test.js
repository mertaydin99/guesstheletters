import test from 'node:test';
import assert from 'node:assert/strict';
import { looksForeignWord } from '../lib/foreign-words.js';

test('foreign-looking secret words are recognized per language', () => {
  for (const w of ['chat', 'checkin', 'show', 'taxi', 'quiz']) assert.ok(looksForeignWord(w, 'tr'), w);
  for (const w of ['kalem', 'ishal', 'ithal', 'çiçek', 'şeker', 'aşçı', 'mesh'.replace('sh', 'ş')]) assert.ok(!looksForeignWord(w, 'tr'), w);
  for (const w of ['weekend', 'jeans', 'kiwi', 'yoga']) assert.ok(looksForeignWord(w, 'it'), w);
  for (const w of ['casa', 'gatto', 'città']) assert.ok(!looksForeignWord(w, 'it'), w);
  for (const w of ['show', 'sandwich', 'thriller']) assert.ok(looksForeignWord(w, 'es'), w);
  for (const w of ['cooperar', 'zoologico', 'casa', 'perro']) assert.ok(!looksForeignWord(w, 'es'), w);
  for (const w of ['week', 'shopping', 'snack']) assert.ok(looksForeignWord(w, 'fr'), w);
  for (const w of ['chat', 'photo', 'alcool', 'cooperer']) assert.ok(!looksForeignWord(w, 'fr'), w);
  for (const w of ['shop', 'couch']) assert.ok(looksForeignWord(w, 'de'), w);
  for (const w of ['ideal', 'theater', 'brücke', 'schule']) assert.ok(!looksForeignWord(w, 'de'), w);
  for (const w of ['chat', 'show', 'yoga']) assert.ok(!looksForeignWord(w, 'en'), w);
});

test('grammar words and English past forms are not secret words', async () => {
  const { isFunctionWord } = await import('../lib/function-words.js');
  for (const w of ['what', 'they', 'from', 'went', 'took', 'thought', 'because']) assert.ok(isFunctionWord(w, 'en'), w);
  for (const w of ['house', 'rose', 'ground', 'felt', 'bent']) assert.ok(!isFunctionWord(w, 'en'), w);
  for (const [w, l] of [['için', 'tr'], ['çünkü', 'tr'], ['nicht', 'de'], ['pourquoi', 'fr'], ['porque', 'es'], ['perché', 'it']]) assert.ok(isFunctionWord(w, l), w);
  for (const [w, l] of [['kalem', 'tr'], ['doğru', 'tr'], ['haus', 'de'], ['maison', 'fr'], ['casa', 'es'], ['casa', 'it']]) assert.ok(!isFunctionWord(w, l), w);
});

test('TDK: a word spelled as in the language it came from is foreign (spam, chat), an adapted one is not', async () => {
  const { isForeignSpelling } = await import('../lib/meaning.js');
  assert.ok(isForeignSpelling([{ lisan: 'İngilizce spam' }], 'spam'));
  assert.ok(isForeignSpelling([{ lisan: 'İngilizce chat' }], 'chat'));
  assert.ok(!isForeignSpelling([{ lisan: 'Fransızca garage' }], 'garaj'));
  assert.ok(!isForeignSpelling([{ lisan: 'Arapça ḳalem' }], 'kalem'));
});

test('secret words per length: fewer for 4, 7 and 8 letters; English keeps a longer tail', async () => {
  const { secretWordsFor } = await import('../lib/word-counts.js');
  assert.deepEqual([4, 5, 6, 7, 8].map((n) => secretWordsFor(n)), [1000, 1500, 1500, 1250, 1000]);
  assert.equal(secretWordsFor(4, undefined, 'en'), 1400);
  assert.equal(secretWordsFor(5, '1800'), 1800);
});
