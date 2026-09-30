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

test('lobby length fallback: same language, mode and type; another length after waiting', async () => {
  const { hasLength, isLengthFlexible, pickOtherLength } = await import('../lib/match-rules.js');
  const { MATCH_LENGTH_FLEX_SECONDS } = await import('../lib/scoring.js');
  assert.ok(hasLength('classic') && hasLength('opponent'));
  assert.ok(!hasLength('liar') && !hasLength('meaning') && !hasLength('letters') && !hasLength('idiom'));
  const now = new Date('2026-09-28T12:00:00Z');
  const ago = (s) => new Date(now.getTime() - s * 1000);
  assert.equal(MATCH_LENGTH_FLEX_SECONDS, 30);
  assert.ok(!isLengthFlexible({ createdAt: ago(10) }, now));
  assert.ok(isLengthFlexible({ createdAt: ago(31) }, now));
  const mine = { id: 1, count: 1, createdAt: ago(40), length: 5 };
  // a new lobby of another length: move there (its player keeps their length)
  assert.equal(pickOtherLength(mine, [{ id: 2, count: 1, createdAt: ago(3), length: 6 }], now)?.id, 2);
  // both waited long: only the newer one moves (no swapping)
  assert.equal(pickOtherLength(mine, [{ id: 3, count: 1, createdAt: ago(35), length: 7 }], now), null);
  assert.equal(pickOtherLength({ ...mine, id: 4, createdAt: ago(35) }, [{ id: 5, count: 1, createdAt: ago(40), length: 7 }], now)?.id, 5);
  // more players there: move; fewer: stay; full: never
  assert.equal(pickOtherLength(mine, [{ id: 6, count: 2, createdAt: ago(50), length: 4 }], now)?.id, 6);
  assert.equal(pickOtherLength({ ...mine, count: 2 }, [{ id: 7, count: 1, createdAt: ago(1), length: 4 }], now), null);
  assert.equal(pickOtherLength(mine, [{ id: 8, count: 10, createdAt: ago(1), length: 4 }], now), null);
  // the fullest lobby wins
  assert.equal(pickOtherLength(mine, [{ id: 9, count: 1, createdAt: ago(2), length: 4 }, { id: 10, count: 3, createdAt: ago(2), length: 8 }], now)?.id, 10);
});

test('lobby tiers: same settings, then same mode after 30 s, then any mode after 60 s', async () => {
  const { matchTier, pickFallback, distance, hasType } = await import('../lib/match-rules.js');
  const { MATCH_ANY_MODE_SECONDS, MATCH_COUNTDOWN_SECONDS } = await import('../lib/scoring.js');
  assert.equal(MATCH_ANY_MODE_SECONDS, 60);
  assert.equal(MATCH_COUNTDOWN_SECONDS, 15);
  assert.ok(hasType('meaning') && hasType('classic') && !hasType('liar'));
  const now = new Date('2026-09-30T12:00:00Z');
  const ago = (s) => new Date(now.getTime() - s * 1000);
  assert.equal(matchTier({ createdAt: ago(5) }, now), 0);
  assert.equal(matchTier({ createdAt: ago(30) }, now), 1);
  assert.equal(matchTier({ createdAt: ago(61) }, now), 2);

  const meaningSingle = { mode: 'meaning', length: 0, type: 'single' };
  assert.equal(distance(meaningSingle, { ...meaningSingle }), 0);
  assert.equal(distance(meaningSingle, { ...meaningSingle, type: 'serial' }), 1);
  assert.equal(distance(meaningSingle, { mode: 'liar', length: 0, type: 'single' }), 2);

  const serial = { id: 2, count: 1, createdAt: ago(2), mode: 'meaning', length: 0, type: 'serial' };
  const liar = { id: 3, count: 2, createdAt: ago(2), mode: 'liar', length: 0, type: 'single' };
  // under 30 s: nothing else
  assert.equal(pickFallback({ id: 1, count: 1, createdAt: ago(10), ...meaningSingle }, [serial, liar], now), null);
  // 30-60 s: same mode, other type (not other modes, even fuller)
  assert.equal(pickFallback({ id: 1, count: 1, createdAt: ago(40), ...meaningSingle }, [liar, serial], now)?.id, 2);
  assert.equal(pickFallback({ id: 1, count: 1, createdAt: ago(40), ...meaningSingle }, [liar], now), null);
  // 60 s+: same mode still first, then any mode
  assert.equal(pickFallback({ id: 1, count: 1, createdAt: ago(70), ...meaningSingle }, [liar, serial], now)?.id, 2);
  assert.equal(pickFallback({ id: 1, count: 1, createdAt: ago(70), ...meaningSingle }, [liar], now)?.id, 3);
  // a Yalancıyı bul lobby with 2 waiting never breaks up to join a lone player elsewhere
  assert.equal(pickFallback({ ...liar, id: 9, createdAt: ago(90) }, [{ ...serial, createdAt: ago(1) }], now), null);
  // two lone long-waiters of different modes: only the newer one moves
  const a = { id: 4, count: 1, createdAt: ago(80), ...meaningSingle };
  const b = { id: 5, count: 1, createdAt: ago(70), mode: 'classic', length: 5, type: 'single' };
  assert.equal(pickFallback(a, [b], now), null);
  assert.equal(pickFallback(b, [a], now)?.id, 4);
});
