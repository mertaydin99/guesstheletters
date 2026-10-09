'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { NEW_GAME_HREF } from '@/lib/last-step';
import { api, formatSeconds, gameLabel } from '@/lib/client';
import { keyToLetter, keyboardRows, langOf } from '@/lib/lang';
import { applyOp } from '@/lib/wordcalc-rules';
import Tutorial, { HelpButton, useTutorial } from './Tutorial';
import { useToast } from './useWordInput';
import ShareResult from './ShareResult';

const SIGN = { '+': '+', '-': '−', '*': '×', '/': '÷' };

/**
 * Bir kelime bir işlem: each round a word stage (8 letters + a joker letter, the longest word) and a
 * numbers stage (6 numbers, reach the target with + − × ÷), 2 minutes each.
 * Rendered by Game for games with mode 'wordcalc'.
 */
export default function WordcalcGame({ game, inRoom, applyState, load, now, t, uiLang }) {
  const playing = game.status === 'playing' && game.current;
  const wordLang = langOf(game.lang);
  const [tutOpen, showTut, hideTut] = useTutorial('wordcalc', !inRoom);
  const [busy, setBusy] = useState(false);
  const [toast, flash] = useToast(2600);
  const cur = game.current;
  const stageLeft = cur ? Math.max(0, (new Date(cur.endsAt).getTime() - now) / 1000) : null;

  // A stage whose time is up is closed by the server: load the next one.
  useEffect(() => {
    if (playing && stageLeft !== null && stageLeft <= 0) {
      const id = setTimeout(load, 800);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [playing, stageLeft, load]);

  const send = useCallback(
    async (body, okText) => {
      if (busy) return false;
      setBusy(true);
      try {
        const { result, state } = await api(`/api/games/${game.id}/wordcalc`, { method: 'POST', body });
        if (result && okText) flash(okText(result), true);
        applyState(state);
        return true;
      } catch (err) {
        flash(err.message);
        if (err.status === 409) load();
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, game.id, applyState, flash, load],
  );

  const stageKey = cur ? `${cur.round}-${cur.stage}` : 'over';

  return (
    <div className="game wordcalc-game">
      <div className="game-head">
        <span className="pill">
          {game.lang !== uiLang ? `${String(game.lang).toUpperCase()} · ` : ''}
          {gameLabel(game, uiLang)}
        </span>
        {cur && (
          <span className="pill">
            {game.rounds > 1 ? `${t('tRound', { i: cur.round + 1, n: game.rounds })} · ` : ''}
            {t(cur.stage === 'word' ? 'wcWordStage' : 'wcCalcStage')}
          </span>
        )}
        {cur && <span className={`pill ${stageLeft < 10 ? 'warn' : ''}`}>⏱ {formatSeconds(stageLeft)}</span>}
        <span className="pill strong">{t('pointsN', { n: game.score })}</span>
        <HelpButton onClick={showTut} />
      </div>
      {tutOpen && <Tutorial mode="wordcalc" onClose={hideTut} />}
      {toast && <div className={`toast ${toast.ok ? 'ok-toast' : ''}`} role="status">{toast.text}</div>}

      {playing && cur.stage === 'word' && (
        <WordStage key={stageKey} cur={cur} lang={wordLang} maxWord={game.maxWord} busy={busy} send={send} t={t} />
      )}
      {playing && cur.stage === 'calc' && <CalcStage key={stageKey} cur={cur} busy={busy} send={send} flash={flash} t={t} />}
      {!playing && <Results game={game} inRoom={inRoom} t={t} lang={wordLang} />}
    </div>
  );
}

/** 8 letter tiles and a joker the player chooses; tap tiles (or type) to build the word. */
function WordStage({ cur, lang, maxWord, busy, send, t }) {
  const letters = cur.letters;
  const [joker, setJoker] = useState(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState([]); // tile indices; 8 = the joker
  const tileOf = (i) => (i === 8 ? joker : letters[i]);
  const word = picked.map(tileOf).join('');

  const add = useCallback(
    (i) => setPicked((p) => (p.includes(i) || p.length >= maxWord ? p : [...p, i])),
    [maxWord],
  );
  // Typing: the first unused tile with that letter, else the joker (which takes that letter if unset).
  const typeLetter = useCallback(
    (ch) => {
      setPicked((p) => {
        if (p.length >= maxWord) return p;
        const i = letters.findIndex((l, k) => l === ch && !p.includes(k));
        if (i >= 0) return [...p, i];
        if (!p.includes(8) && (joker === ch || !joker)) {
          if (!joker) setJoker(ch);
          return [...p, 8];
        }
        return p;
      });
    },
    [letters, joker, maxWord],
  );
  const submit = () => {
    if (!picked.length) return;
    send({ action: 'word', word, joker: picked.includes(8) ? joker : null }, (r) => t('wcWordOk', { w: r.word, p: r.points }));
  };

  useEffect(() => {
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target?.tagName === 'INPUT') return;
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      } else if (e.key === 'Backspace') setPicked((p) => p.slice(0, -1));
      else if (e.key === 'Escape') setPicked([]);
      else if (e.key.length === 1) {
        const ch = keyToLetter(lang, e.key);
        if (ch) typeLetter(ch);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="wc-stage">
      <p className="wc-goal">{t('wcWordGoal', { n: maxWord })}</p>
      <div className="lcurrent" aria-live="polite">
        {picked.length === 0 ? (
          <span className="muted small">{t('wcWordHint')}</span>
        ) : (
          picked.map((i, k) => (
            i === 8 ? (
              // the joker in the word: tap it to give it another letter (it stays in its place)
              <button key={k} type="button" className="ltile small joker" disabled={busy} onClick={() => setPicking(true)} title={t('wcJokerChange')}>
                {tileOf(i)}
              </button>
            ) : (
              <span key={k} className="ltile small">
                {tileOf(i)}
              </span>
            )
          ))
        )}
      </div>
      <div className="ltiles wc-letters">
        {letters.map((ch, i) => (
          <button key={i} type="button" className={`ltile ${picked.includes(i) ? 'used' : ''}`} disabled={busy || picked.includes(i)} onClick={() => add(i)}>
            {ch}
          </button>
        ))}
        <button
          type="button"
          className={`ltile joker ${picked.includes(8) ? 'used' : ''} ${joker ? '' : 'empty'}`}
          disabled={busy}
          // first tap: choose its letter (or put it in the word); tapping it again: change its letter
          onClick={() => (joker && !picked.includes(8) ? add(8) : setPicking(true))}
          aria-label={t('wcJoker')}
        >
          {joker ?? '?'}
          <small>{t('wcJoker')}</small>
        </button>
      </div>
      {joker && (
        <button type="button" className="joker-change" onClick={() => setPicking(true)} disabled={busy}>
          <span className="joker-change-letter" aria-hidden="true">
            {joker}
          </span>
          <span>{t('wcJokerChange')}</span>
          <span aria-hidden="true">↻</span>
        </button>
      )}
      {picking && (
        <div className="wc-picker" role="dialog" aria-label={t('wcJokerPick')}>
          <p className="small">{t('wcJokerPick')}</p>
          <div className="wc-picker-keys">
            {keyboardRows(lang)
              .flat()
              .filter((k) => k.length === 1)
              .map((k) => (
                <button
                  key={k}
                  type="button"
                  className={k === joker ? 'picked' : undefined}
                  aria-pressed={k === joker}
                  onClick={() => {
                    setJoker(k);
                    setPicking(false);
                  }}
                >
                  {k}
                </button>
              ))}
          </div>
          <button type="button" className="link-button" onClick={() => setPicking(false)}>
            {t('cancel')}
          </button>
        </div>
      )}
      <div className="lactions">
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
      <button type="button" className="link-button small wc-pass" onClick={() => send({ action: 'pass' })} disabled={busy}>
        {t('wcPass')}
      </button>
    </div>
  );
}

/**
 * The numbers stage: a calculator. Pick a number, an operation, another number; results become
 * tiles. After each step its result is already picked, so the next step only needs an operation and
 * a number (tap another number first to start from that one instead).
 */
function CalcStage({ cur, busy, send, flash, t }) {
  const [steps, setSteps] = useState([]); // { a, op, b } tile indices
  const [first, setFirst] = useState(null);
  const [op, setOp] = useState(null);
  const tiles = useMemo(() => {
    const out = cur.numbers.map((v, i) => ({ v, i }));
    for (const s of steps) out.push({ v: applyOp(out[s.a].v, s.op, out[s.b].v), i: out.length });
    return out;
  }, [cur.numbers, steps]);
  const used = useMemo(() => new Set(steps.flatMap((s) => [s.a, s.b])), [steps]);
  const answer = steps.length ? tiles.at(-1).v : null;

  function tap(i) {
    if (busy || used.has(i)) return;
    if (first === null || op === null) {
      setFirst(i === first ? null : i); // tapping the picked number again puts it back
      return;
    }
    if (i === first) return;
    const r = applyOp(tiles[first].v, op, tiles[i].v);
    if (r === null) {
      flash(t('wcBadStep'));
      return;
    }
    setSteps((s) => [...s, { a: first, op, b: i }]);
    setFirst(tiles.length); // the new result tile: carry on from it
    setOp(null);
  }
  const undo = () => {
    // nothing picked beyond the last result: take back the last step; else just drop the pick
    const carried = steps.length && first === tiles.length - 1 && op === null;
    if (first !== null && !carried) {
      setFirst(steps.length ? tiles.length - 1 : null);
      setOp(null);
      return;
    }
    setSteps((s) => s.slice(0, -1));
    setFirst(steps.length > 1 ? tiles.length - 2 : null);
    setOp(null);
  };
  const finish = () => {
    if (!steps.length) {
      flash(t('wcNeedStep'));
      return;
    }
    send({ action: 'calc', steps }, (r) =>
      r.distance === 0 ? t('wcExact', { p: r.points }) : t('wcClose', { r: r.result, d: r.distance, p: r.points }),
    );
  };

  return (
    <div className="wc-stage">
      <div className="wc-target">
        <span className="label">{t('wcTarget')}</span>
        <strong>{cur.target}</strong>
        <span className="muted small">
          {answer === null ? t('wcCalcGoal') : t('wcNow', { r: answer, d: Math.abs(answer - cur.target) })}
        </span>
      </div>
      <div className="wc-numbers">
        {tiles.map((tile) => (
          <button
            key={tile.i}
            type="button"
            className={['wc-num', tile.i >= cur.numbers.length ? 'result' : '', used.has(tile.i) ? 'used' : '', first === tile.i ? 'picked' : ''].join(' ')}
            disabled={busy || used.has(tile.i)}
            onClick={() => tap(tile.i)}
          >
            {tile.v}
          </button>
        ))}
      </div>
      <div className="wc-ops">
        {['+', '-', '*', '/'].map((o) => (
          <button key={o} type="button" className={op === o ? 'picked' : ''} disabled={busy || first === null} onClick={() => setOp(o)}>
            {SIGN[o]}
          </button>
        ))}
      </div>
      <ol className="wc-steps">
        {steps.map((s, k) => (
          <li key={k}>
            {tiles[s.a].v} {SIGN[s.op]} {tiles[s.b].v} = <strong>{tiles[cur.numbers.length + k].v}</strong>
          </li>
        ))}
        {first !== null && (
          <li className="muted">
            {tiles[first].v} {op ? SIGN[op] : ''} …
          </li>
        )}
      </ol>
      <div className="lactions">
        <button type="button" onClick={undo} disabled={busy || (!steps.length && first === null)}>
          ↶ {t('wcUndo')}
        </button>
        <button type="button" className="primary" onClick={finish} disabled={busy || !steps.length}>
          {t('wcFinish')}
        </button>
      </div>
      <button type="button" className="link-button small wc-pass" onClick={() => send({ action: 'pass' })} disabled={busy}>
        {t('wcPass')}
      </button>
    </div>
  );
}

function Results({ game, inRoom, t, lang }) {
  return (
    <div className="results card">
      <h2>{t('wcOver')}</h2>
      <div className="stats">
        <div>
          <strong>{game.score}</strong>
          <span>{t('colPoints')}</span>
        </div>
        <div>
          <strong>{game.history.filter((h) => h.distance === 0).length}</strong>
          <span>{t('wcExactCount')}</span>
        </div>
      </div>
      {game.inRoom && <p className="muted small center">{t('wcRoomScoring')}</p>}
      <ol className="wc-history">
        {game.history.map((h) => (
          <li key={h.round}>
            {game.rounds > 1 && <strong>{t('tRound', { i: h.round + 1, n: game.rounds })}</strong>}
            <span>
              {t('wcWordStage')}: {h.word ? <strong>{h.word}</strong> : '—'} <small>+{h.wordPoints}</small>
            </span>
            <span>
              {t('wcCalcStage')}: {h.target ?? '—'} → {h.result ?? '—'}
              {h.distance !== null && <span className="muted small"> ({t('wcDistance', { d: h.distance })})</span>} <small>+{h.calcPoints}</small>
            </span>
            {h.steps.length > 0 && <span className="muted small">{h.steps.join(' · ')}</span>}
          </li>
        ))}
      </ol>
      <div className="actions">
        {!inRoom && (
          <Link href={NEW_GAME_HREF} className="button primary">
            {t('newGame')}
          </Link>
        )}
        <Link href={`/leaderboard?mode=wordcalc&lang=${lang}`} className="button">
          {t('leaderboard')}
        </Link>
        <ShareResult game={game} stats={[{ value: game.history?.length ?? 0, label: t('wcRounds') }]} />
      </div>
    </div>
  );
}
