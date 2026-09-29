// Is this a real German / French / Spanish / Italian word? Asks the language's own Wiktionary
// through its free public API (MediaWiki API, no key needed). Used for guesses that are not in the
// word list loaded by db:setup (see lib/validate.js). No database here, so it can be tested alone.
//
// Game words are stored without accents (école → ecole, Straße → strasse), so the API is first
// searched for page titles, and a title counts when it has the same letters once normalized and its
// page has a section for the language (a French page can also describe an English word).

import { normalizeFor } from './lang.js';

const TIMEOUT_MS = 5000;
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

/** Spellings to try for a normalized word: as is, capitalized (German nouns), and ss → ß. */
export function directTitles(lang, word) {
  const out = new Set([word, word[0].toLocaleUpperCase(lang) + word.slice(1)]);
  if (lang === 'de' && word.includes('ss')) {
    const sz = word.replace(/ss/g, 'ß');
    out.add(sz);
    out.add(sz[0].toLocaleUpperCase('de') + sz.slice(1));
  }
  return [...out];
}

/**
 * { status: 'found' | 'not_found' | 'unavailable' } for a normalized word (e.g. 'ecole').
 * 'unavailable': Wiktionary couldn't be reached or answered with an error.
 */
export async function lookupWiktionary(lang, word, { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const wiki = WIKTIONARY[lang];
  if (!wiki || !word) return { status: 'not_found' };
  const api = `https://${wiki.host}/w/api.php?format=json&formatversion=2&origin=*`;
  try {
    // 1. Candidate page titles: the direct spellings plus a search (finds accented titles: ecole → école).
    const search = await getJson(
      `${api}&action=query&list=search&srnamespace=0&srlimit=20&srprop=&srsearch=${encodeURIComponent(word)}`,
      fetchImpl,
      timeoutMs,
    );
    if (!search) return { status: 'unavailable' };
    const found = (search.query?.search ?? []).map((r) => String(r.title));
    const titles = [...new Set([...directTitles(lang, word), ...found])].filter(
      (t) => !/\s/.test(t) && normalizeFor(lang, t) === word,
    );
    if (!titles.length) return { status: 'not_found' };

    // 2. The pages themselves: one of them needs a section for this language.
    const pages = await getJson(
      `${api}&action=query&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(titles.slice(0, 20).join('|'))}`,
      fetchImpl,
      timeoutMs,
    );
    if (!pages) return { status: 'unavailable' };
    for (const page of pages.query?.pages ?? []) {
      if (page.missing) continue;
      const text = page.revisions?.[0]?.slots?.main?.content ?? page.revisions?.[0]?.content ?? '';
      if (wiki.section.test(text)) return { status: 'found', title: page.title };
    }
    return { status: 'not_found' };
  } catch {
    return { status: 'unavailable' };
  }
}
