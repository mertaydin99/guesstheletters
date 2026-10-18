'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';
import PasswordInput from './PasswordInput';
import GoogleSignIn from './GoogleSignIn';
import { inApp } from '@/lib/app-bridge';

// Typed like the password box: no auto-capital, autocorrect or spell check. On some Android phones
// (Xiaomi, Android 14) the keyboard's word suggestions in the app's web view made the keyboard close
// after every letter or two; the password box never had them and never had the problem.
const PLAIN = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false };

export default function AuthForm({ next = '/', googleClientId = '' }) {
  const router = useRouter();
  const { t } = useLang();
  const [mode, setMode] = useState('register');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null); // username, after a successful sign-up
  const [busy, setBusy] = useState(false);
  // in the app, no saved-entries list under the boxes either (set after the first render: same HTML as the server)
  const [app, setApp] = useState(false);
  useEffect(() => setApp(inApp()), []);
  const [google, setGoogle] = useState(null); // { credential, suggestion }: a new Google player picks a username

  async function googleLogin(credential, name) {
    setError(null);
    setBusy(true);
    try {
      const res = await api('/api/auth/google', { method: 'POST', body: { credential, username: name } });
      if (res?.needUsername) {
        setGoogle({ credential });
        setUsername(res.suggestion || '');
        setBusy(false);
        return;
      }
      if (res?.created) {
        setCreated(res.user?.username ?? name);
        await new Promise((r) => setTimeout(r, 1600));
      }
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await api('/api/auth/register', { method: 'POST', body: { email, username, password } });
        // A green "account created" note for a moment, then on to the game.
        setCreated(res?.user?.username ?? username.trim());
        await new Promise((r) => setTimeout(r, 1600));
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

  if (google) {
    return (
      <form
        className="card auth"
        onSubmit={(e) => {
          e.preventDefault();
          googleLogin(google.credential, username.trim());
        }}
      >
        <h2>{t('googlePickName')}</h2>
        <p className="muted small">{t('googlePickNameText')}</p>
        <label>
          {t('username')} <span className="muted">{t('usernameHint')}</span>
          <input type="text" {...PLAIN} autoComplete={app ? 'off' : 'username'} required minLength={3} maxLength={20} value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {created && (
          <p className="success" role="status">
            <span>
              <strong>{t('registerDone')}</strong> {t('registerWelcome', { name: created })}
            </span>
          </p>
        )}
        <button type="submit" className="primary" disabled={busy || Boolean(created)}>
          {busy ? t('pleaseWait') : t('registerAndPlay')}
        </button>
        <p className="center">
          <button type="button" className="link-button small" onClick={() => { setGoogle(null); setError(null); }}>
            {t('backButton')}
          </button>
        </p>
        <p className="muted small center">
          {t('registerAgree')} <Link href="/kurallar">{t('rulesLink')}</Link> ·{' '}
          <Link href="/gizlilik">{t('privacy')}</Link>
        </p>
      </form>
    );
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
        <input type="email" {...PLAIN} inputMode="email" autoComplete={app ? 'off' : 'email'} required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>

      {mode === 'register' && (
        <label>
          {t('username')} <span className="muted">{t('usernameHint')}</span>
          <input
            type="text"
            {...PLAIN}
            autoComplete={app ? 'off' : 'username'}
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
        <PasswordInput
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
      {created && (
        <p className="success" role="status">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="12" cy="12" r="11" fill="currentColor" />
            <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>
            <strong>{t('registerDone')}</strong> {t('registerWelcome', { name: created })}
          </span>
        </p>
      )}

      <button type="submit" className="primary" disabled={busy || Boolean(created)}>
        {busy ? t('pleaseWait') : mode === 'register' ? t('registerAndPlay') : t('login')}
      </button>

      <GoogleSignIn clientId={googleClientId} onCredential={(c) => googleLogin(c)} disabled={busy} />

      {mode === 'register' && (
        <p className="muted small center">
          {t('registerAgree')} <Link href="/kurallar">{t('rulesLink')}</Link> ·{' '}
          <Link href="/gizlilik">{t('privacy')}</Link>
        </p>
      )}
    </form>
  );
}
