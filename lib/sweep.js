// Closing games whose time ran out while nobody was looking.
//
// Nothing runs in the background: a timed game is normally closed when its player
// (or someone in its room) loads it again. A player who left never comes back, so such games
// stayed "playing" and their points never reached the leaderboards. The leaderboard calls
// finishOverdueGames() (at most once a minute) to close them at the moment their time ended:
//   • Kelime türet: 3 minutes after the start (earlier if its room closed)
//   • any game in a multiplayer room that has closed (with Rakibine sor's author points)
// Untimed single-player games (classic, meaning) are not touched: they finish when played out.

import { query } from './db.js';
import { finishExpiredGame } from './game.js';
import { finishLettersGame, lettersEndsAt } from './letters.js';
import { LETTERS_SECONDS } from './scoring.js';

const BATCH = 200;
const MAX_BATCHES = 10;
const EVERY_MS = 60 * 1000;
let lastRun = 0;

/** Close overdue games now. Returns how many were closed. */
export async function finishOverdueGames(now = new Date()) {
  let closed = 0;

  // Kelime türet rounds whose 3 minutes are over.
  for (let i = 0; i < MAX_BATCHES; i++) {
    const rows = await query(
      `SELECT g.id, g.started_at, r.ends_at AS room_ends_at
         FROM games g LEFT JOIN rooms r ON r.id = g.room_id
        WHERE g.status = 'playing' AND g.mode = 'letters' AND g.started_at < ?
        LIMIT ?`,
      [new Date(now.getTime() - LETTERS_SECONDS * 1000), BATCH],
    );
    for (const g of rows) await finishLettersGame(g.id, lettersEndsAt(g));
    closed += rows.length;
    if (rows.length < BATCH) break;
  }

  // Games in rooms that have closed (classic, meaning, Rakibine sor, Kelime türet).
  for (let i = 0; i < MAX_BATCHES; i++) {
    const rows = await query(
      `SELECT g.id, r.ends_at FROM games g JOIN rooms r ON r.id = g.room_id
        WHERE g.status = 'playing' AND r.ends_at < ?
        LIMIT ?`,
      [now, BATCH],
    );
    for (const g of rows) await finishExpiredGame(g.id, g.ends_at);
    closed += rows.length;
    if (rows.length < BATCH) break;
  }
  return closed;
}

/** Same, but at most once a minute per server instance (called on every leaderboard view). */
export async function finishOverdueGamesThrottled() {
  const now = Date.now();
  if (now - lastRun < EVERY_MS) return 0;
  lastRun = now;
  try {
    return await finishOverdueGames(new Date(now));
  } catch (err) {
    console.error('Closing overdue games failed:', err.message);
    return 0;
  }
}
