import test from 'node:test';
import assert from 'node:assert/strict';
import { appShare, inApp } from '../lib/app-bridge.js';

test('app bridge: only inside the Android app', () => {
  assert.equal(inApp({}), false);
  assert.equal(appShare('hi', {}), false);
  const calls = [];
  const win = { KelimeApp: { share: (t) => calls.push(t) } };
  assert.equal(inApp(win), true);
  assert.equal(appShare('Katıl! https://x.vercel.app/room/ABC', win), true);
  assert.deepEqual(calls, ['Katıl! https://x.vercel.app/room/ABC']);
  const broken = { KelimeApp: { share: () => { throw new Error('no'); } } };
  assert.equal(appShare('x', broken), false);
});
