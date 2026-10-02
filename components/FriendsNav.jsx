'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from './LangProvider';

/**
 * "Arkadaşlar" in the top bar: an icon on phones, icon + word on wider screens, with a red badge
 * for friend requests waiting for an answer (the count comes from InviteWatcher's check-ins).
 */
export default function FriendsNav() {
  const { t } = useLang();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const on = (e) => setPending(Number(e.detail?.pending ?? 0));
    window.addEventListener('kelime:friends', on);
    return () => window.removeEventListener('kelime:friends', on);
  }, []);

  const label = pending > 0 ? `${t('friends')} (${pending})` : t('friends');
  return (
    <Link href="/arkadaslar" className="fr-link" aria-label={label} title={label}>
      <span className="fr-icon-wrap">
        <svg className="fr-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
          />
        </svg>
        {pending > 0 && <span className="fr-badge">{pending > 9 ? '9+' : pending}</span>}
      </span>
      <span className="fr-label">{t('friends')}</span>
    </Link>
  );
}
