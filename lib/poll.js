// How often a multiplayer room page asks the server for news. Every check is a server request
// and several database reads, so pages check only as often as the situation needs, and slow
// down while nothing changes. No dependencies (browser + tests).

const SECOND = 1000;

/** Base interval and the most it may slow down to (as a factor) for this room state. */
export function pollPlan(view) {
  const room = view?.room;
  if (!room) return { base: 3 * SECOND, maxFactor: 1 };
  const me = view.players?.find((p) => p.isMe);
  const allDone = room.status === 'finished' && (view.players ?? []).every((p) => p.status === 'finished');
  // Invite room over: only a rematch can still happen (someone opens one): check now and then.
  const rematchPending = !room.matchmaking && room.canRematch && !room.rematchCode;
  if (allDone) return rematchPending ? { base: 5 * SECOND, maxFactor: 1 } : null; // nothing else will change

  // Lobby match: waiting players must keep checking in (presence), countdown needs to be fresh.
  if (view.match) return room.status === 'open' ? { base: 2 * SECOND, maxFactor: 1.5, background: 5 * SECOND } : null;

  if (room.mode === 'liar') {
    const phase = view.liar?.phase;
    if (phase === 'over') return rematchPending ? { base: 5 * SECOND, maxFactor: 1 } : null;
    if (phase === 'round' || phase === 'vote') return { base: 1.5 * SECOND, maxFactor: 2 }; // chat and timers
    return { base: 2 * SECOND, maxFactor: 1 }; // lobby: the host should see new players quickly
  }

  if (room.mode === 'opponent' && (room.phase === 'lobby' || room.phase === 'submit')) {
    return { base: 2 * SECOND, maxFactor: 1.5 };
  }

  // Playing your own game: only the standings need the room (the others' points as they score).
  if (me?.status === 'playing') return { base: 4 * SECOND, maxFactor: 1 };

  // Join screen (who joined), or finished and watching the others: news shows within a few seconds.
  return { base: 2 * SECOND, maxFactor: 2 };
}

/** Milliseconds until the next check, or null to stop. `unchanged` = checks in a row with no news. */
export function nextPollDelay(view, { unchanged = 0, visible = true } = {}) {
  const plan = pollPlan(view);
  if (!plan) return null;
  if (!visible) return plan.background ?? null; // background tab: only lobbies keep checking in
  const factor = Math.min(plan.maxFactor, 1 + 0.5 * unchanged);
  return Math.round(plan.base * factor);
}

/** What counts as "news": everything except the clocks, which change on every check. */
export function viewSignature(view) {
  return JSON.stringify(view, (key, value) => (key === 'serverNow' || key === 'seconds' ? undefined : value));
}
