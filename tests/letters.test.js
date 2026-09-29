import test from 'node:test';
import assert from 'node:assert/strict';
import { canMake, checkWord, extraLetters, lettersOf, shuffleLetters } from '../lib/letters-rules.js';
import { LETTERS_COUNT, LETTERS_POINTS, lettersPoints } from '../lib/scoring.js';

const tr = lettersOf('kalemlerim'); // k a l e m l e r i m

test('10 letters, points by length up to 10', () => {
  assert.equal(LETTERS_COUNT, 10);
  assert.deepEqual(LETTERS_POINTS, { 3: 10, 4: 20, 5: 40, 6: 70, 7: 110, 8: 160, 9: 220, 10: 290 });
  assert.equal(lettersPoints(2), 0);
  assert.equal(lettersPoints(11), 0);
});

test('each letter can be used once (duplicates count)', () => {
  assert.ok(canMake('kalem', tr));
  assert.ok(canMake('kalemlerim', tr)); // all 10
  assert.ok(canMake('elle', tr)); // two e, two l available
  assert.ok(!canMake('kelek', tr)); // only one k
  assert.ok(!canMake('masa', tr));
});

test('Turkish letters are single letters, dotted and dotless i differ', () => {
  const letters = lettersOf('ışıkçığ');
  assert.equal(letters.length, 7);
  assert.ok(canMake('ışık', letters));
  assert.ok(!canMake('işık', letters));
});

test('checkWord: 3 to 10 letters, board letters only, once per word', () => {
  assert.equal(checkWord('ka', tr, []), 'short');
  assert.equal(checkWord('kalemlerimi', tr, []), 'long');
  assert.equal(checkWord('masa', tr, []), 'letters');
  assert.equal(checkWord('kalem', tr, ['kalem']), 'found');
  assert.equal(checkWord('kalemlerim', tr, ['kalem']), null);
});

test('shuffleLetters keeps the letters and changes the order', () => {
  let seed = 0.37;
  const random = () => (seed = ((seed * 9301 + 49297) % 233280) / 233280);
  const out = shuffleLetters('kalemlerim', random);
  assert.deepEqual([...out].sort(), [...tr].sort());
  assert.notEqual(out.join(''), 'kalemlerim');
  assert.deepEqual(shuffleLetters(['a', 'b', 'c'], random).sort(), ['a', 'b', 'c']);
});

test('extra letters come from the language', () => {
  const trExtra = extraLetters('tr', 50);
  assert.equal(trExtra.length, 50);
  assert.ok(trExtra.every((c) => /^[a-zçğıöşü]$/.test(c) && !'qwx'.includes(c)));
  assert.ok(extraLetters('en', 50).every((c) => /^[a-z]$/.test(c)));
});
