import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { getAccount } from '@/lib/account';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import DeleteAccount from '@/components/DeleteAccount';
import ChangePassword from '@/components/ChangePassword';
import BlockedList from '@/components/BlockedList';
import ReminderSettings from '@/components/ReminderSettings';
import { RemoveAdsCard } from '@/components/AppAds';
import ThemeSwitch from '@/components/ThemeSwitch';
import Medal from '@/components/Medal';
import { achievementCount } from '@/lib/achievements';
import { ACHIEVEMENTS } from '@/lib/achievements-catalog';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'account')} · ${t(lang, 'heroTitle')}` };
}

// Account page, also usable as a public "delete your account" link:
// visitors who aren't logged in are asked to log in first, then can delete here.
export default async function AccountPage() {
  const [user, lang] = await Promise.all([getUser(), getLang()]);
  const account = user ? await getAccount(user.id) : null;
  const achieved = account ? await achievementCount(user.id).catch(() => 0) : 0;

  if (!account) {
    return (
      <main className="page narrow stack">
        <h1>{t(lang, 'account')}</h1>
        <div className="card">
          <p>{t(lang, 'deleteNeedLogin')}</p>
          <Link href="/?next=/hesap" className="button primary">
            {t(lang, 'login')}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page narrow stack">
      <h1>{t(lang, 'account')}</h1>
      <div className="card">
        <p>
          <strong>{t(lang, 'usernameLabel')}</strong> {account.username}
          <br />
          <strong>{t(lang, 'emailLabel')}</strong> {account.email}
        </p>
      </div>
      <Link href="/basarimlar" className="card ach-account-link">
        <Medal tier={3} size={40} />
        <span>
          <strong>{t(lang, 'achievements')}</strong>
          <span className="muted">{t(lang, 'achCount', { done: achieved, total: ACHIEVEMENTS.length })}</span>
        </span>
        <span aria-hidden="true">›</span>
      </Link>
      <Link href="/kozmetik" className="card ach-account-link looks">
        <span className="look-icon" aria-hidden="true">🎨</span>
        <span>
          <strong>{t(lang, 'looksTitle')}</strong>
          <span className="muted">{t(lang, 'lookAccountText')}</span>
        </span>
        <span aria-hidden="true">›</span>
      </Link>
      <RemoveAdsCard />
      <ThemeSwitch />
      <ChangePassword hasPassword={Boolean(account.has_password)} />
      <ReminderSettings />
      <BlockedList />
      <DeleteAccount hasPassword={Boolean(account.has_password)} />
    </main>
  );
}
