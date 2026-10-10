import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPhraseLists, classifyRecord, cleanPhrase, maskedPhrase, pickHiddenIndex, tokenize } from '../lib/phrases.js';
import { hintCostPercent, hintFactor, isClueMode, maxGuessesFor, parseRevealed, pointsFor } from '../lib/scoring.js';

const rec = (madde, anlam, cesit = '1', labels = []) => ({
  madde,
  cesit,
  ozel_mi: '0',
  anlamlarListe: [{ anlam, ozelliklerListe: labels.map((tam_adi) => ({ tam_adi })) }],
});

test('TDK entries: proverbs by their "… anlamında kullanılan bir söz" meaning, idioms by verb phrase', () => {
  assert.deepEqual(classifyRecord(rec('damlaya damlaya göl olur', '"azar azar biriken şeyler büyük bir nicelik olur" anlamında kullanılan bir söz')), {
    kind: 'proverb',
    meaning: 'azar azar biriken şeyler büyük bir nicelik olur',
  });
  assert.equal(classifyRecord(rec('göz atmak', 'kısa bir süre, fazla dikkat etmeden bakıvermek')).kind, 'idiom');
  assert.equal(classifyRecord(rec('bombardıman etmek', 'aralıksız bir biçimde top ateşi ile saldırmak')), null); // compound verb
  assert.equal(classifyRecord(rec('dulavrat otu', 'birleşikgillerden bir bitki', '0')), null); // compound noun
  assert.equal(classifyRecord(rec('öyle ya', 'kuşkusuz, tabii, elbette')), null); // not a verb phrase
  assert.equal(classifyRecord(rec('kalem', 'yazı yazmaya yarayan araç')), null); // one word
  assert.equal(cleanPhrase('ağıt yakmak (veya düzmek veya tutturmak)'), 'ağıt yakmak');
});

test('the hidden word: a content noun rather than the final verb, never shown twice', () => {
  const t1 = tokenize('göz atmak');
  assert.equal(pickHiddenIndex(t1, new Map([['göz', 500], ['atmak', 900]])), 0);
  assert.equal(maskedPhrase('göz atmak', t1, 0), '___ atmak');
  const t2 = tokenize('damlaya damlaya göl olur');
  assert.equal(pickHiddenIndex(t2, new Map()), 2); // "damlaya" appears twice, "olur" is too common
  assert.equal(maskedPhrase('damlaya damlaya göl olur', t2, 2), 'Damlaya damlaya ___ olur');
});

test('buildPhraseLists: both kinds, meaning with the answer hidden, most common first', () => {
  const freq = new Map(Object.entries({ göz: 500, atmak: 900, damlaya: 20000, göl: 3000, olur: 50, kulak: 800, vermek: 100 }));
  const out = buildPhraseLists(
    [
      rec('göz atmak', 'kısa bir süre, fazla dikkat etmeden bakıvermek'),
      rec('kulak vermek', 'kulak kabartıp dikkatle dinlemek'),
      rec('damlaya damlaya göl olur', '"azar azar biriken şeyler büyük bir nicelik olur" anlamında kullanılan bir söz'),
    ],
    { freqRank: freq },
  );
  assert.deepEqual(out.idiom.map((r) => r[1]), ['kulak', 'göz']); // rarest word 800 before 900
  assert.equal(out.idiom[0][3], '___ kabartıp dikkatle dinlemek'); // the answer is hidden in the meaning too
  assert.deepEqual(out.proverb[0].slice(1, 3), ['göl', 'Damlaya damlaya ___ olur']);
});

test('clue modes and "Harf al" points', () => {
  for (const m of ['meaning', 'idiom', 'proverb']) assert.ok(isClueMode(m) && maxGuessesFor(m, 5) === 3);
  assert.ok(!isClueMode('classic'));
  assert.deepEqual(parseRevealed('0,3'), [0, 3]);
  assert.deepEqual(parseRevealed(null), []);
  assert.equal(hintFactor(0, 5), 1);
  assert.equal(hintFactor(1, 5).toFixed(2), '0.48');
  assert.equal(hintFactor(2, 5).toFixed(4), '0.2304');
  assert.equal(hintFactor(5, 5), 0);
  // shorter words pay more per letter
  assert.equal(hintFactor(1, 4).toFixed(2), '0.45');
  assert.equal(hintFactor(1, 6).toFixed(2), '0.50');
  assert.equal(hintFactor(1, 8).toFixed(3), '0.525');
  assert.equal(hintFactor(4, 4), 0);
  assert.deepEqual([4, 5, 6, 7, 8].map(hintCostPercent), [55, 52, 50, 49, 48]);
  // a letter always costs more than a wrong guess (2nd try keeps 60%)
  for (const n of [3, 4, 5, 6, 7, 8]) assert.ok(hintFactor(1, n) < 0.6);
  assert.equal(pointsFor('idiom', 5, 1, true, 0), 100);
  assert.equal(pointsFor('idiom', 5, 2, true, 1), 29); // 100 × 60% × 48%
  // guessing without letters beats taking letters: 2nd try (60) > 1st try with one letter (48)
  assert.ok(pointsFor('idiom', 5, 2, true, 0) > pointsFor('idiom', 5, 1, true, 1));
  assert.equal(pointsFor('idiom', 5, 1, true, 3), 11); // 100 × 48%³
  assert.equal(pointsFor('meaning', 4, 1, true, 1), 36); // 80 × 45%
  assert.equal(pointsFor('meaning', 8, 1, true, 1), 84); // 160 × 52.5%
  assert.equal(pointsFor('proverb', 4, 1, true, 4), 0); // every letter bought
  assert.equal(pointsFor('meaning', 5, 1, true, 2), 23);
  // Klasik: "Baş harf" −30% at every length, +1 tahmin halves the points
  assert.equal(pointsFor('classic', 5, 1, true), 100);
  assert.equal(pointsFor('classic', 5, 1, true, 1), 70); // 100 × 70%
  assert.equal(pointsFor('classic', 8, 1, true, 1), Math.round(pointsFor('classic', 8, 1, true) * 0.7));
  assert.equal(pointsFor('classic', 5, 1, true, 0, 1), 50);
  assert.equal(pointsFor('classic', 5, 1, true, 1, 1), 35);
  assert.equal(pointsFor('classic', 5, 6, false, 1, 1), 0);
});

test('English idioms (WordNet) and proverbs (MAPS)', async () => {
  const { englishIdioms, englishProverbs, parseMultiwordVerbs, pickHiddenIndexEn, tokenizeEn } = await import('../lib/phrases-en.js');
  const yaml = [
    'kick the bucket:', '  v:', '    sense:', "    - id: 'kick_the_bucket%2:30:00::'", '      synset: 00358431-v',
    'put up with:', '  v:', '    sense:', '    - synset: 00111111-v',
    'kick:', '  v:', '    sense:', '    - synset: 00222222-v',
  ].join('\n');
  const verbs = parseMultiwordVerbs(yaml);
  assert.deepEqual([...verbs.keys()], ['kick the bucket', 'put up with']);
  const synsets = new Map([['00358431-v', 'pass from physical life and lose all bodily attributes and functions'], ['00111111-v', 'tolerate or accept']]);
  const idioms = englishIdioms(verbs, synsets);
  assert.deepEqual(idioms, [['kick the bucket', 'bucket', 'Kick the ___', 'Pass from physical life and lose all bodily attributes and functions']]);
  assert.equal(pickHiddenIndexEn(tokenizeEn("pull someone's leg"), null, { skipFirst: true }), 2);
  const proverbs = englishProverbs([
    ['every cloud has a silver lining', 'there is something good in any bad situation'],
    ['a bird in the hand', 'short for a bird in the hand is worth two in the bush'], // not a meaning
  ], { freqRank: new Map(Object.entries({ every: 50, cloud: 3000, has: 20, silver: 4000, lining: 9000, bird: 2000, hand: 300 })) });
  assert.deepEqual(proverbs, [['every cloud has a silver lining', 'lining', 'Every cloud has a silver ___', 'There is something good in any bad situation']]);
});
