// Rakibine sor modu: pure helpers (no database), so they can be tested on their own.
import { randomInt } from 'node:crypto';

/**
 * Who guesses what, from `ready` = [{ user_id, word }] (players who submitted):
 *   serial: each player gets every OTHER player's word (never their own), in random order.
 *   single: each player gets one other player's word; in a random circle, so every word is guessed.
 */
export function planOpponentGames(ready, type = 'serial') {
  if (type === 'single') {
    const circle = shuffle(ready);
    return circle.map((player, i) => {
      const other = circle[(i + 1) % circle.length];
      return { userId: player.user_id, words: [other.word], authorIds: [other.user_id] };
    });
  }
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
