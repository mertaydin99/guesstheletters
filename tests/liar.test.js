import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tallyVotes, winnerAfter } from '../lib/liar-rules.js';
import { liarPoints } from '../lib/scoring.js';

const v = (voter_id, target_id) => ({ voter_id, target_id });

test('most votes is out', () => {
  const t = tallyVotes([v(1, 3), v(2, 3), v(3, 1), v(4, 3)], [1, 2, 3, 4]);
  assert.equal(t.out, 3);
  assert.equal(t.tie, false);
  assert.deepEqual(t.counts, [{ userId: 3, votes: 3 }, { userId: 1, votes: 1 }]);
});

test('a tie or no votes means nobody is out', () => {
  assert.deepEqual(tallyVotes([v(1, 2), v(2, 1)], [1, 2, 3]).out, null);
  assert.equal(tallyVotes([v(1, 2), v(2, 1)], [1, 2, 3]).tie, true);
  const none = tallyVotes([], [1, 2, 3]);
  assert.equal(none.out, null);
  assert.equal(none.noVotes, true);
});

test('votes from or for players already out, and self-votes, do not count', () => {
  const t = tallyVotes([v(1, 2), v(9, 3), v(9, 3), v(2, 2), v(3, 9)], [1, 2, 3]);
  assert.equal(t.out, 2);
  assert.deepEqual(t.counts, [{ userId: 2, votes: 1 }]);
});

test('winner with one liar: crew when the liar is out, liar when 1-1 remains', () => {
  // alive = players still in after the vote; liar is 5
  assert.equal(winnerAfter({ imposterIds: [5], alive: [1, 2, 3] }), 'crew');
  assert.equal(winnerAfter({ imposterIds: [5], alive: [1] }), 'crew');
  assert.equal(winnerAfter({ imposterIds: [5], alive: [1, 5] }), 'imposter');
  assert.equal(winnerAfter({ imposterIds: [5], alive: [1, 2, 5] }), null);
  assert.equal(winnerAfter({ imposterIds: [5], alive: [1, 2, 3, 5] }), null);
});

test('more than 6 players: 2 liars, who win at 2-2 or 1-1', async () => {
  const { liarCountFor } = await import('../lib/liar-rules.js');
  assert.deepEqual([3, 4, 5, 6, 7, 8, 10].map(liarCountFor), [1, 1, 1, 1, 2, 2, 2]);
  const L = [8, 9];
  assert.equal(winnerAfter({ imposterIds: L, alive: [1, 2, 3, 4, 8, 9] }), null); // 2 liars, 4 others
  assert.equal(winnerAfter({ imposterIds: L, alive: [1, 2, 3, 8, 9] }), null); // 2 vs 3
  assert.equal(winnerAfter({ imposterIds: L, alive: [1, 2, 8, 9] }), 'imposter'); // 2 vs 2
  assert.equal(winnerAfter({ imposterIds: L, alive: [1, 2, 3, 9] }), null); // one liar caught, 1 vs 3
  assert.equal(winnerAfter({ imposterIds: L, alive: [1, 2, 9] }), null); // 1 vs 2
  assert.equal(winnerAfter({ imposterIds: L, alive: [1, 9] }), 'imposter'); // 1 vs 1
  assert.equal(winnerAfter({ imposterIds: L, alive: [1, 2, 3] }), 'crew'); // both caught
  // Two liars share the prize.
  assert.equal(liarPoints({ winner: 'imposter', isImposter: true, playerCount: 8, imposterCount: 2 }), 400);
  assert.equal(liarPoints({ winner: 'crew', isImposter: false, playerCount: 8, imposterCount: 2 }), 100);
});

test('points: crew 100 each, imposter 100 × players', () => {
  assert.equal(liarPoints({ winner: 'crew', isImposter: false, playerCount: 5 }), 100);
  assert.equal(liarPoints({ winner: 'crew', isImposter: true, playerCount: 5 }), 0);
  assert.equal(liarPoints({ winner: 'imposter', isImposter: true, playerCount: 5 }), 500);
  assert.equal(liarPoints({ winner: 'imposter', isImposter: false, playerCount: 5 }), 0);
});
