import { verifySsv } from '@/lib/ads';

export const dynamic = 'force-dynamic';

// AdMob server-side verification: Google calls this (GET, signed query string) when a player has
// watched a rewarded ad to the end. Set it as the ad unit's callback URL in AdMob:
//   https://<your domain>/api/ads/ssv
export async function GET(req) {
  const url = new URL(req.url);
  try {
    const out = await verifySsv(url.search);
    return new Response(out.ok ? 'ok' : 'bad signature', { status: out.ok ? 200 : 400 });
  } catch (err) {
    console.error('Ad verification failed:', err.message);
    return new Response('error', { status: 500 });
  }
}
