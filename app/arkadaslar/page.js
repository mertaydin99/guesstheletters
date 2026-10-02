import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import FriendsPanel from '@/components/FriendsPanel';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'friends')} · GuessLetters`, robots: { index: false } };
}

// Friends: add by username, answer requests, see who's online, invite to a game.
export default async function FriendsPage() {
  const [user, lang] = await Promise.all([getUser(), getLang()]);
  if (!user) {
    return (
      <main className="page narrow stack">
        <h1>{t(lang, 'friends')}</h1>
        <div className="card">
          <p>{t(lang, 'friendsLogin')}</p>
          <Link href="/?next=/arkadaslar" className="button primary">
            {t(lang, 'login')}
          </Link>
        </div>
      </main>
    );
  }
  return (
    <main className="page narrow stack">
      <h1>{t(lang, 'friends')}</h1>
      <FriendsPanel />
    </main>
  );
}
