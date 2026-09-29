import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { isBanned } from './moderation.js';

const COOKIE = 'kelime_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters.');
  return new TextEncoder().encode(s);
}

/** Log the user in by setting a signed, httpOnly session cookie. */
export async function createSession(user) {
  const token = await new SignJWT({ uid: user.id, name: user.username })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());

  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    // HTTPS-only in production; COOKIE_SECURE=false for testing a production build over plain http.
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE !== 'false' : process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE);
}

/** The logged-in user ({ id, username }) or null. */
export async function getUser() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (typeof payload.uid !== 'number') return null;
    // A banned player (reports, see moderation.js) is logged out everywhere.
    if (await isBanned(payload.uid)) return null;
    return { id: payload.uid, username: String(payload.name ?? '') };
  } catch {
    return null;
  }
}
