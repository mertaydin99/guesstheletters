'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

// What the phone's back button does in the Android app (MainActivity asks window.__guessBack()):
//   1. an open window (how to play, a player's menu) → close it
//   2. on the home page, a later menu step → the previous step
//   3. on any other page → the page before it (or the home page when there is none)
//   4. on the home page's first step → 'exit' (the app closes)
// In a normal browser nothing calls it, so it changes nothing there.

const visited = []; // pages opened in this visit, newest last (survives page changes, not a reload)

/** The previous page of this visit, or the home page when this is the first one. */
function goBack(router) {
  if (visited.length > 1) window.history.back();
  else router.replace('/');
}

export default function AppBack() {
  const pathname = usePathname();
  const router = useRouter();
  const current = useRef(pathname);
  current.current = pathname;

  useEffect(() => {
    if (visited[visited.length - 2] === pathname) visited.pop(); // went back
    else if (visited[visited.length - 1] !== pathname) visited.push(pathname);
  }, [pathname]);

  useEffect(() => {
    window.__guessBack = () => {
      if (document.querySelector('.modal-backdrop')) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return 'handled';
      }
      if (current.current === '/') {
        return typeof window.__menuBack === 'function' && window.__menuBack() ? 'handled' : 'exit';
      }
      goBack(router);
      return 'handled';
    };
    return () => {
      delete window.__guessBack;
    };
  }, [router]);

  return null;
}

/**
 * The big back button at the top left of every screen but the main one (website and app):
 *   other pages          → the page before this one, or the home page when the visit started there
 *   home page menu steps → the previous step (letter count → mode, single/serial → letter count)
 *   home page, first step (the main screen) → no button
 */
export function BackButton({ label }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuStep, setMenuStep] = useState(1);

  useEffect(() => {
    const read = () => setMenuStep(Number(window.__menuStep) || 1);
    read();
    window.addEventListener('kelime:menustep', read);
    return () => window.removeEventListener('kelime:menustep', read);
  }, [pathname]);

  // The button stays just under the top bar while the page scrolls (position: sticky in
  // globals.css); the top bar's height changes with the screen width, so it is measured here.
  useEffect(() => {
    const bar = document.querySelector('.topbar');
    if (!bar) return undefined;
    const set = () => document.documentElement.style.setProperty('--topbar-h', `${Math.round(bar.getBoundingClientRect().height)}px`);
    set();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null;
    ro?.observe(bar);
    window.addEventListener('resize', set);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', set);
    };
  }, []);

  const home = pathname === '/';
  if (home && menuStep <= 1) return null;
  const onClick = () => {
    if (home) {
      if (typeof window.__menuBack === 'function') window.__menuBack();
    } else goBack(router);
  };
  return (
    <div className="backbar">
      <button type="button" className="back-button" onClick={onClick} aria-label={label}>
        <span className="back-arrow" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" focusable="false">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="back-label">{label}</span>
      </button>
    </div>
  );
}
