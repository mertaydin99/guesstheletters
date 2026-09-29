'use client';

import { createContext, useContext, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { t as translate } from '@/lib/i18n';
import { LANGUAGE_NAMES, LANGUAGES } from '@/lib/lang';
import Flag from './Flag';

const LangContext = createContext({ lang: 'tr', t: (key, vars) => translate('tr', key, vars), setLang: () => {} });

/** Gives every client component the interface language and a t() for its text. */
export function LangProvider({ lang, children }) {
  const router = useRouter();
  const value = useMemo(
    () => ({
      lang,
      t: (key, vars) => translate(lang, key, vars),
      setLang: (next) => {
        document.cookie = `kelime_lang=${next}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.lang = next;
        router.refresh();
      },
    }),
    [lang, router],
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}

/**
 * Language picker. Top bar: a compact menu (flag ▾). Home page and menu (big): a flag button per
 * language, with the language's name as its label and tooltip.
 * The language sets both the interface and the words of new games.
 */
export function LanguageSwitch({ big = false }) {
  const { lang, setLang, t } = useLang();
  if (big) {
    return (
      <div className="lang-switch big flags" role="group" aria-label={t('language')}>
        {LANGUAGES.map((l) => (
          <button
            key={l}
            type="button"
            className={lang === l ? 'active' : ''}
            aria-pressed={lang === l}
            aria-label={LANGUAGE_NAMES[l]}
            title={LANGUAGE_NAMES[l]}
            onClick={() => lang !== l && setLang(l)}
          >
            <Flag lang={l} size={30} />
          </button>
        ))}
      </div>
    );
  }
  return (
    <label className="lang-select" title={t('language')}>
      <span className="lang-code" aria-hidden="true">
        <Flag lang={lang} size={22} />
      </span>
      <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('language')}>
        {LANGUAGES.map((l) => (
          <option key={l} value={l}>
            {LANGUAGE_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
