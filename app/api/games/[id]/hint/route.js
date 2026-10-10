import { route } from '@/lib/api';
import { buyHelp, revealLetter } from '@/lib/game';

// "Harf al": reveal one letter of the current word (Kelime anlamı, Deyim, Atasözü).
// { kind: 'first' | 'guess' }: Klasik's first letter or one more guess without an ad (Android app,
// "Reklamları kaldır" bought), for points like the ad versions.
export const POST = route(async ({ req, user, params }) => {
  let kind = null;
  try {
    kind = (await req.json())?.kind ?? null;
  } catch {
    // no body: "Harf al"
  }
  if (kind === 'first' || kind === 'guess') return buyHelp(params.id, user.id, kind);
  return revealLetter(params.id, user.id);
});
