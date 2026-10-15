'use client';

import { useState } from 'react';
import { useLang } from './LangProvider';

/** A password box with an eye button to show / hide what was typed. */
export default function PasswordInput(props) {
  const { t } = useLang();
  const [shown, setShown] = useState(false);
  return (
    <span className="password-box">
      <input {...props} type={shown ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button
        type="button"
        className="password-eye"
        onClick={() => setShown((s) => !s)}
        aria-label={t(shown ? 'passwordHide' : 'passwordShow')}
        aria-pressed={shown}
        title={t(shown ? 'passwordHide' : 'passwordShow')}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12z" />
          <circle cx="12" cy="12" r="3.2" />
          {shown && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </span>
  );
}
