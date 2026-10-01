import test from 'node:test';
import assert from 'node:assert/strict';
import { fillerName, foundWordsPlan, randomSkill, wordcalcPlan, wordsPlan } from '../lib/filler-rules.js';
import { isOffensiveUsername } from '../lib/profanity.js';
import { wordPoints } from '../lib/scoring.js';

const USERNAME_RE = /^[\p{L}\p{N}_.-]{3,20}$/u;

test('filled-in opponents: classic series takes minutes, not seconds, and ends finished', () => {
  for (let i = 0; i < 200; i++) {
    const ev = wordsPlan({ mode: 'classic', type: 'serial', words: Array(5).fill({ length: 5 }), skill: randomSkill() });
    assert.equal(ev.length, 5);
    assert.equal(ev.at(-1).set.status, 'finished');
    assert.ok(ev.at(-1).at > 90 && ev.at(-1).at < 15 * 60, `took ${ev.at(-1).at}s`);
    assert.deepEqual(ev.map((e) => e.set.current_position), [1, 2, 3, 4, 5]);
    for (let k = 1; k < ev.length; k++) assert.ok(ev[k].at > ev[k - 1].at && ev[k].set.score >= ev[k - 1].set.score);
  }
});

test('filled-in opponents: balanced — they solve about half to most words, never all on the first try', () => {
  let solved = 0;
  let firstTry = 0;
  const N = 3000;
  for (let i = 0; i < N; i++) {
    const ev = wordsPlan({ mode: 'classic', type: 'single', words: [{ length: 5 }], skill: randomSkill() });
    const s = ev[0].set;
    if (s.words_correct) solved += 1;
    if (s.score === wordPoints(5, 1, true)) firstTry += 1;
  }
  assert.ok(solved / N > 0.5 && solved / N < 0.85, `solved ${solved / N}`);
  assert.ok(firstTry / N < 0.08, `first try ${firstTry / N}`);
  // Rakibine sor: a missed word names its author
  const ev = wordsPlan({ mode: 'opponent', type: 'serial', words: [{ length: 5, authorId: 9 }], skill: 0 , random: () => 0.99 });
  assert.deepEqual(ev[0].missAuthor, { authorId: 9, length: 5 });
});

test('filled-in opponents: timed modes and Bir kelime bir işlem stay inside their time', () => {
  for (let i = 0; i < 100; i++) {
    const letters = foundWordsPlan({ mode: 'letters', skill: randomSkill() });
    assert.equal(letters.at(-1).at, 180);
    assert.equal(letters.at(-1).set.status, 'finished');
    const tornado = foundWordsPlan({ mode: 'tornado', skill: randomSkill() });
    assert.equal(tornado.at(-1).at, 120);
    assert.ok(tornado.every((e, k) => k === 0 || e.at >= tornado[k - 1].at));
    const grid = foundWordsPlan({ mode: 'grid', skill: randomSkill() });
    assert.ok(grid.length >= 2 && grid.at(-1).at === 180);
    const wc = wordcalcPlan({ rounds: 5, skill: randomSkill() });
    assert.equal(wc.length, 10);
    let prev = 0;
    for (const e of wc) {
      assert.ok(e.at - prev < 60, 'each stage within 60 s');
      prev = e.at;
    }
    assert.equal(wc.at(-1).set.status, 'finished');
    assert.ok(wc.every((e) => e.answer));
  }
});

test('filled-in opponents: usernames look normal and pass the username rules', () => {
  for (const lang of ['tr', 'en', 'de', 'fr', 'es', 'it']) {
    for (let i = 0; i < 300; i++) {
      const n = fillerName(lang);
      assert.ok(USERNAME_RE.test(n), n);
      assert.ok(!/bot|cpu/i.test(n), n);
    }
  }
  assert.ok(!isOffensiveUsername('zeynep27'));
});
