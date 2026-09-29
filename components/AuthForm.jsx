'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';

export default function AuthForm({ next = '/' }) {
  const router = useRouter();
  const { t } = useLang();
  const [mode, setMode] = useState('register');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        await api('/api/auth/register', { method: 'POST', body: { email, username, password } });
      } else {
        await api('/api/auth/login', { method: 'POST', body: { email, password } });
      }
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function switchTo(m) {
    setMode(m);
    setError(null);
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <div className="tabs">
        <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => switchTo('register')}>
          {t('register')}
        </button>
        <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => switchTo('login')}>
          {t('login')}
        </button>
      </div>

      <label>
        {t('email')}
        <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>

      {mode === 'register' && (
        <label>
          {t('username')} <span className="muted">{t('usernameHint')}</span>
          <input
            type="text"
            autoComplete="username"
            required
            minLength={3}
            maxLength={20}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
      )}

      <label>
        {t('password')} {mode === 'register' && <span className="muted">{t('passwordHint')}</span>}
        <input
          type="password"
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          required
          minLength={mode === 'register' ? 8 : 1}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="primary" disabled={busy}>
        {busy ? t('pleaseWait') : mode === 'register' ? t('registerAndPlay') : t('login')}
      </button>

      {mode === 'register' && (
        <p className="muted small center">
          {t('registerAgree')} <Link href="/kurallar">{t('rulesLink')}</Link> ·{' '}
          <Link href="/gizlilik">{t('privacy')}</Link>
        </p>
      )}
    </form>
  );
}
