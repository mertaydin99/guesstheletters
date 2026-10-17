'use client';

import Tutorial, { HelpButton, useTutorial } from './Tutorial';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { NEW_GAME_HREF } from '@/lib/last-step';
import { api, formatSeconds, gameLabel } from '@/lib/client';
import { keyToLetter, langOf } from '@/lib/lang';
import ShareResult from './ShareResult';

/**
 * Kelime türet / Word builder: 10 letter tiles, build words by tapping or typing,
 * a list of found words, and the results.
 * Rendered by Game for games with mode 'letters' (on its own or inside a room).
 */
export default function LettersGame({ game, inRoom, applyState, load, remaining, t, uiLang }) {
  const letters = game.letters;
  const playing = game.status === 'playing';
  const wordLang = langOf(game.lang);
  const [tutOpen, showTut, hideTut] = useTutorial('letters', !inRoom);
  const [order, setOrder] = useState(() => letters.map((_, i) => i)); // board order (shuffle)
  const [picked, setPicked] = useState([]); // tile indices, in the order they were picked
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [shake, setShake] = useState(false);
  const [lastWord, setLastWord] = useState(null);
  const toastTimer = useRef(null);

  const flash = useCallback((text, ok = false) => {
    setToast({ text, ok });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const word = picked.map((i) => letters[i]).join('');

  const pick = useCallback(
    (i) => {
      if (!playing || busy) return;
      setPicked((p) => (p.includes(i) ? p : [...p, i]));
    },
    [playing, busy],
  );

  const pickLetter = useCallback(
    (ch) => {
      // The first unused tile with this letter, in board order.
      setPicked((p) => {
        const i = order.find((idx) => letters[idx] === ch && !p.includes(idx));
        return i === undefined ? p : [...p, i];
      });
    },
    [order, letters],
  );

  const shuffle = useCallback(() => {
    setOrder((o) => {
      const next = [...o];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  }, []);

  const submit = useCallback(async () => {
    if (!playing || busy || picked.length === 0) return;
    if (picked.length < (game.minLength ?? 3)) {
      flash(t('notEnoughLetters'));
      setShake(true);
      setTimeout(() => setShake(false), 450);
      return;
    }
    setBusy(true);
    try {
      const { result, state } = await api(`/api/games/${game.id}/guess`, { method: 'POST', body: { guess: word } });
      setPicked([]);
      setLastWord(result.word);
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
  }, [playing, busy, picked, word, game.id, game.minLength, applyState, flash, load, t]);

  async function finish() {
    if (!window.confirm(t('lettersFinishConfirm'))) return;
    try {
      applyState(await api(`/api/games/${game.id}/finish`, { method: 'POST' }));
    } catch (err) {
      flash(err.message);
    }
  }

  useEffect(() => {
    if (!playing) return undefined;
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      } else if (e.key === 'Backspace') {
        setPicked((p) => p.slice(0, -1));
      } else if (e.key === 'Escape') {
        setPicked([]);
      } else if (e.key === ' ') {
        e.preventDefault();
        shuffle();
      } else if (e.key.length === 1) {
        const ch = keyToLetter(wordLang, e.key);
        if (ch) pickLetter(ch);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, submit, shuffle, pickLetter, wordLang]);

  // Found words: longest first, then alphabetical.
  const found = useMemo(
    () => [...game.found].sort((a, b) => [...b.word].length - [...a.word].length || a.word.localeCompare(b.word, 'tr')),
    [game.found],
  );

  return (
    <div className="game letters-game">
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
      {tutOpen && <Tutorial mode="letters" onClose={hideTut} />}

      {toast && playing && (
        <div className={`toast ${toast.ok ? 'ok-toast' : ''}`} role="status">
          {toast.text}
        </div>
      )}

      {playing ? (
        <>
          <div className={`lcurrent ${shake ? 'shake' : ''}`} aria-label={t('lettersCurrent')} aria-live="polite">
            {picked.length === 0 ? (
              <span className="muted small">{t('lettersHint', { n: game.minLength ?? 3 })}</span>
            ) : (
              picked.map((i, k) => (
                <span key={`${i}-${k}`} className="ltile small">
                  {letters[i]}
                </span>
              ))
            )}
          </div>

          <div className="ltiles" role="group" aria-label={t('lettersBoard')}>
            {order.map((i) => (
              <button
                key={i}
                type="button"
                className={`ltile ${picked.includes(i) ? 'used' : ''}`}
                disabled={busy || picked.includes(i)}
                onClick={() => pick(i)}
              >
                {letters[i]}
              </button>
            ))}
          </div>

          <div className="lactions">
            <button type="button" onClick={shuffle} disabled={busy}>
              ⤮ {t('lettersShuffle')}
            </button>
            <button type="button" onClick={() => setPicked((p) => p.slice(0, -1))} disabled={busy || !picked.length}>
              ⌫
            </button>
            <button type="button" onClick={() => setPicked([])} disabled={busy || !picked.length}>
              {t('lettersClear')}
            </button>
            <button type="button" className="primary" onClick={submit} disabled={busy || !picked.length}>
              {t('lettersSubmit')}
            </button>
          </div>

          <section className="lfound card">
            <div className="lfound-head">
              <strong>{t(game.found.length === 1 ? 'lettersFoundOne' : 'lettersFound', { n: game.found.length, p: game.score })}</strong>
              <button type="button" className="link-button" onClick={finish}>
                {t('lettersFinish')}
              </button>
            </div>
            {found.length === 0 ? (
              <p className="muted small">{t('lettersNone')}</p>
            ) : (
              <div className="chips">
                {found.map((f) => (
                  <span key={f.word} className={`chip lword ${f.word === lastWord ? 'new' : ''}`}>
                    {f.word} <small>+{f.points}</small>
                  </span>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <LettersResults game={game} found={found} inRoom={inRoom} t={t} />
      )}
    </div>
  );
}

function LettersResults({ game, found, inRoom, t }) {
  return (
    <div className="results card">
      <h2>{t('lettersOver')}</h2>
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
      <p className="center">{t('lettersFoundN', { n: game.found.length })}</p>
      <div className="lresult-tiles" aria-hidden="true">
        {game.letters.map((ch, i) => (
          <span key={i} className="ltile small">
            {ch}
          </span>
        ))}
      </div>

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
        <Link href={`/leaderboard?mode=letters&lang=${langOf(game.lang)}`} className="button">
          {t('leaderboard')}
        </Link>
        <ShareResult game={game} stats={[{ value: found.length, label: t('colWords') }]} />
      </div>
    </div>
  );
}
