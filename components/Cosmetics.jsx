'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { appAds } from '@/lib/app-bridge';
import {
  COSMETICS,
  COSMETIC_KINDS,
  DEFAULT_LOOK,
  LOOK_COOKIE,
  PREMIUM_COUNT,
  allowedLook,
  cosmetic,
  cosmeticName,
  parseLook,
  serializeLook,
} from '@/lib/cosmetics';
import { celebrate, keySound } from '@/lib/look-fx';
import Board from './Board';
import { useLang } from './LangProvider';

// Kozmetikler (lib/cosmetics.js): the look is a cookie (read by the server for the next page) and
// <html data-*> attributes (this page). Premium choices need "Reklamları kaldır" (Android app).

/** The look shown now, from <html data-*>. */
function readLook() {
  const d = document.documentElement.dataset;
  return parseLook(COSMETIC_KINDS.map((k) => d[k] ?? DEFAULT_LOOK[k]).join('.'));
}

function applyLook(look) {
  const d = document.documentElement.dataset;
  for (const k of COSMETIC_KINDS) {
    if (look[k] && look[k] !== DEFAULT_LOOK[k]) d[k] = look[k];
    else delete d[k];
  }
}

function saveLook(look) {
  document.cookie = `${LOOK_COOKIE}=${serializeLook(look)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  applyLook(look);
}

/**
 * Are the premium cosmetics open? On the website (desktop and mobile) always; in the Android app only
 * with "Reklamları kaldır" (an app without the ads bridge can't sell it, so it's open there too).
 */
function cosmeticsOpen() {
  const ads = appAds();
  return !ads || ads.adFree();
}

/** Has this player unlocked the premium cosmetics? */
export function useUnlocked() {
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => {
    setUnlocked(cosmeticsOpen());
    const on = (e) => setUnlocked(Boolean(e.detail?.free) || cosmeticsOpen());
    window.addEventListener('kelime:adfree', on);
    return () => window.removeEventListener('kelime:adfree', on);
  }, []);
  return unlocked;
}

/**
 * In the layout, on every page: premium choices only with the purchase; the app's purchase answer
 * (window.__kelimeAdFree) as a 'kelime:adfree' event for everyone; and the celebration when a word is found.
 */
export function LookSync() {
  useEffect(() => {
    window.__kelimeAdFree = (v) => window.dispatchEvent(new CustomEvent('kelime:adfree', { detail: { free: Boolean(v) } }));
    const enforce = () => {
      const look = readLook();
      const ok = allowedLook(look, cosmeticsOpen());
      if (serializeLook(ok) !== serializeLook(look)) saveLook(ok);
    };
    enforce();


    const onFree = () => enforce();
    const onSolved = () => celebrate();
    window.addEventListener('kelime:adfree', onFree);
    window.addEventListener('kelime:solved', onSolved);
    return () => {
      window.removeEventListener('kelime:adfree', onFree);
      window.removeEventListener('kelime:solved', onSolved);
    };
  }, []);
  return null;
}

const ICONS = {
  anim: { flip: '↻', bounce: '⤒', drop: '⇣', pop: '✺', spin: '⟳', glow: '✧' },
  fx: { none: '·', confetti: '🎊', fireworks: '🎆', tulips: '🌷', stars: '✨', letters: '🔤', bubbles: '◌' },
  sound: { off: '🔇', typewriter: '⌨', wood: '🥁', bubble: '💧', piano: '🎹', retro: '👾' },
};

const SAMPLE = {
  tr: { guesses: ['KELAM', 'KALEM'], typed: ['K', 'A'], keys: ['K', 'A', 'L', 'E', 'M', 'İ'] },
  en: { guesses: ['WORDS', 'WORLD'], typed: ['W', 'O'], keys: ['W', 'O', 'R', 'L', 'D', 'S'] },
  de: { guesses: ['WORTE', 'WOLKE'], typed: ['W', 'O'], keys: ['W', 'O', 'L', 'K', 'E', 'R'] },
  fr: { guesses: ['MONDE', 'MOTIF'], typed: ['M', 'O'], keys: ['M', 'O', 'T', 'I', 'F', 'N'] },
  es: { guesses: ['MUNDO', 'MANGO'], typed: ['M', 'A'], keys: ['M', 'A', 'N', 'G', 'O', 'U'] },
  it: { guesses: ['MONDO', 'MOLTO'], typed: ['M', 'O'], keys: ['M', 'O', 'L', 'T', 'N', 'D'] },
};

const pattern = (guess, answer) =>
  [...guess].map((ch, i) => (answer[i] === ch ? 'g' : answer.includes(ch) ? 'y' : 'b')).join('');

/** The /kozmetik page: a live preview and every choice (locked ones can be tried). */
export default function CosmeticsPanel() {
  const { lang, t } = useLang();
  const unlocked = useUnlocked();
  const [ads, setAds] = useState(null);
  const [price, setPrice] = useState('');
  const [saved, setSaved] = useState(DEFAULT_LOOK);
  const [trying, setTrying] = useState(null); // { kind, id }: a locked choice shown for a moment
  const [replay, setReplay] = useState(0);
  const savedRef = useRef(saved);
  savedRef.current = saved;

  useEffect(() => {
    setSaved(readLook());
    const a = appAds();
    setAds(a);
    if (!a) return undefined;
    setPrice(a.price());
    const timer = setInterval(() => setPrice(a.price()), 2000);
    return () => clearInterval(timer);
  }, []);

  // leaving the page while trying: back to the saved look
  useEffect(() => () => applyLook(savedRef.current), []);

  // bought while trying: keep what was being tried
  useEffect(() => {
    if (unlocked && trying) {
      const next = { ...savedRef.current, [trying.kind]: trying.id };
      saveLook(next);
      setSaved(next);
      setTrying(null);
    }
  }, [unlocked, trying]);

  const demo = useCallback((kind, id) => {
    if (kind === 'fx') celebrate(id);
    else if (kind === 'sound') {
      const keys = [...(SAMPLE[lang] ?? SAMPLE.en).guesses[1], 'ENTER'];
      keys.forEach((k, i) => setTimeout(() => keySound(k, id), i * 140));
    } else setReplay((n) => n + 1);
  }, [lang]);

  const choose = (kind, id) => {
    const c = cosmetic(kind, id);
    if (!c) return;
    if (c.free || unlocked) {
      const next = { ...saved, [kind]: id };
      saveLook(next);
      setSaved(next);
      setTrying(null);
    } else {
      setTrying({ kind, id });
      applyLook({ ...saved, [kind]: id });
    }
    demo(kind, id);
  };

  const undo = () => {
    setTrying(null);
    applyLook(saved);
    setReplay((n) => n + 1);
  };

  const shown = trying ? { ...saved, [trying.kind]: trying.id } : saved;
  const sample = SAMPLE[lang] ?? SAMPLE.en;
  const answer = sample.guesses[1];
  const guesses = sample.guesses.map((g) => ({ guess: g, pattern: pattern(g, answer) }));
  const keyStatus = (k) => {
    let best = '';
    for (const g of guesses) {
      [...g.guess].forEach((ch, i) => {
        if (ch !== k) return;
        const s = { g: 'correct', y: 'present', b: 'absent' }[g.pattern[i]];
        if (s === 'correct' || (s === 'present' && best !== 'correct') || (s === 'absent' && !best)) best = s;
      });
    }
    return best;
  };
  const buy = () => ads?.buyRemoveAds();

  return (
    <div className="stack">
      <p className="muted">{t('looksIntro')}</p>

      {unlocked ? (
        <div className="card look-banner ok">
          <p className="look-count">
            ✨ {t(ads ? 'lookUnlocked' : 'lookWebFree')}
          </p>
        </div>
      ) : (
        <div className="card look-banner">
          <h2>{t('lookLockedTitle', { n: PREMIUM_COUNT })}</h2>
          {/* only in the Android app: the website has every cosmetic open */}
          <p className="muted">{t('lookLockedText')}</p>
          <button type="button" className="primary" onClick={buy}>
            {price ? t('removeAdsBuyPrice', { p: price }) : t('removeAdsBuy')}
          </button>
        </div>
      )}

      {trying && (
        <div className="card look-try" role="status">
          <p>{t('lookTrying', { name: cosmeticName(lang, trying.kind, trying.id) })}</p>
          <span className="look-try-actions">
            {ads && (
              <button type="button" className="primary" onClick={buy}>
                {price ? t('removeAdsBuyPrice', { p: price }) : t('removeAdsBuy')}
              </button>
            )}{' '}
            <button type="button" onClick={undo}>
              {t('lookUndo')}
            </button>
          </span>
        </div>
      )}

      <section className="card look-preview" aria-label={t('lookPreview')}>
        <Board key={`${replay}-${shown.anim}-${shown.tiles}-${shown.palette}`} length={5} maxGuesses={3} guesses={guesses} input={sample.typed} showInput />
        <div className="keyboard" style={{ '--kcols': 6 }}>
          <div className="krow">
            {sample.keys.map((k) => (
              <button key={k} type="button" className={`key ${keyStatus(k)}`} onClick={() => keySound(k, shown.sound)}>
                {k}
              </button>
            ))}
          </div>
        </div>
        <div className="row-buttons">
          <button type="button" onClick={() => setReplay((n) => n + 1)}>
            ↻ {t('lookPreview')}
          </button>{' '}
          {shown.fx !== 'none' && (
            <button type="button" onClick={() => celebrate(shown.fx)}>
              {ICONS.fx[shown.fx]} {cosmeticName(lang, 'fx', shown.fx)}
            </button>
          )}
        </div>
      </section>

      {COSMETIC_KINDS.map((kind) => (
        <section key={kind} className="card look-section">
          <h2>{t(`look_${kind}`)}</h2>
          <p className="muted">{t(`look_${kind}Note`)}</p>
          <div className="look-options">
            {COSMETICS[kind].map((c) => {
              const locked = !c.free && !unlocked;
              const selected = saved[kind] === c.id && !(trying && trying.kind === kind);
              const isTrying = trying?.kind === kind && trying.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`look-option${selected ? ' selected' : ''}${isTrying ? ' trying' : ''}`}
                  onClick={() => choose(kind, c.id)}
                  aria-pressed={selected}
                >
                  {selected && <span className="check">✓</span>}
                  {locked && <span className="lock" aria-label="🔒">🔒</span>}
                  <Swatch kind={kind} item={c} />
                  <span>{c.name[lang] ?? c.name.en}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function Swatch({ kind, item }) {
  if (kind === 'tiles') {
    return (
      <span className="look-swatch-tiles" data-look-tiles={item.id} aria-hidden="true">
        <span className="tile filled">A</span>
        <span className="tile correct">B</span>
        <span className="tile present">C</span>
      </span>
    );
  }
  if (kind === 'palette') {
    return (
      <span className="look-swatch-colors" aria-hidden="true">
        {item.colors.map((c) => (
          <span key={c} style={{ background: c }} />
        ))}
      </span>
    );
  }
  return (
    <span className="look-icon" aria-hidden="true">
      {ICONS[kind]?.[item.id] ?? '·'}
    </span>
  );
}
