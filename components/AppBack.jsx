'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

// What the phone's back button does in the Android app (MainActivity asks window.__guessBack()):
//   1. an open window (how to play, a player's menu) → close it
//   2. on the home page, a later menu step → the previous step
//   3. on any other page → the page before it (or the home page when there is none)
//   4. on the home page's first step → 'exit' (the app closes)
// In a normal browser nothing calls it, so it changes nothing there.

const visited = []; // pages opened in this visit, newest last (survives page changes, not a reload)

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
      if (visited.length > 1) window.history.back();
      else router.replace('/');
      return 'handled';
    };
    return () => {
      delete window.__guessBack;
    };
  }, [router]);

  return null;
}
