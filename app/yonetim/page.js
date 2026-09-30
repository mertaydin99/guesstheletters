import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { isAdmin, openReports } from '@/lib/moderation';
import ReportActions from '@/components/ReportActions';
import AdminBan from '@/components/AdminBan';

export const metadata = { title: 'Yönetim · Bildirimler', robots: { index: false } };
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
  const reports = await openReports();
  return (
    <main className="page stack">
      <h1>Yönetim</h1>
      <AdminBan />
      <h2>Bildirimler ({reports.length})</h2>
      {reports.length === 0 && <p className="muted">Açık bildirim yok.</p>}
      {reports.map((r) => (
        <div key={r.id} className="card admin-report">
          <p>
            <strong>{r.reported_name}</strong> · {REASONS[r.reason] ?? r.reason} · bildiren: {r.reporter ?? '(silinmiş)'} ·{' '}
            {new Date(r.created_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}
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
