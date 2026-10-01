// Direct lookup in TDK's Güncel Türkçe Sözlük (https://sozluk.gov.tr/gts?ara=...).
// One request per word. TDK only lists dictionary head words, so inflected forms
// ("kalemler", "kalemlerim") are not found. No database here, so it can be tested alone.
import { normalizeWord } from './turkish.js';

const TDK_GTS = 'https://sozluk.gov.tr/gts?ara=';
const TIMEOUT_MS = 3000; // a guess shouldn't wait longer than this for a dictionary

/**
 * Returns 'found' | 'not_found' | 'unavailable' (TDK down, slow or answering something unexpected).
 * `word` must already be normalized (lower case, Turkish rules).
 */
export async function lookupTdkWord(word, { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(TDK_GTS + encodeURIComponent(word), {
      signal: controller.signal,
      // Same headers as the meaning lookup (lib/clue.js): TDK may refuse requests without a browser-like agent.
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (kelime-oyunu)' },
    });
    if (!res.ok) return 'unavailable';
    const data = await res.json();
    if (Array.isArray(data)) {
      // The entry must be exactly this word (TDK also writes â, î, û: "kâğıt" = "kağıt").
      return data.some((entry) => normalizeWord(String(entry?.madde ?? '')) === word) ? 'found' : 'not_found';
    }
    if (data && typeof data === 'object' && 'error' in data) return 'not_found'; // {"error":"Sonuç bulunamadı"}
    return 'unavailable';
  } catch {
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}
