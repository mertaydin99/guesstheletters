import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGuess, normalizeWord, isTurkishLetters, toDisplay, letterCount } from '../lib/turkish.js';
import { wordPoints, serialTimeBonus } from '../lib/scoring.js';
import { periodStart } from '../lib/time.js';

test('evaluateGuess: all correct / none present', () => {
  assert.equal(evaluateGuess('kalem', 'kalem'), 'ggggg');
  assert.equal(evaluateGuess('buzdu', 'kalem'), 'bbbbb');
});

test('evaluateGuess: yellow for right letter in wrong place', () => {
  // answer kalem, guess melek: m(y) e(b: its e is used by the green e) l(g) e(g) k(y)
  assert.equal(evaluateGuess('melek', 'kalem'), 'ybggy');
});

test('evaluateGuess: repeated letters only yellow while copies remain', () => {
  // answer "araba": guess "aaaaa" → greens where a is, the rest gray
  assert.equal(evaluateGuess('aaaaa', 'araba'), 'gbgbg');
  // green uses up the letter first: answer "kitap", guess "kakao"
  assert.equal(evaluateGuess('kakao', 'kitap'), 'gbbgb');
  // answer "elmas", guess "eeeel": e green, other e's gray, l yellow
  assert.equal(evaluateGuess('eeeel', 'elmas'), 'gbbby');
});

test('evaluateGuess: ı and i are different letters', () => {
  assert.equal(evaluateGuess('kılıç', 'kilim'), 'gbgbb');
});

test('normalizeWord uses Turkish casing and folds circumflexes', () => {
  assert.equal(normalizeWord('IŞIK'), 'ışık');
  assert.equal(normalizeWord('İNCİR'), 'incir');
  assert.equal(normalizeWord('  Kâğıt '), 'kağıt');
  assert.equal(toDisplay('ışık'), 'IŞIK');
  assert.equal(toDisplay('incir'), 'İNCİR');
  assert.equal(letterCount(normalizeWord('İSTANBUL')), 8);
});

test('isTurkishLetters rejects q, w, x, digits and spaces', () => {
  assert.ok(isTurkishLetters('çğıöşü'));
  assert.ok(!isTurkishLetters('xenon'));
  assert.ok(!isTurkishLetters('wafer'));
  assert.ok(!isTurkishLetters('abc1'));
  assert.ok(!isTurkishLetters('ab cd'));
  assert.ok(!isTurkishLetters(''));
});

test('wordPoints: longer words and fewer guesses are worth more', () => {
  assert.equal(wordPoints(5, 1), 100);
  assert.equal(wordPoints(5, 5), 20);
  assert.equal(wordPoints(6, 1), 150);
  assert.equal(wordPoints(7, 2), 640);
  assert.equal(wordPoints(7, 3, false), 0);
  assert.equal(wordPoints(7, 5), 160); // unchanged for tries 1-5
  assert.equal(wordPoints(7, 6), 160); // 6th try on a 7-letter word: no extra penalty (same as 5th)
});

test('serialTimeBonus scales with speed, length and words solved', () => {
  // budget by length (4 → 180 s, 5 → 240, 6 → 240, 7 → 300, 8 → 360); at most one word's base points
  assert.equal(serialTimeBonus(5, 100, 5, 5), 58); // 100 × 140/240
  assert.equal(serialTimeBonus(7, 100, 5, 5), 533); // 800 × 200/300
  assert.equal(serialTimeBonus(5, 0, 5, 5), 100); // never more than one word
  assert.equal(serialTimeBonus(5, 100, 0, 5), 0);
  assert.equal(serialTimeBonus(5, 400, 5, 5), 0);
  assert.equal(serialTimeBonus(8, 300, 5, 5), 200); // 1200 × 60/360
  assert.equal(serialTimeBonus(4, 190, 5, 5), 0);
  assert.equal(serialTimeBonus(5, 100, 2, 5), 23);
});

test('periodStart uses Istanbul midnight and Monday', () => {
  // Thursday 2026-09-24 22:30 UTC = Friday 01:30 in Istanbul
  const now = new Date('2026-09-24T22:30:00Z');
  assert.equal(periodStart('daily', now).toISOString(), '2026-09-24T21:00:00.000Z'); // Fri 00:00 TRT
  assert.equal(periodStart('weekly', now).toISOString(), '2026-09-20T21:00:00.000Z'); // Mon 21 Sep 00:00 TRT
  // Sunday evening still belongs to the week that started the previous Monday
  const sunday = new Date('2026-09-27T20:00:00Z'); // Sun 23:00 TRT
  assert.equal(periodStart('weekly', sunday).toISOString(), '2026-09-20T21:00:00.000Z');
  // Monday 00:30 TRT starts a new week
  const monday = new Date('2026-09-27T21:30:00Z');
  assert.equal(periodStart('weekly', monday).toISOString(), '2026-09-27T21:00:00.000Z');
});

test('8-letter words: 6 tries, 1200 points down by the same steps', async () => {
  const { wordPoints, maxGuessesFor, authorPoints } = await import('../lib/scoring.js');
  const { parseChoice } = await import('../lib/api.js').catch(() => ({}));
  assert.equal(maxGuessesFor('classic', 8), 6);
  assert.equal(maxGuessesFor('opponent', 8), 6);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => wordPoints(8, n)), [1200, 960, 720, 480, 240, 240]);
  assert.equal(wordPoints(8, 6, false), 0);
  assert.equal(authorPoints(8), 15);
  if (parseChoice) {
    assert.equal(parseChoice({ mode: 'classic', length: 8, type: 'single' }).length, 8);
    assert.equal(parseChoice({ mode: 'opponent', length: '8' }).length, 8);
    assert.throws(() => parseChoice({ mode: 'classic', length: 9, type: 'single' }));
  }
});

test('4-letter words and Karışık (mixed) rules', async () => {
  const { wordPoints, maxGuessesFor, authorPoints, serialTimeBonus, MIX_LENGTH } = await import('../lib/scoring.js');
  assert.equal(maxGuessesFor('classic', 4), 5);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => wordPoints(4, n)), [50, 40, 30, 20, 10]);
  assert.equal(authorPoints(4), 150);
  assert.equal(MIX_LENGTH, 0);
  // A mixed run: each word keeps its own length's points; the time bonus uses their average base.
  const lengths = [5, 8, 4, 6, 7];
  assert.equal(wordPoints(5, 1) + wordPoints(8, 1), 1300);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => wordPoints(7, n)), [800, 640, 480, 320, 160, 160]);
  assert.equal(serialTimeBonus(lengths, 100, 5, 5), Math.round(((50 + 100 + 150 + 800 + 1200) / 5) * (164 / 264))); // budget 264 s
  assert.equal(serialTimeBonus(6, 100, 5, 5), serialTimeBonus([6], 100, 5, 5));
  const { gameLabelFor } = await import('../lib/i18n.js');
  assert.equal(gameLabelFor('tr', { mode: 'classic', length: 0, type: 'serial' }), 'Karışık · Seri (3 kelime)');
  assert.equal(gameLabelFor('en', { mode: 'classic', length: 4, type: 'single' }), '4 letters · Single word');
});
