'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import {
  AUTHOR_POINTS,
  BASE_POINTS,
  GRID_SECONDS,
  TORNADO_ROUNDS,
  TORNADO_ROUND_SECONDS,
  WORDCALC_STAGE_SECONDS,
  MEANING_BASE_POINTS,
  MEANING_MAX_GUESSES,
  LIAR_MIN_PLAYERS,
  LIAR_ROUND_SECONDS,
  LIAR_VOTE_SECONDS,
  LETTERS_SECONDS,
  MATCH_COUNTDOWN_SECONDS,
  MAX_ROOM_PLAYERS,
  OPPONENT_GUESS_MINUTES,
} from '@/lib/scoring';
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
const CLASSIC = 'classic'; // Klasik: the word length (4-8) is picked at random
const OPPONENT = 'opponent'; // Rakibine sor (multiplayer): single (one rival's word) or serial (all)
const WORDCALC = 'wordcalc'; // Bir kelime bir işlem: single or serial is chosen on step 3

export default function Menu({ username }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [mode, setMode] = useState(null);
  const [length, setLength] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tourOpen, setTourOpen] = useState(false); // "How to play": every mode
  const [inviteFor, setInviteFor] = useState(null); // from the friends page: invite this friend to the new room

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
    const params = new URLSearchParams(window.location.search);
    const again = params.get('again') === '1';
    const friend = params.get('invite');
    const saved = again ? lastStep() : null;
    if (again || friend) window.history.replaceState({ glDepth: 0 }, '', window.location.pathname + window.location.hash);
    if (friend) {
      // "Davet et" on the friends page: straight to "Arkadaşlarınla oyna"; the new room invites them
      setInviteFor(friend.slice(0, 20));
      window.history.pushState({ glMode: 'multi', glLength: null, glDepth: 1 }, '');
    } else if (saved) {
      window.history.pushState({ glMode: saved.mode, glLength: null, glDepth: 1 }, '');
      // only today's step-2 cards (an old saved word length or "Karışık" is no longer a step)
      if (saved.mode !== 'match' && typeof saved.length === 'string' && saved.length !== 'mix') window.history.pushState({ glMode: saved.mode, glLength: saved.length, glDepth: 2 }, '');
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
  // Klasik: the length is picked at random (4-8), so the texts don't name a number of tries.
  const TYPES = [
    { value: 'single', title: t('typeSingle'), text: t('mixSingleText') },
    { value: 'serial', title: t('typeSerial'), text: t('typeSerialText') },
  ];
  const OPPONENT_TYPES = [
    { value: 'single', title: t('typeSingle'), text: t('opponentSingleText') },
    { value: 'serial', title: t('typeSerial'), text: t('opponentSerialText') },
  ];
  const WORDCALC_TYPES = [
    { value: 'single', title: t('typeSingle'), text: t('wordcalcSingleText') },
    { value: 'serial', title: t('typeSerial'), text: t('wordcalcSerialText') },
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
        router.push(inviteFor ? `/room/${code}?invite=${encodeURIComponent(inviteFor)}` : `/room/${code}`);
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  // Single or serial was chosen: the mode is the card picked on step 2 (Klasik, a clue mode,
  // Bir kelime bir işlem, Rakibine sor); word lengths are picked at random by the server.
  const start = (type) => run({ mode: length, type });
  // "Oyuncu bul": straight into the search (type and length random). Elsewhere: single / serial first.
  const startOpponent = () => (mode === 'match' ? run({ mode: 'opponent' }) : goLength(OPPONENT));
  const startLiar = () => run({ mode: 'liar' });
  const startLetters = () => run({ mode: 'letters' });

  // The mode cards after the classic lengths (solo) or after Klasik (multiplayer). In "Oyuncu bul"
  // and "Arkadaşlarınla oyna" every card starts at once (length and single/serial are picked at
  // random); playing alone, the clue modes and Bir kelime bir işlem ask single/serial.
  function modeCards() {
    const solo = mode === 'solo';
    // single / serial is chosen next, except in "Oyuncu bul" (picked at random there)
    const step3 = (value) => (mode === 'match' ? () => run({ mode: value }) : () => goLength(value));
    const multiOnly = (props) =>
      solo ? { ...props, disabled: true, tip: t('multiOnly'), note: <span className="muted">{t('multiOnlyHint')}</span> } : props;
    // order on the menu (Klasik is its own card above): Kelime anlamı, Deyim, Yalancıyı bul, Kelime avı,
    // Rakibine sor, Bir kelime bir işlem, Kelime türet, Kelime Kasırgası, Atasözü
    const cards = [
      { key: 'meaning', cls: 'meaning-card', title: t('meaningTitle'), text: t('meaningText', { n: MEANING_MAX_GUESSES }), onClick: step3(MEANING) },
      { key: 'idiom', cls: 'idiom-card', title: t('idiomTitle'), text: t('idiomText', { n: MEANING_MAX_GUESSES }), onClick: step3(IDIOM) },
      multiOnly({ key: 'liar', cls: 'liar-card', title: t('liarTitle'), text: t('liarText', { m: LIAR_ROUND_SECONDS / 60, p: LIAR_MIN_PLAYERS }), onClick: startLiar }),
      { key: 'grid', cls: 'grid-card', title: t('gridTitle'), text: t('gridText', { m: GRID_SECONDS / 60 }), onClick: () => run({ mode: 'grid' }) },
      multiOnly({ key: 'opponent', cls: 'opponent-card', title: t('opponentTitle'), text: t('opponentText'), onClick: startOpponent }),
      { key: 'wordcalc', cls: 'wordcalc-card', title: t('wordcalcTitle'), text: t('wordcalcText', { s: WORDCALC_STAGE_SECONDS }), onClick: step3(WORDCALC) },
      { key: 'letters', cls: 'letters-card', title: t('lettersTitle'), text: t('lettersText', { m: LETTERS_SECONDS / 60 }), onClick: startLetters },
      { key: 'tornado', cls: 'tornado-card', title: t('tornadoTitle'), text: t('tornadoText', { s: TORNADO_ROUND_SECONDS, n: TORNADO_ROUNDS }), onClick: () => run({ mode: 'tornado' }) },
      { key: 'proverb', cls: 'proverb-card', title: t('proverbTitle'), text: t('proverbText', { n: MEANING_MAX_GUESSES }), onClick: step3(PROVERB) },
    ];
    // Alone, the multiplayer-only modes (Yalancıyı bul, Rakibine sor) can't be played: at the end of the list
    if (solo) cards.sort((a, b) => Number(Boolean(a.disabled)) - Number(Boolean(b.disabled)));
    return cards.map((c) => (
      <button key={c.key} className={`choice ${c.cls}`} disabled={busy || c.disabled} onClick={c.onClick} title={c.tip}>
        <strong>{c.title}</strong>
        <span>{c.text}</span>
        {c.note}
        {badge({ mode: c.key })}
      </button>
    ));
  }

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

      {inviteFor && mode === 'multi' && <p className="invite-note card">{t('inviteChooseGame', { name: inviteFor })}</p>}

      <ol className="steps">
        <li className={step === 1 ? 'current' : 'done'}>{t('stepMode')}</li>
        <li className={step === 2 ? 'current' : step > 2 ? 'done' : ''}>{t('stepGame')}</li>
        {mode !== 'match' && <li className={step === 3 ? 'current' : ''}>{t('stepType')}</li>}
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
        // Klasik first, then the other modes. The word length is always picked at random (4-8);
        // in "Oyuncu bul" single/serial too, elsewhere the player picks it on the next step.
        <div className="choices three">
          <button
            className="choice classic-card"
            disabled={busy}
            onClick={() => (mode === 'match' ? run({ mode: 'classic' }) : goLength(CLASSIC))}
          >
            <strong>{t('classicTitle')}</strong>
            <span>{t(mode === 'match' ? 'matchClassicText' : 'classicText')}</span>
            {badge({ mode: 'classic' })}
          </button>
          {modeCards()}
        </div>
      )}

      {step === 3 && (
        <div className="choices">
          {(length === WORDCALC ? WORDCALC_TYPES : length === OPPONENT ? OPPONENT_TYPES : CLUE.includes(length) ? CLUE_TYPES : TYPES).map((c) => (
            <button key={c.value} className="choice" disabled={busy} onClick={() => start(c.value)}>
              <strong>{c.title}</strong>
              <span>{c.text}</span>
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
        <Link href="/arkadaslar">{t('friendsLink')}</Link>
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
          <li>
            <strong>{t('gridTitle')}:</strong> {t('rulesGrid', { m: GRID_SECONDS / 60 })}
          </li>
          <li>
            <strong>{t('tornadoTitle')}:</strong> {t('rulesTornado', { n: TORNADO_ROUNDS, s: TORNADO_ROUND_SECONDS })}
          </li>
          <li>
            <strong>{t('wordcalcTitle')}:</strong> {t('rulesWordcalc', { s: WORDCALC_STAGE_SECONDS })}
          </li>
          {showMatch && <li>{t('rulesMatch', { s: MATCH_COUNTDOWN_SECONDS })}</li>}
          <li>{t('rulesReset')}</li>
        </ul>
      </details>
    </div>
  );
}
