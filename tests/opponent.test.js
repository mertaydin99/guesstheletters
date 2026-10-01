import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authorPoints, maxGuessesFor, pointsFor } from '../lib/scoring.js';

import { planOpponentGames } from '../lib/opponent.js';

test('each player guesses every other player\'s word, never their own', () => {
  const ready = [
    { user_id: 1, word: 'kalem' },
    { user_id: 2, word: 'kitap' },
    { user_id: 3, word: 'elmas' },
    { user_id: 4, word: 'taksi' },
  ];
  const plans = planOpponentGames(ready);
  assert.equal(plans.length, 4);
  for (const plan of plans) {
    const own = ready.find((p) => p.user_id === plan.userId).word;
    assert.equal(plan.words.length, 3); // players − 1
    assert.ok(!plan.words.includes(own));
    assert.ok(!plan.authorIds.includes(plan.userId));
    // the author list lines up with the words
    plan.words.forEach((w, i) => assert.equal(ready.find((p) => p.user_id === plan.authorIds[i]).word, w));
    assert.deepEqual([...plan.words].sort(), ready.filter((p) => p.user_id !== plan.userId).map((p) => p.word).sort());
  }
});

test('two players get one word each', () => {
  const plans = planOpponentGames([{ user_id: 7, word: 'araba' }, { user_id: 9, word: 'kalem' }]);
  assert.deepEqual(plans, [
    { userId: 7, words: ['kalem'], authorIds: [9] },
    { userId: 9, words: ['araba'], authorIds: [7] },
  ]);
});

test('Rakibine sor scoring: classic points for guessers, author points for unsolved words', () => {
  assert.equal(maxGuessesFor('opponent'), 5);
  assert.equal(pointsFor('opponent', 6, 1, true), 150);
  assert.equal(pointsFor('opponent', 6, 5, true), 30);
  assert.equal(authorPoints(5), 100);
  assert.equal(authorPoints(7), 50);
});


test('Rakibine sor, single: each player guesses one other word, every word is guessed once', () => {
  const ready = [1, 2, 3, 4, 5].map((id) => ({ user_id: id, word: `w${id}` }));
  for (let k = 0; k < 30; k++) {
    const plans = planOpponentGames(ready, 'single');
    assert.equal(plans.length, 5);
    for (const p of plans) {
      assert.equal(p.words.length, 1);
      assert.notEqual(p.authorIds[0], p.userId);
    }
    assert.deepEqual(plans.map((p) => p.authorIds[0]).sort(), [1, 2, 3, 4, 5]);
  }
  const two = planOpponentGames(ready.slice(0, 2), 'single');
  assert.deepEqual(two.map((p) => [p.userId, p.authorIds[0]]).sort(), [[1, 2], [2, 1]]);
});
