'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * The logo, every letter a small card ("KELİME", "WORT" …): always back to the start of the main
 * menu (also when you're already on it).
 */
export default function BrandLink({ children, label }) {
  const pathname = usePathname();
  function onClick() {
    // On the home page itself a link to "/" changes nothing, so tell the menu to go back to step 1.
    if (pathname === '/') window.dispatchEvent(new Event('kelime:home'));
    window.scrollTo(0, 0);
  }
  return (
    <Link href="/" className={`brand ${Array.from(String(children)).length > 5 ? 'long' : ''}`} onClick={onClick} aria-label={label} title={label}>
      {Array.from(String(children)).map((ch, i) => (
        <span key={i} className="brand-card" aria-hidden="true">
          {ch}
        </span>
      ))}
    </Link>
  );
}
