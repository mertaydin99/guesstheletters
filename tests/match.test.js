import test from 'node:test';
import assert from 'node:assert/strict';
import { minPlayersFor, nextDeadline, pickLobby } from '../lib/match-rules.js';
import { MATCH_COUNTDOWN_SECONDS, MAX_ROOM_PLAYERS } from '../lib/scoring.js';

const now = new Date('2026-09-26T10:00:00Z');

test('minimum players per mode', () => {
  assert.equal(minPlayersFor('classic'), 2);
  assert.equal(minPlayersFor('meaning'), 2);
  assert.equal(minPlayersFor('opponent'), 2);
  assert.equal(minPlayersFor('liar'), 3);
  assert.equal(MAX_ROOM_PLAYERS, 10);
});

test('countdown starts at the minimum, keeps running, stops if players leave', () => {
  assert.equal(nextDeadline({ count: 1, mode: 'classic', current: null, now }), null);
  const d = nextDeadline({ count: 2, mode: 'classic', current: null, now });
  assert.equal(d.getTime() - now.getTime(), MATCH_COUNTDOWN_SECONDS * 1000);
  // a third player joins: same countdown (not restarted)
  const later = new Date(now.getTime() + 5000);
  assert.equal(nextDeadline({ count: 3, mode: 'classic', current: d, now: later }).getTime(), d.getTime());
  // back below the minimum: countdown cancelled
  assert.equal(nextDeadline({ count: 1, mode: 'classic', current: d, now: later }), null);
  // liar needs 3
  assert.equal(nextDeadline({ count: 2, mode: 'liar', current: null, now }), null);
  assert.ok(nextDeadline({ count: 3, mode: 'liar', current: null, now }));
  // full room starts now
  assert.equal(nextDeadline({ count: 10, mode: 'classic', current: d, now }).getTime(), now.getTime());
});

test('pickLobby: fullest open lobby first, oldest on a tie, never a full or empty one', () => {
  const rooms = [
    { id: 1, count: 2, createdAt: '2026-09-26T09:00:00Z' },
    { id: 2, count: 5, createdAt: '2026-09-26T09:05:00Z' },
    { id: 3, count: 5, createdAt: '2026-09-26T09:01:00Z' },
    { id: 4, count: 10, createdAt: '2026-09-26T08:00:00Z' },
    { id: 5, count: 0, createdAt: '2026-09-26T08:00:00Z' },
  ];
  assert.equal(pickLobby(rooms).id, 3);
  assert.equal(pickLobby([rooms[3], rooms[4]]), null);
  assert.equal(pickLobby([]), null);
});

test('shouldMove: to a fuller lobby, or an older one with as many players; never both ways', async () => {
  const { shouldMove } = await import('../lib/match-rules.js');
  const a = { id: 1, count: 1, createdAt: '2026-09-26T10:00:00Z' };
  const b = { id: 2, count: 1, createdAt: '2026-09-26T10:00:00Z' }; // same second
  const c = { id: 3, count: 3, createdAt: '2026-09-26T10:05:00Z' };
  assert.equal(shouldMove(b, a), true);
  assert.equal(shouldMove(a, b), false);
  assert.equal(shouldMove(a, c), true);
  assert.equal(shouldMove(c, a), false);
  assert.equal(shouldMove(a, { ...c, count: 10 }), false);
  assert.equal(shouldMove(a, null), false);
});

test('waitingFor: menu badges add up the matching lobby queues', async () => {
  const { waitingFor } = await import('../lib/match-rules.js');
  const list = [
    { mode: 'classic', length: 5, type: 'single', count: 2 },
    { mode: 'classic', length: 5, type: 'serial', count: 3 },
    { mode: 'classic', length: 0, type: 'serial', count: 4 },
    { mode: 'opponent', length: 6, type: 'serial', count: 1 },
  ];
  assert.equal(waitingFor(list, { mode: 'classic', length: 5 }), 5);
  assert.equal(waitingFor(list, { mode: 'classic', length: 5, type: 'serial' }), 3);
  assert.equal(waitingFor(list, { mode: 'classic', length: 0 }), 4);
  assert.equal(waitingFor(list, { mode: 'opponent' }), 1);
  assert.equal(waitingFor(list, { mode: 'liar' }), 0);
  assert.equal(waitingFor(null, { mode: 'liar' }), 0);
});

test('a challenge closes by itself when every player has finished', async () => {
  const { everyoneFinished } = await import('../lib/match-rules.js');
  const done = { status: 'finished' };
  const playing = { status: 'playing' };
  // invite link: at least 2 players, all finished
  assert.equal(everyoneFinished({ mode: 'classic', matchmaking: 0 }, [done]), false);
  assert.equal(everyoneFinished({ mode: 'classic', matchmaking: 0 }, [done, playing]), false);
  assert.equal(everyoneFinished({ mode: 'classic', matchmaking: 0 }, [done, done]), true);
  assert.equal(everyoneFinished({ mode: 'letters', matchmaking: 0 }, [done, done, done]), true);
  assert.equal(everyoneFinished({ mode: 'opponent', matchmaking: 0 }, [done, done]), true);
  // lobby match: everyone started together
  assert.equal(everyoneFinished({ mode: 'classic', matchmaking: 1 }, [done]), true);
  // Yalancıyı bul ends through its own rules
  assert.equal(everyoneFinished({ mode: 'liar', matchmaking: 0 }, [done, done, done]), false);
});

test('Oyuncu bul: players choose only the mode; length and single/serial are random per lobby', async () => {
  const { randomMatchSettings, MATCH_MODES, hasLength, hasType } = await import('../lib/match-rules.js');
  assert.ok(!MATCH_MODES.includes('mix'));
  for (const mode of ['grid', 'tornado', 'wordcalc', 'classic', 'liar']) assert.ok(MATCH_MODES.includes(mode));
  const seen = { lengths: new Set(), types: new Set() };
  for (let i = 0; i < 400; i++) {
    const c = randomMatchSettings('classic');
    seen.lengths.add(c.length);
    seen.types.add(c.type);
  }
  assert.deepEqual([...seen.lengths].sort(), [4, 5, 6, 7, 8]);
  assert.deepEqual([...seen.types].sort(), ['serial', 'single']);
  assert.equal(randomMatchSettings('meaning').length, 0);
  assert.equal(randomMatchSettings('liar').type, 'single');
  assert.ok([4, 5, 6, 7, 8].includes(randomMatchSettings('opponent').length));
  assert.ok(['single', 'serial'].includes(randomMatchSettings('opponent').type));
  assert.ok(['single', 'serial'].includes(randomMatchSettings('wordcalc').type));
  assert.ok(hasLength('classic') && hasLength('opponent') && !hasLength('meaning'));
  assert.ok(hasType('wordcalc') && !hasType('grid'));
});

test('Oyuncu bul tiers: same mode for 30 s, then any mode; fillers from 50 s', async () => {
  const { matchTier, pickFallback, distance } = await import('../lib/match-rules.js');
  const { MATCH_ANY_MODE_SECONDS, MATCH_FILL_SECONDS, MATCH_COUNTDOWN_SECONDS } = await import('../lib/scoring.js');
  assert.equal(MATCH_ANY_MODE_SECONDS, 30);
  assert.equal(MATCH_FILL_SECONDS, 50);
  assert.equal(MATCH_COUNTDOWN_SECONDS, 15);
  const now = new Date('2026-10-01T12:00:00Z');
  const ago = (s) => new Date(now.getTime() - s * 1000);
  assert.equal(matchTier({ createdAt: ago(29) }, now), 0);
  assert.equal(matchTier({ createdAt: ago(30) }, now), 1);
  // same mode, different length/type: the same queue
  assert.equal(distance({ mode: 'classic', length: 5, type: 'single' }, { mode: 'classic', length: 8, type: 'serial' }), 0);
  assert.equal(distance({ mode: 'classic' }, { mode: 'liar' }), 1);
  const liar = { id: 3, count: 2, createdAt: ago(2), mode: 'liar' };
  const grid = { id: 4, count: 1, createdAt: ago(2), mode: 'grid' };
  assert.equal(pickFallback({ id: 1, count: 1, createdAt: ago(20), mode: 'classic' }, [liar, grid], now), null);
  assert.equal(pickFallback({ id: 1, count: 1, createdAt: ago(31), mode: 'classic' }, [grid, liar], now)?.id, 3); // fullest
  // two lone long-waiters of different modes: only the newer one moves
  const a = { id: 5, count: 1, createdAt: ago(80), mode: 'meaning' };
  const b = { id: 6, count: 1, createdAt: ago(70), mode: 'classic' };
  assert.equal(pickFallback(a, [b], now), null);
  assert.equal(pickFallback(b, [a], now)?.id, 5);
});

test('Oyuncu bul: word length and single/serial never decide who plays together', async () => {
  const { pickLobby, shouldMove } = await import('../lib/match-rules.js');
  const t0 = new Date('2026-10-01T10:00:00Z');
  const lobbies = [
    { id: 1, mode: 'classic', length: 4, type: 'single', count: 1, createdAt: t0 },
    { id: 2, mode: 'classic', length: 8, type: 'serial', count: 2, createdAt: new Date(t0.getTime() + 5000) },
  ];
  // the fullest lobby of the mode, whatever its length and type
  assert.equal(pickLobby(lobbies).id, 2);
  // a player alone in a 4-letter lobby moves to the 8-letter one that has more players
  assert.equal(shouldMove(lobbies[0], lobbies[1]), true);
});
