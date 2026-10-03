'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';

/**
 * "Arkadaşlarını davet et" in an invite room (Arkadaşlarınla oyna): the friends list with who's
 * online and an invite button each. Coming from the friends page (?invite=name), that friend is
 * invited right away.
 */
export function FriendInvitePanel({ code }) {
  const { t } = useLang();
  const [open, setOpen] = useState(true);
  const [friends, setFriends] = useState(null);
  const [sent, setSent] = useState({}); // username → true
  const [search, setSearch] = useState('');
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);

  async function invite(username) {
    setError(null);
    try {
      await api('/api/friends/invite', { method: 'POST', body: { username, code } });
      setSent((s) => ({ ...s, [username]: true }));
      setNote(t('inviteSent', { name: username }));
    } catch (err) {
      setError(err.message);
    }
  }

  // From the friends page: /room/CODE?invite=name
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const name = params.get('invite');
    if (!name) return;
    window.history.replaceState(window.history.state, '', window.location.pathname);
    invite(name);
    // once, when the room opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The friends list (who's online) while it's open: now, then every 15 seconds.
  useEffect(() => {
    if (!open) return undefined;
    const load = () =>
      api('/api/friends')
        .then((d) => setFriends(d.friends))
        .catch((err) => setError(err.message));
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 15 * 1000);
    return () => clearInterval(timer);
  }, [open]);

  const query = search.trim().toLocaleLowerCase('tr-TR');
  const shown = (friends ?? []).filter((f) => !query || f.username.toLocaleLowerCase('tr-TR').includes(query));

  return (
    <section className="card friend-invite">
      <button type="button" className="link-button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {t('inviteFriends')} {open ? '▴' : '▾'}
      </button>
      {note && <p className="ok small">{note}</p>}
      {error && <p className="alert">{error}</p>}
      {open &&
        (!friends ? (
          <p className="muted small">{t('loading')}</p>
        ) : friends.length === 0 ? (
          <p className="muted small">
            {t('inviteNoFriends')} <a href="/arkadaslar">{t('friends')}</a>
          </p>
        ) : (
          <>
          {/* many friends: a search box above the list */}
          {friends.length > 5 && (
            <input
              type="search"
              className="friend-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('friendSearch')}
              aria-label={t('friendSearch')}
              autoComplete="off"
            />
          )}
          {shown.length === 0 && <p className="muted small">{t('friendSearchNone')}</p>}
          <ul className="friend-list">
            {shown.map((f) => (
              <li key={f.username}>
                <span className="friend-name">
                  <span className={`presence ${f.online ? 'on' : ''}`} aria-hidden="true" />
                  {f.username}
                </span>
                <button type="button" className={sent[f.username] ? '' : 'primary'} disabled={sent[f.username]} onClick={() => invite(f.username)}>
                  {sent[f.username] ? t('inviteSentShort') : t('friendInvite')}
                </button>
              </li>
            ))}
          </ul>
          </>
        ))}
    </section>
  );
}

/** "Rövanş" after an invite-room game: opens (or joins) a new room with the same mode. */
export function RematchBox({ code, rematchCode }) {
  const { t } = useLang();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      const { code: next } = rematchCode ? { code: rematchCode } : await api(`/api/rooms/${code}/rematch`, { method: 'POST' });
      router.push(`/room/${next}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="card rematch center">
      <p>{t(rematchCode ? 'rematchReady' : 'rematchText')}</p>
      <button type="button" className="primary big" onClick={go} disabled={busy}>
        {t(rematchCode ? 'rematchJoin' : 'rematch')}
      </button>
      {error && <p className="alert">{error}</p>}
    </section>
  );
}
