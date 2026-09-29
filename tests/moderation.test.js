import test from 'node:test';
import assert from 'node:assert/strict';
import { REPORT_REASONS, cleanNote, NOTE_MAX } from '../lib/moderation-rules.js';
import { allStrings } from '../lib/i18n.js';

test('report reasons and notes', () => {
  assert.deepEqual(REPORT_REASONS, ['offensive', 'harassment', 'spam', 'username', 'cheating', 'other']);
  for (const r of REPORT_REASONS) assert.ok(allStrings()[`reason_${r}`], `text for reason ${r}`);
  assert.equal(cleanNote('  kaba \n  konuştu  '), 'kaba konuştu');
  assert.equal(cleanNote(''), null);
  assert.equal(cleanNote(null), null);
  assert.equal(cleanNote('x'.repeat(500)).length, NOTE_MAX);
});
