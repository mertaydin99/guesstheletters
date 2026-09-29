// Browser-side fetch helper for the JSON API.
import { gameLabelFor, t } from './i18n.js';
import { langOf } from './lang.js';

function pageLang() {
  return langOf(typeof document !== 'undefined' ? document.documentElement.lang : 'tr');
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    // empty or non-JSON body
  }
  if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/api/auth/')) {
    window.location.href = `/?next=${encodeURIComponent(window.location.pathname)}`;
  }
  if (!res.ok) {
    const err = new Error(data?.error || t(pageLang(), 'genericError'));
    err.status = res.status;
    throw err;
  }
  return data;
}

export function formatSeconds(total) {
  const s = Math.max(0, Math.floor(total));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Short label for a game or room in the interface language, e.g. "6 harf · Seri (5 kelime)". */
export function gameLabel(game, lang = pageLang()) {
  return gameLabelFor(lang, game);
}
