import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { isAdmin, openReports } from '@/lib/moderation';
import ReportActions from '@/components/ReportActions';
import AdminBan from '@/components/AdminBan';
import FeedbackDone from '@/components/FeedbackDone';
import { adminStats } from '@/lib/stats';
import { openFeedback } from '@/lib/feedback';
import { modeNameFor } from '@/lib/i18n';
import { LANGUAGE_NAMES } from '@/lib/lang';

export const metadata = { title: 'Yönetim', robots: { index: false } };

const FEEDBACK_KINDS = {
  wrong_word: 'Kelime hatalı / kelime değil',
  wrong_meaning: 'Anlam hatalı',
  offensive: 'Uygunsuz kelime',
  bug: 'Hata / sorun',
  idea: 'Öneri',
  word: 'Kelime ile ilgili',
  other: 'Diğer',
};
const fmt = (n) => Number(n).toLocaleString('tr-TR');
const when = (d) => new Date(d).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' });
export const dynamic = 'force-dynamic';

const REASONS = {
  offensive: 'Küfür / hakaret',
  harassment: 'Taciz / zorbalık',
  spam: 'Spam / reklam',
  username: 'Uygunsuz kullanıcı adı',
  cheating: 'Hile / oyunu bozma',
  other: 'Diğer',
};

// Moderation for admins (usernames in ADMIN_USERNAMES in the server's .env): open reports, newest first.
export default async function AdminPage() {
  const user = await getUser();
  if (!user) redirect('/?next=/yonetim');
  if (!isAdmin(user)) redirect('/');
  const [reports, stats, feedback] = await Promise.all([openReports(), adminStats(), openFeedback()]);
  const tot = stats.totals;
  return (
    <main className="page wide stack admin">
      <h1>Yönetim</h1>

      <h2>İstatistikler</h2>
      <div className="admin-tiles">
        <div className="card"><strong>{fmt(tot.online)}</strong><span>şu an çevrimiçi</span></div>
        <div className="card"><strong>{fmt(tot.users)}</strong><span>oyuncu (toplam)</span></div>
        <div className="card"><strong>{fmt(tot.games)}</strong><span>bitmiş oyun (toplam)</span></div>
        <div className="card"><strong>{fmt(tot.friendships)}</strong><span>arkadaşlık</span></div>
        <div className="card"><strong>{fmt(tot.reports)}</strong><span>açık bildirim</span></div>
        <div className="card"><strong>{fmt(tot.feedback)}</strong><span>açık geri bildirim</span></div>
      </div>
      <div className="card table-scroll">
        <table className="admin-table">
          <thead><tr><th>Son</th><th>Oyun</th><th>Oynayan</th><th>Yeni üye</th></tr></thead>
          <tbody>
            {stats.periods.map((p) => (
              <tr key={p.label}><td>{p.label}</td><td>{fmt(p.games)}</td><td>{fmt(p.players)}</td><td>{fmt(p.signups)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card table-scroll">
        <h3>Son 14 gün</h3>
        <table className="admin-table">
          <thead>
            <tr><th>Gün</th><th>Oyun</th><th>Oynayan</th><th>Yeni üye</th><th>Oyuncu bul</th><th>…botlu</th><th>Bot</th><th>Rövanş</th><th>Davet</th></tr>
          </thead>
          <tbody>
            {stats.days.map((d) => (
              <tr key={d.day}>
                <td>{d.day.slice(5)}</td><td>{fmt(d.games)}</td><td>{fmt(d.players)}</td><td>{fmt(d.signups)}</td>
                <td>{fmt(d.matches)}</td><td>{fmt(d.matchesWithBots)}</td><td>{fmt(d.bots)}</td><td>{fmt(d.rematches)}</td><td>{fmt(d.invites)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">Oyun/oynayan: bitmiş oyunlar (botlar hariç). Oyuncu bul: başlayan eşleşmeler; …botlu: en az bir bot katılan. Bot: oluşturulan bot hesabı. Sayaçlar bu sürümden itibaren tutulur.</p>
      </div>
      <div className="admin-two">
        <div className="card table-scroll">
          <h3>Modlar (son 7 gün)</h3>
          <table className="admin-table">
            <thead><tr><th>Mod</th><th>Oyun</th><th>Oynayan</th></tr></thead>
            <tbody>
              {stats.modes.map((m) => (
                <tr key={m.mode}><td>{modeNameFor('tr', m.mode)}</td><td>{fmt(m.games)}</td><td>{fmt(m.players)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card table-scroll">
          <h3>Diller (son 7 gün)</h3>
          <table className="admin-table">
            <thead><tr><th>Dil</th><th>Oyun</th><th>Oynayan</th></tr></thead>
            <tbody>
              {stats.langs.map((l) => (
                <tr key={l.lang}><td>{LANGUAGE_NAMES[l.lang] ?? l.lang}</td><td>{fmt(l.games)}</td><td>{fmt(l.players)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <h2>Geri bildirimler ({feedback.length})</h2>
      {feedback.length === 0 && <p className="muted">Açık geri bildirim yok.</p>}
      {feedback.map((f) => (
        <div key={f.id} className="card admin-report">
          <p>
            <strong>{FEEDBACK_KINDS[f.kind] ?? f.kind}</strong>
            {f.word && <> · kelime: <strong>{f.word}</strong></>}
            {f.mode && <> · {modeNameFor('tr', f.mode)}</>}
            {f.lang && <> · {LANGUAGE_NAMES[f.lang] ?? f.lang}</>} · {f.username ?? '(silinmiş)'} · {when(f.created_at)}
          </p>
          {f.clue && <blockquote className="reported-message"><em>{f.clue}</em></blockquote>}
          {f.message && <p>{f.message}</p>}
          <FeedbackDone id={f.id} />
        </div>
      ))}

      <AdminBan />
      <h2>Bildirimler ({reports.length})</h2>
      {reports.length === 0 && <p className="muted">Açık bildirim yok.</p>}
      {reports.map((r) => (
        <div key={r.id} className="card admin-report">
          <p>
            <strong>{r.reported_name}</strong> · {REASONS[r.reason] ?? r.reason} · bildiren: {r.reporter ?? '(silinmiş)'} ·{' '}
            {when(r.created_at)}
            {Number(r.total_reports) > 1 && <> · bu oyuncu hakkında toplam {r.total_reports} bildirim</>}
            {r.banned_at && <> · <strong>kapatılmış hesap</strong></>}
          </p>
          {r.message_body && (
            <blockquote className="reported-message">
              <em>{r.message_body}</em>
            </blockquote>
          )}
          {r.note && <p className="muted small">Not: {r.note}</p>}
          <ReportActions id={r.id} hasMessage={Boolean(r.message_id)} />
        </div>
      ))}
    </main>
  );
}
