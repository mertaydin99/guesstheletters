// Closing games whose time ran out while nobody was looking.
//
// Nothing runs in the background: a timed game is normally closed when its player
// (or someone in its room) loads it again. A player who left never comes back, so such games
// stayed "playing" and their points never reached the leaderboards. The leaderboard calls
// finishOverdueGames() (at most once a minute) to close them at the moment their time ended:
//   • Kelime türet: 3 minutes after the start (earlier if its room closed)
//   • any game in a multiplayer room that has closed (with Rakibine sor's author points)
//   • Kelime Avı / Kasırga / Bir kelime bir işlem played alone and left (20 minutes after the start)
// Untimed single-player games (classic, meaning) are not touched: they finish when played out.

import { query, withNamedLock } from './db.js';
import { finishExpiredGame } from './game.js';
import { finishLettersGame, lettersEndsAt } from './letters.js';
import { LETTERS_SECONDS } from './scoring.js';
import { finishModeGame } from './wordgames.js';
import { gridEndsAt } from './grid.js';
import { tornadoEndsAt } from './tornado-rules.js';
import { advanceWordcalc } from './wordcalc.js';
import { syncScores } from './scores.js';
import { cleanupDatabase } from './cleanup.js';
import { advanceUnwatchedRooms } from './rooms.js';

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

  // Kelime Avı, Kelime Kasırgası, Bir kelime bir işlem played alone and left before the end:
  // closed at the moment their time ran out (Kasırga/Avı) or stage by stage (Bir kelime bir işlem).
  for (const mode of ['grid', 'tornado', 'wordcalc']) {
    const rows = await query(
      `SELECT g.* FROM games g WHERE g.status = 'playing' AND g.mode = ? AND g.room_id IS NULL AND g.started_at < ?
        LIMIT ?`,
      [mode, new Date(now.getTime() - 20 * 60 * 1000), BATCH],
    );
    for (const g of rows) {
      if (mode === 'wordcalc') await advanceWordcalc(g);
      else await finishModeGame(g.id, mode === 'grid' ? gridEndsAt(g) : tornadoEndsAt(g));
    }
    closed += rows.length;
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

const MAINTENANCE_EVERY_MS = 5 * 60 * 1000;
let lastMaintenance = 0;
let maintaining = false;

/**
 * Housekeeping every 5 minutes, started by any API request (no cron needed): close overdue games, copy the
 * latest results into the leaderboards, then clean the database (lib/cleanup.js). Runs in the
 * background (the request doesn't wait), at most once every 5 minutes per server process.
 */
export function maintenanceThrottled() {
  const now = Date.now();
  if (maintaining || now - lastMaintenance < MAINTENANCE_EVERY_MS) return;
  lastMaintenance = now;
  maintaining = true;
  (async () => {
    try {
      // With several server copies (PM2 cluster mode) only one of them cleans up at a time.
      await withNamedLock('guessletters_maintenance', async () => {
        await advanceUnwatchedRooms(); // bots finish even when the real players left the room
        await finishOverdueGames(new Date(now));
        await syncScores(new Date(now - 2 * 24 * 60 * 60 * 1000));
        const done = await cleanupDatabase(new Date(now));
        const removed = Object.entries(done).filter(([, n]) => n > 0);
        if (removed.length) console.log('Cleanup:', removed.map(([k, n]) => `${k} ${n}`).join(', '));
      });
    } catch (err) {
      console.error('Cleanup failed:', err.message);
    } finally {
      maintaining = false;
    }
  })();
}
