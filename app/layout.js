import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { getLang, getLook, getTheme } from '@/lib/lang-server';
import { lookAttributes } from '@/lib/cosmetics';
import { t } from '@/lib/i18n';
import LogoutButton from '@/components/LogoutButton';
import ServiceWorker from '@/components/ServiceWorker';
import BrandLink from '@/components/BrandLink';
import AppBack, { BackButton } from '@/components/AppBack';
import OnlineCount from '@/components/OnlineCount';
import InviteWatcher from '@/components/InviteWatcher';
import FriendsNav from '@/components/FriendsNav';
import AppAds from '@/components/AppAds';
import AchievementWatcher from '@/components/Achievements';
import { LookSync } from '@/components/Cosmetics';
import { GetAppPrompt, RatePrompt } from '@/components/AppPrompts';
import { LangProvider, LanguageSwitch } from '@/components/LangProvider';
import { ThemeSync, ThemeToggle } from '@/components/ThemeSwitch';
import { SITE_URL } from '@/lib/site';
import './globals.css';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'GuessLetters',
  description:
    'GuessLetters: free word game in 6 languages. Guess the word, word meaning, idioms, proverbs, word builder, find the liar and multiplayer. Kelime oyunu · Wortspiel · Jeu de mots · Juego de palabras · Gioco di parole',
  openGraph: {
    type: 'website',
    siteName: 'GuessLetters',
    title: 'GuessLetters',
    description: 'Free word game in 6 languages: guess the word, meanings, idioms, proverbs and multiplayer modes.',
    url: '/',
    images: [{ url: '/icons/icon-512.png', width: 512, height: 512 }],
  },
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
  const [user, lang, theme, look] = await Promise.all([getUser(), getLang(), getTheme(), getLook()]);
  return (
    // data-theme: the player's chosen look (lib/theme.js); without it the device's setting decides
    // data-tiles, data-palette …: Kozmetikler (lib/cosmetics.js)
    <html lang={lang} data-theme={theme === 'auto' ? undefined : theme} data-theme-mode={theme} {...lookAttributes(look)}>
      <body>
        <LangProvider lang={lang}>
          <AppBack />
          <header className="topbar">
            <BrandLink label={t(lang, 'home')} />
            <OnlineCount />
            <nav>
              <LanguageSwitch />
              {user && <FriendsNav />}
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
          <BackButton label={t(lang, 'backButton')} />
          {children}
          <footer className="footer">
            <Link href="/gizlilik">{t(lang, 'privacy')}</Link>
            <span>·</span>
            <Link href="/kurallar">{t(lang, 'rulesLink')}</Link>
            <span>·</span>
            <Link href="/hesap">{t(lang, 'account')}</Link>
            {user && (
              <>
                <span>·</span>
                <Link href="/arkadaslar">{t(lang, 'friends')}</Link>
                <span>·</span>
                <Link href="/basarimlar">{t(lang, 'achievements')}</Link>
                <span>·</span>
                <Link href="/geri-bildirim">{t(lang, 'feedbackLink')}</Link>
              </>
            )}
            <span>·</span>
            <ThemeToggle />
          </footer>
          <ThemeSync initial={theme} />
          <LookSync />
          {user && <InviteWatcher />}
          {user && <AppAds />}
          {user && <AchievementWatcher />}
          {user && <RatePrompt />}
          <GetAppPrompt />
        </LangProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
