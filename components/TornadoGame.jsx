'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { NEW_GAME_HREF } from '@/lib/last-step';
import { api, formatSeconds, gameLabel } from '@/lib/client';
import { langOf } from '@/lib/lang';
import Keyboard from './Keyboard';
import Tutorial, { HelpButton, useTutorial } from './Tutorial';
import { useToast, useWordInput } from './useWordInput';
import { TORNADO_OT_BONUS as OT_BONUS, TORNADO_OT_ROUNDS as OT_ROUNDS } from '@/lib/scoring';
import ShareResult from './ShareResult';

/** A rule in words: its parts joined ("Starts with E · 5 letters · No A"). */
export function ruleText(rule, t) {
  const one = (p) => {
    if (p.k === 'has') return t('tRuleHas', { l: p.l });
    if (p.k === 'not') return t('tRuleNot', { l: p.l });
    if (p.k === 'len') return t('tRuleLen', { n: p.n });
    if (p.k === 'min') return t('tRuleMin', { n: p.n });
    if (p.k === 'max') return t('tRuleMax', { n: p.n });
    if (p.k === 'pair') return t('tRulePair');
    if (p.k === 'start') return t('tRuleStart', { l: p.l });
    if (p.k === 'end') return t('tRuleEnd', { l: p.l });
    if (p.k === 'two') return t('tRuleTwo', { l: p.l });
    if (p.k === 'rev') return t('tRuleRev');
    return '';
  };
  return rule.parts.map(one).join(' · ');
}

/**
 * Kelime Kasırgası / Word Tornado: 8 rounds of 20 seconds, a new rule every round; type words that
 * follow it. In "Oyuncu bul", players tied on top play 20-second overtime rounds (game.phase
 * 'overtime'; 'wait' while the result of the 8 rounds is worked out). Rendered by Game for games
 * with mode 'tornado'.
 */
export default function TornadoGame({ game, inRoom, applyState, load, remaining, now, t, uiLang }) {
  const playing = game.status === 'playing';
  const wordLang = langOf(game.lang);
  const [tutOpen, showTut, hideTut] = useTutorial('tornado', !inRoom);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [lastWord, setLastWord] = useState(null);
  const [toast, flash] = useToast();
  const ot = game.overtime;
  const phase = game.phase ?? (playing ? 'main' : 'over');
  const inOvertime = playing && phase === 'overtime' && ot?.rule;
  const rule = inOvertime ? ot.rule : game.rules.at(-1);
  const reverse = rule?.parts.some((p) => p.k === 'rev');

  const submit = useCallback(
    async (word) => {
      if (busy) return;
      setBusy(true);
      try {
        const { result, state } = await api(`/api/games/${game.id}/guess`, { method: 'POST', body: { guess: word } });
        input.clear();
        setLastWord(result.word);
        flash(result.overtime ? t('tOtPassed', { w: result.word }) : t('lettersPlus', { p: result.points, w: result.word }), true);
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

  // The next rule shows up on its own: reload when the round's 20 seconds are over.
  const roundEnd = inOvertime ? ot.roundEndsAt : game.roundEndsAt;
  const roundLeft = roundEnd ? Math.max(0, (new Date(roundEnd).getTime() - now) / 1000) : null;
  const roundSeconds = inOvertime ? ot.roundSeconds : game.roundSeconds;
  useEffect(() => {
    if (playing && roundLeft !== null && roundLeft <= 0) load();
  }, [playing, roundLeft, load]);
  // Waiting for the result of the 8 rounds (or for overtime to begin): ask again shortly.
  useEffect(() => {
    if (!playing || phase !== 'wait') return undefined;
    const id = setInterval(load, 1500);
    return () => clearInterval(id);
  }, [playing, phase, load]);

  const byRound = useMemo(() => {
    const m = new Map();
    for (const f of game.found) m.set(f.round, [...(m.get(f.round) ?? []), f]);
    return m;
  }, [game.found]);

  return (
    <div className="game tornado-game">
      <div className="game-head">
        <span className="pill">
          {game.lang !== uiLang ? `${String(game.lang).toUpperCase()} · ` : ''}
          {gameLabel(game, uiLang)}
        </span>
        {playing && phase !== 'wait' && remaining !== null && <span className={`pill ${remaining < 20 ? 'warn' : ''}`}>⏱ {formatSeconds(remaining)}</span>}
        <span className="pill strong">{t('pointsN', { n: game.score })}</span>
        <HelpButton onClick={showTut} />
      </div>
      {tutOpen && <Tutorial mode="tornado" onClose={hideTut} />}
      {toast && playing && <div className={`toast ${toast.ok ? 'ok-toast' : ''}`} role="status">{toast.text}</div>}

      {playing && phase === 'wait' ? (
        <section className="trule wait" aria-live="polite">
          {ot ? (
            <>
              <span className="label">{t('tOvertimeTitle')}</span>
              <strong>{t('tOvertimeText', { s: ot.roundSeconds, n: OT_ROUNDS })}</strong>
              <span className="small">{t('tOtPlayers', { n: ot.players })}</span>
            </>
          ) : (
            <strong>{t('tWaiting')}</strong>
          )}
        </section>
      ) : playing && rule ? (
        <>
          <section
            key={inOvertime ? `ot${ot.round}` : game.round}
            className={`trule ${reverse ? 'rev' : ''} ${inOvertime ? 'ot' : ''}`}
            aria-live="polite"
          >
            <span className="label">
              {inOvertime ? t('tOvertime', { i: ot.round + 1 }) : t('tRound', { i: game.round + 1, n: game.rounds })}
            </span>
            <strong>{ruleText(rule, t)}</strong>
            {reverse && <span className="small">{t('tRuleRevHint')}</span>}
            <span className="tbar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (100 * (roundLeft ?? 0)) / roundSeconds)}%` }} />
            </span>
          </section>
          <div className="wfound-line">
            {inOvertime ? (
              <>
                <span>{t('tOtPlayers', { n: ot.players })}</span>
                {ot.found > 0 && <span className="small ok-text">✓ {t('tOtPassedShort')}</span>}
              </>
            ) : (
              <>
                <span>{t(game.found.length === 1 ? 'lettersFoundOne' : 'lettersFound', { n: game.found.length, p: game.score })}</span>
                {(byRound.get(game.round) ?? []).length > 0 && (
                  <span className="muted small">{t('tThisRound', { n: byRound.get(game.round).length })}</span>
                )}
              </>
            )}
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
                <span className="muted small">{t(reverse ? 'tTypeBackwards' : 'tTypeWord')}</span>
              )}
            </div>
            <Keyboard statuses={{}} onKey={input.onKey} disabled={busy} lang={wordLang} label={t('keyboard')} enterLabel={t('enter')} />
          </div>
          {game.found.length > 0 && (
            <div className="chips wfound">
              {[...game.found].reverse().map((f) => (
                <span key={f.word} className={`chip lword ${f.word === lastWord ? 'new' : ''}`}>
                  {f.word} <small>+{f.points}</small>
                </span>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="results card">
          <h2>{t('tOver')}</h2>
          {ot?.result && (
            <p className={`ot-result ${ot.result}`}>
              {ot.result === 'won' ? t('tOtWon', { p: OT_BONUS }) : ot.result === 'lost' ? t('tOtLost') : t('tOtDraw')}
              {ot.words?.length > 0 && <span className="muted small"> · {ot.words.join(', ')}</span>}
            </p>
          )}
          <div className="stats">
            <div>
              <strong>{game.score}</strong>
              <span>{t('colPoints')}</span>
            </div>
            <div>
              <strong>{game.found.length}</strong>
              <span>{t('colWords')}</span>
            </div>
          </div>
          <ol className="trules">
            {game.rules.map((r) => (
              <li key={r.round}>
                <strong>{ruleText(r, t)}</strong>
                <span className="muted small">
                  {(byRound.get(r.round) ?? []).map((f) => `${f.word} +${f.points}`).join(', ') || t('tNone')}
                </span>
              </li>
            ))}
          </ol>
          <div className="actions">
            {!inRoom && (
              <Link href={NEW_GAME_HREF} className="button primary">
                {t('newGame')}
              </Link>
            )}
            <Link href={`/leaderboard?mode=tornado&lang=${wordLang}`} className="button">
              {t('leaderboard')}
            </Link>
            <ShareResult game={game} stats={[{ value: game.found?.length ?? 0, label: t('colWords') }]} />
          </div>
        </div>
      )}
    </div>
  );
}
