const STATUS = { g: 'correct', y: 'present', b: 'absent' };

/** The grid of tiles for one secret word: past guesses, the row being typed, and empty rows. */
export default function Board({ length, maxGuesses, guesses, input = [], showInput, shake }) {
  const rows = [];
  for (let r = 0; r < maxGuesses; r++) {
    let letters = new Array(length).fill('');
    let pattern = null;
    let rowClass = 'row';

    if (r < guesses.length) {
      letters = Array.from(guesses[r].guess);
      pattern = guesses[r].pattern;
    } else if (r === guesses.length && showInput) {
      letters = [...input, ...new Array(Math.max(0, length - input.length)).fill('')];
      if (shake) rowClass += ' shake';
    }

    rows.push(
      <div key={r} className={rowClass}>
        {letters.map((ch, i) => {
          const status = pattern ? STATUS[pattern[i]] : ch ? 'filled' : 'empty';
          return (
            <div
              key={i}
              className={`tile ${status}`}
              style={pattern ? { animationDelay: `${i * 110}ms` } : undefined}
              aria-label={ch ? `${ch} ${pattern ? status : ''}` : undefined}
            >
              {ch}
            </div>
          );
        })}
      </div>,
    );
  }
  return (
    <div className="board" style={{ '--cols': length, '--rows': maxGuesses }}>
      {rows}
    </div>
  );
}
