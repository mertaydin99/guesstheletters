'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';

/** The friends page: add by username, requests to me, friends (online first), my requests. */
export default function FriendsPanel() {
  const { t } = useLang();
  const [data, setData] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null); // friend about to be removed

  const load = useCallback(async () => {
    try {
      setData(await api('/api/friends'));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 15 * 1000);
    // a new request just came in (InviteWatcher): show it in the list at once
    let pending = null;
    const onFriends = (e) => {
      const n = e.detail?.pending ?? 0;
      if (pending !== null && n !== pending) load();
      pending = n;
    };
    window.addEventListener('kelime:friends', onFriends);
    return () => {
      clearInterval(timer);
      window.removeEventListener('kelime:friends', onFriends);
    };
  }, [load]);

  async function act(action, username, doneText) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await api('/api/friends', { method: 'POST', body: { action, username } });
      setData(res);
      if (doneText) setNote(t(res.result === 'accepted' ? 'friendAccepted' : doneText, { name: username }));
      setConfirm(null);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e) {
    e.preventDefault();
    const username = name.trim();
    if (!username) return;
    if (await act('request', username, 'friendRequestSent')) setName('');
  }

  return (
    <>
      <form className="card stack friend-add" onSubmit={add}>
        <label>
          {t('friendAddLabel')}
          <div className="friend-add-row">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder={t('usernameLabel').replace(/:\s*$/, '')} autoComplete="off" />
            <button type="submit" className="primary" disabled={busy || !name.trim()}>
              {t('friendAdd')}
            </button>
          </div>
        </label>
        <p className="muted small">{t('friendAddHint')}</p>
        {note && <p className="ok">{note}</p>}
        {error && <p className="alert">{error}</p>}
      </form>

      {data?.incoming?.length > 0 && (
        <section className="card">
          <h2>{t('friendRequests')}</h2>
          <ul className="friend-list">
            {data.incoming.map((u) => (
              <li key={u}>
                <span className="friend-name">{u}</span>
                <span className="friend-actions">
                  <button type="button" className="primary" disabled={busy} onClick={() => act('accept', u, 'friendAccepted')}>
                    {t('friendAccept')}
                  </button>
                  <button type="button" disabled={busy} onClick={() => act('decline', u)}>
                    {t('friendDecline')}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>
          {t('friendsMine')} {data ? `(${data.friends.length})` : ''}
        </h2>
        {!data ? (
          <p className="muted">{t('loading')}</p>
        ) : data.friends.length === 0 ? (
          <p className="muted">{t('friendsEmpty')}</p>
        ) : (
          <ul className="friend-list">
            {data.friends.map((f) => (
              <li key={f.username}>
                <span className="friend-name">
                  <span className={`presence ${f.online ? 'on' : ''}`} title={t(f.online ? 'friendOnline' : 'friendOffline')} aria-hidden="true" />
                  {f.username}
                  <span className="muted small"> · {t(f.online ? 'friendOnline' : 'friendOffline')}</span>
                </span>
                <span className="friend-actions">
                  <Link className="button primary" href={`/?invite=${encodeURIComponent(f.username)}`}>
                    {t('friendInvite')}
                  </Link>
                  {confirm === f.username ? (
                    <button type="button" className="danger-button" disabled={busy} onClick={() => act('remove', f.username)}>
                      {t('friendRemoveSure')}
                    </button>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => setConfirm(f.username)}>
                      {t('friendRemove')}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data?.outgoing?.length > 0 && (
        <section className="card">
          <h2>{t('friendSent')}</h2>
          <ul className="friend-list">
            {data.outgoing.map((u) => (
              <li key={u}>
                <span className="friend-name">{u}</span>
                <span className="friend-actions">
                  <button type="button" disabled={busy} onClick={() => act('cancel', u)}>
                    {t('friendCancel')}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
