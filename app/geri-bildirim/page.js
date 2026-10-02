import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import { FeedbackForm } from '@/components/Feedback';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'feedbackTitle')} · GuessLetters`, robots: { index: false } };
}

// General feedback: a bug, an idea, a word problem… (reviewed in /yonetim).
export default async function FeedbackPage() {
  const [user, lang] = await Promise.all([getUser(), getLang()]);
  return (
    <main className="page narrow stack">
      <h1>{t(lang, 'feedbackTitle')}</h1>
      <p className="muted">{t(lang, 'feedbackIntro')}</p>
      {user ? (
        <FeedbackForm />
      ) : (
        <div className="card">
          <p>{t(lang, 'feedbackLogin')}</p>
          <Link href="/?next=/geri-bildirim" className="button primary">
            {t(lang, 'login')}
          </Link>
        </div>
      )}
    </main>
  );
}
