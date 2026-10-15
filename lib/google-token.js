// "Google ile devam et": the checks that need no database (tested in Node). See lib/google-auth.js.

export const USERNAME_RE = /^[\p{L}\p{N}_.-]{3,20}$/u;
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

/** Checks Google's answer about an ID token (pure; tested). Returns { sub, email, name } or null. */
export function checkTokenInfo(info, clientId, nowSec = Math.floor(Date.now() / 1000)) {
  if (!info || !clientId) return null;
  if (info.aud !== clientId) return null;
  if (!ISSUERS.has(info.iss)) return null;
  if (!(Number(info.exp) > nowSec)) return null;
  if (!(info.email_verified === true || info.email_verified === 'true')) return null;
  const email = String(info.email ?? '').trim().toLowerCase();
  const sub = String(info.sub ?? '');
  if (!email || !/^\d{1,64}$/.test(sub)) return null;
  return { sub, email, name: String(info.given_name || info.name || '').trim() };
}

/** A username suggestion from the Google name or the email (letters and digits only). */
export function suggestUsername(name, email) {
  const base = (String(name || '').split(/\s+/)[0] || String(email || '').split('@')[0] || '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}_.-]/gu, '')
    .slice(0, 16);
  return base.length >= 3 ? base : `${base}oyuncu`.slice(0, 16);
}
