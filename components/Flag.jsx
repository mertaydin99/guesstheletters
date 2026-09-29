// Small flag for each game language, drawn as inline SVG (emoji flags don't show on Windows).
// All 3:2; the language names stay as the accessible label.

const FLAGS = {
  tr: (
    <>
      <rect width="30" height="20" fill="#E30A17" />
      <circle cx="10.6" cy="10" r="5" fill="#fff" />
      <circle cx="11.85" cy="10" r="4" fill="#E30A17" />
      <polygon
        fill="#fff"
        points="14.10,10.00 15.66,9.46 15.69,7.81 16.68,9.13 18.26,8.65 17.32,10.00 18.26,11.35 16.68,10.87 15.69,12.19 15.66,10.54"
      />
    </>
  ),
  // English: the United Kingdom flag, cropped to 3:2.
  en: (
    <svg viewBox="0 0 60 30" width="30" height="20" preserveAspectRatio="xMidYMid slice">
      <clipPath id="kf-uk-t">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#kf-uk-t)" stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  ),
  de: (
    <>
      <rect width="30" height="6.67" fill="#000" />
      <rect y="6.67" width="30" height="6.67" fill="#DD0000" />
      <rect y="13.33" width="30" height="6.67" fill="#FFCE00" />
    </>
  ),
  fr: (
    <>
      <rect width="10" height="20" fill="#0055A4" />
      <rect x="10" width="10" height="20" fill="#fff" />
      <rect x="20" width="10" height="20" fill="#EF4135" />
    </>
  ),
  es: (
    <>
      <rect width="30" height="20" fill="#AA151B" />
      <rect y="5" width="30" height="10" fill="#F1BF00" />
    </>
  ),
  it: (
    <>
      <rect width="10" height="20" fill="#009246" />
      <rect x="10" width="10" height="20" fill="#fff" />
      <rect x="20" width="10" height="20" fill="#CE2B37" />
    </>
  ),
};

export default function Flag({ lang, size = 24, className = '' }) {
  const art = FLAGS[lang];
  if (!art) return null;
  return (
    <svg
      className={`flag ${className}`}
      viewBox="0 0 30 20"
      width={size}
      height={Math.round((size * 2) / 3)}
      aria-hidden="true"
      focusable="false"
    >
      {art}
    </svg>
  );
}
