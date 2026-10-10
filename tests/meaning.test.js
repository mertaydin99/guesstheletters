import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isCommonEntry, maskAnswer, pickClue } from '../lib/meaning.js';
import { meaningPoints, meaningTimeBonus, maxGuessesFor, pointsFor } from '../lib/scoring.js';
import { groupRecords, parseTdkRecords, pickAnswers } from '../lib/wordlist.js';

// Shaped like TDK gts records (one record per homonym).
const rec = (madde, meanings, extra = {}) => ({
  madde,
  ...extra,
  anlamlarListe: meanings.map(([anlam, labels = []]) => ({
    anlam,
    ozelliklerListe: labels.map((tam_adi) => ({ tam_adi })),
  })),
});

test('pickClue takes the first everyday meaning and hides the answer', () => {
  const kalem = [rec('kalem', [['Yazma, çizme vb. işlerde kullanılan çeşitli biçimlerde araç', ['isim']]])];
  assert.equal(pickClue(kalem, 'kalem'), 'Yazma, çizme vb. işlerde kullanılan çeşitli biçimlerde araç');

  const mixed = [
    rec('ayak', [
      ['bk. ayakkabı'],
      ['Eskiden kullanılan bir ölçü birimi', ['eskimiş']],
      ['Bacakların bilekten aşağıda bulunan ve yere basan bölümü', ['isim', 'anatomi']],
    ]),
  ];
  assert.equal(pickClue(mixed, 'ayak'), 'Bacakların bilekten aşağıda bulunan ve yere basan bölümü');
});

test('maskAnswer hides the word, its suffixed and softened forms', () => {
  assert.equal(maskAnswer('Kalemle yazılan yazı', 'kalem'), '___ yazılan yazı');
  assert.equal(maskAnswer('Kitabı okuyan kişi', 'kitap'), '___ okuyan kişi');
  assert.equal(maskAnswer('Ağacın gövdesi', 'ağaç'), '___ gövdesi');
  assert.equal(maskAnswer('İçinde su bulunan kap', 'su'), 'İçinde su bulunan kap'); // too short to mask safely
});

test('isCommonEntry rejects archaic, dialect, slang-only and proper-noun entries', () => {
  assert.equal(isCommonEntry([rec('kalem', [['Yazı aracı olan nesne', ['isim']]])]), true);
  assert.equal(isCommonEntry([rec('abdal', [['Gezgin derviş', ['eskimiş']]])]), false);
  assert.equal(isCommonEntry([rec('gavur', [['Yörede kullanılan söz', ['halk ağzında']], ['bk. kafir']])]), false);
  assert.equal(isCommonEntry([rec('Ankara', [['Türkiye’nin başkenti']], { ozel_mi: '1' })]), false);
  assert.equal(isCommonEntry([{ madde: 'kitap' }]), true); // no meaning data: frequency decides
  assert.equal(isCommonEntry(undefined), true);
});

test('meaning pool: common words with clues, 4-8 letters, most frequent first', () => {
  const records = parseTdkRecords(
    JSON.stringify([
      rec('ev', [['Barınılan yapı']]), // 2 letters: too short
      rec('kapı', [['Bir yere girip çıkmaya yarayan açıklık', ['isim']]]),
      rec('abdal', [['Gezgin derviş', ['eskimiş']]]),
      rec('pencere', [['Işık ve hava almak için duvarda bırakılan açıklık', ['isim']]]),
      rec('bilgisayar', [['Bilgileri işleyen elektronik araç']]), // 10 letters: too long
    ]),
  );
  const byWord = groupRecords(records, [4, 5, 6, 7, 8]);
  assert.deepEqual([...byWord.keys()], ['kapı', 'abdal', 'pencere']);
  const candidates = { 4: new Set(['kapı']), 5: new Set(['abdal']), 7: new Set(['pencere']) };
  const freq = new Map([['pencere', 1], ['kapı', 2], ['abdal', 3]]);
  const picked = pickAnswers(candidates, freq, 10, new Set(), (w) => isCommonEntry(byWord.get(w)));
  assert.deepEqual(picked, { 4: ['kapı'], 5: [], 7: ['pencere'] });
});

test('meaning scoring: separate points, 3 tries', () => {
  assert.equal(maxGuessesFor('meaning'), 3);
  assert.equal(maxGuessesFor('classic'), 5);
  assert.equal(maxGuessesFor('classic', 5), 5);
  assert.equal(maxGuessesFor('classic', 6), 5);
  assert.equal(maxGuessesFor('classic', 7), 6);
  assert.equal(maxGuessesFor('opponent', 7), 6);
  assert.equal(maxGuessesFor('meaning', 7), 3);
  assert.equal(meaningPoints(4, 1), 80);
  assert.equal(meaningPoints(8, 1), 160);
  assert.equal(meaningPoints(5, 2), 60);
  assert.equal(meaningPoints(5, 3), 30);
  assert.equal(meaningPoints(6, 1, false), 0);
  assert.equal(pointsFor('meaning', 7, 1, true), 140);
  assert.equal(pointsFor('classic', 7, 1, true), 800);
  // 7 minutes; at most one word's full points (the average base of the run's words)
  assert.equal(meaningTimeBonus(0, 5, 5, [5, 5, 5, 5, 5]), 100);
  assert.equal(meaningTimeBonus(210, 5, 5, [5, 5, 5, 5, 5]), 50);
  assert.equal(meaningTimeBonus(210, 5, 5, [8, 8, 8, 8, 8]), 80);
  assert.equal(meaningTimeBonus(420, 5, 5, [5]), 0);
  assert.equal(meaningTimeBonus(100, 0, 5), 0);
  assert.equal(meaningTimeBonus(0, 2.5, 5), 50); // letters bought: a word counts only partly
});

test('clues that say nothing once the answer is hidden are skipped', async () => {
  const { isGuessableClue } = await import('../lib/clue-quality.js');
  assert.ok(!isGuessableClue('___ işi'));
  assert.ok(!isGuessableClue('___ işi; izah, tavzih'));
  assert.ok(!isGuessableClue('► ___'));
  assert.ok(!isGuessableClue('(noun) the act of ___', 'en'));
  assert.ok(!isGuessableClue('(verb) take in ___; ___', 'en'));
  assert.ok(isGuessableClue('___ yazılan yazı'));
  assert.ok(isGuessableClue('Biraz önce; ___, ___'));
  assert.ok(isGuessableClue('(verb) present reasons and ___', 'en'));

  // "Açmak işi" → "___ işi": the next meaning is used instead; none left → no clue.
  const acma = [{ anlamlarListe: [{ anlam: 'Açmak işi' }, { anlam: 'Ağaç kesilerek tarıma açılan arazi' }] }];
  assert.equal(pickClue(acma, 'açma'), 'Ağaç kesilerek tarıma açılan arazi');
  assert.equal(pickClue([{ anlamlarListe: [{ anlam: 'Akmak işi' }, { anlam: '► akış' }] }], 'akma'), null);
});
