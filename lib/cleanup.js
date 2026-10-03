// Automatic database cleanup. A game's data is only needed while it is played: the result of every
// finished game of a real player is kept for good in `scores` (lib/scores.js, copied in the same
// transaction, right before the game is deleted), so everything else goes soon after the end:
//
//   games (+ guesses, game_words, letter_words, wordcalc_answers, filler_plans)
//       played alone: AFTER_GAME (10 min) after it finished · left half-way: closed after an hour
//       without a guess (lib/sweep.js, the points so far count), then deleted like any finished game;
//       anything else left unfinished: after 6 hours
//       in a room: together with the room (below), bots' games included
//   rooms (+ room_players, room_words, room_messages, liar_state, liar_votes, tornado_overtime)
//       AFTER_GAME after the last player (real or filled-in) finished, or after the room's time
//       ran out — never while a game in it is still being played or a Kasırga overtime is on
//   bot accounts       right after their games and lobby places are gone
//   letter_rounds, mode_rounds   used by no game or room any more (30 min old)
//   seen_words (which words a player already had), rejected_words   after 30 days
//   game_invites, ad_rewards   after a day · feedback   90 days after it was handled
//
// The 10 minutes are there so the results screen still opens right after a game.
// Kept: users, scores, friends, daily_stats, words and word lists, phrases, reports, blocks, bans.
// Everything is deleted in small batches, so the tables are never locked for long.

import { query, withTransaction } from './db.js';
import { syncScoresFor } from './scores.js';

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
export const KEEP = {
  afterGame: 10 * MIN, // results screen
  abandoned: 6 * 60 * MIN, // a game (or room) left half-way
  botAccount: 10 * MIN, // a bot made for a lobby that is filling right now
  round: 30 * MIN,
  seenWords: 30 * DAY,
  rejectedWords: 30 * DAY,
  invites: DAY,
  handledFeedback: 90 * DAY,
};
const BATCH = 300;
const MAX_BATCHES = 50; // per step and run: the next run goes on

const GAME_CHILDREN = ['guesses', 'game_words', 'letter_words', 'wordcalc_answers', 'filler_plans'];
const ROOM_CHILDREN = ['room_players', 'room_words', 'room_messages', 'liar_votes', 'liar_state', 'tornado_overtime'];

/** Delete these games and their rows; real players' results are copied to scores first. */
async function deleteGames(ids) {
  await withTransaction(async (conn) => {
    await syncScoresFor(conn, ids);
    for (const table of GAME_CHILDREN) await conn.query(`DELETE FROM ${table} WHERE game_id IN (?)`, [ids]);
    await conn.query('DELETE FROM games WHERE id IN (?)', [ids]);
  });
}

/**
 * Run `select(skip)` (returns ids) and `remove(ids)` in batches until nothing is left. Returns the
 * count. If a batch fails, its rows are removed one by one; a row that still fails is logged and
 * skipped (`skip` is an SQL condition that leaves it out), so one bad row never blocks the rest.
 */
async function inBatches(select, remove, what = 'rows') {
  let total = 0;
  const failed = new Set();
  for (let i = 0; i < MAX_BATCHES; i++) {
    const skip = (column) => (failed.size ? ` AND ${column} NOT IN (${[...failed].map(Number).join(',')})` : '');
    const ids = (await select(skip)).map((r) => r.id);
    if (!ids.length) break;
    try {
      await remove(ids);
      total += ids.length;
    } catch (batchErr) {
      for (const id of ids) {
        try {
          await remove([id]);
          total += 1;
        } catch (err) {
          failed.add(id);
          console.error(`Cleanup: deleting ${what} ${id} failed:`, err.message);
        }
      }
    }
    if (ids.length < BATCH) break;
  }
  return total;
}

/** Repeat a DELETE … LIMIT until it deletes nothing more. Returns the count. */
async function deleteWhile(sql, params) {
  let total = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const res = await query(`${sql} LIMIT ${BATCH * 10}`, params);
    total += res.affectedRows ?? 0;
    if ((res.affectedRows ?? 0) < BATCH * 10) break;
  }
  return total;
}

/** One cleanup run. Returns what was deleted, per kind. */
export async function cleanupDatabase(now = new Date()) {
  const t = now.getTime();
  const at = (ms) => new Date(t - ms);
  const done = {};
  // Each step on its own: an error in one (logged) never stops the steps after it.
  const safe = async (name, fn) => {
    try {
      return await fn();
    } catch (err) {
      console.error(`Cleanup of ${name} failed:`, err.message);
      return 0;
    }
  };

  // 1. Games played alone: AFTER_GAME after they finished, or left unfinished for 6 hours.
  done.games = await safe('games', () => inBatches(
    (skip) =>
      query(
        `SELECT g.id FROM games g
          WHERE g.room_id IS NULL
            AND ((g.status = 'finished' AND g.finished_at < ?) OR (g.status = 'playing' AND g.started_at < ?))${skip('g.id')}
          LIMIT ${BATCH}`,
        [at(KEEP.afterGame), at(KEEP.abandoned)],
      ),
    deleteGames,
    'game',
  ));

  // 2. Rooms that are over, with all their games (bots' too) and rows. Over = nothing is being
  //    played in it and no Kasırga overtime is on, and either
  //      • its time ran out AFTER_GAME ago, or
  //      • it started, everyone in its lobby got a game, and the last one finished AFTER_GAME ago
  //    (or it was left half-way: its time ran out 6 hours ago).
  done.rooms = await safe('rooms', () => inBatches(
    (skip) =>
      query(
        `SELECT r.id FROM rooms r
          WHERE (r.ends_at < ?
             OR (r.ends_at < ?
                 AND NOT EXISTS (SELECT 1 FROM games g WHERE g.room_id = r.id AND g.status = 'playing')
                 AND NOT EXISTS (SELECT 1 FROM tornado_overtime o WHERE o.room_id = r.id AND o.status = 'on'))
             OR (r.phase <> 'lobby'
                 AND EXISTS (SELECT 1 FROM room_players rp WHERE rp.room_id = r.id)
                 AND NOT EXISTS (SELECT 1 FROM room_players rp WHERE rp.room_id = r.id
                                   AND NOT EXISTS (SELECT 1 FROM games g WHERE g.room_id = r.id AND g.user_id = rp.user_id))
                 AND NOT EXISTS (SELECT 1 FROM games g WHERE g.room_id = r.id AND (g.status <> 'finished' OR g.finished_at >= ?))
                 AND NOT EXISTS (SELECT 1 FROM tornado_overtime o WHERE o.room_id = r.id AND o.status = 'on')))${skip('r.id')}
          LIMIT ${BATCH}`,
        [at(KEEP.abandoned), at(KEEP.afterGame), at(KEEP.afterGame)],
      ),
    (ids) =>
      withTransaction(async (conn) => {
        const [games] = await conn.query('SELECT id FROM games WHERE room_id IN (?)', [ids]);
        const gameIds = games.map((g) => g.id);
        if (gameIds.length) {
          await syncScoresFor(conn, gameIds);
          for (const table of GAME_CHILDREN) await conn.query(`DELETE FROM ${table} WHERE game_id IN (?)`, [gameIds]);
          await conn.query('DELETE FROM games WHERE id IN (?)', [gameIds]);
        }
        for (const table of ROOM_CHILDREN) await conn.query(`DELETE FROM ${table} WHERE room_id IN (?)`, [ids]);
        await conn.query('DELETE FROM rooms WHERE id IN (?)', [ids]);
      }),
    'room',
  ));

  // 3. Bot accounts with no game, lobby place or room left (not one just made for a filling lobby).
  done.botAccounts = await safe('bot accounts', () => deleteWhile(
    `DELETE FROM users WHERE is_bot = 1 AND (last_seen IS NULL OR last_seen < ?)
       AND NOT EXISTS (SELECT 1 FROM games g WHERE g.user_id = users.id)
       AND NOT EXISTS (SELECT 1 FROM room_players rp WHERE rp.user_id = users.id)
       AND NOT EXISTS (SELECT 1 FROM rooms r WHERE r.host_id = users.id)`,
    [at(KEEP.botAccount)],
  ));

  // 4. Board / content rounds no game or room uses any more.
  for (const table of ['letter_rounds', 'mode_rounds']) {
    done[table] = await safe(table, () => deleteWhile(
      `DELETE FROM ${table} WHERE created_at < ?
         AND id NOT IN (SELECT round_id FROM (SELECT round_id FROM games WHERE round_id IS NOT NULL) g)
         AND id NOT IN (SELECT round_id FROM (SELECT round_id FROM rooms WHERE round_id IS NOT NULL) r)`,
      [at(KEEP.round)],
    ));
  }

  // 5. Short-lived lists.
  done.seenWords = await safe('seen_words', () => deleteWhile('DELETE FROM seen_words WHERE seen_at < ?', [at(KEEP.seenWords)]));
  done.rejectedWords = await safe('rejected_words', () => deleteWhile('DELETE FROM rejected_words WHERE checked_at < ?', [at(KEEP.rejectedWords)]));
  done.invites = await safe('game invites', () => deleteWhile('DELETE FROM game_invites WHERE created_at < ?', [at(KEEP.invites)]));
  done.adRewards = await safe('ad rewards', () => deleteWhile('DELETE FROM ad_rewards WHERE created_at < ?', [at(KEEP.invites)]));
  done.feedback = await safe('feedback', () => deleteWhile("DELETE FROM feedback WHERE status = 'done' AND handled_at < ?", [at(KEEP.handledFeedback)]));
  return done;
}
