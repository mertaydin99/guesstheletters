import test from 'node:test';
import assert from 'node:assert/strict';
import { fillerName, fillerProfile, foundStep, humanWordStats, nameBase, needsFiller, noise, wordStep, wordcalcStep } from '../lib/filler-rules.js';
import { isOffensiveUsername } from '../lib/profanity.js';

const USERNAME_RE = /^[\p{L}\p{N}_.-]{3,20}$/u;
const ago = (s) => new Date(Date.now() - s * 1000);

test('filled-in opponents join after 30 s, only next to one real player, and more than one may come', () => {
  const room = (id, extra = {}) => ({ id, mode: 'classic', phase: 'lobby', matchmaking: 1, created_at: ago(35), deadline_at: null, ...extra });
  const one = { total: 1, humans: 1, bots: 0, lastBotAt: null };
  assert.equal(needsFiller(room(3), one), true);
  assert.equal(needsFiller(room(3, { created_at: ago(29) }), one), false, 'not before 30 s');
  assert.equal(needsFiller(room(3, { created_at: ago(30) }), one), true, 'from 30 s');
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
    assert.ok(st.seconds >= 90 * 1 * 0.75 - 0.01 && st.seconds <= 90 * 1.5 * 1.25 + 0.01, String(st.seconds));
    total += st.seconds;
    solved += st.solved;
  }
  assert.ok(total / N > 95 && total / N < 125, `avg ${total / N}`);
  assert.ok(solved / N > 0.3 && solved / N < 0.55, `solved ${solved / N}`);
  // nobody has finished a word yet: slow, human-like default (over a minute)
  assert.ok(humanWordStats('classic', [{ position: 0, correct: 0, score: 0, elapsed: 10, finished: false }]).perWord >= 100);
  // a player who sits idle doesn't slow the opponents down
  const idle = humanWordStats('classic', [{ position: 1, correct: 1, score: 200, elapsed: 400, finished: false }], { idleFor: 300, lastProgress: 100 });
  assert.equal(idle.perWord, 100);
  assert.equal(idle.relaxed, true);
});

test('filled-in opponents open the gap on an idle or weak player', () => {
  const profile = { pace: 1, acc: 0.9, seed: 7 };
  const good = { perWord: 60, rate: 0.7, leaderScore: 200, leaderPlaying: true, relaxed: false };
  const relaxed = { ...good, relaxed: true };
  let heldBack = 0;
  let pulledAway = 0;
  for (let i = 0; i < 400; i++) {
    const p = { ...profile, seed: i };
    heldBack += wordStep({ mode: 'classic', i: 0, length: 5, profile: p, stats: good, bot: { score: 900 } }).solved;
    pulledAway += wordStep({ mode: 'classic', i: 0, length: 5, profile: p, stats: relaxed, bot: { score: 900 } }).solved;
  }
  assert.ok(heldBack < 60, `held back: ${heldBack}`);
  assert.ok(pulledAway > 200, `pulls away: ${pulledAway}`);
  // weak player (3 of 10 right) → relaxed
  assert.equal(humanWordStats('classic', [{ position: 10, correct: 3, score: 100, elapsed: 600, finished: false }]).relaxed, true);
  // timed modes: an idle player gets no "wait for them"
  const humans = [{ words: 2, score: 40, elapsed: 120, finished: false }];
  const busy = foundStep({ mode: 'letters', i: 3, profile, humans: [{ words: 6, score: 120, elapsed: 120, finished: false }], bot: { score: 500 }, activity: { idleFor: 5, lastProgress: 115 } });
  assert.equal(busy.skip, true, 'ahead of an active player: waits');
  const away = foundStep({ mode: 'letters', i: 3, profile, humans, bot: { score: 500 }, activity: { idleFor: 90, lastProgress: 30 } });
  assert.equal(away.skip, false, 'idle player: keeps going');
  // Bir kelime bir işlem: a 3-letter answer doesn't pull the opponent down to 3 letters
  for (let k = 0; k < 50; k++) assert.ok(wordcalcStep({ r: 0, stage: 'word', profile: fillerProfile(), human: [{ seconds: 20, wordLen: 3 }] }).wordLen >= 3);
  let sum = 0;
  for (let k = 0; k < 400; k++) sum += wordcalcStep({ r: k % 3, stage: 'word', profile: fillerProfile(), human: [{ seconds: 20, wordLen: 3 }] }).wordLen;
  assert.ok(sum / 400 > 4.5, `avg ${sum / 400}`);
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
    assert.ok(w.seconds >= 12 && w.seconds <= 117);
    assert.ok(w.wordLen >= 5 && w.wordLen <= 8);
    const c = wordcalcStep({ r: k % 3, stage: 'calc', profile, human: [] });
    assert.ok(c.seconds >= 75 && c.seconds <= 117, 'nobody answered yet: late in the stage');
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
