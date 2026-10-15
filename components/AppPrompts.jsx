'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { inApp } from '@/lib/app-bridge';
import { useLang } from './LangProvider';

// Two small pop-ups about the Android app:
//  - In the app: "Rate the game" after every 5th finished game, opening the game's Google Play page.
//    Not shown again after the player tapped "Rate" (or "Don't ask again").
//  - On the website (not in the app): "Get the app" once, on the main page only.
// What was already shown is kept in this browser (localStorage); without it nothing is shown.

import { KEY_GET, KEY_RATE, PLAY_URL, countFinished } from '@/lib/app-prompts';

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function Popup({ icon, title, text, children, onClose, id }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop invite-backdrop" role="presentation" onClick={onClose}>
      <div className="modal card invite-popup" role="dialog" aria-modal="true" aria-labelledby={id} onClick={(e) => e.stopPropagation()}>
        <div className="invite-icon" aria-hidden="true">
          {icon}
        </div>
        <h2 id={id}>{title}</h2>
        <p className="invite-text">{text}</p>
        {children}
      </div>
    </div>
  );
}

/** In the Android app: "Rate the game" after every 5th finished game. */
export function RatePrompt() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!inApp()) return undefined;
    let timer;
    const onFinished = (e) => {
      const d = e.detail ?? {};
      if (!countFinished(d.id ?? (d.room ? `room:${d.room}` : ''), { read, write })) return;
      // a moment on the result first
      timer = setTimeout(() => setOpen(true), 2500);
    };
    window.addEventListener('kelime:game-finished', onFinished);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('kelime:game-finished', onFinished);
    };
  }, []);

  if (!open) return null;
  const close = () => setOpen(false);
  const done = () => {
    write(KEY_RATE, 'done');
    setOpen(false);
  };
  return (
    <Popup icon="⭐" id="rate-title" title={t('rateTitle')} text={t('rateText')} onClose={close}>
      <a className="button primary big full" href={PLAY_URL} target="_blank" rel="noopener noreferrer" onClick={done}>
        ★★★★★ {t('rateNow')}
      </a>
      <button type="button" className="full" onClick={close}>
        {t('inviteLater')}
      </button>
      <button type="button" className="link-button small" onClick={done}>
        {t('rateNever')}
      </button>
    </Popup>
  );
}

/** On the website's main page, once: "Get the Android app". */
export function GetAppPrompt() {
  const { t } = useLang();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (pathname !== '/' || inApp() || read(KEY_GET)) return undefined;
    // the app is for Android: not on iPhone / iPad
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return undefined;
    const timer = setTimeout(() => {
      if (write(KEY_GET, 'shown')) setOpen(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [pathname]);

  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <Popup icon="📱" id="getapp-title" title={t('getAppTitle')} text={t('getAppText')} onClose={close}>
      <a className="button primary big full" href={PLAY_URL} target="_blank" rel="noopener noreferrer" onClick={close}>
        {t('getAppButton')}
      </a>
      <button type="button" className="full" onClick={close}>
        {t('getAppLater')}
      </button>
    </Popup>
  );
}
