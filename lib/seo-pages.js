// Public pages for search engines: one per game mode and language, at /play/<slug> (e.g.
// /play/kelime-anlami-oyunu, /play/word-meaning-game). Each tells what the mode is and how to play
// it, in that language, and links to the game. No dependencies.

import { LANGUAGES } from './lang.js';

export const SEO_MODES = ['classic', 'meaning', 'idiom', 'proverb', 'opponent', 'liar', 'letters', 'grid', 'tornado', 'wordcalc'];

const SLUGS = {
  tr: ['kelime-tahmin-oyunu', 'kelime-anlami-oyunu', 'deyim-oyunu', 'atasozu-oyunu', 'rakibine-sor-kelime-oyunu', 'yalanciyi-bul-oyunu', 'kelime-turetme-oyunu', 'kelime-avi-bulmaca', 'kelime-kasirgasi-oyunu', 'bir-kelime-bir-islem'],
  en: ['word-guessing-game', 'word-meaning-game', 'idiom-game', 'proverb-game', 'ask-your-opponent-word-game', 'find-the-liar-word-game', 'word-builder-game', 'word-search-game', 'word-tornado-game', 'one-word-one-sum-game'],
  de: ['wortratespiel', 'wortbedeutung-spiel', 'redewendungen-spiel', 'sprichwoerter-spiel', 'frag-deinen-gegner-wortspiel', 'finde-den-luegner-spiel', 'woerter-bilden-spiel', 'wortsuche-spiel', 'worttornado-spiel', 'ein-wort-eine-rechnung-spiel'],
  fr: ['jeu-de-mots-a-deviner', 'jeu-sens-des-mots', 'jeu-expressions', 'jeu-proverbes', 'jeu-defie-ton-adversaire', 'jeu-trouve-le-menteur', 'jeu-forme-des-mots', 'jeu-mots-caches', 'jeu-tornade-de-mots', 'jeu-un-mot-un-calcul'],
  es: ['juego-adivinar-palabras', 'juego-significado-palabras', 'juego-expresiones', 'juego-refranes', 'juego-desafia-a-tu-rival', 'juego-encuentra-al-mentiroso', 'juego-formar-palabras', 'sopa-de-letras-online', 'juego-tornado-de-palabras', 'juego-una-palabra-una-cuenta'],
  it: ['gioco-indovina-la-parola', 'gioco-significato-parole', 'gioco-espressioni', 'gioco-proverbi', 'gioco-sfida-il-tuo-avversario', 'gioco-trova-il-bugiardo', 'gioco-forma-parole', 'gioco-cerca-parole', 'gioco-tornado-di-parole', 'gioco-una-parola-un-calcolo'],
};

/** Every page: { slug, lang, mode }. */
export const SEO_PAGES = LANGUAGES.flatMap((lang) => SEO_MODES.map((mode, i) => ({ slug: SLUGS[lang][i], lang, mode })));
const BY_SLUG = new Map(SEO_PAGES.map((p) => [p.slug, p]));

export function seoPage(slug) {
  return BY_SLUG.get(String(slug)) ?? null;
}

/** The page of a mode in a language. */
export function seoSlug(lang, mode) {
  const i = SEO_MODES.indexOf(mode);
  return i >= 0 && SLUGS[lang] ? SLUGS[lang][i] : null;
}
