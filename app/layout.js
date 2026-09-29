import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import LogoutButton from '@/components/LogoutButton';
import ServiceWorker from '@/components/ServiceWorker';
import BrandLink from '@/components/BrandLink';
import AppBack from '@/components/AppBack';
import OnlineCount from '@/components/OnlineCount';
import { LangProvider, LanguageSwitch } from '@/components/LangProvider';
import './globals.css';

export const metadata = {
  title: 'GuessLetters',
  description: 'GuessLetters · Kelime oyunu · Word game · Wortspiel · Jeu de mots · Juego de palabras · Gioco di parole',
  applicationName: 'GuessLetters',
  appleWebApp: { capable: true, title: 'Kelime', statusBarStyle: 'black-translucent' },
  icons: { apple: '/icons/apple-touch-icon.png' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3ead8' },
    { media: '(prefers-color-scheme: dark)', color: '#1e1a16' },
  ],
};

export default async function RootLayout({ children }) {
  const [user, lang] = await Promise.all([getUser(), getLang()]);
  return (
    <html lang={lang}>
      <body>
        <LangProvider lang={lang}>
          <AppBack />
          <header className="topbar">
            <BrandLink label={t(lang, 'home')} />
            <OnlineCount />
            <nav>
              <LanguageSwitch />
              <Link href="/leaderboard" className="lb-link" aria-label={t(lang, 'leaderboardNav')} title={t(lang, 'leaderboardNav')}>
                <svg className="lb-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"
                  />
                </svg>
                <span className="lb-label">{t(lang, 'leaderboardNav')}</span>
              </Link>
              {user && (
                <>
                  <Link href="/hesap" className="who">
                    {user.username}
                  </Link>
                  <LogoutButton />
                </>
              )}
            </nav>
          </header>
          {children}
          <footer className="footer">
            <Link href="/gizlilik">{t(lang, 'privacy')}</Link>
            <span>·</span>
            <Link href="/kurallar">{t(lang, 'rulesLink')}</Link>
            <span>·</span>
            <Link href="/hesap">{t(lang, 'account')}</Link>
          </footer>
        </LangProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
