import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCollector,
  parseFrequency,
  phraseKind,
  pickHidden,
  pickMeanings,
  pickPhrases,
  pickWords,
  validWords,
  maskWord,
} from '../lib/wiktextract.js';

// Entries shaped like kaikki.org's Wiktionary data (fields as seen in the real files).
const DE = [
  { word: 'Hund', lang_code: 'de', pos: 'noun', pos_title: 'Substantiv', tags: ['masculine'],
    forms: [{ form: 'Hunde', tags: ['nominative', 'plural'] }, { form: 'Hundes', tags: ['genitive', 'singular'] }],
    senses: [{ glosses: ['ein Haustier, das bellt und oft als Wachtier gehalten wird'] }] },
  { word: 'Hunde', lang_code: 'de', pos: 'noun', pos_title: 'Deklinierte Form', tags: ['form-of'],
    senses: [{ glosses: ['Nominativ Plural des Substantivs Hund'], tags: ['form-of', 'plural'], form_of: [{ word: 'Hund' }] }] },
  { word: 'Weib', lang_code: 'de', pos: 'noun', pos_title: 'Substantiv',
    senses: [{ glosses: ['abwertend für eine Frau'], raw_tags: ['abwertend'] }, { glosses: ['Frau'], tags: ['outdated'] }] },
  { word: 'Garten', lang_code: 'de', pos: 'noun', pos_title: 'Substantiv',
    senses: [{ glosses: ['Gartenanlage'] }, { glosses: ['eingezäuntes Stück Land beim Haus, auf dem Blumen, Obst oder Gemüse wachsen'] }] },
  { word: 'Berlin', lang_code: 'de', pos: 'name', senses: [{ glosses: ['Hauptstadt von Deutschland'] }] },
  { word: 'dog', lang_code: 'en', pos: 'noun', senses: [{ glosses: ['a pet'] }] },
  { word: 'Übung macht den Meister', lang_code: 'de', pos: 'phrase', pos_title: 'Sprichwort',
    categories: [{ name: 'Sprichwort (Deutsch)' }], translations: [{ lang_code: 'en' }, { lang_code: 'fr' }, { lang_code: 'es' }],
    senses: [{ glosses: ['nur durch viel Übung kann man sich verbessern'] }] },
  { word: 'jemandem die Stirn bieten', lang_code: 'de', pos: 'phrase', pos_title: 'Redewendung',
    translations: [{ lang_code: 'en' }], senses: [{ glosses: ['sich jemandem mutig entgegenstellen'] }] },
  { word: 'Erster Weltkrieg', lang_code: 'de', pos: 'phrase', pos_title: 'Wortverbindung', senses: [{ glosses: ['Krieg von 1914 bis 1918'] }] },
];
const FREQ_DE = ['ich 100', 'die 90', 'der 80', 'man 70', 'sich 60', 'jemandem 50', 'hund 40', 'garten 30', 'weib 25',
  'macht 20', 'meister 15', 'übung 12', 'bieten 11', 'stirn 9', 'den 8'].join('\n');

test('German: head words, forms, meanings and phrases from Wiktionary entries', () => {
  const freq = parseFrequency(FREQ_DE, 'de');
  assert.equal(freq.get('übung'), 12);
  const c = createCollector('de');
  DE.forEach(c.add);
  // Only German head words with a usable sense: not the plural form, not "Weib" (derogatory / outdated), not names.
  assert.deepEqual([...c.words.keys()].sort(), ['garten', 'hund']);
  const valid = validWords(c, [3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(valid[5].includes('hunde') && valid[6].includes('hundes') && valid[4].includes('weib'));
  assert.ok(!valid[6].includes('berlin'));
  assert.deepEqual(pickWords(c, freq, { lengths: [4, 6], perLength: 10 }), { 4: ['hund'], 6: ['garten'] });
  const m = pickMeanings(c, freq, { lengths: [4, 6], perLength: 10 });
  assert.match(m[4][0][1], /^Ein Haustier, das bellt/);
  // "Gartenanlage" contains the word, so the next definition is used.
  assert.match(m[6][0][1], /^Eingezäuntes Stück Land/);
  const proverbs = pickPhrases(c, freq, { kind: 'proverb', max: 10 });
  assert.equal(proverbs.length, 1);
  assert.equal(proverbs[0][0], 'Übung macht den Meister');
  assert.ok(['übung', 'meister'].includes(proverbs[0][1]));
  const idioms = pickPhrases(c, freq, { kind: 'idiom', max: 10 });
  assert.deepEqual(idioms.map((r) => [r[1], r[2]]), [['stirn', 'Jemandem die ___ bieten']]);
  assert.equal(phraseKind(DE[8], 'de'), null); // plain multi-word names are not idioms
});

test('Spanish, French, Italian, English phrase kinds and hidden words', () => {
  const tomar = { word: 'tomar el pelo', lang_code: 'es', pos: 'phrase', pos_title: 'Locución verbal', senses: [{ glosses: ['Bromear haciendo creer algo ficticio a una persona'], tags: ['colloquial'] }] };
  const refran = { word: 'más vale tarde que nunca', lang_code: 'es', pos: 'proverb', pos_title: 'Refrán', senses: [{ glosses: ['Es mejor hacer algo tarde que no hacerlo en absoluto'] }] };
  const finde = { word: 'fin de semana', lang_code: 'es', pos: 'phrase', pos_title: 'Locución sustantiva', senses: [{ glosses: ['sábado y domingo'] }] };
  assert.equal(phraseKind(tomar, 'es'), 'idiom');
  assert.equal(phraseKind(refran, 'es'), 'proverb');
  assert.equal(phraseKind(finde, 'es'), null);
  const lapin = { word: 'poser un lapin', lang_code: 'fr', pos: 'verb', pos_title: 'Locution verbale', senses: [{ glosses: ['Ne pas venir à un rendez-vous'], tags: ['familiar', 'figuratively', 'idiomatic'] }] };
  const pomme = { word: 'pomme de terre', lang_code: 'fr', pos: 'noun', pos_title: 'Locution nominale', senses: [{ glosses: ['Tubercule'] }] };
  assert.equal(phraseKind(lapin, 'fr'), 'idiom');
  assert.equal(phraseKind(pomme, 'fr'), null);
  const kick = { word: 'kick the bucket', lang_code: 'en', pos: 'verb', senses: [{ glosses: ['To die.'], tags: ['colloquial', 'euphemistic', 'humorous', 'idiomatic'] }] };
  assert.equal(phraseKind(kick, 'en'), 'idiom');
  const freqEs = parseFrequency('el 1\nque 2\nmás 50\ntomar 300\npelo 900\nvale 400\ntarde 200\nnunca 150', 'es');
  // The leading verb isn't hidden: "tomar el ___".
  assert.equal(pickHidden('es', 'tomar el pelo', freqEs, 'idiom').token.text, 'pelo');
  const c = createCollector('es');
  [tomar, refran, finde].forEach(c.add);
  const idioms = pickPhrases(c, freqEs, { kind: 'idiom', max: 5 });
  assert.deepEqual(idioms[0].slice(0, 3), ['tomar el pelo', 'pelo', 'Tomar el ___']);
  const proverbs = pickPhrases(c, freqEs, { kind: 'proverb', max: 5 });
  assert.equal(proverbs.length, 1);
  assert.ok(!proverbs[0][3].toLowerCase().includes(proverbs[0][1])); // the meaning doesn't give it away
  const freqEn = parseFrequency('the 1\nkick 500\nbucket 3000', 'en');
  const e = createCollector('en');
  e.add(kick);
  assert.deepEqual(pickPhrases(e, freqEn, { kind: 'idiom', max: 5 })[0].slice(0, 3), ['kick the bucket', 'bucket', 'Kick the ___']);
});

test('masking a word and its forms in a definition', () => {
  assert.equal(maskWord('fr', 'Les écoles publiques', 'école'), 'Les ___ publiques');
  assert.equal(maskWord('de', 'Straßen der Stadt', 'Straße'), '___ der Stadt');
});

test('Wiktionary API check: accented words, language sections, errors', async () => {
  const { lookupWiktionary, directTitles } = await import('../lib/wiktionary.js');
  assert.deepEqual(directTitles('de', 'straße'), ['straße', 'Straße']);
  const pagesFor = {
    'école': '== {{langue|fr}} ==\n=== {{S|nom|fr}} ===\n# Établissement …',
    'ecole': null,
    'Ecole': null,
    'Straße': '== Straße ({{Sprache|Deutsch}}) ==',
    'home': '== {{langue|en}} ==',
  };
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.searchParams.get('list') === 'search') {
      const q = u.searchParams.get('srsearch');
      const hits = { 'école': ['école', 'école normale'], ecole: ['école', 'école normale'], 'straße': ['Straße'], strasse: ['Straße'], home: ['home'], xyzq: [] }[q] ?? [];
      return { ok: true, json: async () => ({ query: { search: hits.map((title) => ({ title })) } }) };
    }
    const titles = u.searchParams.get('titles').split('|');
    return {
      ok: true,
      json: async () => ({
        query: {
          pages: titles.map((t) =>
            pagesFor[t] ? { title: t, revisions: [{ slots: { main: { content: pagesFor[t] } } }] } : { title: t, missing: true },
          ),
        },
      }),
    };
  };
  assert.equal((await lookupWiktionary('fr', 'école', { fetchImpl: fakeFetch })).status, 'found');
  assert.equal((await lookupWiktionary('de', 'straße', { fetchImpl: fakeFetch })).status, 'found');
  // Accents are letters of their own: "ecole" (no accent) is not the word "école", "strasse" not "Straße".
  assert.equal((await lookupWiktionary('fr', 'ecole', { fetchImpl: fakeFetch })).status, 'not_found');
  assert.equal((await lookupWiktionary('de', 'strasse', { fetchImpl: fakeFetch })).status, 'not_found');
  // A page that only has an English section is not a French word.
  assert.equal((await lookupWiktionary('fr', 'home', { fetchImpl: fakeFetch })).status, 'not_found');
  assert.equal((await lookupWiktionary('it', 'xyzq', { fetchImpl: fakeFetch })).status, 'not_found');
  assert.ok(calls.some((c) => c.startsWith('https://fr.wiktionary.org/w/api.php')));
  const down = async () => ({ ok: false, status: 503 });
  assert.equal((await lookupWiktionary('es', 'casa', { fetchImpl: down })).status, 'unavailable');
  const broken = async () => { throw new Error('network'); };
  assert.equal((await lookupWiktionary('es', 'casa', { fetchImpl: broken })).status, 'unavailable');
});
