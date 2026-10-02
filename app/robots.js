import { SITE_URL } from '@/lib/site';

// /robots.txt: search engines may read the public pages; private and API pages are left out.
export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/yonetim', '/hesap', '/room/', '/game/', '/arkadaslar', '/geri-bildirim'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
