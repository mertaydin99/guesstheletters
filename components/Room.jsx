'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { NEW_GAME_HREF } from '@/lib/last-step';
import { useRouter } from 'next/navigation';
import { api, formatSeconds, gameLabel } from '@/lib/client';
import Game from './Game';
import OpponentLobby from './OpponentLobby';
import LiarRoom from './LiarRoom';
import MatchLobby from './MatchLobby';
import { FriendInvitePanel, RematchBox } from './RoomSocial';
import { wordLangName } from '@/lib/i18n';
import PlayerName from './PlayerName';
import Tutorial, { HelpButton, useTutorial } from './Tutorial';
import { tutorialModeOf } from '@/lib/tutorials';
import { useLang } from './LangProvider';
import { nextPollDelay, viewSignature } from '@/lib/poll';
import { appMatch, appShare, inApp } from '@/lib/app-bridge';

// Standings show the number of words found (not "correct of N") in these modes.
const WORD_COUNT_MODES = ['letters', 'grid', 'tornado'];

const LOBBY_TITLES = {
  classic: 'classicTitle',
  meaning: 'meaningTitle',
  idiom: 'idiomTitle',
  proverb: 'proverbTitle',
  opponent: 'opponentTitle',
  wordcalc: 'wordcalcTitle',
};

export default function Room({ code }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [view, setView] = useState(null);
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [skew, setSkew] = useState(0); // server clock minus browser clock
  // "How to play" for the room's mode: first time on this device, and from the "?" button.
  const tutMode = view?.room ? tutorialModeOf(view.room.mode, view.room.length) : null;
  const [tutOpen, showTut, hideTut] = useTutorial(tutMode);
  // Checking the server for news: how often depends on the situation (lib/poll.js), and it slows
  // down while nothing changes. Any action (guess, vote, message) refreshes at once.
  const viewRef = useRef(null);
  const timerRef = useRef(null);
  const signatureRef = useRef('');
  const unchangedRef = useRef(0);
  const refreshRef = useRef(null);
  // Answers can come back out of order (a slow check started before a guess, the check right
  // after it): only the newest request's answer is shown, so old standings never come back.
  const seqRef = useRef(0);
  const shownSeqRef = useRef(0);
  const finalCheckRef = useRef(false);
  const routerRef = useRef(router);
  routerRef.current = router;

  const schedule = useCallback(() => {
    clearTimeout(timerRef.current);
    const delay = nextPollDelay(viewRef.current, {
      unchanged: unchangedRef.current,
      visible: document.visibilityState === 'visible',
    });
    if (delay !== null) {
      finalCheckRef.current = false;
      timerRef.current = setTimeout(() => refreshRef.current?.(), delay);
    } else if (!finalCheckRef.current && document.visibilityState === 'visible') {
      // Everyone is done: one last check a moment later picks up points settled at the very end
      // (Bir kelime bir işlem room scoring, Kasırga overtime, Rakibine sor author points).
      finalCheckRef.current = true;
      timerRef.current = setTimeout(() => refreshRef.current?.(), 2500);
    }
  }, []);

  const refresh = useCallback(async () => {
    clearTimeout(timerRef.current);
    const seq = ++seqRef.current;
    try {
      const v = await api(`/api/rooms/${code}`);
      if (seq < shownSeqRef.current) return; // a newer answer is already shown
      shownSeqRef.current = seq;
      if (v.movedTo) {
        // Joined a fuller lobby with the same settings.
        routerRef.current.replace(`/room/${v.movedTo}`);
        return;
      }
      const signature = viewSignature(v);
      unchangedRef.current = signature === signatureRef.current ? unchangedRef.current + 1 : 0;
      signatureRef.current = signature;
      viewRef.current = v;
      setView(v);
      setSkew(new Date(v.serverNow).getTime() - Date.now());
      setError(null);
    } catch (err) {
      // The room was cleaned up after its game (lib/cleanup.js): keep showing the last results.
      if (err.status === 404 && viewRef.current) return;
      setError(err.message);
    }
    schedule();
  }, [code, schedule]);
  refreshRef.current = refresh;

  useEffect(() => {
    // always the address without "www.": the Android app opens guessletters.com/room/… links itself
    setLink(`${window.location.origin.replace('://www.', '://')}/room/${code}`);
    setCanShare(inApp() || typeof navigator.share === 'function');
    refreshRef.current();
    // Back to the tab: catch up at once. Leaving it: pause (lobbies keep checking in, slowly).
    const onVisibility = () => (document.visibilityState === 'visible' ? refreshRef.current?.() : schedule());
    document.addEventListener('visibilitychange', onVisibility);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(tick);
    };
    // Runs once per room (not on every render), so it never starts extra checks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // Android app: while the player waits in an "Oyuncu bul" lobby, leaving the app keeps their place
  // for about 3 minutes, and a notification says when the match starts (lib/app-bridge.js).
  const lobbyWaiting = Boolean(view?.match && view.match.joined && view.room?.status === 'open');
  const matchStarted = Boolean(view && !view.match && view.room?.matchmaking && view.room.phase !== 'lobby');
  const wasWaitingRef = useRef(false);
  useEffect(() => {
    const app = appMatch();
    if (!app) return;
    const path = `/room/${code}`;
    if (lobbyWaiting) {
      app.waiting(true, { title: t('matchWaitTitle'), text: t('matchWaitText'), stopTitle: t('matchStopTitle'), stopText: t('matchStopText'), path });
    } else if (wasWaitingRef.current) {
      if (matchStarted) app.found({ title: t('matchFoundTitle'), text: t('matchFoundText'), path });
      else app.waiting(false);
    }
    wasWaitingRef.current = lobbyWaiting;
  }, [lobbyWaiting, matchStarted, code, t]);
  useEffect(
    () => () => {
      if (wasWaitingRef.current) appMatch()?.waiting(false);
    },
    [],
  );

  // Invite pop-ups (InviteWatcher) pause only while I'm actually playing here; in a lobby, while
  // watching the others or after the game (rematch!) they keep coming.
  const busy = Boolean(
    view && (view.players?.some((p) => p.isMe && p.status === 'playing') || ['round', 'vote'].includes(view.liar?.phase)),
  );
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('kelime:busy', { detail: { busy } }));
  }, [busy]);
  useEffect(() => () => window.dispatchEvent(new CustomEvent('kelime:busy', { detail: { busy: false } })), []);

  async function join() {
    setJoining(true);
    try {
      await api(`/api/rooms/${code}/join`, { method: 'POST' });
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setJoining(false);
    }
  }

  async function share() {
    // On phones open the system share sheet: WhatsApp, SMS, ... (in the Android app: its own share sheet)
    if (appShare(`${t('shareText')} ${link}`)) return;
    try {
      await navigator.share({ title: t('heroTitle'), text: t('shareText'), url: link });
    } catch {
      // cancelled by the user
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t('copyPrompt'), link);
    }
  }

  if (!view) {
    return error ? (
      <div className="card narrow-card">
        <p className="alert">{error}</p>
        <Link href="/">{t('home')}</Link>
      </div>
    ) : (
      <p className="muted center">{t('loading')}</p>
    );
  }

  const { room, players, myGameId, match } = view;
  const myScore = players.find((p) => p.isMe)?.score;
  const remaining = Math.max(0, (new Date(room.endsAt).getTime() - (now + skew)) / 1000);
  const open = room.status === 'open' && remaining > 0;

  return (
    <div className="room">
      <section className="room-bar card">
        <div>
          <h1>{t(room.matchmaking ? 'matchTitle' : 'challenge', { code: room.code })}</h1>
          <p className="muted">
            {/* "Oyuncu bul" lobby: only the mode (length and single/serial show once the game starts) */}
            {room.matchmaking && room.phase === 'lobby' && LOBBY_TITLES[room.mode] ? t(LOBBY_TITLES[room.mode]) : gameLabel(room, lang)} ·{' '}
            {t('roomLanguage', { l: wordLangName(lang, room.lang) })}
            {!room.matchmaking && <> · {t('createdBy', { name: room.host })}</>}
          </p>
        </div>
        {!room.matchmaking && (
        <div className="invite">
          <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('inviteLink')} />
          <button className="primary" onClick={copy}>
            {copied ? t('copied') : t('copyLink')}
          </button>
          {canShare && (
            <button onClick={share} type="button">
              {t('share')}
            </button>
          )}
        </div>
        )}
        <div className="room-status">
          {match ? null : !open ? (
            <span className="pill">{t('finished')}</span>
          ) : room.mode !== 'liar' ? (
            <span className="pill">{t('timeLeft', { t: formatSeconds(remaining) })}</span>
          ) : null}
          <HelpButton onClick={showTut} />
        </div>
      </section>
      {tutOpen && <Tutorial mode={tutMode} onClose={hideTut} />}

      {error && <p className="alert">{error}</p>}
      {room.canRematch && <RematchBox code={code} rematchCode={room.rematchCode} />}
      {!room.matchmaking && open && !room.canRematch && <FriendInvitePanel code={code} />}

      {match ? (
        <div className="room-body single">
          <MatchLobby code={code} view={view} now={now} skew={skew} refresh={refresh} />
        </div>
      ) : room.mode === 'liar' ? (
        <div className="room-body">
          <LiarRoom code={code} view={view} now={now} skew={skew} refresh={refresh} />
        </div>
      ) : (
      <div className="room-body">
        <div className="room-main">
          {myGameId ? (
            <Game
              gameId={myGameId}
              inRoom
              roomScore={myScore}
              // Standings catch up on the next check; refresh at once when my game ends (and once
              // more a moment later, for the points other players' finishing may still add).
              onChange={(state) => {
                if (state.status !== 'finished') return;
                refresh();
                setTimeout(() => refreshRef.current?.(), 2500);
              }}
            />
          ) : room.mode === 'opponent' && open ? (
            <OpponentLobby code={code} view={view} refresh={refresh} now={now} skew={skew} />
          ) : open ? (
            <div className="card center">
              <p>
                {room.mode === 'letters'
                  ? t('roomIntroLetters', { m: 3 })
                  : room.mode === 'grid'
                  ? t('roomIntroGrid')
                  : room.mode === 'tornado'
                  ? t('roomIntroTornado')
                  : room.mode === 'wordcalc'
                  ? t('roomIntroWordcalc', { n: room.wordCount })
                  : room.wordCount > 1
                  ? t('roomIntroN', { n: room.wordCount, extra: room.mode === 'meaning' ? t('fromMeaning') : '' })
                  : t('roomIntro1', { extra: room.mode === 'meaning' ? t('fromMeaning') : '' })}
                {t('roomTimer', { t: formatSeconds(remaining) })}
              </p>
              <button className="primary big" onClick={join} disabled={joining}>
                {joining ? t('starting') : t('joinAndStart')}
              </button>
            </div>
          ) : (
            <div className="card center">
              <p>{t('roomOver')}</p>
              <Link href={NEW_GAME_HREF} className="button primary">
                {t('newGame')}
              </Link>
            </div>
          )}
        </div>

        <aside className="card standings">
          <h2>{t('standings')}</h2>
          {players.length === 0 ? (
            <p className="muted">
              {room.mode === 'opponent' ? t('standingsLater') : t('noOneYet')}
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('colPlayer')}</th>
                  <th>{t(WORD_COUNT_MODES.includes(room.mode) ? 'colWords' : 'colCorrect')}</th>
                  <th>{t('colTime')}</th>
                  <th>{t('colPoints')}</th>
                </tr>
              </thead>
              <tbody>
                {players.map((p, i) => (
                  <tr key={p.username} className={p.isMe ? 'me' : ''}>
                    <td>{i + 1}</td>
                    <td>
                      <PlayerName username={p.username} isMe={p.isMe} />
                      {p.status === 'playing' && (
                        <span className="muted small">
                          {WORD_COUNT_MODES.includes(room.mode) || room.mode === 'wordcalc'
                            ? t('playingNow')
                            : t('playingProgress', { i: Math.min(p.progress + 1, p.wordCount), n: p.wordCount })}
                        </span>
                      )}
                    </td>
                    <td>{WORD_COUNT_MODES.includes(room.mode) ? p.wordsCorrect : `${p.wordsCorrect}/${p.wordCount}`}</td>
                    <td>{formatSeconds(p.seconds)}</td>
                    <td>
                      <strong>{p.score}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!open && myGameId && (
            <Link href={NEW_GAME_HREF} className="button primary full">
              {t('newGame')}
            </Link>
          )}
        </aside>
      </div>
      )}
    </div>
  );
}
