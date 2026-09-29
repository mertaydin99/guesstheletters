import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import LogoutButton from '@/components/LogoutButton';
import ServiceWorker from '@/components/ServiceWorker';
import BrandLink from '@/components/BrandLink';
import OnlineCount from '@/components/OnlineCount';
import { LangProvider, LanguageSwitch } from '@/components/LangProvider';
import './globals.css';

export const metadata = {
  title: 'Kelime Oyunu',
  description: 'Kelime oyunu · Word game · Wortspiel · Jeu de mots · Juego de palabras · Gioco di parole',
  applicationName: 'Kelime Oyunu',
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
          <header className="topbar">
            <BrandLink label={t(lang, 'home')}>{t(lang, 'brand')}</BrandLink>
            <OnlineCount />
            <nav>
              <LanguageSwitch />
              <Link href="/leaderboard">{t(lang, 'leaderboardNav')}</Link>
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
