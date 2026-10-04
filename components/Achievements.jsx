'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/client';
import { modeNameFor } from '@/lib/i18n';
import { TIER_COLORS, achievementByCode, achievementGoal, achievementName } from '@/lib/achievements-catalog';
import Medal from './Medal';
import { useLang } from './LangProvider';

const EVERY_MS = 60 * 1000; // online wins settle when the other players finish: look again now and then
const MIN_GAP_MS = 8 * 1000;
const SHOW_MS = 5200;
const MANY = 3; // more than this at once: one card "12 new achievements!"

/**
 * Başarımlar pop-up (logged-in players, website and Android app): after a game ends, on page
 * changes and every minute, asks the server for achievements unlocked and not shown yet, and shows
 * them one by one as a card at the top of the screen. Never while a game is being played.
 */
export default function AchievementWatcher() {
  const { lang, t } = useLang();
  const pathname = usePathname() ?? '';
  const [queue, setQueue] = useState([]);
  const [leaving, setLeaving] = useState(false);
  const nextKey = useRef(1);
  const lastCheck = useRef(0);
  const timer = useRef(null);

  // A game page counts as "playing" until the game tells it ended ('kelime:game-finished');
  // a room tells with 'kelime:busy'.
  const [finishedOn, setFinishedOn] = useState(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const inGame = pathname.startsWith('/game/') && finishedOn !== pathname;
  const paused = inGame || (pathname.startsWith('/room/') && roomBusy);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const check = useCallback(async (force = false) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => check(), EVERY_MS);
    if (pausedRef.current || document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (!force && now - lastCheck.current < MIN_GAP_MS) return;
    lastCheck.current = now;
    try {
      const data = await api('/api/achievements/check', { method: 'POST' });
      // the highest tier first (the summary card shows it)
      const codes = (data?.fresh ?? [])
        .filter((c) => achievementByCode(c))
        .sort((a, b) => achievementByCode(b).tier - achievementByCode(a).tier);
      if (!codes.length) return;
      const items =
        codes.length > MANY
          ? [{ key: nextKey.current++, codes }]
          : codes
              .slice()
              .reverse() // lower tiers first, the best one last
              .map((code) => ({ key: nextKey.current++, codes: [code] }));
      setQueue((list) => [...list, ...items]);
    } catch {
      // offline for a moment: next time
    }
  }, []);

  useEffect(() => {
    const onBusy = (e) => setRoomBusy(Boolean(e.detail?.busy));
    const onFinished = () => {
      setFinishedOn(window.location.pathname);
      setTimeout(() => check(true), 1200); // after the end screen has appeared
    };
    const onVisible = () => document.visibilityState === 'visible' && check();
    window.addEventListener('kelime:busy', onBusy);
    window.addEventListener('kelime:game-finished', onFinished);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('kelime:busy', onBusy);
      window.removeEventListener('kelime:game-finished', onFinished);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [check]);

  // page changes (leaving a game, a room's game ending): look again shortly after
  useEffect(() => {
    if (paused) return undefined;
    const id = setTimeout(() => check(), 1500);
    return () => clearTimeout(id);
  }, [pathname, paused, check]);

  const current = queue[0] ?? null;

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => {
      setLeaving(false);
      setQueue((list) => list.slice(1));
    }, 260);
  }, []);

  useEffect(() => {
    if (!current) return undefined;
    const id = setTimeout(dismiss, current.codes.length > 1 ? SHOW_MS + 1500 : SHOW_MS);
    return () => clearTimeout(id);
  }, [current, dismiss]);

  if (!current) return null;
  const many = current.codes.length > 1;
  const best = achievementByCode(current.codes[0]);
  const color = TIER_COLORS[best.tier];
  const modeLabel = best.mode === 'all' ? t('achGeneral') : modeNameFor(lang, best.mode);

  return (
    <div className="ach-toast-wrap" role="status" aria-live="polite">
      <div
        key={current.key}
        className={`ach-toast${leaving ? ' leaving' : ''}`}
        style={{ '--tier': color, '--show-ms': `${many ? SHOW_MS + 1500 : SHOW_MS}ms` }}
      >
        <Link href="/basarimlar" className="ach-toast-link" onClick={() => setQueue([])}>
          <span className="ach-toast-medal">
            <span className="ach-spark s1" />
            <span className="ach-spark s2" />
            <span className="ach-spark s3" />
            <span className="ach-spark s4" />
            <Medal tier={best.tier} size={58} />
          </span>
          <span className="ach-toast-text">
            <span className="ach-kicker">{many ? t('achMany', { n: current.codes.length }) : t('achUnlocked')}</span>
            <strong className="ach-name">{achievementName(lang, best)}</strong>
            <span className="ach-goal">
              {modeLabel} · {achievementGoal(lang, best)}
            </span>
            {many && (
              <span className="ach-mini-row" aria-hidden="true">
                {current.codes.slice(1, 8).map((code) => (
                  <Medal key={code} tier={achievementByCode(code).tier} size={20} />
                ))}
                {current.codes.length > 8 && <span className="ach-more">+{current.codes.length - 8}</span>}
              </span>
            )}
          </span>
        </Link>
        <button type="button" className="ach-toast-close" aria-label={t('close')} onClick={dismiss}>
          ×
        </button>
        <span className="ach-toast-timer" aria-hidden="true" />
      </div>
    </div>
  );
}
