import { TIER_COLORS, TIER_NUMERALS } from '@/lib/achievements-catalog';

/**
 * A Başarımlar medal: ribbon + coin in the tier's colour with its numeral (I … VIII).
 * Locked medals are drawn as an empty outline on the page's paper colours.
 */
export default function Medal({ tier, size = 48, locked = false, className = '' }) {
  const numeral = TIER_NUMERALS[tier] ?? '';
  const coin = locked ? 'var(--line)' : TIER_COLORS[tier];
  return (
    <svg
      className={`medal${locked ? ' locked' : ''}${className ? ` ${className}` : ''}`}
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M17 1h12l7 24H24z" fill={locked ? 'var(--card-edge)' : 'var(--accent)'} />
      <path d="M47 1H35l-7 24h12z" fill={locked ? 'var(--card-edge)' : 'var(--navy)'} />
      <path d="M21 1h4l7 24h-4zM43 1h-4l-7 24h4z" fill="rgba(255,255,255,0.18)" />
      <circle cx="32" cy="41" r="21" fill={locked ? 'none' : 'rgba(0,0,0,0.18)'} transform="translate(0 1.6)" />
      <circle
        cx="32"
        cy="41"
        r="21"
        fill={coin}
        stroke={locked ? 'var(--card-edge)' : 'rgba(0,0,0,0.12)'}
        strokeWidth={locked ? 2 : 1}
        strokeDasharray={locked ? '4 3' : undefined}
      />
      {!locked && (
        <>
          <circle cx="32" cy="41" r="16.5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.4" />
          <path d="M16 36a17 17 0 0 1 21-12" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      <text
        x="32"
        y={numeral.length > 2 ? 45 : 46.5}
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize={numeral.length > 3 ? 10 : numeral.length > 2 ? 12 : 15}
        fill={locked ? 'var(--ink-soft)' : '#fffaf0'}
      >
        {numeral}
      </text>
    </svg>
  );
}
