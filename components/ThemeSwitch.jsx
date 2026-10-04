'use client';

import { useEffect, useState } from 'react';
import { THEME_COLORS, THEME_COOKIE, themeOf } from '@/lib/theme';
import { appBridge } from '@/lib/app-bridge';
import { useLang } from './LangProvider';

// Light / dark look (lib/theme.js). The choice is a cookie, read by the server for the next page;
// on this page it's applied at once: <html data-theme>, the browser bar colour, and in the Android
// app the status and navigation bars (KelimeApp.setTheme).

const currentMode = () => themeOf(document.documentElement.dataset.themeMode);

/** Is the device in dark mode? (In the Android app, the app knows better than the web view.) */
function deviceDark() {
  const app = appBridge();
  if (app && typeof app.isNightMode === 'function') {
    try {
      return Boolean(app.isNightMode());
    } catch {
      // older app: fall through
    }
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

const isDark = (mode) => mode === 'dark' || (mode === 'auto' && deviceDark());

function paint(mode) {
  const root = document.documentElement;
  root.dataset.themeMode = mode;
  const dark = isDark(mode);
  // In the app "auto" is decided here (the web view doesn't always follow the phone); in a browser
  // "auto" stays with the CSS media query, so it also follows a later change of the device setting.
  if (mode === 'auto' && !appBridge()) delete root.dataset.theme;
  else root.dataset.theme = dark ? 'dark' : 'light';
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    if (mode === 'auto' && !appBridge()) {
      meta.setAttribute('content', meta.getAttribute('media')?.includes('dark') ? THEME_COLORS.dark : THEME_COLORS.light);
    } else meta.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light);
  }
  const app = appBridge();
  if (app && typeof app.setTheme === 'function') {
    try {
      app.setTheme(mode);
    } catch {
      // ignore
    }
  }
}

function choose(mode) {
  document.cookie = `${THEME_COOKIE}=${mode}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  paint(mode);
  window.dispatchEvent(new CustomEvent('kelime:theme', { detail: { mode } }));
}

/** In the layout: applies the saved look once the page runs (the app's bars, "auto" in the app). */
export function ThemeSync({ initial }) {
  useEffect(() => {
    paint(themeOf(initial));
    // the Android app tells us when the phone switches dark mode (for "auto")
    window.__kelimeThemeChanged = () => paint(currentMode());
    return () => {
      delete window.__kelimeThemeChanged;
    };
  }, [initial]);
  return null;
}

function useMode() {
  const [mode, setMode] = useState('auto');
  useEffect(() => {
    setMode(currentMode());
    const on = (e) => setMode(themeOf(e.detail?.mode));
    window.addEventListener('kelime:theme', on);
    return () => window.removeEventListener('kelime:theme', on);
  }, []);
  return mode;
}

/** Account page: Automatic / Light / Dark. */
export default function ThemeSwitch() {
  const { t } = useLang();
  const mode = useMode();
  return (
    <div className="card theme-card">
      <h2>{t('themeTitle')}</h2>
      <div className="tabs theme-tabs" role="radiogroup" aria-label={t('themeTitle')}>
        {[
          ['auto', 'themeAuto'],
          ['light', 'themeLight'],
          ['dark', 'themeDark'],
        ].map(([value, key]) => (
          <button key={value} type="button" role="radio" aria-checked={mode === value} className={mode === value ? 'active' : ''} onClick={() => choose(value)}>
            {t(key)}
          </button>
        ))}
      </div>
      <p className="muted small">{t('themeNote')}</p>
    </div>
  );
}

/** Footer: one tap between light and dark. */
export function ThemeToggle() {
  const { t } = useLang();
  const mode = useMode();
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(isDark(mode)), [mode]);
  return (
    <button type="button" className="link-button theme-toggle" onClick={() => choose(dark ? 'light' : 'dark')}>
      {dark ? `☀️ ${t('themeLight')}` : `🌙 ${t('themeDark')}`}
    </button>
  );
}
