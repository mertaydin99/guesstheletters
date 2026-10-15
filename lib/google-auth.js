import { query, isDuplicateError } from './db.js';
import { ApiError } from './errors.js';
import { isOffensiveUsername } from './profanity.js';
import { isBannedSignup } from './moderation.js';
import { USERNAME_RE, checkTokenInfo, suggestUsername } from './google-token.js';

export { USERNAME_RE, checkTokenInfo, suggestUsername };

// "Google ile devam et": the website (Google Identity Services) and the Android app (Credential
// Manager) both get an ID token from Google for the site's Web client ID (GOOGLE_CLIENT_ID in .env).
// The server checks it with Google, then logs in the account with that Google id, or the account
// with the same (Google-verified) email, or — after the player picks a username — makes a new one.
// Accounts made this way have no password (users.has_password = 0) until they set one.

export function googleClientId() {
  return String(process.env.GOOGLE_CLIENT_ID ?? '').trim();
}

/** Ask Google whether the ID token is real (tokeninfo checks the signature and expiry). */
export async function verifyGoogleToken(idToken) {
  const clientId = googleClientId();
  if (!clientId) throw new ApiError(503, 'Google ile giriş şu anda kullanılamıyor.');
  const token = String(idToken ?? '');
  if (token.length < 20 || token.length > 4096) throw new ApiError(400, 'Google girişi doğrulanamadı, tekrar deneyin.');
  let info = null;
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) info = await res.json();
  } catch {
    info = null;
  }
  const out = checkTokenInfo(info, clientId);
  if (!out) throw new ApiError(401, 'Google girişi doğrulanamadı, tekrar deneyin.');
  return out;
}

/**
 * The account for a checked Google token: { user } when it exists (linked by Google id or email),
 * { needUsername, suggestion } for a new player without a username yet, or a new account.
 */
export async function googleAccount({ sub, email, name }, wantedUsername) {
  let rows = await query('SELECT id, username, banned_at FROM users WHERE google_sub = ?', [sub]);
  if (!rows[0]) {
    rows = await query('SELECT id, username, banned_at, google_sub FROM users WHERE email = ?', [email]);
    if (rows[0] && !rows[0].google_sub) await query('UPDATE users SET google_sub = ? WHERE id = ?', [sub, rows[0].id]);
  }
  const found = rows[0];
  if (found) {
    if (found.banned_at) throw new ApiError(403, 'Bu hesap topluluk kurallarına aykırı davranış nedeniyle kapatıldı.');
    return { user: { id: found.id, username: found.username } };
  }

  const username = String(wantedUsername ?? '').trim();
  if (!username) {
    let suggestion = suggestUsername(name, email);
    const taken = await query('SELECT id FROM users WHERE username = ?', [suggestion]);
    if (taken.length) suggestion = `${suggestion.slice(0, 15)}${Math.floor(10000 + Math.random() * 89999)}`;
    return { needUsername: true, suggestion: USERNAME_RE.test(suggestion) && !isOffensiveUsername(suggestion) ? suggestion : '' };
  }
  if (!USERNAME_RE.test(username)) throw new ApiError(400, 'Kullanıcı adı 3-20 karakter olmalı (harf, rakam, _ . -).');
  if (isOffensiveUsername(username)) throw new ApiError(400, 'Bu kullanıcı adı kullanılamaz. Lütfen başka bir ad seçin.');
  if (await isBannedSignup(email, username)) throw new ApiError(403, 'Bu hesapla kayıt olunamaz.');
  const nameTaken = await query('SELECT id FROM users WHERE username = ?', [username]);
  if (nameTaken.length > 0) throw new ApiError(409, 'Bu kullanıcı adı alınmış, başka bir tane deneyin.');
  let res;
  try {
    res = await query(
      'INSERT INTO users (email, username, password_hash, has_password, google_sub, created_at) VALUES (?, ?, ?, 0, ?, ?)',
      [email, username, '', sub, new Date()],
    );
  } catch (err) {
    if (isDuplicateError(err)) throw new ApiError(409, 'Bu e-posta adresi veya kullanıcı adı zaten kayıtlı.');
    throw err;
  }
  return { user: { id: res.insertId, username }, created: true };
}
