import { isAccentRow, keyboardRows } from '@/lib/lang';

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
 * their own row on top for French, Spanish and Italian).
 */
export default function Keyboard({ statuses, onKey, disabled, lang = 'tr', label = 'Klavye', enterLabel = 'GİR' }) {
  return (
    <div className={`keyboard ${lang}`} aria-label={label}>
      {keyboardRows(lang).map((row, i) => (
        <div key={i} className={`krow ${isAccentRow(row) ? 'accents' : ''}`}>
          {row.map((k) => (
            <button
              key={k}
              type="button"
              className={`key ${statuses[k] || ''} ${k.length > 1 ? 'wide' : ''} ${k === 'ENTER' && [...enterLabel].length > 3 ? 'long' : ''}`}
              disabled={disabled}
              onClick={() => onKey(k)}
            >
              {k === 'BACK' ? '⌫' : k === 'ENTER' ? enterLabel : k}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
