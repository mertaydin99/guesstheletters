// Yalancıyı bul modu: pure game rules (no database), so they can be tested on their own.

/**
 * Count one round's votes. Only votes from players still in the game, for players still in
 * the game, count. The single player with the most votes is out; a tie (or no votes) means
 * nobody is out.
 *   votes: [{ voter_id, target_id }], alive: [userId]
 *   → { out: userId | null, tie: boolean, noVotes: boolean, counts: [{ userId, votes }] }
 */
export function tallyVotes(votes, alive) {
  const aliveSet = new Set(alive);
  const counts = new Map();
  for (const v of votes) {
    if (!aliveSet.has(v.voter_id) || !aliveSet.has(v.target_id) || v.voter_id === v.target_id) continue;
    counts.set(v.target_id, (counts.get(v.target_id) || 0) + 1);
  }
  const list = [...counts.entries()].map(([userId, n]) => ({ userId, votes: n })).sort((a, b) => b.votes - a.votes);
  if (list.length === 0) return { out: null, tie: false, noVotes: true, counts: list };
  const top = list[0].votes;
  const leaders = list.filter((c) => c.votes === top);
  if (leaders.length > 1) return { out: null, tie: true, noVotes: false, counts: list };
  return { out: leaders[0].userId, tie: false, noVotes: false, counts: list };
}

/** How many liars a game has: 2 when more than 6 players start, otherwise 1. */
export function liarCountFor(playerCount) {
  return playerCount > 6 ? 2 : 1;
}

/**
 * Who has won after a vote, if anyone. `alive`: the players still in after the vote.
 *   every liar has been voted out                      → 'crew'
 *   as many liars as other players remain (1-1, 2-2)   → 'imposter' (the liars can't be outvoted)
 *   otherwise                                          → null (next round)
 */
export function winnerAfter({ imposterIds, alive }) {
  const liars = alive.filter((id) => imposterIds.includes(id)).length;
  const crew = alive.length - liars;
  if (liars === 0) return 'crew';
  if (liars >= crew) return 'imposter';
  return null;
}
