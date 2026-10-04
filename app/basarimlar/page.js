import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { getLang } from '@/lib/lang-server';
import { t, modeNameFor } from '@/lib/i18n';
import { achievementsPage } from '@/lib/achievements';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MODES,
  TIER_NUMERALS,
  TRACKS,
  achievementByCode,
  achievementGoal,
  achievementName,
  formatNumber,
  roleName,
  trackProgress,
} from '@/lib/achievements-catalog';
import Medal from '@/components/Medal';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'achievements')} · GuessLetters`, robots: { index: false } };
}

// Başarımlar: every mode's tracks (words, games, wins, points) with their tiers and the next goal.
export default async function AchievementsPage() {
  const [user, lang] = await Promise.all([getUser(), getLang()]);
  if (!user) {
    return (
      <main className="page narrow stack">
        <h1>{t(lang, 'achievements')}</h1>
        <div className="card">
          <p>{t(lang, 'achNeedLogin')}</p>
          <Link href="/?next=/basarimlar" className="button primary">
            {t(lang, 'login')}
          </Link>
        </div>
      </main>
    );
  }

  const { stats, unlocked: dates } = await achievementsPage(user.id);
  const unlocked = new Set(Object.keys(dates).filter((code) => achievementByCode(code)));
  const total = ACHIEVEMENTS.length;
  const done = unlocked.size;
  const perTier = TIER_NUMERALS.map((_, tier) => ACHIEVEMENTS.filter((a) => a.tier === tier && unlocked.has(a.code)).length);

  return (
    <main className="page narrow stack ach-page">
      <h1>{t(lang, 'achievements')}</h1>

      <section className="card ach-summary">
        <div className="ach-summary-top">
          <div className="ach-count">
            <strong>{formatNumber(lang, done)}</strong>
            <span>/ {formatNumber(lang, total)}</span>
          </div>
          <p className="muted">{t(lang, 'achIntro')}</p>
        </div>
        <div className="ach-bar" aria-hidden="true">
          <span style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <ul className="ach-tier-counts" aria-label={t(lang, 'achievements')}>
          {perTier.map((n, tier) => (
            <li key={tier} className={n ? '' : 'none'}>
              <Medal tier={tier} size={30} locked={!n} />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      </section>

      {ACHIEVEMENT_MODES.map((mode) => (
        <section key={mode} className="card ach-section" style={{ '--mode': mode === 'all' ? 'var(--navy)' : `var(--m-${mode})` }}>
          <h2>{mode === 'all' ? t(lang, 'achGeneral') : modeNameFor(lang, mode)}</h2>
          {TRACKS.filter((track) => track.mode === mode).map((track) => {
            const p = trackProgress(track, stats, unlocked);
            const best = [...p.tiers].reverse().find((x) => x.done);
            const bestA = best ? achievementByCode(best.code) : null;
            const nextA = p.next ? achievementByCode(p.next.code) : null;
            return (
              <div key={track.id} className="ach-track">
                <div className="ach-track-head">
                  <strong className={bestA ? '' : 'muted'}>{bestA ? achievementName(lang, bestA) : roleName(lang, track.role)}</strong>
                  <span className="ach-value">{formatNumber(lang, p.value)}</span>
                </div>
                <ol className="ach-tiers">
                  {p.tiers.map((x) => {
                    const a = achievementByCode(x.code);
                    const label = `${achievementName(lang, a)} — ${achievementGoal(lang, a)}`;
                    return (
                      <li key={x.code} title={label} aria-label={`${label}${x.done ? ' ✓' : ''}`}>
                        <Medal tier={x.tier} size={34} locked={!x.done} />
                      </li>
                    );
                  })}
                </ol>
                {nextA ? (
                  <div className="ach-next">
                    <div className="ach-bar small" aria-hidden="true">
                      <span style={{ width: `${p.ratio * 100}%` }} />
                    </div>
                    <span>
                      {t(lang, 'achNext', { name: achievementName(lang, nextA) })} · {achievementGoal(lang, nextA)} (
                      {formatNumber(lang, Math.min(p.value, nextA.n))}/{formatNumber(lang, nextA.n)})
                    </span>
                  </div>
                ) : (
                  <p className="ach-next done">{t(lang, 'achAllDone')}</p>
                )}
              </div>
            );
          })}
        </section>
      ))}
      <p className="muted small">{t(lang, 'achWinsNote')}</p>
    </main>
  );
}
