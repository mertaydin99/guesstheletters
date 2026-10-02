'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';

/** Admin: mark a feedback message as handled (Turkish only, like the rest of /yonetim). */
export default function FeedbackDone({ id }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function done() {
    setBusy(true);
    try {
      await api(`/api/admin/feedback/${id}`, { method: 'POST' });
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <div className="actions">
      <button type="button" onClick={done} disabled={busy}>
        Tamam (kapat)
      </button>
      {error && <span className="alert">{error}</span>}
    </div>
  );
}
