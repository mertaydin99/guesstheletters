import { route, readJson } from '@/lib/api';
import { createSession } from '@/lib/auth';
import { googleAccount, verifyGoogleToken } from '@/lib/google-auth';

// "Google ile devam et" (website and Android app): { credential, username? } → logged in, or
// { needUsername, suggestion } when this Google account is new here (the player picks a name).
export const POST = route(
  async ({ req }) => {
    const body = await readJson(req);
    const google = await verifyGoogleToken(body.credential);
    const out = await googleAccount(google, body.username);
    if (out.needUsername) return { needUsername: true, suggestion: out.suggestion };
    await createSession(out.user);
    return { user: out.user, created: Boolean(out.created) };
  },
  { auth: false },
);
