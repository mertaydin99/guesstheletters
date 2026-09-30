'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';

/** Admin buttons for one report (Turkish only: the moderation page is for the site owner). */
export default function ReportActions({ id, hasMessage }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirmBan, setConfirmBan] = useState(false);

  async function act(action) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/reports/${id}`, { method: 'POST', body: { action } });
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="actions">
      <button type="button" onClick={() => act('dismiss')} disabled={busy}>
        Sorun yok (kapat)
      </button>
      {hasMessage && (
        <button type="button" onClick={() => act('delete_message')} disabled={busy}>
          Mesajı sil
        </button>
      )}
      {confirmBan ? (
        <button type="button" className="danger-button" onClick={() => act('ban')} disabled={busy} style={{ width: 'auto' }}>
          Emin misin? Hesabı kapat ve sil
        </button>
      ) : (
        <button type="button" className="danger-outline" onClick={() => setConfirmBan(true)} disabled={busy}>
          Hesabı kapat ve sil…
        </button>
      )}
      {error && <p className="alert">{error}</p>}
    </div>
  );
}
