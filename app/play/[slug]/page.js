import Link from 'next/link';
import { notFound } from 'next/navigation';
import { modeNameFor, t } from '@/lib/i18n';
import { LANGUAGES, LANGUAGE_NAMES } from '@/lib/lang';
import { SITE_URL } from '@/lib/site';
import { SEO_MODES, SEO_PAGES, seoPage, seoSlug } from '@/lib/seo-pages';
import { TUTORIALS } from '@/lib/tutorials';
import {
  GRID_SECONDS,
  LETTERS_SECONDS,
  LIAR_MIN_PLAYERS,
  LIAR_ROUND_SECONDS,
  MEANING_MAX_GUESSES,
  TORNADO_ROUNDS,
  TORNADO_ROUND_SECONDS,
  WORDCALC_STAGE_SECONDS,
} from '@/lib/scoring';

// Public page for one game mode in one language (lib/seo-pages.js), for search engines and
// shared links. Built once at build time; the texts are the game's own (lib/i18n.js).

export const dynamicParams = false;

export function generateStaticParams() {
  return SEO_PAGES.map((p) => ({ slug: p.slug }));
}

/** The mode's short name; Klasik gets a descriptive one ("Kelime tahmin", "Word guessing"). */
function modeTitle(lang, mode) {
  return mode === 'classic' ? t(lang, 'seoClassic') : modeNameFor(lang, mode);
}

function modeText(lang, mode) {
  const vars = {
    meaning: { n: MEANING_MAX_GUESSES },
    idiom: { n: MEANING_MAX_GUESSES },
    proverb: { n: MEANING_MAX_GUESSES },
    liar: { m: LIAR_ROUND_SECONDS / 60, p: LIAR_MIN_PLAYERS },
    letters: { m: LETTERS_SECONDS / 60 },
    grid: { m: GRID_SECONDS / 60 },
    tornado: { s: TORNADO_ROUND_SECONDS, n: TORNADO_ROUNDS },
    wordcalc: { s: WORDCALC_STAGE_SECONDS },
  }[mode];
  return t(lang, `${mode}Text`, vars ?? {});
}

const url = (slug) => `${SITE_URL}/play/${slug}`;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = seoPage(slug);
  if (!page) return {};
  const { lang, mode } = page;
  const title = t(lang, 'seoH1', { mode: modeTitle(lang, mode) });
  const full = modeText(lang, mode);
  const description = full.length <= 160 ? full : `${full.slice(0, 157).replace(/\s+\S*$/, '')}…`;
  const languages = Object.fromEntries(LANGUAGES.map((l) => [l, url(seoSlug(l, mode))]));
  return {
    title: `${title} | GuessLetters`,
    description,
    alternates: { canonical: url(slug), languages: { ...languages, 'x-default': languages.en } },
    openGraph: { type: 'website', title, description, url: url(slug), siteName: 'GuessLetters', locale: lang },
  };
}

export default async function SeoModePage({ params }) {
  const { slug } = await params;
  const page = seoPage(slug);
  if (!page) notFound();
  const { lang, mode } = page;
  const title = modeTitle(lang, mode);
  const slides = TUTORIALS[mode] ?? [];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: `GuessLetters – ${title}`,
    description: modeText(lang, mode),
    url: url(slug),
    inLanguage: lang,
    genre: 'Word game',
    gamePlatform: ['Web browser', 'Android'],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  return (
    <main className="page narrow stack seo-page" lang={lang}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="muted small" aria-label="breadcrumb">
        <Link href="/">GuessLetters</Link> › {title}
      </nav>
      <h1>{t(lang, 'seoH1', { mode: title })}</h1>
      <p className="seo-lead">{modeText(lang, mode)}</p>
      <p>
        <Link href="/" className="button primary big">
          {t(lang, 'seoPlayNow')}
        </Link>
      </p>

      {slides.length > 0 && (
        <section className="card">
          <h2>{t(lang, 'seoHowTo')}</h2>
          <ol className="seo-steps">
            {slides.map((s) => (
              <li key={s.title}>
                <strong>{t(lang, s.title)}</strong>
                <p>{t(lang, s.text)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="card">
        <h2>{t(lang, 'seoWhy')}</h2>
        <ul>
          <li>{t(lang, 'seoPoint1')}</li>
          <li>{t(lang, 'seoPoint2')}</li>
          <li>{t(lang, 'seoPoint3')}</li>
          <li>{t(lang, 'seoPoint4')}</li>
        </ul>
      </section>

      <section className="card">
        <h2>{t(lang, 'seoOtherModes')}</h2>
        <ul className="seo-links">
          {SEO_MODES.filter((m) => m !== mode).map((m) => (
            <li key={m}>
              <Link href={`/play/${seoSlug(lang, m)}`}>{modeTitle(lang, m)}</Link>
            </li>
          ))}
        </ul>
        <h3>{t(lang, 'seoOtherLangs')}</h3>
        <ul className="seo-links">
          {LANGUAGES.filter((l) => l !== lang).map((l) => (
            <li key={l}>
              <Link href={`/play/${seoSlug(l, mode)}`} hrefLang={l} lang={l}>
                {LANGUAGE_NAMES[l]}: {modeTitle(l, mode)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
