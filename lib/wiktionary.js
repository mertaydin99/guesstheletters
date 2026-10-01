// Is this a real German / French / Spanish / Italian word? Asks the language's own Wiktionary
// through its free public API (MediaWiki API, no key needed). Used for guesses that are not in the
// word list loaded by db:setup (see lib/validate.js). No database here, so it can be tested alone.
//
// Game words keep their accents (école, Straße), so the page title is usually the word itself or,
// for German nouns, the word with a capital. The API is also searched (other capitalizations), and a
// title counts when it is the same word once lower-cased and its page has a section for the language
// (a French page can also describe an English word).

import { normalizeFor } from './lang.js';

const TIMEOUT_MS = 3000; // a guess shouldn't wait longer than this for a dictionary
const USER_AGENT = 'KelimeOyunu/1.0 (word game; https://github.com/)';

/** The Wiktionary of each language and how its pages mark a section of that language. */
export const WIKTIONARY = {
  de: { host: 'de.wiktionary.org', section: /\{\{Sprache\|Deutsch\}\}/ },
  fr: { host: 'fr.wiktionary.org', section: /\{\{langue\|fr\}\}/ },
  es: { host: 'es.wiktionary.org', section: /\{\{lengua\|es\}\}|\{\{ES(\||\}\})/ },
  it: { host: 'it.wiktionary.org', section: /\{\{-it-\}\}/ },
};

async function getJson(url, fetchImpl, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT },
    });
    if (!res.ok) return null;
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Spellings to try for a normalized word: as is and capitalized (German nouns). */
export function directTitles(lang, word) {
  return [...new Set([word, word[0].toLocaleUpperCase(lang) + word.slice(1)])];
}

/**
 * { status: 'found' | 'not_found' | 'unavailable' } for a normalized word (e.g. 'école').
 * 'unavailable': Wiktionary couldn't be reached or answered with an error.
 * The word's own page(s) and the search are asked at the same time; most real words are found on
 * their own page, so the answer usually comes after one round trip instead of two.
 */
export async function lookupWiktionary(lang, word, { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const wiki = WIKTIONARY[lang];
  if (!wiki || !word) return { status: 'not_found' };
  const api = `https://${wiki.host}/w/api.php?format=json&formatversion=2&origin=*`;
  const pagesOf = (titles) =>
    getJson(
      `${api}&action=query&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(titles.slice(0, 20).join('|'))}`,
      fetchImpl,
      timeoutMs,
    ).catch(() => null);
  const foundIn = (pages) => {
    for (const page of pages?.query?.pages ?? []) {
      if (page.missing) continue;
      const text = page.revisions?.[0]?.slots?.main?.content ?? page.revisions?.[0]?.content ?? '';
      if (wiki.section.test(text)) return page.title;
    }
    return null;
  };
  try {
    const direct = directTitles(lang, word);
    const searching = getJson(
      `${api}&action=query&list=search&srnamespace=0&srlimit=20&srprop=&srsearch=${encodeURIComponent(word)}`,
      fetchImpl,
      timeoutMs,
    ).catch(() => null);
    // 1. The word's own page (as is, and capitalized for German nouns), while the search runs.
    const directPages = await pagesOf(direct);
    const title = foundIn(directPages);
    if (title) return { status: 'found', title };

    // 2. Other spellings the search found (same word once lower-cased).
    const search = await searching;
    if (!search) return { status: 'unavailable' };
    const others = (search.query?.search ?? [])
      .map((r) => String(r.title))
      .filter((t) => !/\s/.test(t) && normalizeFor(lang, t) === word && !(directPages && direct.includes(t)));
    const rest = [...new Set(directPages ? others : [...direct, ...others])];
    if (!rest.length) return directPages ? { status: 'not_found' } : { status: 'unavailable' };
    const pages = await pagesOf(rest);
    if (!pages) return { status: 'unavailable' };
    const other = foundIn(pages);
    return other ? { status: 'found', title: other } : { status: 'not_found' };
  } catch {
    return { status: 'unavailable' };
  }
}
