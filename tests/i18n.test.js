import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('German, French, Spanish and Italian translations are complete', () => {
  const out = execFileSync('node', ['scripts/check-i18n.mjs'], { encoding: 'utf8' });
  for (const l of ['de', 'fr', 'es', 'it']) assert.match(out, new RegExp(`^${l}: OK`, 'm'));
});
