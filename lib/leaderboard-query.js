import { langOf } from './lang.js';
// Which leaderboard a request asks for. One list of boards, used by the API route and the
// query, so a new mode can't be forgotten in one of them. No database here (tested alone).

import { LENGTHS } from './turkish.js';

/** Every mode has its own board (points never mix). */
export const BOARD_MODES = ['classic', 'meaning', 'idiom', 'proverb', 'opponent', 'liar', 'letters', 'grid', 'tornado', 'wordcalc'];
export const PERIODS = ['daily', 'weekly', 'alltime'];

/** URLSearchParams → { period, mode, lang, length, type } with safe defaults. */
export function parseLeaderboardQuery(sp) {
  const mode = sp.get('mode');
  const period = sp.get('period');
  const rawLength = sp.get('length');
  const length = rawLength === 'mix' ? 0 : Number(rawLength);
  const type = sp.get('type');
  return {
    period: PERIODS.includes(period) ? period : 'daily',
    mode: BOARD_MODES.includes(mode) ? mode : 'classic',
    lang: langOf(sp.get('lang')),
    // 4-8, or 0 = Karışık (classic only); null = all lengths
    length: LENGTHS.includes(length) || (rawLength === 'mix' && mode === 'classic') ? length : null,
    type: type === 'single' || type === 'serial' ? type : null,
    // only me and my friends (needs a logged-in player)
    friends: sp.get('friends') === '1',
  };
}
