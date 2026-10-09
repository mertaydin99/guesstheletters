import { isAccentRow, keyboardRows } from '@/lib/lang';
import { keySound } from '@/lib/look-fx';

const RANK = { absent: 1, present: 2, correct: 3 };
const STATUS = { g: 'correct', y: 'present', b: 'absent' };

/** Best known status per letter from the guesses so far (green beats yellow beats gray). */
export function letterStatuses(guesses) {
  const out = {};
  for (const { guess, pattern } of guesses) {
    Array.from(guess).forEach((ch, i) => {
      const s = STATUS[pattern[i]];
      if (!out[ch] || RANK[s] > RANK[out[ch]]) out[ch] = s;
    });
  }
  return out;
}

/**
 * On-screen keyboard in the game's language, with every letter of its alphabet (accented letters in
 * their own row on top for French, Spanish and Italian). "Enter" is a long key in its own row at the
 * bottom, like a space bar; ⌫ ends the last row of letters. Every letter key has the same width
 * (--kcols: the longest row of letters).
 */
export default function Keyboard({ statuses, onKey, disabled, lang = 'tr', label = 'Klavye', enterLabel = 'GİR' }) {
  const rows = keyboardRows(lang).map((row) => row.filter((k) => k !== 'ENTER'));
  const cols = Math.max(...rows.filter((r) => !isAccentRow(r)).map((r) => r.filter((k) => k !== 'BACK').length + (r.includes('BACK') ? 1.5 : 0)));
  return (
    <div className={`keyboard ${lang}`} aria-label={label} style={{ '--kcols': cols }}>
      {rows.map((row, i) => (
        <div key={i} className={`krow ${isAccentRow(row) ? 'accents' : ''}`}>
          {row.map((k) => (
            <button
              key={k}
              type="button"
              className={`key ${statuses[k] || ''} ${k === 'BACK' ? 'wide back' : ''}`}
              disabled={disabled}
              onClick={() => {
                keySound(k); // Kozmetikler: the chosen key sound (silent by default)
                onKey(k);
              }}
              aria-label={k === 'BACK' ? 'Backspace' : undefined}
            >
              {k === 'BACK' ? '⌫' : k}
            </button>
          ))}
        </div>
      ))}
      <div className="krow enter-row">
        <button
          type="button"
          className="key enter-bar"
          disabled={disabled}
          onClick={() => {
            keySound('ENTER');
            onKey('ENTER');
          }}
        >
          {enterLabel}
        </button>
      </div>
    </div>
  );
}
