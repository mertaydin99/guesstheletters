'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';
import PasswordInput from './PasswordInput';

export default function DeleteAccount({ hasPassword = true }) {
  const router = useRouter();
  const { t } = useLang();
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api('/api/account/delete', { method: 'POST', body: { password } });
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p className="ok" role="status">
        {t('deleted')}
      </p>
    );
  }

  return (
    <form className="card danger" onSubmit={submit}>
      <h2>{t('deleteTitle')}</h2>
      <p className="muted">{t('deleteText')}</p>
      {hasPassword && (
      <label>
        {t('yourPassword')}
        <PasswordInput
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      )}
      <label className="check">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />{' '}
        {t('deleteConfirm')}
      </label>
      {error && <p className="alert">{error}</p>}
      <button type="submit" className="danger-button" disabled={!confirmed || busy}>
        {busy ? t('deleting') : t('deleteButton')}
      </button>
    </form>
  );
}
