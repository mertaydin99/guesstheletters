'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, formatSeconds } from '@/lib/client';
import PlayerName from './PlayerName';
import { useLang } from './LangProvider';

/**
 * Lobby match, before the game starts: who is waiting, how many more are needed,
 * and the countdown once the minimum is reached. Starts on its own (see lib/matchmaking.js).
 */
export default function MatchLobby({ code, view, now, skew, refresh }) {
  const router = useRouter();
  const { t } = useLang();
  const { match, room } = view;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const left = match.startsAt ? Math.max(0, (new Date(match.startsAt).getTime() - (now + skew)) / 1000) : null;
  const need = Math.max(0, match.min - match.count);

  async function leave() {
    setBusy(true);
    try {
      await api(`/api/rooms/${code}/leave`, { method: 'POST' });
      router.push('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
      refresh();
    }
  }

  async function rejoin() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/rooms/${code}/join`, { method: 'POST' });
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function searchAgain() {
    setBusy(true);
    try {
      const { code: next } = await api('/api/match', {
        method: 'POST',
        body: { mode: room.mode, length: room.length, type: room.type, lang: room.lang },
      });
      router.push(`/room/${next}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const expired = room.status !== 'open';

  return (
    <div className="card match-lobby">
      <div className="match-head">
        {!expired && <span className={`pulse ${left !== null ? 'go' : ''}`} aria-hidden="true" />}
        <h2>
          {expired
            ? t('matchExpired')
            : left === null
              ? t('matchSearching')
              : left > 0
                ? t('matchStartsIn', { t: formatSeconds(left) })
                : t('matchStarting')}
        </h2>
      </div>
      <div className="match-count">
        <strong>{t('matchCount', { n: match.count, max: match.max })}</strong>
        <div className="match-bar" aria-hidden="true">
          <span style={{ width: `${(100 * match.count) / match.max}%` }} />
          <i style={{ left: `${(100 * match.min) / match.max}%` }} />
        </div>
        {!expired && <span className="muted small">{need > 0 ? t('matchNeed', { n: need }) : t('matchMore')}</span>}
      </div>

      <div className="chips">
        {match.players.map((p) => (
          <span key={p.username} className={`chip ${p.isMe ? 'me' : ''}`}>
            <PlayerName username={p.username} isMe={p.isMe} />
            {p.isMe ? t('youTag') : ''}
          </span>
        ))}
      </div>

      {!expired && match.joined && !match.startsAt && (
        <p className="small match-patience" role="note">
          ⏳ {t('matchPatience')}
        </p>
      )}
      {!expired && match.joined && match.widened > 0 && (
        <p className="small match-flex">{t('matchAnyMode')}</p>
      )}
      {!expired && match.joined && <p className="muted small">{t('matchHint')}</p>}
      {!expired && !match.joined && <p className="alert">{t('matchDropped')}</p>}
      {error && <p className="alert">{error}</p>}

      <div className="actions">
        {expired ? (
          <button className="primary" onClick={searchAgain} disabled={busy}>
            {t('matchAgain')}
          </button>
        ) : match.joined ? (
          <button onClick={leave} disabled={busy}>
            {t('matchLeave')}
          </button>
        ) : (
          <button className="primary" onClick={rejoin} disabled={busy}>
            {t('matchRejoin')}
          </button>
        )}
      </div>
    </div>
  );
}
