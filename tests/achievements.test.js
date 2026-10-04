import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MODES,
  TRACKS,
  achievementByCode,
  achievementGoal,
  achievementName,
  reachedCodes,
  longestStreak,
  statsFromRows,
  trackProgress,
} from '../lib/achievements-catalog.js';
import { BOARD_MODES } from '../lib/leaderboard-query.js';

const LANGS = ['tr', 'en', 'de', 'fr', 'es', 'it'];

test('200 achievements, unique codes that fit the column', () => {
  assert.equal(ACHIEVEMENTS.length, 200);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.code)).size, 200);
  for (const a of ACHIEVEMENTS) assert.ok(a.code.length <= 32, a.code);
});

test('every mode has achievements, plus the general ones', () => {
  for (const mode of BOARD_MODES) assert.ok(ACHIEVEMENT_MODES.includes(mode), mode);
  assert.ok(ACHIEVEMENT_MODES.includes('all'));
});

test('tiers grow and every name and goal is translated', () => {
  for (const track of TRACKS) {
    for (let i = 1; i < track.steps.length; i++) assert.ok(track.steps[i] > track.steps[i - 1], track.id);
    assert.ok(track.steps.length <= 8, track.id);
  }
  for (const a of ACHIEVEMENTS) {
    for (const lang of LANGS) {
      const name = achievementName(lang, a);
      const goal = achievementGoal(lang, a);
      assert.ok(name && !name.includes('undefined') && name.trim() === name, `${lang} ${a.code} ${name}`);
      assert.ok(goal && !goal.includes('{n}'), `${lang} ${a.code} ${goal}`);
    }
  }
});

test('the user examples: 5 meanings = Acemi, 20 = Çırak, 50 = Kalfa; 5 duels = Acemi Düellocu', () => {
  assert.equal(achievementName('tr', achievementByCode('meaning.words.1')), 'Acemi Anlam Avcısı');
  assert.equal(achievementByCode('meaning.words.1').n, 5);
  assert.equal(achievementName('tr', achievementByCode('meaning.words.2')), 'Çırak Anlam Avcısı');
  assert.equal(achievementByCode('meaning.words.3').n, 50);
  assert.equal(achievementName('tr', achievementByCode('opponent.wins.1')), 'Acemi Düellocu');
  assert.equal(achievementGoal('tr', achievementByCode('opponent.wins.1')), '5 düello kazan');
  assert.equal(achievementGoal('en', achievementByCode('letters.points.2')), 'Score 5,000 points in total');
});

test('reached achievements follow the numbers', () => {
  const stats = statsFromRows(
    [
      { mode: 'meaning', games: 7, words: 21, wins: 0, points: 900, perfect: 3 },
      { mode: 'liar', games: 6, words: 5, wins: 0, points: 40 },
      { mode: 'classic', games: 1, words: 12, long: 10, best: 40 },
    ],
    { langs: 2 },
    ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-05'],
  );
  assert.equal(stats.liar.wins, 5); // Yalancıyı bul: games won
  assert.equal(stats.all.streak, 3);
  assert.equal(stats.all.modes, 3);
  const codes = reachedCodes(stats).sort();
  assert.deepEqual(
    codes,
    ['all.langs.1', 'all.modes.1', 'all.streak.1', 'classic.long.1', 'classic.words.1', 'liar.games.1', 'liar.wins.1',
      'meaning.games.1', 'meaning.perfect.1', 'meaning.words.1', 'meaning.words.2'].sort(),
  );
});

test('every track reaches at least Usta, names stay creative and distinct per mode', () => {
  for (const track of TRACKS) assert.ok(track.steps.length >= 4, track.id);
  assert.equal(achievementName('tr', achievementByCode('proverb.games.4')), 'Usta Meddah');
  assert.equal(achievementName('en', achievementByCode('meaning.perfect.4')), 'Master Walking Dictionary');
  assert.equal(longestStreak(['2026-12-31', '2027-01-01', '2026-12-30', '2027-01-03']), 3);
  for (const mode of ACHIEVEMENT_MODES) {
    const roles = TRACKS.filter((t) => t.mode === mode).map((t) => t.role);
    assert.equal(new Set(roles).size, roles.length, mode);
  }
});

test('track progress: next goal and bar', () => {
  const track = TRACKS.find((t) => t.id === 'meaning.words');
  const p = trackProgress(track, { meaning: { words: 35 } }, new Set());
  assert.equal(p.next.n, 50);
  assert.equal(p.tiers.filter((x) => x.done).length, 2);
  assert.ok(Math.abs(p.ratio - 0.5) < 1e-9);
  const all = trackProgress(track, { meaning: { words: 99999 } }, new Set());
  assert.equal(all.next, null);
  assert.equal(all.ratio, 1);
});
