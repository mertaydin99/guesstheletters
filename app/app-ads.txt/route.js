// /app-ads.txt for AdMob: the line(s) AdMob gives you, from ADMOB_APP_ADS_TXT in .env
// (several lines separated by "\n" or "|"). Without it the file is empty.

export const dynamic = 'force-dynamic';

export function GET() {
  const text = String(process.env.ADMOB_APP_ADS_TXT ?? '')
    .split(/\\n|\|/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
  return new Response(text ? `${text}\n` : '', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
