'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { keyToLetter, upperLettersFor } from '@/lib/lang';

/**
 * A word typed letter by letter, with the on-screen keyboard (onKey) or a physical one.
 * Used by Kelime Avı and Kelime Kasırgası. `submit(word)` gets the letters joined.
 */
export function useWordInput({ lang, enabled, maxLength, submit }) {
  const [letters, setLetters] = useState([]);
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const lettersRef = useRef(letters);
  lettersRef.current = letters;

  const add = useCallback((ch) => setLetters((p) => (p.length < maxLength ? [...p, ch] : p)), [maxLength]);
  const back = useCallback(() => setLetters((p) => p.slice(0, -1)), []);
  const clear = useCallback(() => setLetters([]), []);
  const send = useCallback(() => {
    if (lettersRef.current.length) submitRef.current(lettersRef.current.join(''));
  }, []);

  const onKey = useCallback(
    (key) => {
      if (!enabled) return;
      if (key === 'ENTER') return send();
      if (key === 'BACK') return back();
      if (upperLettersFor(lang).has(key)) add(key);
    },
    [enabled, send, back, add, lang],
  );

  useEffect(() => {
    if (!enabled) return undefined;
    function handler(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter') {
        e.preventDefault();
        onKey('ENTER');
      } else if (e.key === 'Backspace') {
        onKey('BACK');
      } else if (e.key === 'Escape') {
        clear();
      } else if (e.key.length === 1) {
        const k = keyToLetter(lang, e.key);
        if (k) onKey(k);
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled, onKey, clear, lang]);

  return { letters, add, back, clear, onKey, setLetters };
}

/** A short message that disappears by itself. */
export function useToast(ms = 2200) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const flash = useCallback(
    (text, ok = false) => {
      setToast({ text, ok });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), ms);
    },
    [ms],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return [toast, flash];
}
