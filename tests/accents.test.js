import test from 'node:test';
import assert from 'node:assert/strict';
import { displayFor, isLettersFor, keyToLetter, keyboardRows, normalizeFor, upperLettersFor } from '../lib/lang.js';
import { evaluateGuess } from '../lib/turkish.js';

test('accented letters are letters of their own', () => {
  assert.equal(normalizeFor('fr', 'École'), 'école');
  assert.equal(displayFor('fr', 'école'), 'ÉCOLE');
  assert.equal(normalizeFor('fr', 'cœur'), 'coeur');
  assert.equal(normalizeFor('de', 'STRAẞE'), 'straße');
  assert.equal(displayFor('de', 'straße'), 'STRAẞE'); // one card per letter, not STRASSE
  assert.equal(normalizeFor('es', 'Niño'), 'niño');
  assert.equal(normalizeFor('it', 'Città'), 'città');
  assert.equal(normalizeFor('en', 'Café'), 'cafe'); // English has no accented letters
  assert.ok(isLettersFor('it', 'perché'));
  assert.ok(!isLettersFor('it', 'pérché'.replace('é', 'í'))); // í is not an Italian game letter
  assert.ok(!isLettersFor('fr', 'straße'));
});

test('typing accented keys', () => {
  assert.equal(keyToLetter('fr', 'é'), 'É');
  assert.equal(keyToLetter('fr', 'e'), 'E');
  assert.equal(keyToLetter('de', 'ß'), 'ẞ');
  assert.equal(keyToLetter('es', 'ñ'), 'Ñ');
  assert.equal(keyToLetter('es', 'á'), 'Á');
  assert.equal(keyToLetter('it', 'ò'), 'Ò');
  assert.equal(keyToLetter('it', 'ñ'), '');
  assert.equal(keyToLetter('en', 'é'), '');
});

test('every keyboard has exactly its alphabet', () => {
  for (const lang of ['tr', 'en', 'de', 'fr', 'es', 'it']) {
    const keys = keyboardRows(lang).flat().filter((k) => k !== 'ENTER' && k !== 'BACK');
    assert.equal(new Set(keys).size, keys.length, `${lang}: no key twice`);
    assert.deepEqual(new Set(keys), new Set(upperLettersFor(lang)), `${lang}: keys = alphabet`);
  }
});

test('É is not E when scoring', () => {
  // Secret "été", guess "ete": only the T matches; E is not É (neither green nor yellow).
  assert.equal(evaluateGuess(normalizeFor('fr', 'ete'), 'été'), 'bgb');
  assert.equal(evaluateGuess(normalizeFor('fr', 'ÉTÉ'), 'été'), 'ggg');
  // German: STRASSE (7 letters) is a different word from STRAẞE (6).
  assert.equal(Array.from(normalizeFor('de', 'STRASSE')).length, 7);
  assert.equal(Array.from(normalizeFor('de', 'STRAẞE')).length, 6);
});
