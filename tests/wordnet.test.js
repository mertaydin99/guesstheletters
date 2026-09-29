import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntries, parseSynsets, wordnetClue } from '../lib/wordnet.js';

const ENTRIES = `plane:
  a:
    sense:
    - id: plane%5:00:00:even:01
      synset: 00913184-s
  n:
    sense:
    - id: 'plane%1:06:01::'
      synset: 02694015-n
    - id: 'plane%1:25:00::'
      synset: 13883885-n
'New York':
  n:
    sense:
    - synset: 09000000-n
taco:
  n:
    sense:
    - synset: 10000001-n
    - synset: 10000002-n
gram:
  n:
    sense:
    - synset: 10000003-n
`;
const SYNSETS = `02694015-n:
  definition:
  - an aircraft that has a fixed wing and is powered by propellers or jets
  example:
  - the flight was delayed
13883885-n:
  definition:
  - a flat surface
00913184-s:
  definition:
  - having a surface without slope
10000001-n:
  definition:
  - (ethnic slur) offensive term for a person
10000002-n:
  definition:
  - a tortilla rolled cupped around a filling; often
    served hot
10000003-n:
  definition:
  - a metric unit of weight equal to one thousandth of a kilogram
`;

test('WordNet entries and definitions are read', () => {
  const entries = parseEntries(ENTRIES);
  assert.deepEqual(entries.get('plane'), { a: ['00913184-s'], n: ['02694015-n', '13883885-n'] });
  assert.ok(!entries.has('new york'));
  const syn = parseSynsets(SYNSETS);
  assert.equal(syn.get('10000002-n'), 'a tortilla rolled cupped around a filling; often served hot');
  assert.equal(syn.size, 6);
});

test('clue: main part of speech, first sense, word hidden, never offensive', () => {
  const entries = parseEntries(ENTRIES);
  const syn = parseSynsets(SYNSETS);
  assert.equal(wordnetClue('plane', entries.get('plane'), syn), '(noun) an aircraft that has a fixed wing and is powered by propellers or jets');
  assert.equal(wordnetClue('taco', entries.get('taco'), syn), '(noun) a tortilla rolled cupped around a filling; often served hot');
  assert.equal(wordnetClue('gram', entries.get('gram'), syn), '(noun) a metric unit of weight equal to one thousandth of a kilo___');
  assert.equal(wordnetClue('nothing', undefined, syn), null);
});
