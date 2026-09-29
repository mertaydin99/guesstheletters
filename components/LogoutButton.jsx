'use client';

import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';

/** "Çıkış / Log out". On phones only the icon is shown, so the top bar fits the screen. */
export default function LogoutButton() {
  const router = useRouter();
  const { t } = useLang();
  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/');
    router.refresh();
  }
  return (
    <button type="button" className="link-button logout" onClick={logout} aria-label={t('logout')} title={t('logout')}>
      <svg className="logout-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path
          d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 16l4-4-4-4M19 12H9"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="logout-label">{t('logout')}</span>
    </button>
  );
}
