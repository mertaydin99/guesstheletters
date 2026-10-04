import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_MODES, parseLeaderboardQuery } from '../lib/leaderboard-query.js';

const q = (s) => parseLeaderboardQuery(new URLSearchParams(s));

test('every game mode has its own board, Kelime türet included', () => {
  assert.deepEqual(BOARD_MODES, ['classic', 'meaning', 'idiom', 'proverb', 'opponent', 'liar', 'letters', 'grid', 'tornado', 'wordcalc']);
  for (const mode of BOARD_MODES) assert.equal(q(`mode=${mode}`).mode, mode);
  assert.equal(q('mode=letters').mode, 'letters'); // this fell back to classic before
  assert.equal(q('mode=nonsense').mode, 'classic');
});

test('periods: daily, weekly, all time', () => {
  assert.equal(q('').period, 'daily');
  assert.equal(q('period=weekly').period, 'weekly');
  assert.equal(q('period=alltime').period, 'alltime');
  assert.equal(q('period=yearly').period, 'daily');
});

test('filters are cleaned', () => {
  assert.deepEqual(q('mode=classic&length=6&type=serial&lang=en'), { period: 'daily', mode: 'classic', lang: 'en', length: 6, type: 'serial', friends: false });
  assert.equal(q('friends=1').friends, true);
  assert.equal(q('friends=yes').friends, false);
  assert.equal(q('length=9').length, null);
  assert.equal(q('type=x').type, null);
});
