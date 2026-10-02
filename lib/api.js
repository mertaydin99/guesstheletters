import { NextResponse } from 'next/server';
import { getUser } from './auth.js';
import { ApiError } from './errors.js';
import { translateServerMessage } from './i18n.js';
import { getLang } from './lang-server.js';
import { langOf } from './lang.js';
import { LENGTHS } from './turkish.js';
import { MIX_LENGTH } from './scoring.js';
import { MATCH_MODES, hasType, randomMatchSettings } from './match-rules.js';
import { randomInt } from 'node:crypto';
import { maintenanceThrottled } from './sweep.js';
import { touchPresenceSoon } from './presence.js';

/**
 * Wrap a route handler: checks the session (unless auth: false), resolves
 * dynamic params, turns ApiError into a JSON error and hides other errors.
 */
export function route(handler, { auth = true } = {}) {
  return async (req, ctx) => {
    const lang = await getLang().catch(() => 'tr');
    const fail = (status, message) =>
      NextResponse.json({ error: translateServerMessage(message, lang) }, { status });
    maintenanceThrottled(); // cleanup every 5 minutes, in the background (lib/sweep.js)
    try {
      const user = await getUser();
      if (auth && !user) return fail(401, 'Oynamak için giriş yapmalısınız.');
      if (user) touchPresenceSoon(user.id); // online for friends, also during games
      const params = ctx?.params ? await ctx.params : {};
      const data = await handler({ req, user, params, lang });
      return data instanceof Response ? data : NextResponse.json(data);
    } catch (err) {
      if (err instanceof ApiError) return fail(err.status, err.message);
      console.error(err);
      return fail(500, 'Sunucu hatası. Lütfen tekrar deneyin.');
    }
  };
}

export async function readJson(req) {
  try {
    const body = await req.json();
    if (body && typeof body === 'object') return body;
  } catch {
    // fall through
  }
  throw new ApiError(400, 'Geçersiz istek.');
}

/**
 * "Oyuncu bul" and "Arkadaşlarınla oyna": only the mode (and language) is chosen; length and
 * single/serial are picked at random (randomMatchSettings).
 */
export function parseMatchChoice({ mode, lang }, uiLang = 'tr') {
  if (!MATCH_MODES.includes(mode)) throw new ApiError(400, 'Geçersiz istek.');
  return { mode, lang: langOf(lang ?? uiLang) };
}

/**
 * Game choice from the menu:
 *   { mode: 'classic',  length: 4-8 or 'mix', type }   ('mix': every word a random 4-8 letters)
 *   { mode: 'meaning',  type }
 *   { mode: 'opponent', length: 4-8 }   (Rakibine sor, multiplayer only)
 *   { mode: 'liar' }                      (Yalancıyı bul, multiplayer only)
 *   { mode: 'letters' }                   (Kelime türet: 10 letters, 3 minutes)
 *   { mode: 'idiom' | 'proverb', type }   (Deyim / Atasözü, Idiom / Proverb)
 * plus `lang`: 'tr', 'en', 'de', 'fr', 'es' or 'it', the language of the words (defaults to the player's interface language).
 */
export function parseChoice({ mode, length, type, lang }, uiLang = 'tr') {
  const wordLang = langOf(lang ?? uiLang);
  if (mode === 'liar') return { mode: 'liar', length: 0, type: 'single', lang: wordLang };
  if (mode === 'letters' || mode === 'grid' || mode === 'tornado') return { mode, length: 0, type: 'single', lang: wordLang };
  if (mode === 'opponent') {
    // Players don't choose the length any more: a random 4-8 (an old client may still send one).
    const len = LENGTHS.includes(Number(length)) ? Number(length) : LENGTHS[randomInt(LENGTHS.length)];
    return { mode: 'opponent', length: len, type: 'serial', lang: wordLang };
  }
  if (mode === 'wordcalc') {
    if (type !== 'single' && type !== 'serial') throw new ApiError(400, 'Geçersiz oyun türü.');
    return { mode, length: 0, type, lang: wordLang };
  }
  if (type !== 'single' && type !== 'serial') throw new ApiError(400, 'Geçersiz oyun türü.');
  if (mode === 'meaning') return { mode: 'meaning', length: 0, type, lang: wordLang };
  // Deyim / Atasözü (Idiom / Proverb): idioms and proverbs of the chosen language.
  if (mode === 'idiom' || mode === 'proverb') return { mode, length: 0, type, lang: wordLang };
  // Karışık: stored as length 0 (a lobby's "search again" sends that back).
  if (length === 'mix' || length === MIX_LENGTH || length === String(MIX_LENGTH)) {
    return { mode: 'classic', length: MIX_LENGTH, type, lang: wordLang };
  }
  // Klasik: the length is picked at random (4-8); an old client may still send one.
  const len = LENGTHS.includes(Number(length)) ? Number(length) : LENGTHS[randomInt(LENGTHS.length)];
  return { mode: 'classic', length: len, type, lang: wordLang };
}

/**
 * "Arkadaşlarınla oyna": the mode and (where there is one) single/serial are chosen by the player;
 * the word length is picked at random like in "Oyuncu bul".
 */
export function parseRoomChoice(body, uiLang = 'tr') {
  const { mode, lang } = parseMatchChoice(body ?? {}, uiLang);
  const settings = randomMatchSettings(mode, () => randomInt(1_000_000) / 1_000_000);
  if (hasType(mode)) {
    if (body.type !== 'single' && body.type !== 'serial') throw new ApiError(400, 'Geçersiz oyun türü.');
    settings.type = body.type;
  }
  return { ...settings, lang };
}
