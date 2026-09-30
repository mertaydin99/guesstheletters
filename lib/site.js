// The public address of the site (sitemap, robots.txt, link previews). Set SITE_URL in .env to
// override, e.g. for a test server.
export const SITE_URL = String(process.env.SITE_URL || 'https://guessletters.com').replace(/\/+$/, '');
