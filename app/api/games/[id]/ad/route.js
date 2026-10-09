import { route, readJson } from '@/lib/api';
import { claimAdReward, startAdReward } from '@/lib/ads';
import { getGameState } from '@/lib/game';
import { ApiError } from '@/lib/errors';

export const dynamic = 'force-dynamic';

// Rewarded ads (Android app): { action: 'start', kind: 'hint' | 'guess' | 'first' } → { token };
// { action: 'claim', token } → { pending } or { given, state }.
export const POST = route(async ({ req, user, params }) => {
  const body = await readJson(req);
  if (body.action === 'start') return startAdReward(params.id, user.id, String(body.kind ?? ''));
  if (body.action === 'claim') {
    const out = await claimAdReward(params.id, user.id, body.token);
    if (out.pending) return out;
    return { ...out, state: await getGameState(params.id, user.id) };
  }
  throw new ApiError(400, 'Geçersiz istek.');
});
