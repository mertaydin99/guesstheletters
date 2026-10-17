'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { NEW_GAME_HREF } from '@/lib/last-step';
import { api, formatSeconds, gameLabel } from '@/lib/client';
import { langOf } from '@/lib/lang';
import Keyboard from './Keyboard';
import Tutorial, { HelpButton, useTutorial } from './Tutorial';
import { useToast, useWordInput } from './useWordInput';
import ShareResult from './ShareResult';

/**
 * Kelime Avı / Word grid: a 10×10 grid of letters with words hidden in it (in straight lines, any
 * direction). Type a word you see (keyboard, or tap the grid's letters); found words light up.
 * Rendered by Game for games with mode 'grid'.
 */
export default function GridGame({ game, inRoom, applyState, load, remaining, t, uiLang }) {
  const playing = game.status === 'playing';
  const wordLang = langOf(game.lang);
  const [tutOpen, showTut, hideTut] = useTutorial('grid', !inRoom);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [lastPath, setLastPath] = useState([]);
  const [toast, flash] = useToast();
  // In a room on a phone: scroll the room's header away once, so the whole grid and the keyboard fit.
  const rootRef = useRef(null);
  useEffect(() => {
    if (!inRoom || !playing || window.innerWidth > 560) return;
    rootRef.current?.scrollIntoView({ block: 'start' });
    // once, when the game opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRoom]);

  const submit = useCallback(
    async (word) => {
      if (busy) return;
      setBusy(true);
      try {
        const { result, state } = await api(`/api/games/${game.id}/guess`, { method: 'POST', body: { guess: word } });
        input.clear();
        setLastPath(result.path ?? []);
        flash(t('lettersPlus', { p: result.points, w: result.word }), true);
        applyState(state);
      } catch (err) {
        flash(err.message);
        setShake(true);
        setTimeout(() => setShake(false), 450);
        if (err.status === 409) load();
      } finally {
        setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, game.id, applyState, flash, load, t],
  );
  const input = useWordInput({ lang: wordLang, enabled: playing && !busy, maxLength: game.maxLength ?? 10, submit });

  // Cells that belong to a found word.
  const hit = useMemo(() => new Set(game.found.flatMap((f) => f.path)), [game.found]);
  const missed = useMemo(
    () => new Set((game.hidden ?? []).filter((h) => !h.found).flatMap((h) => h.path)),
    [game.hidden],
  );
  const found = useMemo(
    () => [...game.found].sort((a, b) => [...b.word].length - [...a.word].length || a.word.localeCompare(b.word)),
    [game.found],
  );

  async function finish() {
    if (!window.confirm(t('lettersFinishConfirm'))) return;
    try {
      applyState(await api(`/api/games/${game.id}/finish`, { method: 'POST' }));
    } catch (err) {
      flash(err.message);
    }
  }

  return (
    <div className="game grid-game" ref={rootRef}>
      <div className="game-head">
        <span className="pill">
          {game.lang !== uiLang ? `${String(game.lang).toUpperCase()} · ` : ''}
          {gameLabel(game, uiLang)}
        </span>
        {playing && remaining !== null && (
          <span className={`pill ${remaining < 30 ? 'warn' : ''}`}>⏱ {formatSeconds(remaining)}</span>
        )}
        <span className="pill strong">{t('pointsN', { n: game.score })}</span>
        <HelpButton onClick={showTut} />
      </div>
      {tutOpen && <Tutorial mode="grid" onClose={hideTut} />}
      {toast && playing && <div className={`toast ${toast.ok ? 'ok-toast' : ''}`} role="status">{toast.text}</div>}

      <div className="wgrid" style={{ '--n': game.size }} role="grid" aria-label={t('gridTitle')}>
        {game.cells.map((ch, i) => (
          <button
            key={i}
            type="button"
            className={['wcell', hit.has(i) ? 'hit' : '', lastPath.includes(i) ? 'new' : '', missed.has(i) ? 'missed' : ''].join(' ')}
            onClick={() => playing && input.add(ch)}
            disabled={!playing}
            tabIndex={-1}
          >
            {ch}
          </button>
        ))}
      </div>

      {playing ? (
        <>
          <div className="wfound-line">
            <span>{t(game.found.length === 1 ? 'lettersFoundOne' : 'lettersFound', { n: game.found.length, p: game.score })}</span>
            <button type="button" className="link-button" onClick={finish}>
              {t('lettersFinish')}
            </button>
          </div>
          <div className="game-dock">
            <div className={`winput ${shake ? 'shake' : ''}`} aria-live="polite">
              {input.letters.length ? (
                input.letters.map((ch, k) => (
                  <span key={k} className="ltile small">
                    {ch}
                  </span>
                ))
              ) : (
                <span className="muted small">{t('gridHint', { n: game.minLength })}</span>
              )}
            </div>
            <Keyboard statuses={{}} onKey={input.onKey} disabled={busy} lang={wordLang} label={t('keyboard')} enterLabel={t('enter')} />
          </div>
          {found.length > 0 && (
            <div className="chips wfound">
              {found.map((f) => (
                <span key={f.word} className="chip lword">
                  {f.word} <small>+{f.points}</small>
                </span>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="results card">
          <h2>
            {/* finished with "Bitir" before the time ran out: just "game over" */}
            {game.finishedAt && game.endsAt && new Date(game.finishedAt) < new Date(game.endsAt).getTime() - 2000 ? t('wcOver') : t('gridOver')}
          </h2>
          <div className="stats">
            <div>
              <strong>{game.score}</strong>
              <span>{t('colPoints')}</span>
            </div>
            <div>
              <strong>{game.found.length}</strong>
              <span>{t('colWords')}</span>
            </div>
            <div>
              <strong>{found[0] ? [...found[0].word].length : '—'}</strong>
              <span>{t('lettersLongest')}</span>
            </div>
          </div>
          {game.hidden?.length > 0 && (
            <>
              <h3>{t('gridHidden')}</h3>
              <div className="chips">
                {game.hidden.map((h) => (
                  <span key={h.word} className={`chip lword ${h.found ? 'new' : 'missed'}`}>
                    {h.found ? '✓ ' : ''}
                    {h.word}
                  </span>
                ))}
              </div>
            </>
          )}
          {found.length > 0 && (
            <>
              <h3>{t('lettersYourWords')}</h3>
              <div className="chips">
                {found.map((f) => (
                  <span key={f.word} className="chip lword">
                    {f.word} <small>+{f.points}</small>
                  </span>
                ))}
              </div>
            </>
          )}
          <div className="actions">
            {!inRoom && (
              <Link href={NEW_GAME_HREF} className="button primary">
                {t('newGame')}
              </Link>
            )}
            <Link href={`/leaderboard?mode=grid&lang=${wordLang}`} className="button">
              {t('leaderboard')}
            </Link>
            <ShareResult game={game} stats={[{ value: found.length, label: t('colWords') }]} />
          </div>
        </div>
      )}
    </div>
  );
}
