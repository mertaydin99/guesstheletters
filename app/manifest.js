// Web app manifest, served at /manifest.webmanifest. Lets players add the game to their
// phone's home screen.
export default function manifest() {
  return {
    id: '/',
    name: 'GuessLetters',
    short_name: 'GuessLetters',
    description:
      'GuessLetters — word game in Türkçe, English, Deutsch, Français, Español, Italiano. Kelime bulmaca, kelime anlamı, deyim, atasözü, kelime türet ve çok oyunculu modlar.',
    lang: 'tr',
    dir: 'ltr',
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f3ead8',
    theme_color: '#f3ead8',
    categories: ['games', 'education', 'entertainment'],
    prefer_related_applications: false,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
