'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { modeNameFor } from '@/lib/i18n';
import { useLang } from './LangProvider';

const EVERY_MS = 15 * 1000;
const MAX_QUEUE = 5;

/**
 * For logged-in players, on every page except while a game is being played (the game has the
 * player's attention, and it keeps the server quieter): checks in every 15 seconds while the page is visible
 * (this also shows them as online to their friends). Game invites, rematch invites and friend
 * requests open as a pop-up in the middle of the screen, one at a time. The number of friend
 * requests waiting goes to the top bar's friends icon (FriendsNav) as a 'kelime:friends' event.
 */
export default function InviteWatcher() {
  const { lang, t } = useLang();
  const router = useRouter();
  const pathname = usePathname();
  const [queue, setQueue] = useState([]);
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const inviteMs = useRef(10 * 60 * 1000); // an invite is only good for this long (server: INVITE_MINUTES)
  // Waiting invites expire on the page too (e.g. it was hidden for a while): drop them after their time.
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 30 * 1000);
    return () => clearInterval(id);
  }, []);
  const timer = useRef(null);
  const nextId = useRef(1);
  const primary = useRef(null);
  // Paused while a game is being played (a game page, or a room where I'm playing: the room tells
  // with a 'kelime:busy' event); checks again as soon as the game is over or the player leaves.
  const [roomBusy, setRoomBusy] = useState(false);
  useEffect(() => {
    const on = (e) => setRoomBusy(Boolean(e.detail?.busy));
    window.addEventListener('kelime:busy', on);
    return () => window.removeEventListener('kelime:busy', on);
  }, []);
  const paused = /^\/game\//.test(pathname ?? '') || (/^\/room\//.test(pathname ?? '') && roomBusy);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const check = useCallback(async () => {
    clearTimeout(timer.current);
    if (pausedRef.current || document.visibilityState !== 'visible') return;
    try {
      const queued = queueRef.current.filter((x) => x.code).map((x) => x.code);
      const data = await api('/api/friends/poll', { method: 'POST', body: { queued } });
      window.dispatchEvent(new CustomEvent('kelime:friends', { detail: { pending: data.pending ?? 0 } }));
      // invites whose room can no longer be joined (started, ended or closed) are dropped unseen
      const expired = new Set(data.expired ?? []);
      if (data.inviteMinutes) inviteMs.current = data.inviteMinutes * 60 * 1000;
      if (expired.size) setQueue((list) => list.filter((x) => !(x.code && expired.has(x.code))));
      const now = Date.now();
      const fresh = [
        ...(data.invites ?? []).map((i) => ({ type: i.kind === 'rematch' ? 'rematch' : 'invite', ...i, at: now })),
        ...(data.requests ?? []).map((name) => ({ type: 'request', from: name })),
      ];
      if (fresh.length) {
        setQueue((list) => [...list, ...fresh.map((x) => ({ ...x, id: nextId.current++ }))].slice(-MAX_QUEUE));
      }
    } catch {
      // offline for a moment, or logged out: try again later
    }
    timer.current = setTimeout(check, EVERY_MS);
  }, []);

  // the page changed: leaving a game checks right away; entering one stops the checks
  useEffect(() => {
    if (paused) clearTimeout(timer.current);
    else check();
  }, [paused, check]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setClock(Date.now());
      check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [check]);

  // An invite to the room the player is already in needs no pop-up.
  const live = queue.filter((x) => !(x.at && clock - x.at > inviteMs.current));
  const current = live.find((x) => !(x.code && pathname === `/room/${x.code}`)) ?? null;
  const close = useCallback((id) => setQueue((list) => list.filter((x) => x.id !== id)), []);

  useEffect(() => {
    if (!current) return undefined;
    primary.current?.focus();
    const onKey = (e) => e.key === 'Escape' && close(current.id);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, close]);

  if (!current) return null;
  const x = current;
  const go = (href) => {
    close(x.id);
    router.push(href);
  };
  const isRequest = x.type === 'request';
  const title = isRequest ? t('friendRequestTitle') : t(x.type === 'rematch' ? 'rematchTitle' : 'inviteTitle');
  const text = isRequest
    ? t('friendRequestToast', { name: x.from })
    : t(x.type === 'rematch' ? 'rematchToast' : 'inviteToast', { name: x.from, mode: modeNameFor(lang, x.mode) });
  const more = live.length - 1;

  return (
    <div className="modal-backdrop invite-backdrop" role="presentation" onClick={() => close(x.id)}>
      <div className="modal card invite-popup" role="alertdialog" aria-modal="true" aria-labelledby="invite-title" onClick={(e) => e.stopPropagation()}>
        <div className="invite-icon" aria-hidden="true">
          {isRequest ? '👋' : x.type === 'rematch' ? '🔁' : '🎮'}
        </div>
        <h2 id="invite-title">{title}</h2>
        <p className="invite-text">{text}</p>
        <button ref={primary} type="button" className="primary big full" onClick={() => go(isRequest ? '/arkadaslar' : `/room/${x.code}`)}>
          {isRequest ? t('friendRequestSee') : t('inviteJoin')}
        </button>
        <button type="button" className="full" onClick={() => close(x.id)}>
          {t('inviteLater')}
        </button>
        {more > 0 && <p className="muted small center">{t('inviteMore', { n: more })}</p>}
      </div>
    </div>
  );
}
