// Rakibine sor modu: pure helpers (no database), so they can be tested on their own.
import { randomInt } from 'node:crypto';

/**
 * Who guesses what: each player gets every OTHER player's word (never their own),
 * in random order. `ready` = [{ user_id, word }] of players who submitted.
 */
export function planOpponentGames(ready) {
  return ready.map((player) => {
    const others = shuffle(ready.filter((p) => p.user_id !== player.user_id));
    return { userId: player.user_id, words: others.map((p) => p.word), authorIds: others.map((p) => p.user_id) };
  });
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
