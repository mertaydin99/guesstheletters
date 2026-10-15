import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import AuthForm from '@/components/AuthForm';
import Menu from '@/components/Menu';
import { LanguageSwitch } from '@/components/LangProvider';
import Link from 'next/link';
import { SEO_MODES, seoSlug } from '@/lib/seo-pages';
import { modeNameFor } from '@/lib/i18n';
import { googleClientId } from '@/lib/google-auth';

function safeNext(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const next = safeNext(sp?.next);
  const [user, lang] = await Promise.all([getUser(), getLang()]);

  if (!user) {
    return (
      <main className="page narrow">
        <section className="hero">
          <LanguageSwitch big />
          <h1>{t(lang, 'heroTitle')}</h1>
          <p>{t(lang, 'heroText')}</p>
          <p className="muted">{t(lang, 'heroLogin')}</p>
        </section>
        <AuthForm next={next} googleClientId={googleClientId()} />
        {/* The game modes, each with its own page (lib/seo-pages.js) */}
        <nav className="seo-home card" aria-label={t(lang, 'seoModesTitle')}>
          <h2>{t(lang, 'seoModesTitle')}</h2>
          <ul className="seo-links">
            {SEO_MODES.map((m) => (
              <li key={m}>
                <Link href={`/play/${seoSlug(lang, m)}`}>{m === 'classic' ? t(lang, 'seoClassic') : modeNameFor(lang, m)}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    );
  }

  if (next !== '/') redirect(next);

  return (
    <main className="page narrow">
      <Menu username={user.username} />
    </main>
  );
}
