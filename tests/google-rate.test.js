import test from 'node:test';
import assert from 'node:assert/strict';
import { checkTokenInfo, suggestUsername, USERNAME_RE } from '../lib/google-token.js';
import { countFinished, KEY_RATE } from '../lib/app-prompts.js';

const ID = '123-abc.apps.googleusercontent.com';
const ok = { aud: ID, iss: 'https://accounts.google.com', exp: '2000000000', email_verified: 'true', email: 'Mert@Example.com', sub: '1098765', given_name: 'Mert' };

test('Google token: only for our client, verified email, not expired', () => {
  assert.deepEqual(checkTokenInfo(ok, ID, 1900000000), { sub: '1098765', email: 'mert@example.com', name: 'Mert' });
  assert.equal(checkTokenInfo({ ...ok, aud: 'other' }, ID, 1900000000), null);
  assert.equal(checkTokenInfo({ ...ok, iss: 'evil.com' }, ID, 1900000000), null);
  assert.equal(checkTokenInfo({ ...ok, email_verified: 'false' }, ID, 1900000000), null);
  assert.equal(checkTokenInfo(ok, ID, 2100000000), null);
  assert.equal(checkTokenInfo(ok, '', 1900000000), null);
  assert.equal(checkTokenInfo(null, ID), null);
});

test('Google: username suggestion is a valid username', () => {
  assert.equal(suggestUsername('Mert Aydın', 'x@y.z'), 'Mert');
  assert.equal(suggestUsername('', 'ayşe.k@gmail.com'), 'ayşe.k');
  assert.equal(suggestUsername('Al', ''), 'Aloyuncu');
  for (const s of [suggestUsername('Mert Aydın'), suggestUsername('', 'a+b@c.d'), suggestUsername('😀', '')]) assert.ok(USERNAME_RE.test(s), s);
});

test('Rate prompt: every 5th finished game, each game once, never after rating', () => {
  const mem = {};
  const store = { read: (k) => mem[k] ?? null, write: (k, v) => ((mem[k] = v), true) };
  const asks = [];
  for (let i = 1; i <= 12; i++) {
    if (countFinished(`g${i}`, store)) asks.push(i);
    countFinished(`g${i}`, store); // reported again: not counted
  }
  assert.deepEqual(asks, [5, 10]);
  mem[KEY_RATE] = 'done';
  for (let i = 13; i <= 20; i++) assert.equal(countFinished(`g${i}`, store), false);
  assert.equal(countFinished('', { read: () => null, write: () => true }), false);
  assert.equal(countFinished('x', { read: () => null, write: () => false }), false); // no storage: never
});

test('Ads: a series counts 3, a game 1, each only once', async () => {
  const { reportFinished } = await import('../lib/ad-count.js');
  const mem = {};
  const store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const calls = [];
  const ads = { gameFinished: (id) => calls.push(id) };
  assert.equal(reportFinished(ads, 7, 3, store), true);
  assert.equal(reportFinished(ads, 7, 3, store), false);
  assert.equal(reportFinished(ads, 'liar:ABC', 1, store), true);
  assert.deepEqual(calls, ['7', '7:2', '7:3', 'liar:ABC']);
  assert.equal(reportFinished(null, 8, 1, store), false);
});

test('countForGetApp: every 3 games, a series counts as 3, each game once', async () => {
  const { countForGetApp } = await import('../lib/app-prompts.js');
  const m = new Map();
  const store = { read: (k) => m.get(k) ?? null, write: (k, v) => (m.set(k, v), true) };
  assert.equal(countForGetApp('a', 1, store), false);
  assert.equal(countForGetApp('a', 1, store), false); // same game again
  assert.equal(countForGetApp('b', 1, store), false);
  assert.equal(countForGetApp('c', 1, store), true);
  assert.equal(countForGetApp('s1', 3, store), true); // a series
  assert.equal(countForGetApp('d', 1, store), false);
  assert.equal(countForGetApp('', 1, store), false);
});
