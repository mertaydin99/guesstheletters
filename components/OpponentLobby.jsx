'use client';

import { useState } from 'react';
import { api, formatSeconds, gameLabel } from '@/lib/client';
import { displayFor, langOf } from '@/lib/lang';
import PlayerName from './PlayerName';
import { useLang } from './LangProvider';

/**
 * Rakibine sor modu, before guessing starts:
 *   lobby  → players join through the invite link; the host starts word entry (2+ players)
 *   submit → everyone writes one word (checked against the TDK dictionary); guessing starts
 *            automatically when all words are in, or earlier if the host forces it
 */
export default function OpponentLobby({ code, view, refresh, now = Date.now(), skew = 0 }) {
  const { room, participants, joined, myWord } = view;
  const { lang, t } = useLang();
  const wordLang = langOf(room.lang);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  async function run(fn) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const join = () => run(() => api(`/api/rooms/${code}/join`, { method: 'POST' }));
  const start = () => run(() => api(`/api/rooms/${code}/start`, { method: 'POST' }));
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await api(`/api/rooms/${code}/word`, { method: 'POST', body: { word } });
      setWord('');
      setNotice(t('wordSaved'));
    });
  };

  const submitted = participants.filter((p) => p.submitted).length;
  const Players = (
    <ul className="opp-players">
      {participants.map((p) => (
        <li key={p.username} className={`${room.phase === 'submit' && p.submitted ? 'done' : ''} ${p.isMe ? 'me' : ''}`}>
          {room.phase === 'submit' && (p.submitted ? '✓ ' : '… ')}
          <PlayerName username={p.username} isMe={p.isMe} />
          {p.isHost ? t('hostTag') : ''}
        </li>
      ))}
    </ul>
  );

  if (!joined) {
    return (
      <div className="card opp">
        <h2>{gameLabel(room, lang)}</h2>
        {room.phase === 'lobby' ? (
          <>
            <p>{t('oppIntro')}</p>
            {Players}
            <button className="primary big" onClick={join} disabled={busy}>
              {t('join')}
            </button>
          </>
        ) : (
          <p>{t('oppStartedNoJoin')}</p>
        )}
        {error && <p className="alert">{error}</p>}
      </div>
    );
  }

  if (room.phase === 'lobby') {
    return (
      <div className="card opp">
        <h2>{t('waitingPlayers')}</h2>
        <p className="muted">{t('oppNeed2')}</p>
        {Players}
        {room.isHost ? (
          <button className="primary big" onClick={start} disabled={busy || !room.canStart}>
            {t('startWordEntry')}
          </button>
        ) : (
          <p>{t('waitingHost')}</p>
        )}
        {error && <p className="alert">{error}</p>}
      </div>
    );
  }

  if (room.phase === 'submit') {
    return (
      <div className="card opp">
        <h2>{t('writeYourWord')}</h2>
        {room.matchmaking && room.deadline && (
          <p>
            <span className="pill warn">
              {t('wordEntryEnds', {
                t: formatSeconds(Math.max(0, (new Date(room.deadline).getTime() - (now + skew)) / 1000)),
              })}
            </span>
          </p>
        )}
        <p className="muted">{t('writeWordHint', { n: room.length })}</p>
        {myWord && (
          <p>
            {t('yourWord')} <span className="opp-mine">{myWord}</span>
            <br />
            <span className="muted small">{t('canChange')}</span>
          </p>
        )}
        <form className="opp-word" onSubmit={submit}>
          <input
            value={displayFor(wordLang, word)}
            onChange={(e) => setWord(e.target.value)}
            maxLength={room.length}
            placeholder={'_'.repeat(room.length)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-label={t('yourWordAria')}
          />
          <button className="primary" type="submit" disabled={busy || [...word].length !== room.length}>
            {myWord ? t('change') : t('send')}
          </button>
        </form>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {notice && <p className="ok">{notice}</p>}
        <p className="muted small">
          {t('submittedCount', { a: submitted, b: participants.length })}
        </p>
        {Players}
        {room.isHost && room.canForceGuess && submitted < participants.length && (
          <button className="link-button" onClick={start} disabled={busy}>
            {t('forceGuess')}
          </button>
        )}
      </div>
    );
  }

  // Guessing has started but this player has no game: they didn't submit a word in time.
  return (
    <div className="card opp">
      <h2>{t('guessStarted')}</h2>
      <p>{t('noWordSitOut')}</p>
    </div>
  );
}
