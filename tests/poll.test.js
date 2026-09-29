import test from 'node:test';
import assert from 'node:assert/strict';
import { nextPollDelay, viewSignature } from '../lib/poll.js';

const room = (extra = {}) => ({ room: { mode: 'classic', status: 'open', phase: 'play', ...extra.room }, players: extra.players ?? [], ...extra.rest });
const me = (status) => [{ username: 'me', isMe: true, status, seconds: 12 }];

test('playing your own game in a room: standings every 10 s, no faster', () => {
  assert.equal(nextPollDelay(room({ players: me('playing') })), 10000);
  assert.equal(nextPollDelay(room({ players: me('playing') }), { unchanged: 5 }), 10000);
});

test('watching or on the join screen: 4 s, slowing to 12 s while nothing changes', () => {
  const v = room({ players: me('finished').concat([{ username: 'x', status: 'playing' }]) });
  assert.equal(nextPollDelay(v), 4000);
  assert.equal(nextPollDelay(v, { unchanged: 2 }), 8000);
  assert.equal(nextPollDelay(v, { unchanged: 20 }), 12000);
});

test('everything finished: stop checking', () => {
  assert.equal(nextPollDelay(room({ room: { status: 'finished' }, players: me('finished') })), null);
});

test('lobby match: 2 s (3 s max); keeps checking in from a background tab', () => {
  const v = room({ rest: { match: { count: 1 } } });
  assert.equal(nextPollDelay(v), 2000);
  assert.equal(nextPollDelay(v, { unchanged: 9 }), 3000);
  assert.equal(nextPollDelay(v, { visible: false }), 5000);
});

test('background tab outside lobbies: paused', () => {
  assert.equal(nextPollDelay(room({ players: me('playing') }), { visible: false }), null);
});

test('find the liar: fast during discussion and vote, slower in the lobby, stops when over', () => {
  const liar = (phase) => room({ room: { mode: 'liar' }, rest: { liar: { phase } } });
  assert.equal(nextPollDelay(liar('round')), 1500);
  assert.equal(nextPollDelay(liar('vote'), { unchanged: 10 }), 3000);
  assert.equal(nextPollDelay(liar('lobby')), 3000);
  assert.equal(nextPollDelay(liar('over')), null);
});

test('clock fields are not news', () => {
  const a = { serverNow: 1, players: [{ username: 'x', score: 5, seconds: 10 }] };
  const b = { serverNow: 2, players: [{ username: 'x', score: 5, seconds: 13 }] };
  const c = { serverNow: 2, players: [{ username: 'x', score: 6, seconds: 13 }] };
  assert.equal(viewSignature(a), viewSignature(b));
  assert.notEqual(viewSignature(a), viewSignature(c));
});
