import { SITE_URL } from '@/lib/site';
import { SEO_PAGES } from '@/lib/seo-pages';

// /sitemap.xml for Google and other search engines: the public pages. Rooms, games, the account and
// admin pages are private (need a login or an invite) and stay out, see robots.js.
export default function sitemap() {
  const now = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/leaderboard`, lastModified: now, changeFrequency: 'hourly', priority: 0.8 },
    { url: `${SITE_URL}/kurallar`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/gizlilik`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    // one page per game mode and language (lib/seo-pages.js)
    ...SEO_PAGES.map((p) => ({ url: `${SITE_URL}/play/${p.slug}`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 })),
  ];
}
