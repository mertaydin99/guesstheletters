import test from 'node:test';
import assert from 'node:assert/strict';
import { lettersEndsAt } from '../lib/letters-rules.js';

test('a Word builder round ends 3 minutes after its start, or when its room closes first', () => {
  const start = new Date('2026-09-26T10:00:00Z');
  assert.equal(lettersEndsAt({ started_at: start }).toISOString(), '2026-09-26T10:03:00.000Z');
  assert.equal(
    lettersEndsAt({ started_at: start, room_ends_at: new Date('2026-09-26T10:01:30Z') }).toISOString(),
    '2026-09-26T10:01:30.000Z',
  );
});
