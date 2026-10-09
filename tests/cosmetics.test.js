import test from 'node:test';
import assert from 'node:assert/strict';
import { COSMETICS, COSMETIC_KINDS, DEFAULT_LOOK, PREMIUM_COUNT, allowedLook, lookAttributes, parseLook, serializeLook } from '../lib/cosmetics.js';

test('every cosmetic has a unique id and a name in 6 languages; the first of each kind is free', () => {
  for (const kind of COSMETIC_KINDS) {
    const ids = COSMETICS[kind].map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, kind);
    assert.ok(COSMETICS[kind][0].free, kind);
    for (const c of COSMETICS[kind]) {
      assert.match(c.id, /^[a-z]+$/);
      for (const l of ['tr', 'en', 'de', 'fr', 'es', 'it']) assert.ok(c.name[l], `${kind}.${c.id} ${l}`);
    }
  }
  assert.ok(PREMIUM_COUNT >= 25, `premium: ${PREMIUM_COUNT}`);
});

test('the cookie value round-trips and unknown parts fall back to the default', () => {
  const look = { tiles: 'wood', palette: 'ocean', anim: 'bounce', fx: 'confetti', sound: 'piano' };
  assert.deepEqual(parseLook(serializeLook(look)), look);
  assert.deepEqual(parseLook('hack.<script>.x'), DEFAULT_LOOK);
  assert.deepEqual(parseLook(undefined), DEFAULT_LOOK);
});

test('without the purchase premium choices go back to the default; free ones stay', () => {
  const look = { tiles: 'gold', palette: 'contrast', anim: 'spin', fx: 'none', sound: 'retro' };
  assert.deepEqual(allowedLook(look, false), { tiles: 'paper', palette: 'contrast', anim: 'flip', fx: 'none', sound: 'off' });
  assert.deepEqual(allowedLook(look, true), look);
  assert.deepEqual(lookAttributes(DEFAULT_LOOK), {});
  assert.deepEqual(lookAttributes({ ...DEFAULT_LOOK, tiles: 'neon' }), { 'data-tiles': 'neon' });
});
