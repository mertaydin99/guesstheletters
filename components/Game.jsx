'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { NEW_GAME_HREF } from '@/lib/last-step';
import { api, formatSeconds, gameLabel } from '@/lib/client';
import { keyToLetter, langOf, LOCALES, upperLettersFor } from '@/lib/lang';
import { extraGuessCostPercent, firstLetterCostPercent, hintCostPercent } from '@/lib/scoring';
import { useLang } from './LangProvider';
import Board from './Board';
import Keyboard, { letterStatuses } from './Keyboard';
import LettersGame from './LettersGame';
import GridGame from './GridGame';
import TornadoGame from './TornadoGame';
import WordcalcGame from './WordcalcGame';

// Modes with a screen of their own (they show their own "How to play").
const OWN_SCREEN = ['letters', 'grid', 'tornado', 'wordcalc'];
import Tutorial, { HelpButton, useTutorial } from './Tutorial';
import { tutorialModeOf } from '@/lib/tutorials';
import ShareResult from './ShareResult';
import { WordFeedback } from './Feedback';
import { appAds } from '@/lib/app-bridge';

/**
 * One player's challenge: board, keyboard and results.
 * Used on its own (/game/[id]) and inside a multiplayer room (inRoom).
 */
export default function Game({ gameId, inRoom = false, roomScore, onChange }) {
  const { lang: uiLang, t } = useLang();
  const [game, setGame] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [input, setInput] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [shake, setShake] = useState(false);
  const [reviewPos, setReviewPos] = useState(null); // a just-finished word shown until "Devam"
  const [skew, setSkew] = useState(0); // server clock minus browser clock
  const [now, setNow] = useState(() => Date.now());
  // "How to play": first time this mode is played on this device (a room shows it itself).
  const tutMode = game ? tutorialModeOf(game.mode, game.length) : null;
  const [tutOpen, showTut, hideTut] = useTutorial(tutMode, !inRoom && !OWN_SCREEN.includes(game?.mode));
  const toastTimer = useRef(null);
  const onChangeRef = useRef(onChange);
  // Android app with ads (1.5.0+): rewarded ads for a free letter or one more guess.
  const [ads, setAds] = useState(null);
  useEffect(() => setAds(appAds()), []);
  // "Reklamları kaldır" bought (Android app): help comes without ads (it still costs points)
  const [adFree, setAdFree] = useState(false);
  useEffect(() => {
    setAdFree(Boolean(appAds()?.adFree()));
    const on = (e) => setAdFree(Boolean(e.detail?.free) || Boolean(appAds()?.adFree()));
    window.addEventListener('kelime:adfree', on);
    return () => window.removeEventListener('kelime:adfree', on);
  }, []);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  const applyState = useCallback((state) => {
    setGame(state);
    setSkew(new Date(state.serverNow).getTime() - Date.now());
    onChangeRef.current?.(state);
  }, []);

  const load = useCallback(async () => {
    try {
      applyState(await api(`/api/games/${gameId}`));
    } catch (err) {
      setLoadError(err.message);
    }
  }, [gameId, applyState]);

  useEffect(() => {
    load();
  }, [load]);

  // In a room, points can still change after my game ends (Bir kelime bir işlem is scored for the
  // whole room at the end, Kasırga overtime, Rakibine sor author points). When the standings show a
  // different total for me, read my game again so the end screen shows the same points.
  const finished = game?.status === 'finished';
  const myScore = game?.score;
  useEffect(() => {
    if (inRoom && finished && roomScore != null && roomScore !== myScore) load();
  }, [inRoom, finished, roomScore, myScore, load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const flash = useCallback((text, ms = 2400) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  const playing = game?.status === 'playing';
  const words = game?.words ?? [];
  const activePos = reviewPos ?? game?.currentPosition ?? 0;
  const activeWord = words.find((w) => w.position === activePos) ?? words[words.length - 1];
  const canType = Boolean(playing && reviewPos === null && !busy && activeWord && !activeWord.finished);
  // Clue modes: Kelime anlamı, Deyim, Atasözü (guess from a clue, any word accepted, letters can be bought).
  const isMeaning = ['meaning', 'idiom', 'proverb'].includes(game?.mode);
  const isPhrase = game?.mode === 'idiom' || game?.mode === 'proverb';
  // Android app, games alone: help (Harf al, baş harf, +1 tahmin) always costs points. Without
  // "Reklamları kaldır" it also needs a watched ad; with it, it comes at once. The website and rooms
  // keep "Harf al" (points only).
  const single = !inRoom && !game?.roomCode;
  const adOnlyHint = Boolean(ads) && !adFree && isMeaning && single;
  const appHelp = Boolean(ads) && single; // Klasik: +1 tahmin is offered in the app only
  // Klasik, games alone: "Baş harf" everywhere. Website and app buyers get it at once; in the app
  // without "Reklamları kaldır" it needs an ad. Always costs points.
  // In Klasik rooms ("Arkadaşlarınla oyna", "Oyuncu bul") it's there for everyone, never with an ad.
  const firstByAd = Boolean(ads) && !adFree && single;
  const canFirst = single ? Boolean(activeWord?.canAdFirst) : Boolean(activeWord?.canBuyFirst);
  // Each word has its own length (meaning mode and Karışık mix lengths).
  const activeLength = activeWord?.length ?? game?.length ?? 5;
  // Letters and keyboard follow the language of the game's words.
  const wordLang = langOf(game?.lang);
  // Klasik: the first letter bought with an ad (Android app) is fixed in the first tile; the player types the rest.
  const given = game?.mode === 'classic' && activeWord?.firstLetter ? activeWord.firstLetter : '';
  const typeLength = activeLength - (given ? 1 : 0);

  const submit = useCallback(async () => {
    if (!canType) return;
    if (input.length !== typeLength) {
      flash(t('notEnoughLetters'));
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }
    setBusy(true);
    const pos = game.currentPosition;
    try {
      const { result, state } = await api(`/api/games/${gameId}/guess`, {
        method: 'POST',
        body: { guess: given + input.join('') },
      });
      setInput([]);
      if (result.wordFinished) setReviewPos(pos);
      applyState(state);
      if (result.solved) {
        flash(result.points ? t('correctPlus', { n: result.points }) : t('correct'));
        // Kozmetikler: the chosen celebration, once the cards have turned over
        setTimeout(() => window.dispatchEvent(new CustomEvent('kelime:solved')), 120 * activeLength + 450);
      }
      else if (isMeaning && !result.wordFinished) {
        flash(t('wrongTries', { n: result.triesLeft }));
        setShake(true);
        setTimeout(() => setShake(false), 500);
      }
    } catch (err) {
      flash(err.message);
      setShake(true);
      setTimeout(() => setShake(false), 500);
      if (err.status === 409) load();
    } finally {
      setBusy(false);
    }
  }, [canType, input, given, game, gameId, applyState, flash, load, typeLength, isMeaning, t]);

  // "Harf al": one more letter of the current word, shown in its place (lowers the word's points).
  // Taking the last hidden letter ends the word with 0 points, like running out of guesses.
  const takeLetter = useCallback(async () => {
    if (!canType || !activeWord?.canHint || adOnlyHint) return;
    setBusy(true);
    const pos = game.currentPosition;
    try {
      const { result, state } = await api(`/api/games/${gameId}/hint`, { method: 'POST' });
      // An old message ("Yanlış! 2 tahmin hakkın kaldı") no longer applies once a letter is taken.
      clearTimeout(toastTimer.current);
      setToast(null);
      if (result.wordFinished) {
        setInput([]);
        setReviewPos(pos);
      }
      applyState(state);
    } catch (err) {
      flash(err.message);
      if (err.status === 409) load();
    } finally {
      setBusy(false);
    }
  }, [canType, activeWord, adOnlyHint, game, gameId, applyState, flash, load]);

  // Rewarded ad: a free letter ('hint', no point penalty) or one more guess ('guess'). The reward
  // is given once Google has confirmed the ad was watched (lib/ads.js), so it may take a moment.
  const watchAd = useCallback(
    async (kind) => {
      if (!ads || !canType) return;
      setBusy(true);
      try {
        const { token } = await api(`/api/games/${gameId}/ad`, { method: 'POST', body: { action: 'start', kind } });
        const result = await ads.rewarded(token);
        if (result !== 'earned') {
          if (result !== 'closed') flash(t('adUnavailable'));
          return;
        }
        flash(t('adChecking'), 15000);
        for (let i = 0; i < 20; i++) {
          const out = await api(`/api/games/${gameId}/ad`, { method: 'POST', body: { action: 'claim', token } });
          if (out.pending) {
            await new Promise((r) => setTimeout(r, 1500));
            continue;
          }
          if (out.state) applyState(out.state);
          // the first letter now sits in the first tile: what was typed so far starts over
          if (out.given && kind === 'first') setInput([]);
          flash(out.given ? t(kind === 'hint' ? 'adHintGiven' : kind === 'first' ? 'adFirstGiven' : 'adGuessGiven') : t('adNoReward'));
          return;
        }
        flash(t('adNoReward'));
      } catch (err) {
        flash(err.message);
        if (err.status === 409) load();
      } finally {
        setBusy(false);
      }
    },
    [ads, canType, gameId, applyState, flash, load, t],
  );

  // Klasik, "Reklamları kaldır" bought: the first letter or one more guess at once (costs points).
  const buyHelp = useCallback(
    async (kind) => {
      if (!canType) return;
      setBusy(true);
      try {
        const { state } = await api(`/api/games/${gameId}/hint`, { method: 'POST', body: { kind } });
        applyState(state);
        if (kind === 'first') setInput([]);
        flash(t(kind === 'first' ? 'adFirstGiven' : 'adGuessGiven'));
      } catch (err) {
        flash(err.message);
        if (err.status === 409) load();
      } finally {
        setBusy(false);
      }
    },
    [canType, gameId, applyState, flash, load, t],
  );

  // A finished game counts toward the app's "full-screen ad every 3rd game" (shown at the next break).
  // A series (5 words; alone, with friends or in "Oyuncu bul") counts as 3 games: the ad comes after
  // 1 series or 3 single games.
  useEffect(() => {
    if (!ads || game?.status !== 'finished') return;
    const parts = game.type === 'serial' ? 3 : 1;
    // the app only remembers the last id: report each game once, also when its page is opened again
    let done = [];
    try {
      done = JSON.parse(window.localStorage.getItem('kelime_ad_games') || '[]');
    } catch {
      done = [];
    }
    if (done.includes(game.id)) return;
    for (let i = 1; i <= parts; i++) ads.gameFinished(i === 1 ? game.id : `${game.id}:${i}`);
    try {
      window.localStorage.setItem('kelime_ad_games', JSON.stringify([...done, game.id].slice(-30)));
    } catch {
      // no storage: the app's own check still counts each game once in a row
    }
  }, [ads, game?.status, game?.id, game?.type]);

  // Başarımlar: a game ended, the pop-up looks for new achievements (components/Achievements.jsx).
  useEffect(() => {
    if (game?.status === 'finished') window.dispatchEvent(new CustomEvent('kelime:game-finished', { detail: { id: game.id } }));
  }, [game?.status, game?.id]);

  const nextWord = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
    setReviewPos(null);
    setInput([]);
  }, []);

  const onKey = useCallback(
    (key) => {
      if (reviewPos !== null && playing && key === 'ENTER') return nextWord();
      if (!canType) return;
      if (key === 'ENTER') return submit();
      if (key === 'BACK') return setInput((p) => p.slice(0, -1));
      if (upperLettersFor(wordLang).has(key)) setInput((p) => (p.length < typeLength ? [...p, key] : p));
    },
    [reviewPos, playing, canType, submit, nextWord, typeLength, wordLang],
  );

  useEffect(() => {
    function handler(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter') {
        e.preventDefault();
        onKey('ENTER');
      } else if (e.key === 'Backspace') {
        onKey('BACK');
      } else if (e.key.length === 1) {
        // Turkish games: Turkish upper-casing keeps I and İ apart. English games: A–Z.
        const k = keyToLetter(wordLang, e.key);
        if (k) onKey(k);
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onKey, wordLang]);

  // Timers, measured on the server clock.
  const serverNow = now + skew;
  const startedMs = game ? new Date(game.startedAt).getTime() : 0;
  const endMs = game?.finishedAt ? new Date(game.finishedAt).getTime() : serverNow;
  const elapsed = game ? Math.max(0, (endMs - startedMs) / 1000) : 0;
  const remaining = game?.endsAt ? Math.max(0, (new Date(game.endsAt).getTime() - serverNow) / 1000) : null;

  useEffect(() => {
    if (playing && remaining !== null && remaining <= 0) load();
  }, [playing, remaining, load]);

  if (loadError) {
    return (
      <div className="card">
        <p className="alert">{loadError}</p>
        <Link href="/">{t('home')}</Link>
      </div>
    );
  }
  if (!game) return <p className="muted center">{t('loading')}</p>;

  // Kelime Avı, Kelime Kasırgası, Bir kelime bir işlem have their own screens.
  const own = { grid: GridGame, tornado: TornadoGame, wordcalc: WordcalcGame }[game.mode];
  if (own) {
    const Screen = own;
    return (
      <Screen
        game={game}
        inRoom={inRoom}
        applyState={applyState}
        load={load}
        remaining={remaining}
        now={serverNow}
        t={t}
        uiLang={uiLang}
      />
    );
  }

  // Kelime türet / Word builder has its own screen.
  if (game.mode === 'letters') {
    return (
      <LettersGame
        game={game}
        inRoom={inRoom}
        applyState={applyState}
        load={load}
        remaining={remaining}
        t={t}
        uiLang={uiLang}
      />
    );
  }

  // Meaning mode gives no per-letter hints, so the keyboard stays uncolored.
  const statuses = activeWord && !isMeaning ? letterStatuses(activeWord.guesses) : {};
  const activeMax = activeWord?.maxGuesses ?? game?.maxGuesses ?? 5;
  const triesLeft = activeWord ? activeMax - activeWord.guesses.length : 0;
  const showReview = activeWord?.finished;

  return (
    <div className={`game ${isMeaning ? 'clue-game' : ''}`}>
      <div className="game-head">
        <span className="pill">
          {game.lang !== uiLang ? `${String(game.lang).toUpperCase()} · ` : ''}
          {gameLabel(game, uiLang)}
        </span>
        {game.wordCount > 1 && (
          <span className="pill">{t('wordN', { i: Math.min(activePos + 1, game.wordCount), n: game.wordCount })}</span>
        )}
        {(game.type === 'serial' || inRoom) && <span className="pill">⏱ {formatSeconds(elapsed)}</span>}
        {remaining !== null && playing && (
          <span className={`pill ${remaining < 60 ? 'warn' : ''}`}>{t('timeLeftShort', { t: formatSeconds(remaining) })}</span>
        )}
        <span className="pill strong">{t('pointsN', { n: game.score })}</span>
        <HelpButton onClick={showTut} />
      </div>
      {tutOpen && <Tutorial mode={tutMode} onClose={hideTut} />}

      {toast && (
        <div className={`toast ${isMeaning ? 'below-clue' : ''}`} role="status">
          {toast}
        </div>
      )}

      {game.mode === 'opponent' && activeWord && (
        <p className="author">{t('authorWord', { name: activeWord.author })}</p>
      )}

      {isMeaning && activeWord && (
        <section className={`clue ${isPhrase ? 'phrase-clue' : ''}`} aria-live="polite">
          <span className="label">
            {t(game.mode === 'idiom' ? 'idiomClue' : game.mode === 'proverb' ? 'proverbClue' : 'clueLabel', { n: activeLength })}
          </span>
          {isPhrase && activeWord.phrase && <p className="phrase">{activeWord.phrase}</p>}
          {/* long meanings get a smaller font, so the clue never pushes the board off the screen */}
          <p className={String(activeWord.clue ?? '').length > 140 ? 'clue-long' : String(activeWord.clue ?? '').length > 80 ? 'clue-mid' : ''}>
            {activeWord.clue}
          </p>
        </section>
      )}

      {isMeaning && activeWord?.hint && activeWord.revealed > 0 && !activeWord.finished && (
        <div className="hint-row" style={{ '--cols': activeLength }} aria-label={t('hintNote')}>
          {activeWord.hint.map((ch, i) => (
            <span key={i} className={`hint-tile ${ch ? 'shown' : ''}`}>
              {ch}
            </span>
          ))}
        </div>
      )}

      {activeWord && (
        <Board
          key={activePos}
          length={activeLength}
          maxGuesses={activeMax}
          guesses={activeWord.guesses}
          input={given ? [given, ...input] : input}
          given={given ? 1 : 0}
          showInput={canType}
          shake={shake}
        />
      )}

      {showReview && (
        <div className={`reveal ${activeWord.solved ? 'win' : 'lose'}`}>
          {activeWord.solved ? (
            <span>
              {t('youGotIt')} <strong>{activeWord.answer}</strong> · {t('plusPoints', { n: activeWord.points })}
            </span>
          ) : activeWord.allRevealed ? (
            <span>
              {t('allLettersTaken')} <strong>{activeWord.answer}</strong> · {t('pointsN', { n: 0 })}
            </span>
          ) : (
            <span>
              {t('answerWas')} <strong>{activeWord.answer}</strong>
            </span>
          )}
          {playing && reviewPos !== null && (
            <button className="primary" onClick={nextWord}>
              {t('nextWord')}
            </button>
          )}
        </div>
      )}

      {playing && (
        // Phones: "Harf al" and the keyboard stay together at the bottom of the screen.
        <div className="game-dock">
          {isMeaning && canType && (
            <div className="hint-bar">
              <p className="tries">
                <span className="long">{t('triesHint', { n: triesLeft })}</span>
                <span className="short">{t('triesShort', { n: triesLeft })}</span>
              </p>
              {adOnlyHint && activeWord?.canAdHint && (
                <button type="button" className="ad-button ad-cost" onClick={() => watchAd('hint')} title={t('adHintTitle')}>
                  <span>
                    <span aria-hidden="true">🎬</span> {t('hintLabel')}
                  </span>
                  <small>
                    {t('adWatch')} · {t('hintCost', { p: hintCostPercent(activeLength) })}
                  </small>
                </button>
              )}
              {!adOnlyHint && (
                <button
                  type="button"
                  className="hint-button"
                  onClick={takeLetter}
                  disabled={!activeWord?.canHint}
                  title={t('hintNote')}
                >
                  {activeWord?.canHint ? (
                    <>
                      <span>{t('hintLabel')}</span> <small>{t('hintCost', { p: hintCostPercent(activeLength) })}</small>
                    </>
                  ) : (
                    t('hintAll')
                  )}
                </button>
              )}
            </div>
          )}
          {!isMeaning && canType && (canFirst || (appHelp && activeWord?.canAdGuess && triesLeft <= 2)) && (
            <div className="ad-row">
              {canFirst && (
                <button
                  type="button"
                  className={`ad-button ad-guess ad-cost${firstByAd ? '' : ' paid'}`}
                  onClick={() => (firstByAd ? watchAd('first') : buyHelp('first'))}
                  title={firstByAd ? t('adFirstTitle') : undefined}
                >
                  <span>
                    {firstByAd && <span aria-hidden="true">🎬 </span>}
                    {t('adFirstShort')}
                  </span>
                  <small>
                    {firstByAd && `${t('adWatch')} · `}
                    {t('hintCost', { p: firstLetterCostPercent() })}
                  </small>
                </button>
              )}
              {appHelp && activeWord?.canAdGuess && triesLeft <= 2 && (
                <button type="button" className={`ad-button ad-guess ad-cost${adFree ? ' paid' : ''}`} onClick={() => (adFree ? buyHelp('guess') : watchAd('guess'))}>
                  <span>
                    {!adFree && <span aria-hidden="true">🎬 </span>}
                    {t('adGuessShort')}
                  </span>
                  <small>
                    {!adFree && `${t('adWatch')} · `}
                    {t('hintCost', { p: extraGuessCostPercent() })}
                  </small>
                </button>
              )}
            </div>
          )}
          <Keyboard
            statuses={statuses}
            onKey={onKey}
            disabled={!canType}
            lang={wordLang}
            label={t('keyboard')}
            enterLabel={t('enter')}
          />
        </div>
      )}

      {!playing && <Results game={game} elapsed={elapsed} inRoom={inRoom} t={t} />}
    </div>
  );
}

function Results({ game, elapsed, inRoom, t }) {
  const board = new URLSearchParams();
  if (game.mode !== 'classic') board.set('mode', game.mode);
  board.set('lang', game.lang);
  return (
    <div className="card results">
      <h2>{game.wordsCorrect > 0 ? t('congrats') : t('gameOver')}</h2>
      <div className="stats">
        <div>
          <strong>{game.score}</strong>
          <span>{t('statPoints')}</span>
        </div>
        <div>
          <strong>
            {game.wordsCorrect}/{game.wordCount}
          </strong>
          <span>{t('statCorrect')}</span>
        </div>
        <div>
          <strong>{formatSeconds(elapsed)}</strong>
          <span>{t('statTime')}</span>
        </div>
      </div>
      {game.timeBonus > 0 && <p className="muted center">{t('timeBonus', { n: game.timeBonus })}</p>}
      <ul className="word-list">
        {game.words.map((w) => (
          <li key={w.position} className={`${w.solved ? 'ok' : 'miss'} ${w.clue || w.author ? 'with-clue' : ''}`}>
            <span>{w.solved ? '✓' : '✗'}</span>
            <strong>{w.answer}</strong>
            <span className="muted">
              {w.solved ? t('solvedOnTry', { n: w.guessesUsed, p: w.points }) : w.allRevealed ? t('allLettersRow') : t('notFound')}
            </span>
            {w.answer && game.mode !== 'opponent' && (
              <WordFeedback word={w.answer} clue={w.phrase || w.clue || null} mode={game.mode} lang={game.lang} />
            )}
            {w.phrase && <span className="clue-line phrase">{fillPhrase(w.phrase, w.answer, game.lang)}</span>}
            {w.clue && <span className="clue-line">{w.clue}</span>}
            {w.author && <span className="clue-line">{t('authorWord', { name: w.author })}</span>}
          </li>
        ))}
      </ul>
      <div className="actions">
        {!inRoom && (
          <>
            <Link href={NEW_GAME_HREF} className="button primary">
              {t('newGame')}
            </Link>
            <Link href={`/leaderboard${board.toString() ? `?${board}` : ''}`} className="button">
              {t('leaderboard')}
            </Link>
          </>
        )}
        <ShareResult
          game={game}
          stats={[
            { value: `${game.wordsCorrect}/${game.wordCount}`, label: t('statCorrect') },
            { value: formatSeconds(elapsed), label: t('statTime') },
          ]}
        />
      </div>
    </div>
  );
}

/** "___ vermek" + "KULAK" → "Kulak vermek" (the phrase with its hidden word put back). */
function fillPhrase(phrase, answer, lang) {
  if (!answer) return phrase;
  const locale = LOCALES[lang] ?? 'tr-TR';
  const word = answer.toLocaleLowerCase(locale);
  const filled = phrase.replace('___', word);
  return phrase.startsWith('___') ? filled.charAt(0).toLocaleUpperCase(locale) + filled.slice(1) : filled;
}
