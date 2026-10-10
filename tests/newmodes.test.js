import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTIONS, checkGridWord, findPath, makeGrid } from '../lib/grid-rules.js';
import {
  SPECIAL_LETTERS, checkTornadoWord, ruleFactor, makeRules, otRoundAt, roundAt, ruleOk, settleOvertimeRound, tornadoPoints, wordFromInput,
} from '../lib/tornado-rules.js';
import { TORNADO_OT_ROUNDS, TORNADO_ROUNDS } from '../lib/scoring.js';
import {
  applySteps, calcPoints, canMakeWithJoker, makeLetters, makeNumbers, oneStepReaches, roomCalcScores, roomWordScores, stageOf,
} from '../lib/wordcalc-rules.js';
import { frequentLetters } from '../lib/letters-rules.js';

function seeded(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

test('grid: hidden words can be found, in every direction, and the grid is full', () => {
  const words = ['kalem', 'masa', 'çiçek', 'ağaç', 'kitaplık', 'ışık'];
  for (let seed = 1; seed < 30; seed++) {
    const { cells, placed } = makeGrid(words, 'tr', seeded(seed));
    assert.equal(cells.length, 100);
    assert.ok(cells.every((c) => c && [...c].length === 1));
    assert.ok(placed.length >= 5);
    for (const p of placed) assert.ok(findPath(cells, p.word), `${p.word} findable`);
  }
  const cells = [...'abcdefghij'.repeat(10)];
  assert.deepEqual(findPath(cells, 'abc'), [0, 1, 2]);
  assert.deepEqual(findPath(cells, 'cba'), [2, 1, 0]); // backwards
  assert.ok(findPath(cells, 'aaa')); // down
  assert.equal(findPath(cells, 'ace'), null);
  assert.equal(DIRECTIONS.length, 8);
  assert.equal(checkGridWord('ab', cells, []), 'short');
  assert.equal(checkGridWord('abcdefghija', cells, []), 'long');
  assert.equal(checkGridWord('abc', cells, ['abc']), 'found');
  assert.equal(checkGridWord('xyz', cells, []), 'grid');
  assert.equal(checkGridWord('abcd', cells, []), null);
});

test('tornado: random rules = a length (4-10) + 1-2 more parts, never contradicting, each answerable', () => {
  const samples = ['kalem', 'masa', 'araba', 'elma', 'ekmek', 'kitap', 'sandalye', 'pencere', 'çiçek', 'deniz', 'kapı', 'şeker', 'okul', 'sevgi', 'gözlük', 'ağaç', 'kuzu', 'kelebek', 'tavşan', 'ışık', 'anne', 'dikkat', 'kitaplık', 'bilgisayar', 'öğretmen', 'merdiven', 'güneş', 'çocuk', 'bahçe', 'yıldız', 'kardeş', 'şehir', 'ödev', 'kalemlik', 'ayakkabı'];
  const common = frequentLetters('tr');
  assert.ok(common.includes('a') && common.length === 8);
  const kinds = new Set();
  const special = new Set();
  const firsts = new Set();
  for (let seed = 1; seed < 200; seed++) {
    const rules = makeRules(samples, common, 'tr', seeded(seed));
    assert.equal(rules.length, TORNADO_ROUNDS + TORNADO_OT_ROUNDS);
    const keys = rules.slice(0, 8).map((r) => JSON.stringify(r.parts));
    assert.equal(new Set(keys).size, 8, 'no rule twice');
    for (const r of rules) {
      assert.ok(ruleOk(r, r.example), JSON.stringify(r));
      assert.ok(r.parts.length >= 2 && r.parts.length <= 3, JSON.stringify(r));
      const lens = r.parts.filter((p) => p.k === 'len');
      assert.equal(lens.length, 1, 'exactly one length');
      assert.ok(lens[0].n >= 4 && lens[0].n <= 10);
      assert.ok(!(r.parts.some((p) => p.k === 'start') && r.parts.some((p) => p.k === 'end')), 'not both starts and ends with');
      for (const p of r.parts) {
        kinds.add(p.k);
        if (p.l && SPECIAL_LETTERS.tr.includes(p.l)) special.add(p.l);
      }
    }
    for (const r of rules.slice(5, 8)) if (!r.parts.some((p) => p.k === 'rev')) assert.equal(r.parts.length, 3, 'last rounds: length + 2');
    firsts.add(JSON.stringify(rules[0].parts));
  }
  for (const k of ['has', 'not', 'len', 'start', 'end', 'two', 'rev']) assert.ok(kinds.has(k), `rule kind ${k} shows up`);
  assert.ok(special.size >= 2, `Turkish letters show up in rules (${[...special]})`);
  assert.ok(firsts.size > 30, 'games start with different rules');
  assert.equal(ruleFactor({ parts: [{ k: 'len', n: 5 }, { k: 'has', l: 'a' }] }), 1);
  assert.equal(ruleFactor({ parts: [{ k: 'len', n: 5 }, { k: 'has', l: 'a' }, { k: 'end', l: 'k' }] }), 2);
  assert.equal(ruleFactor({ parts: [{ k: 'len', n: 5 }, { k: 'rev' }, { k: 'end', l: 'k' }] }), 2);
  // other languages: their own letters
  const fr = makeRules(['école', 'fenêtre', 'garçon', 'été', 'pomme', 'maison', 'chat', 'arbre', 'fleur', 'château', 'élève', 'mère', 'forêt', 'bébé', 'cahier', 'crayon'], frequentLetters('fr'), 'fr', seeded(3));
  for (const r of fr) assert.ok(ruleOk(r, r.example));
  assert.ok(ruleOk({ parts: [{ k: 'pair' }] }, 'pomme') && !ruleOk({ parts: [{ k: 'pair' }] }, 'chat'));
  const rev = { parts: [{ k: 'rev' }] };
  assert.equal(wordFromInput(rev, 'idek'), 'kedi');
  assert.deepEqual(checkTornadoWord(rev, 'idek', []), { word: 'kedi' });
  assert.equal(tornadoPoints(rev, 'kedi'), 40); // 4 letters 20 × 2
  const combo = { parts: [{ k: 'start', l: 'e' }, { k: 'len', n: 5 }, { k: 'not', l: 'a' }] };
  assert.deepEqual(checkTornadoWord(combo, 'ekmek', []), { word: 'ekmek' });
  assert.equal(checkTornadoWord(combo, 'elma', []).reason, 'rule');
  assert.equal(checkTornadoWord(combo, 'ekmek', ['ekmek']).reason, 'found');
  assert.equal(tornadoPoints(combo, 'ekmek'), 40 * 2); // length + 2 more parts: ×2
  assert.ok(ruleOk({ parts: [{ k: 'two', l: 'e' }] }, 'ekmek'));
  const t0 = new Date('2026-10-01T10:00:00Z');
  assert.equal(roundAt(t0, t0.getTime() + 19_900), 0);
  assert.equal(roundAt(t0, t0.getTime() + 20_000), 1);
  assert.equal(roundAt(t0, t0.getTime() + 165_000), 8);
});

test('tornado overtime: the first round one answers and another misses decides it', () => {
  // both answer, or both miss: go on
  assert.deepEqual(settleOvertimeRound([1, 2], new Set([1, 2])), { remaining: [1, 2], out: [], winner: null });
  assert.deepEqual(settleOvertimeRound([1, 2], new Set()), { remaining: [1, 2], out: [], winner: null });
  // one answers: wins
  assert.deepEqual(settleOvertimeRound([1, 2], new Set([2])), { remaining: [2], out: [1], winner: 2 });
  // three tied, two answer: the third is out, the other two go on
  assert.deepEqual(settleOvertimeRound([1, 2, 3], [1, 3]), { remaining: [1, 3], out: [2], winner: null });
  const t0 = new Date('2026-10-01T10:02:03Z');
  assert.equal(otRoundAt(t0, t0.getTime() - 500), -1);
  assert.equal(otRoundAt(t0, t0.getTime() + 19_999), 0);
  assert.equal(otRoundAt(t0, t0.getTime() + 20_000), 1);
});

test('bir kelime bir işlem: letters, joker, steps, target, scoring', () => {
  for (let seed = 1; seed < 20; seed++) {
    const letters = makeLetters('kitaplık', 'tr', seeded(seed));
    assert.equal(letters.length, 8);
    assert.ok(canMakeWithJoker('kitaplık', letters, null));
    const { numbers, target, solution } = makeNumbers(seeded(seed));
    assert.equal(numbers.length, 6);
    assert.ok(numbers.filter((n) => n >= 10).length >= 1 && numbers.filter((n) => n < 10).length >= 4);
    assert.ok(target >= 100 && target <= 9999);
    assert.equal(solution.at(-1).r, target);
  }
  // never a target two numbers make in one operation (100 × 5 = 500 with 100 and 5 on the board)
  assert.ok(oneStepReaches([100, 5, 3, 2, 7, 1], 500));
  for (let seed = 1; seed < 400; seed++) {
    const { numbers, target } = makeNumbers(seeded(seed));
    assert.ok(!oneStepReaches(numbers, target), `seed ${seed}: ${numbers} → ${target}`);
  }
  assert.ok(canMakeWithJoker('kalem', ['k', 'a', 'l', 'e', 'x', 'y', 'z', 'q'], 'm'));
  assert.ok(!canMakeWithJoker('kalemm', ['k', 'a', 'l', 'e', 'x', 'y', 'z', 'q'], 'm'));
  // 25 × 4 = 100, 100 + 3 = 103 · each number once · whole results above 0 · results reusable
  const nums = [25, 4, 3, 7, 1, 9];
  assert.deepEqual(applySteps(nums, [{ a: 0, op: '*', b: 1 }, { a: 6, op: '+', b: 2 }]), { ok: true, value: 103, ops: 2, tiles: [25, 4, 3, 7, 1, 9, 100, 103] });
  assert.equal(applySteps(nums, [{ a: 0, op: '*', b: 1 }, { a: 0, op: '+', b: 2 }]).error, 'used');
  assert.equal(applySteps(nums, [{ a: 2, op: '/', b: 1 }]).error, 'op'); // 3 / 4
  assert.equal(applySteps(nums, [{ a: 2, op: '-', b: 3 }]).error, 'op'); // 3 - 7 < 0
  assert.equal(applySteps(nums, []).value, null);
  assert.deepEqual([0, 1, 3, 3, 10, 15, 40, 90, 101].map(calcPoints), [10, 8, 7, 7, 6, 5, 3, 1, 0]);
  // target 300: 303 and 297 are equally close (3)
  // in a room every player scores by their own length and closeness, like alone
  const calc = roomCalcScores([{ id: 'a', distance: 3, ops: 4 }, { id: 'b', distance: 3, ops: 2 }, { id: 'c', distance: 9, ops: 1 }, { id: 'd', distance: null, ops: 0 }]);
  assert.deepEqual([...calc.values()], [calcPoints(3), calcPoints(3), calcPoints(9), 0]);
  assert.deepEqual([...roomCalcScores([{ id: 'x', distance: 0, ops: 3 }, { id: 'y', distance: 1, ops: 1 }]).values()], [10, 8]);
  assert.deepEqual([...roomWordScores([{ id: 1, length: 7 }, { id: 2, length: 7 }, { id: 3, length: 5 }]).values()], [7, 7, 5]);
  assert.deepEqual([...roomWordScores([{ id: 1, length: 0 }]).values()], [0]);
  assert.deepEqual(stageOf(3), { round: 1, stage: 'calc' });
});
