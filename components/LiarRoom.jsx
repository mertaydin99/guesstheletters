'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { NEW_GAME_HREF } from '@/lib/last-step';
import { api, formatSeconds } from '@/lib/client';
import { appAds } from '@/lib/app-bridge';
import { gameOver } from '@/lib/ad-count';
import PlayerName from './PlayerName';
import { useLang } from './LangProvider';

/**
 * Yalancıyı bul modu: lobby, role card, round/vote timer, voting on player names,
 * game result, and the room chat.
 */
export default function LiarRoom({ code, view, now, skew, refresh }) {
  const { room } = view;
  const liar = view.liar;
  const { t } = useLang();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(fn) {
    setBusy(true);
    setError(null);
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
  const vote = (username) => run(() => api(`/api/rooms/${code}/vote`, { method: 'POST', body: { target: username } }));

  const secondsLeft = liar.phaseEndsAt
    ? Math.max(0, (new Date(liar.phaseEndsAt).getTime() - (now + skew)) / 1000)
    : null;
  const canVote = liar.phase === 'vote' && liar.me?.alive;

  // Başarımlar: the game is over, the pop-up looks for new achievements.
  const over = liar.phase === 'over' && Boolean(liar.me);
  useEffect(() => {
    if (over) window.dispatchEvent(new CustomEvent('kelime:game-finished', { detail: { room: code } }));
  }, [over, code]);
  // Android app: the game counts toward the full-screen ad, which may come right after it ends (lib/ad-count.js).
  useEffect(() => (over ? gameOver(appAds(), `liar:${code}`, 1) : undefined), [over, code]);

  const alive = liar.participants.filter((p) => p.alive);
  const votedCount = alive.filter((p) => p.voted).length;

  return (
    <>
      <div className="room-main">
        <div className="card liar">
          <PhaseHeader liar={liar} secondsLeft={secondsLeft} t={t} />

          {liar.phase === 'lobby' && (
            <>
              <p>
                {t('liarIntroA')}
                <strong>{t('liarIntroB')}</strong>
                {t('liarIntroC')}
              </p>
              <p className="muted small">{t('liarMinJoined', { m: liar.minPlayers, n: liar.participants.length })}</p>
              <p className="muted small">{t(liar.liarCount > 1 ? 'liarTwoNow' : 'liarTwoRule')}</p>
              {!liar.joined ? (
                <button className="primary big" onClick={join} disabled={busy || room.status !== 'open'}>
                  {t('join')}
                </button>
              ) : room.isHost ? (
                <button
                  className="primary big"
                  onClick={start}
                  disabled={busy || liar.participants.length < liar.minPlayers}
                >
                  {t('startGame')}
                </button>
              ) : (
                <p>{t('waitingHost')}</p>
              )}
            </>
          )}

          {liar.phase !== 'lobby' && liar.me && liar.phase !== 'over' && <RoleCard me={liar.me} t={t} />}
          {liar.phase !== 'lobby' && !liar.me && liar.phase !== 'over' && <p className="muted">{t('watchOnly')}</p>}

          {liar.lastEvent && liar.phase !== 'over' && <LastEvent event={liar.lastEvent} t={t} />}

          {liar.phase === 'over' && liar.result && (
            <Result result={liar.result} lastEvent={liar.lastEvent} t={t} lang={room.lang} />
          )}

          {liar.phase !== 'lobby' && (
            <div className="liar-players">
              <p className="muted small">
                {liar.phase === 'vote'
                  ? t(canVote ? 'voteHintMine' : 'voteHint', { a: votedCount, b: alive.length })
                  : t('players')}
              </p>
              <div className="chips">
                {liar.participants.map((p) => {
                  const selectable = canVote && p.alive && !p.isMe;
                  const cls = [
                    'chip',
                    !p.alive ? 'out' : '',
                    p.isMe ? 'me' : '',
                    liar.myVote === p.username ? 'picked' : '',
                    selectable ? 'selectable' : '',
                  ].join(' ');
                  return (
                    <button
                      key={p.username}
                      type="button"
                      className={cls}
                      disabled={!selectable || busy}
                      onClick={() => vote(p.username)}
                    >
                      {p.username}
                      {p.isMe ? t('youTag') : ''}
                      {!p.alive ? t('outTag') : liar.phase === 'vote' && p.voted ? ' ✓' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {liar.phase === 'lobby' && (
            <div className="chips">
              {liar.participants.map((p) => (
                <span key={p.username} className={`chip ${p.isMe ? 'me' : ''}`}>
                  <PlayerName username={p.username} isMe={p.isMe} />
                  {p.isHost ? t('hostTag') : ''}
                </span>
              ))}
            </div>
          )}

          {error && <p className="alert">{error}</p>}
        </div>
      </div>

      <aside className="card chat">
        <h2>{t('chat')}</h2>
        <Chat
          code={code}
          messages={liar.messages}
          canWrite={liar.joined}
          muted={Boolean(liar.me && !liar.me.alive && liar.phase !== 'over')}
          refresh={refresh}
          t={t}
        />
      </aside>
    </>
  );
}

function PhaseHeader({ liar, secondsLeft, t }) {
  const label = {
    lobby: t('phaseLobby'),
    round: t('phaseRound', { n: liar.round }),
    vote: t('phaseVote', { n: liar.round }),
    over: t('phaseOver'),
  }[liar.phase];
  return (
    <div className="liar-head">
      <h2>{label}</h2>
      {secondsLeft !== null && (
        <span className={`pill ${secondsLeft < 15 ? 'warn' : ''}`}>{formatSeconds(secondsLeft)}</span>
      )}
    </div>
  );
}

function RoleCard({ me, t }) {
  if (!me.alive) {
    return (
      <div className="role out">
        {t('roleOut')}
        {me.word && (
          <>
            {' '}
            {t('wordIs')} <strong>{me.word}</strong>
          </>
        )}
      </div>
    );
  }
  if (me.role === 'imposter') {
    return (
      <div className="role imposter">
        <strong>{t('roleLiarTitle')}</strong> {t('roleLiarText')}
        {me.partner && <span className="partner">{t('rolePartner', { name: me.partner })}</span>}
      </div>
    );
  }
  return (
    <div className="role crew">
      <span className="label">{t('secretWord')}</span>
      <span className="word">{me.word}</span>
      <span className="muted small">{t('dontSay')}</span>
    </div>
  );
}

function LastEvent({ event, t }) {
  let text;
  if (event.noVotes) text = t('evNoVotes');
  else if (event.tie) text = t('evTie');
  else if (event.outWasImposter) text = t(event.liarsLeft > 0 ? 'evOutLiarOneLeft' : 'evOutLiar', { name: event.out });
  else text = t('evOutInnocent', { name: event.out });
  return (
    <p className="liar-event">
      <strong>{t('evRound', { n: event.round })}</strong> {text}
      {event.counts.length > 0 && (
        <span className="muted small"> ({event.counts.map((c) => `${c.username}: ${c.votes}`).join(', ')})</span>
      )}
    </p>
  );
}

function Result({ result, lastEvent, t, lang }) {
  const crewWon = result.winner === 'crew';
  return (
    <div className={`liar-result ${crewWon ? 'win' : 'lose'}`}>
      <h3>{crewWon ? t(result.imposters?.length > 1 ? 'crewWonTwo' : 'crewWon') : t(result.imposters?.length > 1 ? 'liarsWon' : 'liarWon')}</h3>
      {lastEvent && <LastEvent event={lastEvent} t={t} />}
      <p>
        {t(result.imposters?.length > 1 ? 'liarsWere' : 'liarWas')} <strong>{result.imposter}</strong> · {t('secretWordWas')}{' '}
        <strong>{result.word}</strong>
      </p>
      <p>
        {t('yourPoints')} <strong>{result.myPoints}</strong>
      </p>
      <div className="actions">
        <Link href={NEW_GAME_HREF} className="button primary">
          {t('newGame')}
        </Link>
        <Link href={`/leaderboard?mode=liar&lang=${lang}`} className="button">
          {t('leaderboard')}
        </Link>
      </div>
    </div>
  );
}

function Chat({ code, messages, canWrite, muted, refresh, t }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const listRef = useRef(null);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      await api(`/api/rooms/${code}/chat`, { method: 'POST', body: { text } });
      setText('');
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="chat-box">
      <ul className="chat-list" ref={listRef}>
        {messages.length === 0 && <li className="muted small">{t('noMessages')}</li>}
        {messages.map((m) => (
          <li key={m.id} className={m.isMe ? 'mine' : ''}>
            <PlayerName username={m.username} isMe={m.isMe} messageId={m.id} body={m.body} className="author-name" />{' '}
            {m.body}
          </li>
        ))}
      </ul>
      <p className="muted small chat-rules">{t('chatRules')}</p>
      {canWrite && muted ? (
        <p className="muted small">{t('outNoChat')}</p>
      ) : canWrite ? (
        <form className="chat-form" onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            placeholder={t('writeMessage')}
            aria-label={t('messageAria')}
          />
          <button className="primary" type="submit" disabled={sending || !text.trim()}>
            {t('send')}
          </button>
        </form>
      ) : (
        <p className="muted small">{t('joinToChat')}</p>
      )}
      {error && <p className="alert">{error}</p>}
    </div>
  );
}
