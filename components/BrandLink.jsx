'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BRAND_NAME, BRAND_WORDS } from '@/lib/brand';

/**
 * The logo "GUESS LETTERS", every letter a small card: always back to the start of the main
 * menu (also when you're already on it).
 */
export default function BrandLink({ label }) {
  const pathname = usePathname();
  function onClick() {
    // On the home page itself a link to "/" changes nothing, so tell the menu to go back to step 1.
    if (pathname === '/') window.dispatchEvent(new Event('kelime:home'));
    window.scrollTo(0, 0);
  }
  return (
    <Link href="/" className="brand" onClick={onClick} aria-label={`${BRAND_NAME} · ${label}`} title={label}>
      {BRAND_WORDS.map((word, w) => (
        <span key={w} className="brand-word" aria-hidden="true">
          {Array.from(word).map((ch, i) => (
            <span key={i} className="brand-card">
              {ch}
            </span>
          ))}
        </span>
      ))}
    </Link>
  );
}
