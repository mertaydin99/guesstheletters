import Leaderboard from '@/components/Leaderboard';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import { LANGUAGES } from '@/lib/lang';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'leaderboard')} · ${t(lang, 'heroTitle')}` };
}

export default async function LeaderboardPage({ searchParams }) {
  const sp = await searchParams;
  const initialLang = LANGUAGES.includes(sp?.lang) ? sp.lang : null;
  return (
    <main className="page narrow">
      <Leaderboard
        initialMode={['meaning', 'idiom', 'proverb', 'opponent', 'liar', 'letters', 'grid', 'tornado', 'wordcalc'].includes(sp?.mode) ? sp.mode : 'classic'}
        initialLang={initialLang}
      />
    </main>
  );
}
