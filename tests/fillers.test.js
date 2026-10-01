import test from 'node:test';
import assert from 'node:assert/strict';
import { fillerName, fillerProfile, foundStep, humanWordStats, nameBase, needsFiller, noise, wordStep, wordcalcStep } from '../lib/filler-rules.js';
import { isOffensiveUsername } from '../lib/profanity.js';

const USERNAME_RE = /^[\p{L}\p{N}_.-]{3,20}$/u;
const ago = (s) => new Date(Date.now() - s * 1000);

test('filled-in opponents join after 50 s, only next to one real player, and more than one may come', () => {
  const room = (id, extra = {}) => ({ id, mode: 'classic', phase: 'lobby', matchmaking: 1, created_at: ago(55), deadline_at: null, ...extra });
  const one = { total: 1, humans: 1, bots: 0, lastBotAt: null };
  assert.equal(needsFiller(room(3), one), true);
  assert.equal(needsFiller(room(3, { created_at: ago(30) }), one), false, 'not before 50 s');
  assert.equal(needsFiller(room(3, { mode: 'liar' }), one), false, 'never in Yalancıyı bul');
  assert.equal(needsFiller(room(3), { total: 2, humans: 2, bots: 0 }), false, 'two real players: no bots');
  // room 5: up to 4 players → a second and third bot may join, a few seconds apart
  assert.equal(needsFiller(room(5), { total: 2, humans: 1, bots: 1, lastBotAt: ago(1) }), false, 'not right after the previous one');
  assert.equal(needsFiller(room(5), { total: 2, humans: 1, bots: 1, lastBotAt: ago(20) }), true);
  assert.equal(needsFiller(room(5), { total: 4, humans: 1, bots: 3, lastBotAt: ago(20) }), false, 'room full enough');
  assert.equal(needsFiller(room(5, { deadline_at: new Date(Date.now() + 1000) }), { total: 2, humans: 1, bots: 1, lastBotAt: ago(20) }), false, 'not in the last seconds');
  const targets = new Set();
  for (let id = 1; id <= 30; id++) {
    let total = 1;
    while (needsFiller(room(id), { total, humans: 1, bots: total - 1, lastBotAt: ago(60) })) total++;
    targets.add(total);
  }
  assert.deepEqual([...targets].sort(), [2, 3, 4], 'lobbies end up with 1-3 filled-in opponents');
});

test('filled-in opponents play at the real players\' pace, a little slower', () => {
  const human = [{ position: 2, correct: 1, score: 300, elapsed: 180, finished: false }]; // 90 s a word, half right
  const stats = humanWordStats('classic', human);
  assert.equal(stats.perWord, 90);
  assert.equal(stats.rate, 0.5);
  let total = 0;
  let solved = 0;
  const N = 2000;
  for (let k = 0; k < N; k++) {
    const st = wordStep({ mode: 'classic', i: k % 5, length: 5, profile: fillerProfile(), stats, bot: { score: 300 } });
    assert.ok(st.seconds >= 90 * 0.9 * 0.75 - 0.01 && st.seconds <= 90 * 1.4 * 1.25 + 0.01, String(st.seconds));
    total += st.seconds;
    solved += st.solved;
  }
  assert.ok(total / N > 90 && total / N < 120, `avg ${total / N}`);
  assert.ok(solved / N > 0.3 && solved / N < 0.55, `solved ${solved / N}`);
  // nobody has finished a word yet: slow, human-like default (over a minute)
  assert.ok(humanWordStats('classic', [{ position: 0, correct: 0, score: 0, elapsed: 10, finished: false }]).perWord >= 100);
  // a slow player makes it slow too
  assert.ok(humanWordStats('classic', [{ position: 0, correct: 0, score: 0, elapsed: 200, finished: false }]).perWord >= 250);
});

test('filled-in opponents hold back when far ahead and catch up when far behind', () => {
  const stats = { perWord: 60, rate: 0.6, leaderScore: 200, leaderPlaying: true };
  let ahead = 0;
  let behind = 0;
  for (let k = 0; k < 1000; k++) {
    const profile = fillerProfile();
    ahead += wordStep({ mode: 'classic', i: 0, length: 5, profile, stats, bot: { score: 900 } }).solved;
    behind += wordStep({ mode: 'classic', i: 0, length: 5, profile, stats: { ...stats, leaderScore: 1500 }, bot: { score: 0 } }).solved;
  }
  assert.ok(ahead < 150, `ahead solved ${ahead}`);
  assert.ok(behind > 650, `behind solved ${behind}`);
  // timed modes: no new word while far ahead of a player still playing
  const st = foundStep({ mode: 'letters', i: 1, profile: fillerProfile(), humans: [{ words: 2, score: 60, elapsed: 60, finished: false }], bot: { score: 400 } });
  assert.equal(st.skip, true);
  // the same step decided twice gives the same answer
  const p = fillerProfile();
  assert.deepEqual(wordStep({ mode: 'meaning', i: 2, length: 6, profile: p, stats, bot: { score: 0 } }), wordStep({ mode: 'meaning', i: 2, length: 6, profile: p, stats, bot: { score: 0 } }));
  assert.equal(noise(5, 1, 2), noise(5, 1, 2));
});

test('Bir kelime bir işlem: filled-in opponents answer inside the stage, near the real players', () => {
  for (let k = 0; k < 500; k++) {
    const profile = fillerProfile();
    const w = wordcalcStep({ r: k % 3, stage: 'word', profile, human: [{ seconds: 30, wordLen: 7 }] });
    assert.ok(w.seconds >= 12 && w.seconds <= 57);
    assert.ok(w.wordLen >= 5 && w.wordLen <= 8);
    const c = wordcalcStep({ r: k % 3, stage: 'calc', profile, human: [] });
    assert.ok(c.seconds >= 38 && c.seconds <= 57, 'nobody answered yet: late in the stage');
    assert.ok(c.distance >= 0 && c.ops >= 2 && c.ops <= 5);
  }
});

test('filled-in opponents: usernames look normal, fit the language, and rarely repeat', () => {
  for (const lang of ['tr', 'en', 'de', 'fr', 'es', 'it']) {
    const seen = new Set();
    for (let i = 0; i < 2000; i++) {
      const n = fillerName(lang);
      assert.ok(USERNAME_RE.test(n), n);
      assert.ok(!/bot|cpu/i.test(n), n);
      seen.add(n);
    }
    assert.ok(seen.size > 1700, `${lang}: ${seen.size} different names in 2000`);
  }
  // Turkish names are written the Turkish way
  const tr = Array.from({ length: 3000 }, () => fillerName('tr')).join(' ');
  assert.ok(/[şçğıöü]/.test(tr));
  // a name already in the lobby is not used again
  for (let i = 0; i < 300; i++) assert.notEqual(nameBase(fillerName('tr', Math.random, ['ayşe', 'mehmet'])), 'ayşe');
  assert.equal(nameBase('IvánMuñoz'), 'iván');
  assert.equal(nameBase('İpek34'), 'ipek');
  assert.ok(!isOffensiveUsername('zeynep27'));
});
