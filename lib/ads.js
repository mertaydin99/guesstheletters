// Rewarded ads in the Android app: a free letter (Kelime anlamı, Deyim, Atasözü) or one more guess
// (Klasik, Karışık), in games played alone.
//
//   1. start: the page asks for a token (one ad = one token), naming the game and the reward
//   2. the app shows the ad, passing the token to Google as "custom data"
//   3. Google calls /api/ads/ssv (server-side verification): a signed message saying the ad was
//      watched to the end; verifySsv checks Google's signature and marks the token verified
//   4. claim: the page asks for the reward; it's given once, only for a verified token
//
// So a reward can't be taken without really watching an ad, even with no daily limit. While the
// callback isn't set up in AdMob (or for testing), ADS_REQUIRE_VERIFICATION=false in .env makes the
// server trust the app's "watched" (a token is still needed, used once, and at least 10 s old).

import { createPublicKey, randomBytes, verify } from 'node:crypto';
import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { adRewardPosition, applyAdReward } from './game.js';
import { bumpStat } from './stats.js';

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const KEYS_TTL_MS = 12 * 60 * 60 * 1000;
const MIN_AD_MS = 10 * 1000; // without verification: an ad can't be "watched" faster than this
const TOKEN_TTL_MS = 30 * 60 * 1000;

export const requireVerification = () => String(process.env.ADS_REQUIRE_VERIFICATION ?? 'true').toLowerCase() !== 'false';

/** 1. A token for one rewarded ad on the current word. */
export async function startAdReward(gameId, userId, kind, now = new Date()) {
  const position = await adRewardPosition(gameId, userId, kind);
  const token = randomBytes(16).toString('hex');
  await query('INSERT INTO ad_rewards (token, user_id, game_id, position, kind, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    token,
    userId,
    Number(gameId),
    position,
    kind,
    'pending',
    now,
  ]);
  return { token };
}

/**
 * 4. The ad was watched: give the reward once. { pending: true } while Google's confirmation hasn't
 * arrived yet (the page asks again a moment later); { given: false } if it no longer applies.
 */
export async function claimAdReward(gameId, userId, token, now = new Date()) {
  const t = String(token ?? '');
  if (!/^[0-9a-f]{32}$/.test(t)) throw new ApiError(400, 'Geçersiz istek.');
  return withTransaction(async (conn) => {
    const [[row]] = await conn.query('SELECT * FROM ad_rewards WHERE token = ? FOR UPDATE', [t]);
    if (!row || row.user_id !== userId || row.game_id !== Number(gameId)) throw new ApiError(404, 'Geçersiz istek.');
    if (row.status === 'used') return { given: false };
    if (now - new Date(row.created_at) > TOKEN_TTL_MS) return { given: false };
    if (row.status !== 'verified') {
      if (requireVerification()) return { pending: true };
      if (now - new Date(row.created_at) < MIN_AD_MS) return { pending: true };
    }
    await conn.query("UPDATE ad_rewards SET status = 'used' WHERE token = ?", [t]);
    const given = await applyAdReward(conn, row.game_id, row.position, row.kind);
    if (given) await bumpStat(row.kind === 'hint' ? 'ad_hint' : row.kind === 'first' ? 'ad_first' : 'ad_guess', 1, conn);
    return { given };
  });
}

// ── 3. Server-side verification (Google → /api/ads/ssv) ─────────────────────────────────────

let keyCache = { at: 0, keys: new Map() };

async function googleKeys(fetchImpl = globalThis.fetch) {
  if (Date.now() - keyCache.at < KEYS_TTL_MS && keyCache.keys.size) return keyCache.keys;
  const res = await fetchImpl(KEYS_URL);
  if (!res.ok) throw new Error(`verifier keys: HTTP ${res.status}`);
  const data = await res.json();
  const keys = new Map();
  for (const k of data?.keys ?? []) if (k.keyId && k.pem) keys.set(String(k.keyId), k.pem);
  keyCache = { at: Date.now(), keys };
  return keys;
}

/** For tests: use these keys ({ keyId: pem }) instead of downloading Google's. */
export function setVerifierKeys(map) {
  keyCache = { at: Date.now(), keys: new Map(Object.entries(map)) };
}

/**
 * Check the signed query string Google sends ("…&signature=…&key_id=…", always last). Returns the
 * parameters when Google's signature is valid, otherwise null.
 */
export async function checkSsvSignature(rawQuery, fetchImpl) {
  const q = String(rawQuery ?? '').replace(/^\?/, '');
  const at = q.indexOf('&signature=');
  if (at < 0) return null;
  const message = q.slice(0, at);
  const params = new URLSearchParams(q);
  const signature = params.get('signature');
  const keyId = params.get('key_id');
  if (!signature || !keyId) return null;
  let keys = await googleKeys(fetchImpl);
  if (!keys.has(keyId)) {
    keyCache.at = 0; // a new key: download again once
    keys = await googleKeys(fetchImpl);
  }
  const pem = keys.get(keyId);
  if (!pem) return null;
  const sig = Buffer.from(signature.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const ok = verify('sha256', Buffer.from(message, 'utf8'), createPublicKey(pem), sig);
  return ok ? Object.fromEntries(params) : null;
}

/** Google's callback: mark the ad's token verified (once per Google transaction). */
export async function verifySsv(rawQuery, fetchImpl, now = new Date()) {
  const p = await checkSsvSignature(rawQuery, fetchImpl);
  if (!p) return { ok: false };
  const token = String(p.custom_data ?? '');
  if (!/^[0-9a-f]{32}$/.test(token)) return { ok: true }; // e.g. AdMob's "verify URL" test call
  const res = await query(
    "UPDATE ad_rewards SET status = 'verified', verified_at = ?, transaction_id = ? WHERE token = ? AND status = 'pending'",
    [now, String(p.transaction_id ?? '').slice(0, 80) || null, token],
  ).catch((err) => {
    if (err?.code === 'ER_DUP_ENTRY') return { affectedRows: 0 }; // the same transaction twice
    throw err;
  });
  return { ok: true, marked: (res.affectedRows ?? 0) > 0 };
}
