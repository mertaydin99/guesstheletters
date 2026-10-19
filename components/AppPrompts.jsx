'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { inApp } from '@/lib/app-bridge';
import { useLang } from './LangProvider';

// Two small pop-ups about the Android app:
//  - In the app: "Rate the game" after every 5 finished games (a series counts as 3), opening the game's Google Play page.
//    Not shown again after the player tapped "Rate" (or "Don't ask again").
//  - On the website (not in the app, not on iPhone/iPad): "Get the app" once on the home page, and
//    after every finished game (one single game or one whole series).
//  - Opening a friend's invite link on an Android phone's browser: "Open in the app" (the app if it's
//    installed, otherwise its Google Play page), or keep playing on the web.
// What was already shown is kept in this browser (localStorage); without it nothing is shown.

import { KEY_GET_HOME, KEY_RATE, PLAY_URL, appIntentUrl, countFinished, countForGetApp, inviteCodeFrom } from '@/lib/app-prompts';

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

/** In the Android app: "Rate the game" after every 5 finished games (a series counts as 3). */
export function RatePrompt() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!inApp()) return undefined;
    let timer;
    const onFinished = (e) => {
      const d = e.detail ?? {};
      if (!countFinished(d.id ?? (d.room ? `room:${d.room}` : ''), { read, write }, d.parts ?? 1)) return;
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

// the address this page load started at (the invite link, before any moving around in the site)
const landing = typeof window !== 'undefined' ? { path: window.location.pathname, search: window.location.search } : null;
let landingChecked = false;

const appleDevice = () =>
  /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** On the website: "Get the Android app" once on the home page, and after every finished game. */
export function GetAppPrompt() {
  const { t } = useLang();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [invite, setInvite] = useState('');

  // opened from an invite link on an Android phone: offer to open the room in the app
  useEffect(() => {
    if (landingChecked || !landing || inApp() || !/Android/i.test(navigator.userAgent)) return;
    landingChecked = true;
    const code = inviteCodeFrom(landing.path, landing.search);
    if (code) {
      setInvite(code);
      setOpen(true);
    }
  }, []);

  // the first visit to the home page
  useEffect(() => {
    if (pathname !== '/' || inApp() || appleDevice() || read(KEY_GET_HOME)) return undefined;
    if (landing && inviteCodeFrom(landing.path, landing.search)) return undefined; // the invite pop-up instead
    const timer = setTimeout(() => {
      if (write(KEY_GET_HOME, 'shown')) setOpen(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    // the app is for Android: not on iPhone / iPad
    if (inApp() || appleDevice()) return undefined;
    let timer;
    const onFinished = (e) => {
      const d = e.detail ?? {};
      if (!countForGetApp(d.id ?? (d.room ? `room:${d.room}` : ''), d.parts ?? 1, { read, write })) return;
      // a moment on the result first
      timer = setTimeout(() => setOpen(true), 2000);
    };
    window.addEventListener('kelime:game-finished', onFinished);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('kelime:game-finished', onFinished);
    };
  }, []);

  if (!open) return null;
  const close = () => {
    setOpen(false);
    setInvite('');
  };
  if (invite) {
    return (
      <Popup icon="📱" id="getapp-title" title={t('inviteAppTitle')} text={t('inviteAppText')} onClose={close}>
        <a className="button primary big full" href={appIntentUrl(invite)} onClick={close}>
          {t('inviteAppButton')}
        </a>
        <button type="button" className="full" onClick={close}>
          {t('getAppLater')}
        </button>
      </Popup>
    );
  }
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
