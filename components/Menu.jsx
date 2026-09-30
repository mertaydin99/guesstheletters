'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import {
  AUTHOR_POINTS,
  BASE_POINTS,
  MEANING_BASE_POINTS,
  MEANING_MAX_GUESSES,
  LIAR_MIN_PLAYERS,
  LIAR_ROUND_SECONDS,
  LIAR_VOTE_SECONDS,
  LETTERS_SECONDS,
  MATCH_COUNTDOWN_SECONDS,
  MAX_ROOM_PLAYERS,
  OPPONENT_GUESS_MINUTES,
  ROOM_MINUTES,
  maxGuessesFor,
} from '@/lib/scoring';
import { LENGTHS } from '@/lib/turkish';
import { waitingFor } from '@/lib/match-rules';
import { SHOW_MATCHMAKING } from '@/lib/features';
import Tutorial from './Tutorial';
import NotificationPrompt from './NotificationPrompt';
import { LanguageSwitch, useLang } from './LangProvider';
import { lastStep, saveLastStep } from '@/lib/last-step';

// Values of `length` for the extra cards on the length screen.
const MEANING = 'meaning';
const IDIOM = 'idiom'; // Deyim modu / Idiom mode
const PROVERB = 'proverb'; // Atasözü modu / Proverb mode
// Clue modes: the choice of `length` is the mode itself.
const CLUE = [MEANING, IDIOM, PROVERB];
const OPPONENT = 'opponent';
const MIX = 'mix'; // Karışık: every word a random 4-8 letters

export default function Menu({ username }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [mode, setMode] = useState(null);
  const [length, setLength] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tourOpen, setTourOpen] = useState(false); // "How to play": every mode

  // Each menu step is an entry in the browser's history, so the phone's back button (website and
  // app) and the browser's back arrow go to the previous step instead of leaving the site.
  // Coming back from a game shows the step the player left from.
  useEffect(() => {
    const show = (state) => {
      setMode(state?.glMode ?? null);
      setLength(state?.glLength ?? null);
      setError(null);
    };
    // "Yeni oyun" after a game (lib/last-step.js): open the step the game was started from. The
    // steps before it are put in the history, so Back still walks through them.
    const again = new URLSearchParams(window.location.search).get('again') === '1';
    const saved = again ? lastStep() : null;
    if (again) window.history.replaceState({ glDepth: 0 }, '', window.location.pathname + window.location.hash);
    if (saved) {
      window.history.pushState({ glMode: saved.mode, glLength: null, glDepth: 1 }, '');
      if (saved.length !== null) window.history.pushState({ glMode: saved.mode, glLength: saved.length, glDepth: 2 }, '');
    }
    show(window.history.state);
    const onPop = (e) => show(e.state);
    // The logo was clicked while on this page: back to the first step.
    const reset = () => {
      const depth = Number(window.history.state?.glDepth ?? 0);
      if (depth > 0) window.history.go(-depth);
      else show(null);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('kelime:home', reset);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('kelime:home', reset);
    };
  }, []);

  /** Go one step further in the menu, and remember it in the history. */
  function remember(nextMode, nextLength) {
    const depth = Number(window.history.state?.glDepth ?? 0) + 1;
    window.history.pushState({ glMode: nextMode, glLength: nextLength, glDepth: depth }, '');
  }
  function goMode(value) {
    remember(value, null);
    setMode(value);
    setError(null);
  }
  function goLength(value) {
    remember(mode, value);
    setLength(value);
    setError(null);
  }

  const step = !mode ? 1 : !length ? 2 : 3;
  // "Oyuncu bul" (lobby matchmaking): see lib/features.js.
  const showMatch = SHOW_MATCHMAKING;

  // "Oyuncu bul": how many players are waiting in each queue, refreshed every 10 seconds
  // while this menu is open and visible, so players can pick a queue where others are waiting.
  const [waiting, setWaiting] = useState(null);
  useEffect(() => {
    if (mode !== 'match') {
      setWaiting(null);
      return undefined;
    }
    let stop = false;
    let timer = null;
    const load = async () => {
      clearTimeout(timer);
      if (stop) return;
      if (document.visibilityState === 'visible') {
        try {
          const data = await api(`/api/match?lang=${lang}`);
          if (!stop) setWaiting(data.waiting ?? []);
        } catch {
          // badges are optional: keep the last numbers
        }
      }
      if (!stop) timer = setTimeout(load, 10000);
    };
    load();
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [mode, lang]);

  // A "N waiting" line for a card (only in "Oyuncu bul"; nothing until the first numbers arrive).
  const badge = (filter) => {
    if (mode !== 'match' || !waiting) return null;
    const n = waitingFor(waiting, filter);
    return <span className={`waiting ${n ? 'on' : ''}`}>{n ? t('waitingN', { n }) : t('waitingNone')}</span>;
  };

  const MODES = [
    { value: 'solo', title: t('solo'), text: t('soloText') },
    { value: 'multi', title: t('multi'), text: t('multiText', { max: MAX_ROOM_PLAYERS }) },
    { value: 'match', title: t('match'), text: t('matchText', { max: MAX_ROOM_PLAYERS }) },
  ].filter((m) => showMatch || m.value !== 'match');
  const TYPES =
    length === MIX
      ? [
          { value: 'single', title: t('typeSingle'), text: t('mixSingleText') },
          { value: 'serial', title: t('typeSerial'), text: t('mixSerialText') },
        ]
      : [
          { value: 'single', title: t('typeSingle'), text: t('typeSingleText', { n: maxGuessesFor('classic', length) }) },
          { value: 'serial', title: t('typeSerial'), text: t('typeSerialText') },
        ];
  const clueKey = { [MEANING]: 'meaning', [IDIOM]: 'idiom', [PROVERB]: 'proverb' }[length];
  const CLUE_TYPES = clueKey
    ? [
        { value: 'single', title: t(`${clueKey}Single`), text: t(`${clueKey}SingleText`, { n: MEANING_MAX_GUESSES }) },
        { value: 'serial', title: t('typeSerial'), text: t(`${clueKey}SerialText`) },
      ]
    : [];

  // Every game is played in the chosen interface language (words, validation, keyboard).
  async function run(body) {
    setBusy(true);
    setError(null);
    saveLastStep(mode, length);
    try {
      const withLang = { ...body, lang };
      if (mode === 'solo') {
        const { id } = await api('/api/games', { method: 'POST', body: withLang });
        router.push(`/game/${id}`);
      } else if (mode === 'match') {
        // Lobby: join a waiting room with the same settings, or open one.
        const { code } = await api('/api/match', { method: 'POST', body: withLang });
        router.push(`/room/${code}`);
      } else {
        const { code } = await api('/api/rooms', { method: 'POST', body: withLang });
        router.push(`/room/${code}`);
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const start = (type) => run(CLUE.includes(length) ? { mode: length, type } : { mode: 'classic', length, type });
  const startOpponent = (n) => run({ mode: 'opponent', length: n });
  const startLiar = () => run({ mode: 'liar' });
  const startLetters = () => run({ mode: 'letters' });

  function back() {
    setError(null);
    // the step was remembered in the history: going back there keeps browser and menu in step
    if (Number(window.history.state?.glDepth ?? 0) > 0) {
      window.history.back();
      return;
    }
    if (step === 3) setLength(null);
    else setMode(null);
  }

  // The big back button at the top left (components/AppBack.jsx) shows on every step but the first.
  useEffect(() => {
    window.__menuStep = step;
    window.dispatchEvent(new Event('kelime:menustep'));
  }, [step]);
  useEffect(
    () => () => {
      window.__menuStep = 1;
      window.dispatchEvent(new Event('kelime:menustep'));
    },
    [],
  );

  // The phone's back button in the Android app (components/AppBack.jsx): a later step → the step before.
  useEffect(() => {
    window.__menuBack = () => {
      if (step === 1 || busy) return false;
      back();
      return true;
    };
    return () => {
      delete window.__menuBack;
    };
  });

  return (
    <div className="menu">
      <h1>{t('hello', { name: username })}</h1>

      <div className="menu-lang">
        <span className="muted small">
          {t('language')} · {t('languageNote')}
        </span>
        <LanguageSwitch big />
      </div>

      <ol className="steps">
        <li className={step === 1 ? 'current' : 'done'}>{t('stepMode')}</li>
        <li className={step === 2 ? 'current' : step > 2 ? 'done' : ''}>{t('stepLengthOrMode')}</li>
        <li className={step === 3 ? 'current' : ''}>{length === OPPONENT ? t('stepLength') : t('stepType')}</li>
      </ol>

      {step === 1 && (
        <div className={MODES.length === 3 ? 'choices three' : 'choices'}>
          {MODES.map((m) => (
            <button key={m.value} className="choice" onClick={() => goMode(m.value)}>
              <strong>{m.title}</strong>
              <span>{m.text}</span>
            </button>
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="choices three">
          {LENGTHS.map((n) => (
            <button key={n} className="choice" onClick={() => goLength(n)}>
              <strong>{t('nLetters', { n })}</strong>
              <span>{t('maxPoints', { p: BASE_POINTS[n] })}</span>
              {badge({ mode: 'classic', length: n })}
            </button>
          ))}
          <button className="choice mix-card" onClick={() => goLength(MIX)}>
            <strong>{t('mixTitle')}</strong>
            <span>{t('mixText')}</span>
            {badge({ mode: 'classic', length: 0 })}
          </button>
          <button className="choice meaning-card" onClick={() => goLength(MEANING)}>
            <strong>{t('meaningTitle')}</strong>
            <span>{t('meaningText', { n: MEANING_MAX_GUESSES })}</span>
            {badge({ mode: 'meaning' })}
          </button>
          <button className="choice idiom-card" onClick={() => goLength(IDIOM)}>
            <strong>{t('idiomTitle')}</strong>
            <span>{t('idiomText', { n: MEANING_MAX_GUESSES })}</span>
            {badge({ mode: 'idiom' })}
          </button>
          <button className="choice proverb-card" onClick={() => goLength(PROVERB)}>
            <strong>{t('proverbTitle')}</strong>
            <span>{t('proverbText', { n: MEANING_MAX_GUESSES })}</span>
            {badge({ mode: 'proverb' })}
          </button>
          <button className="choice letters-card" disabled={busy} onClick={startLetters}>
            <strong>{t('lettersTitle')}</strong>
            <span>{t('lettersText', { m: LETTERS_SECONDS / 60 })}</span>
            {badge({ mode: 'letters' })}
          </button>
          <button
            className="choice opponent-card"
            disabled={mode === 'solo'}
            onClick={() => goLength(OPPONENT)}
            title={mode === 'solo' ? t('multiOnly') : undefined}
          >
            <strong>{t('opponentTitle')}</strong>
            <span>{t('opponentText')}</span>
            {mode === 'solo' && <span className="muted">{t('multiOnlyHint')}</span>}
            {badge({ mode: 'opponent' })}
          </button>
          <button
            className="choice liar-card"
            disabled={mode === 'solo' || busy}
            onClick={startLiar}
            title={mode === 'solo' ? t('multiOnly') : undefined}
          >
            <strong>{t('liarTitle')}</strong>
            <span>{t('liarText', { m: LIAR_ROUND_SECONDS / 60, p: LIAR_MIN_PLAYERS })}</span>
            {mode === 'solo' && <span className="muted">{t('multiOnlyHint')}</span>}
            {badge({ mode: 'liar' })}
          </button>
        </div>
      )}

      {step === 3 && length === OPPONENT && (
        <div className="choices">
          {LENGTHS.map((n) => (
            <button key={n} className="choice" disabled={busy} onClick={() => startOpponent(n)}>
              <strong>{t('nLetters', { n })}</strong>
              <span>{t('opponentLength', { n })}</span>
              {badge({ mode: 'opponent', length: n })}
            </button>
          ))}
        </div>
      )}

      {step === 3 && length !== OPPONENT && (
        <div className="choices">
          {(CLUE.includes(length) ? CLUE_TYPES : TYPES).map((c) => (
            <button key={c.value} className="choice" disabled={busy} onClick={() => start(c.value)}>
              <strong>{c.title}</strong>
              <span>{c.text}</span>
              {mode !== 'solo' && <span className="muted">{t('duration', { m: ROOM_MINUTES[c.value] })}</span>}
              {CLUE.includes(length)
                ? badge({ mode: length, type: c.value })
                : badge({ mode: 'classic', length: length === MIX ? 0 : length, type: c.value })}
            </button>
          ))}
        </div>
      )}

      {error && <p className="alert">{error}</p>}

      {tourOpen && <Tutorial all onClose={() => setTourOpen(false)} />}
      <NotificationPrompt />
      <div className="menu-footer">
        <button type="button" className="link-button" onClick={() => setTourOpen(true)}>
          {t('howToPlay')}
        </button>
        <Link href="/leaderboard">{t('leaderboardLink')}</Link>
      </div>

      <details className="rules">
        <summary>{t('rulesTitle')}</summary>
        <ul>
          <li>{t('rules1')}</li>
          <li>
            <span className="dot correct" />
            {t('rulesRight')}
            <span className="dot present" />
            {t('rulesElsewhere')}
            <span className="dot absent" />
            {t('rulesAbsent')}
          </li>
          <li>{t('rules3', { e: BASE_POINTS[4], a: BASE_POINTS[5], b: BASE_POINTS[6], c: BASE_POINTS[7], d: BASE_POINTS[8] })}</li>
          <li>{t('rules4')}</li>
          <li>{t('rulesHints')}</li>
          <li>
            <strong>{t('mixTitle')}:</strong> {t('rulesMix')}
          </li>
          <li>
            <strong>{t('meaningTitle')}:</strong>{' '}
            {t('rulesMeaning', { n: MEANING_MAX_GUESSES, a: MEANING_BASE_POINTS[4], b: MEANING_BASE_POINTS[8] })}
          </li>
          <li>
            <strong>
              {t('idiomTitle')} / {t('proverbTitle')}:
            </strong>{' '}
            {t('rulesPhrases')}
          </li>
          <li>
            <strong>{t('opponentTitle')}</strong>{' '}
            {t('rulesOpponent', { e: AUTHOR_POINTS[4], a: AUTHOR_POINTS[5], b: AUTHOR_POINTS[6], c: AUTHOR_POINTS[7], d: AUTHOR_POINTS[8], m: OPPONENT_GUESS_MINUTES })}
          </li>
          <li>
            <strong>{t('liarTitle')}</strong>{' '}
            {t('rulesLiar', { p: LIAR_MIN_PLAYERS, r: LIAR_ROUND_SECONDS / 60, v: LIAR_VOTE_SECONDS })}
          </li>
          <li>
            <strong>{t('lettersTitle')}:</strong> {t('rulesLetters', { m: LETTERS_SECONDS / 60 })}
          </li>
          {showMatch && <li>{t('rulesMatch', { s: MATCH_COUNTDOWN_SECONDS })}</li>}
          <li>{t('rulesReset')}</li>
        </ul>
      </details>
    </div>
  );
}
