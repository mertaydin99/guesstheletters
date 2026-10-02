import test from 'node:test';
import assert from 'node:assert/strict';
import { FIT_CLUE_LENGTH, givesRootAway, isFitClue, mostCommonOverall } from '../lib/clue-quality.js';
import { isDerivedWord, isForeignSpelling, pickClue } from '../lib/meaning.js';
import { isForeignSpelled } from '../lib/wiktextract.js';

test('Kelime anlamı: a meaning built on the answer\'s root is left out', () => {
  assert.equal(givesRootAway('Sakızı olan, içinde sakız bulunan', 'sakızlı', 'tr'), true);
  assert.equal(givesRootAway('(noun) the state of being dark', 'darkness', 'en'), true);
  assert.equal(givesRootAway('Motorlu büyük yük taşıtı', 'kamyon', 'tr'), false);
  assert.equal(givesRootAway('Yazı yazmaya yarayan araç', 'kalem', 'tr'), false);
  assert.equal(isFitClue('343 dans salonu', 'dancing', 'tr'), false, 'a stray number');
  assert.equal(isFitClue('x'.repeat(FIT_CLUE_LENGTH + 1), 'kalem', 'tr'), false, 'too long');
  assert.equal(isFitClue('Bu ocakta pişirilmiş', 'fırın', 'tr'), false, 'refers back to another meaning');
  assert.equal(isFitClue('(adjective) consistent with fact or reality; not false', 'true', 'en'), true);
});

test('Kelime anlamı (Turkish): derived words and foreign spellings are left out', () => {
  const dict = new Set(['sakız', 'kitap', 'huy', 'göz', 'ev', 'su', 'de', 'ke', 'tuz', 'kapı']);
  const isWord = (w) => dict.has(w);
  assert.equal(isDerivedWord('sakızlı', isWord), true);
  assert.equal(isDerivedWord('kitaplık', isWord), true);
  assert.equal(isDerivedWord('huysuz', isWord), true);
  assert.equal(isDerivedWord('gözlük', isWord), true);
  assert.equal(isDerivedWord('kapıcı', isWord), true);
  assert.equal(isDerivedWord('evli', isWord, 'Evlenmiş olan'), true, 'two-letter root named in the meaning');
  assert.equal(isDerivedWord('sulu', isWord, 'Suyu olan'), true);
  assert.equal(isDerivedWord('deli', isWord, 'Aklını yitirmiş'), false, 'de + li is not a word made from "de"');
  assert.equal(isDerivedWord('keçi', isWord, 'Geviş getiren bir hayvan'), false);
  assert.equal(isDerivedWord('kalem', isWord), false);
  assert.equal(isForeignSpelling([{ lisan: 'İngilizce dancing' }], 'dancing'), true);
  assert.equal(isForeignSpelling([{ lisan: 'Almanca Hamburger' }], 'hamburger'), true);
  assert.equal(isForeignSpelling([{ lisan: 'Fransızca camion' }], 'kamyon'), false, 'adapted to Turkish');
  assert.equal(isForeignSpelling([{ lisan: 'Arapça kitāb' }], 'kitap'), false);
  // the clue is the first meaning that fits; none → the word is left out
  const recs = [{ anlamlarListe: [{ anlam: 'Sakızı olan, içinde sakız bulunan' }] }];
  assert.equal(pickClue(recs, 'sakızlı'), null);
});

test('Kelime anlamı (other languages): words written as in another language are left out', () => {
  const laptop = { word: 'Laptop', etymology_templates: [{ name: 'bor', args: { 1: 'de', 2: 'en', 3: 'laptop' } }] };
  assert.equal(isForeignSpelled(laptop, 'de', 'laptop'), true);
  const kamera = { word: 'Kamera', etymology_templates: [{ name: 'bor', args: { 1: 'de', 2: 'la', 3: 'camera' } }] };
  assert.equal(isForeignSpelled(kamera, 'de', 'kamera'), false, 'adapted spelling');
  assert.equal(isForeignSpelled({ categories: ['Anglicismos'] }, 'es', 'software'), true);
  assert.equal(isForeignSpelled({ categories: ['Sustantivos femeninos'] }, 'es', 'casa'), false);
});

test('Kelime anlamı: 2000 words per language, the most common over all lengths', () => {
  const rank = new Map([['a1', 1], ['b1', 2], ['a2', 3], ['b2', 4], ['c1', 5]]);
  const out = mostCommonOverall({ 4: [['a1', 'x'], ['a2', 'x']], 5: [['b1', 'x'], ['b2', 'x'], ['c1', 'x']] }, (w) => rank.get(w), 3);
  // the 3 most frequent overall: a1 (4 letters), b1 (5), a2 (4)
  assert.deepEqual(out, { 4: [['a1', 'x'], ['a2', 'x']], 5: [['b1', 'x']] });
});
