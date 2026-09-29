'use client';

import { useEffect, useState } from 'react';
import { SHOW_ONLINE_COUNT } from '@/lib/features';
import { LOCALES } from '@/lib/lang';
import { useLang } from './LangProvider';

const HEARTBEAT_MS = 60 * 1000; // lib/presence.js HEARTBEAT_SECONDS

/**
 * "5 oyuncu online / 5 players online" in the top bar, on the website and in the Android app.
 * Checking in also marks this player as online. Only while the page is visible.
 */
export default function OnlineCount() {
  const { lang, t } = useLang();
  const active = SHOW_ONLINE_COUNT;
  const [count, setCount] = useState(null);

  useEffect(() => {
    if (!active) return undefined;
    let stop = false;
    let timer = null;
    const beat = async () => {
      clearTimeout(timer);
      if (stop || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/presence', { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          if (!stop && Number.isFinite(data.online)) setCount(data.online);
        }
      } catch {
        // offline for a moment: keep the last number
      }
      if (!stop) timer = setTimeout(beat, HEARTBEAT_MS);
    };
    const onVisible = () => document.visibilityState === 'visible' && beat();
    beat();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active]);

  if (!active || !count) return null;
  const n = count.toLocaleString(LOCALES[lang] ?? 'tr-TR');
  return (
    <span className="online" title={t('onlineTitle')} aria-live="polite">
      <span className="online-dot" aria-hidden="true" />
      {count === 1 ? t('onlineOne') : t('onlineN', { n })}
    </span>
  );
}
