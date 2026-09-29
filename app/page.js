import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import AuthForm from '@/components/AuthForm';
import Menu from '@/components/Menu';
import { LanguageSwitch } from '@/components/LangProvider';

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
        <AuthForm next={next} />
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
