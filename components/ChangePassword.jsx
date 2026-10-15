'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';
import PasswordInput from './PasswordInput';

/** Account page: change the password (the current one is asked and checked first). */
export default function ChangePassword({ hasPassword = true }) {
  const { t } = useLang();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (next !== repeat) {
      setError(t('passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      await api('/api/account/password', { method: 'POST', body: { current, password: next } });
      setDone(true);
      setCurrent('');
      setNext('');
      setRepeat('');
      setOpen(false);
      if (!hasPassword) router.refresh(); // a password now: ask for it next time
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card pw-card">
      <h2>{t(hasPassword ? 'changePassword' : 'setPassword')}</h2>
      {!hasPassword && <p className="muted small">{t('setPasswordText')}</p>}
      {done && (
        <p className="success" role="status">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="12" cy="12" r="11" fill="currentColor" />
            <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{t('passwordChanged')}</span>
        </p>
      )}
      {!open ? (
        <button type="button" onClick={() => { setOpen(true); setDone(false); }}>
          {t(hasPassword ? 'changePassword' : 'setPassword')}
        </button>
      ) : (
        <form onSubmit={submit}>
          {hasPassword && (
          <label>
            {t('currentPassword')}
            <PasswordInput autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
          </label>
          )}
          <label>
            {t('newPassword')} <span className="muted">{t('passwordHint')}</span>
            <PasswordInput autoComplete="new-password" required minLength={8} maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} />
          </label>
          <label>
            {t('newPasswordRepeat')}
            <PasswordInput autoComplete="new-password" required minLength={8} maxLength={72} value={repeat} onChange={(e) => setRepeat(e.target.value)} />
          </label>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? t('pleaseWait') : t('savePassword')}
            </button>
            <button type="button" onClick={() => { setOpen(false); setError(null); }} disabled={busy}>
              {t('cancel')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
