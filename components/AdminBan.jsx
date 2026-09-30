'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';

/**
 * /yonetim: find a player by username, then ban them (account and data deleted, email and name
 * can't sign up again) or cancel. Turkish only: the moderation page is for the site owner.
 */
export default function AdminBan() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [player, setPlayer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);

  async function find(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    setDone(null);
    setPlayer(null);
    try {
      const data = await api(`/api/admin/users?username=${encodeURIComponent(name.trim())}`);
      setPlayer(data.player);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function ban() {
    setBusy(true);
    setError(null);
    try {
      const data = await api('/api/admin/users/ban', { method: 'POST', body: { username: player.username } });
      setDone(`${data.username} yasaklandı ve hesabı silindi.`);
      setPlayer(null);
      setName('');
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setPlayer(null);
    setError(null);
  }

  const date = (d) => new Date(d).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });

  return (
    <section className="card stack admin-ban">
      <h2>Oyuncu yasakla</h2>
      <p className="muted small">
        Kullanıcı adını tam olarak yazın. Yasaklanan oyuncunun hesabı ve bütün verileri silinir; aynı e-posta ve
        kullanıcı adıyla tekrar kayıt olamaz.
      </p>
      <form className="admin-ban-form" onSubmit={find}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Kullanıcı adı"
          aria-label="Kullanıcı adı"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={40}
        />
        <button type="submit" className="primary" disabled={busy || !name.trim()}>
          Bul
        </button>
      </form>

      {player && (
        <div className="admin-player" role="group" aria-label="Bulunan oyuncu">
          <p className="admin-player-name">
            <strong>{player.username}</strong>
            {player.isAdmin && <span className="pill">yönetici</span>}
            {player.banned && <span className="pill">kapatılmış</span>}
          </p>
          <dl className="admin-facts">
            <dt>E-posta</dt>
            <dd>{player.email}</dd>
            <dt>Kayıt</dt>
            <dd>{date(player.createdAt)}</dd>
            <dt>Oyun</dt>
            <dd>{player.games}</dd>
            <dt>Sohbet mesajı</dt>
            <dd>{player.messages}</dd>
            <dt>Hakkındaki bildirim</dt>
            <dd>{player.reports}</dd>
          </dl>
          {player.isAdmin ? (
            <p className="muted small">Yönetici hesapları buradan silinemez.</p>
          ) : (
            <p className="alert small">Bu işlem geri alınamaz.</p>
          )}
          <div className="actions">
            <button type="button" onClick={cancel} disabled={busy}>
              İptal
            </button>
            {!player.isAdmin && (
              <button type="button" className="danger-button" onClick={ban} disabled={busy} style={{ width: 'auto' }}>
                Yasakla ve sil
              </button>
            )}
          </div>
        </div>
      )}
      {error && <p className="alert">{error}</p>}
      {done && <p className="notice">{done}</p>}
    </section>
  );
}
