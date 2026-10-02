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

test('appMatch: only in an app version that has it; passes the texts on', async () => {
  const { appMatch } = await import('../lib/app-bridge.js');
  assert.equal(appMatch({}), null);
  assert.equal(appMatch({ KelimeApp: { share() {} } }), null); // older app
  const calls = [];
  const win = {
    KelimeApp: {
      share() {},
      matchWaiting: (...a) => calls.push(['waiting', ...a]),
      matchFound: (...a) => calls.push(['found', ...a]),
    },
  };
  const m = appMatch(win);
  m.waiting(true, { title: 'T', text: 'X', stopTitle: 'S', stopText: 'Y', path: '/room/ABC123' });
  m.found({ title: 'F', text: 'G', path: '/room/ABC123' });
  m.waiting(false);
  assert.deepEqual(calls, [
    ['waiting', true, 'T', 'X', 'S', 'Y', '/room/ABC123'],
    ['found', 'F', 'G', '/room/ABC123'],
    ['waiting', false, '', '', '', '', ''],
  ]);
});
