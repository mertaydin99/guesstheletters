import { cookies, headers } from 'next/headers';
import { LANGUAGES, langOf } from './lang.js';
import { THEME_COOKIE, themeOf } from './theme.js';
import { LOOK_COOKIE, parseLook } from './cosmetics.js';

export const LANG_COOKIE = 'kelime_lang';

/**
 * The interface language: the one the player picked (language cookie), otherwise the first of the
 * browser's languages the game has (Accept-Language), otherwise Turkish.
 */
export async function getLang() {
  const store = await cookies();
  const picked = store.get(LANG_COOKIE)?.value;
  if (LANGUAGES.includes(picked)) return picked;
  const accept = (await headers()).get('accept-language') ?? '';
  for (const part of accept.split(',')) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (LANGUAGES.includes(code)) return code;
  }
  return langOf(picked);
}

/** The look the player picked ('auto' | 'light' | 'dark'), from its cookie. */
export async function getTheme() {
  const store = await cookies();
  return themeOf(store.get(THEME_COOKIE)?.value);
}

/** Kozmetikler: the player's chosen look (lib/cosmetics.js), from its cookie. */
export async function getLook() {
  const store = await cookies();
  return parseLook(store.get(LOOK_COOKIE)?.value);
}
