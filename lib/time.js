// Leaderboard periods follow Istanbul time. Turkey has been on UTC+3 all year
// (no daylight saving) since 2016, so a fixed offset is exact.
const OFFSET_MS = 3 * 60 * 60 * 1000;

/** Start of today ('daily') or of this Monday-based week ('weekly') in Istanbul, as a UTC Date. */
export function periodStart(period, now = new Date()) {
  const local = new Date(now.getTime() + OFFSET_MS);
  let day = local.getUTCDate();
  if (period === 'weekly') {
    const daysSinceMonday = (local.getUTCDay() + 6) % 7;
    day -= daysSinceMonday;
  }
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), day) - OFFSET_MS);
}
