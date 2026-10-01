'use client';

import { useCallback, useEffect, useState } from 'react';
import { TUTORIALS, TUTORIAL_MODES, TUTORIAL_TITLE } from '@/lib/tutorials';
import { useLang } from './LangProvider';

const SEEN = (mode) => `kelime_tutorial_${mode}`;
const STATUS = { g: 'correct', y: 'present', b: 'absent', n: 'filled' };

function seen(mode) {
  try {
    return localStorage.getItem(SEEN(mode)) === '1';
  } catch {
    return true; // no storage (private mode): don't show it on every visit
  }
}
function markSeen(mode) {
  try {
    localStorage.setItem(SEEN(mode), '1');
  } catch {
    // ignore
  }
}

/**
 * The "how to play" slides of one mode, opened automatically the first time the player meets that
 * mode on this device. Returns [open, show, hide] for a "?" button.
 */
export function useTutorial(mode, auto = true) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (auto && mode && !seen(mode)) setOpen(true);
  }, [mode, auto]);
  const show = useCallback(() => setOpen(true), []);
  const hide = useCallback(() => {
    markSeen(mode);
    setOpen(false);
  }, [mode]);
  return [open, show, hide];
}

/** Small round "?" button that opens a tutorial. */
export function HelpButton({ onClick }) {
  const { t } = useLang();
  return (
    <button type="button" className="help-button" onClick={onClick} aria-label={t('howToPlay')} title={t('howToPlay')}>
      ?
    </button>
  );
}

/**
 * The slides, as a card on top of the page. `mode`: one mode; `all`: every mode, with tabs to pick
 * one (from the menu's "How to play").
 */
export default function Tutorial({ mode = 'classic', all = false, onClose }) {
  const { t } = useLang();
  const [current, setCurrent] = useState(mode);
  const [i, setI] = useState(0);
  const slides = TUTORIALS[current] ?? TUTORIALS.classic;
  const slide = slides[Math.min(i, slides.length - 1)];
  const last = i >= slides.length - 1;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, slides.length - 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, slides.length]);

  function pick(m) {
    setCurrent(m);
    setI(0);
  }

  return (
    <div className="modal-backdrop tutorial-backdrop" role="presentation" onClick={onClose}>
      <div className="modal card tutorial" role="dialog" aria-modal="true" aria-label={t('howToPlay')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span className="tutorial-mode">{t(TUTORIAL_TITLE[current])}</span>
          <button type="button" className="link-button" onClick={onClose} aria-label={t('close')}>
            ✕
          </button>
        </div>
        {all && (
          <div className="tutorial-tabs" role="tablist">
            {TUTORIAL_MODES.map((m) => (
              <button key={m} type="button" role="tab" aria-selected={m === current} className={m === current ? 'active' : ''} onClick={() => pick(m)}>
                {t(TUTORIAL_TITLE[m])}
              </button>
            ))}
          </div>
        )}
        <div className="tutorial-slide" key={`${current}-${i}`}>
          {slide.demo && <Demo demo={slide.demo} t={t} />}
          <h2>{t(slide.title)}</h2>
          <p>{t(slide.text)}</p>
        </div>
        <div className="tutorial-dots" aria-hidden="true">
          {slides.map((_, n) => (
            <span key={n} className={n === i ? 'on' : ''} />
          ))}
        </div>
        <div className="tutorial-nav">
          <button type="button" onClick={() => setI((n) => n - 1)} disabled={i === 0}>
            {t('tutPrev')}
          </button>
          {last ? (
            <button type="button" className="primary" onClick={onClose}>
              {t('tutDone')}
            </button>
          ) : (
            <button type="button" className="primary" onClick={() => setI((n) => n + 1)}>
              {t('tutNext')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** A fixed mix-up of the letters (the same every time, so the picture doesn't jump). */
function shuffled(letters) {
  const order = [3, 7, 1, 9, 0, 5, 2, 8, 4, 6].filter((n) => n < letters.length);
  return [...order.map((n) => letters[n]), ...letters.slice(10)];
}

/** The little picture of a slide: cards, a clue, an idiom, letters, a chat … */
function Demo({ demo, t }) {
  if (demo.type === 'tiles') {
    const letters = Array.from(t(demo.word));
    return (
      <div className="demo-row" style={{ '--cols': letters.length }}>
        {letters.map((ch, n) => (
          <span key={n} className={`tile ${STATUS[demo.pattern[n]] ?? 'filled'}`} style={{ animationDelay: `${n * 110}ms` }}>
            {ch}
          </span>
        ))}
      </div>
    );
  }
  if (demo.type === 'legend') {
    return (
      <div className="demo-legend">
        {[
          ['correct', 'A'],
          ['present', 'B'],
          ['absent', 'C'],
        ].map(([s, ch]) => (
          <span key={s} className={`tile ${s}`}>
            {ch}
          </span>
        ))}
      </div>
    );
  }
  if (demo.type === 'lengths') {
    return (
      <div className="demo-lengths">
        {[4, 6, 8].map((n) => (
          <div key={n} className="demo-row small" style={{ '--cols': n }}>
            {Array.from({ length: n }, (_, k) => (
              <span key={k} className="tile" />
            ))}
          </div>
        ))}
      </div>
    );
  }
  if (demo.type === 'clue') {
    const n = Array.from(t(demo.letters)).length;
    return (
      <div className="demo-stack">
        <div className="clue">
          <span className="label">{t(demo.label)}</span>
          <p>{t(demo.clue)}</p>
        </div>
        <div className="demo-row small" style={{ '--cols': n }}>
          {Array.from({ length: n }, (_, k) => (
            <span key={k} className="tile" />
          ))}
        </div>
      </div>
    );
  }
  if (demo.type === 'phrase') {
    return (
      <div className="clue phrase-clue">
        <p className="phrase">{t(demo.phrase)}</p>
        <p>{t(demo.meaning)}</p>
      </div>
    );
  }
  if (demo.type === 'hint') {
    const letters = Array.from(t(demo.word));
    return (
      <div className="hint-row" style={{ '--cols': letters.length }}>
        {letters.map((ch, n) => (
          <span key={n} className={`hint-tile ${demo.shown.includes(n) ? 'shown' : ''}`}>
            {demo.shown.includes(n) ? ch : ''}
          </span>
        ))}
      </div>
    );
  }
  if (demo.type === 'letters') {
    return (
      <div className="demo-letters">
        {shuffled(Array.from(t(demo.letters))).map((ch, n) => (
            <span key={n} className="ltile">
              {ch}
            </span>
          ))}
      </div>
    );
  }
  if (demo.type === 'grid') {
    // A small grid with a word in it (the demo word, left to right in the middle row).
    const word = Array.from(t(demo.words));
    const filler = 'KMRTSLNAEO';
    return (
      <div className="wgrid demo-grid" style={{ '--n': 6 }} aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => {
          const r = Math.floor(i / 6);
          const c = i % 6;
          const inWord = r === 2 && c < word.length;
          return (
            <span key={i} className={`wcell ${inWord ? 'hit' : ''}`}>
              {inWord ? word[c] : filler[(i * 7) % filler.length]}
            </span>
          );
        })}
      </div>
    );
  }
  if (demo.type === 'rules') {
    return (
      <div className="demo-rules" aria-hidden="true">
        <span className="trule mini"><strong>{t('tRuleHas', { l: 'A' })}</strong></span>
        <span className="trule mini"><strong>{t('tRuleNot', { l: 'A' })}</strong></span>
        <span className="trule mini rev"><strong>{t('tRuleRev')}</strong></span>
      </div>
    );
  }
  if (demo.type === 'calc') {
    return (
      <div className="demo-calc" aria-hidden="true">
        <div className="wc-target mini"><strong>253</strong></div>
        <div className="wc-numbers">
          {[3, 7, 2, 9, 25, 100].map((n) => (
            <span key={n} className={`wc-num ${[100, 25, 2, 3].includes(n) ? 'used' : ''}`}>{n}</span>
          ))}
        </div>
        <span className="muted small">100 + 25 = 125 · 125 × 2 = 250 · 250 + 3 = 253</span>
      </div>
    );
  }
  if (demo.type === 'roles') {
    return (
      <div className="demo-roles">
        <span className="role crew">
          <span className="word">{t('tutDemoWord')}</span>
        </span>
        <span className="role imposter">?</span>
      </div>
    );
  }
  if (demo.type === 'chat') {
    return (
      <ul className="chat-list demo-chat">
        <li>
          <strong>ayse</strong> {t('tutChatA')}
        </li>
        <li>
          <strong>mert</strong> {t('tutChatB')}
        </li>
      </ul>
    );
  }
  return null;
}
