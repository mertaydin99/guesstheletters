// "Yeni oyun" after a game: back to the menu step the game was started from (for example
// Solo → 5 letters → single/serial), not the main screen. The step is remembered on this device
// (sessionStorage: this tab / app session) when a game is started from the menu.

const KEY = 'gl_last_step';
const MAX_AGE_MS = 6 * 60 * 60 * 1000; // an old step (hours ago) is not worth going back to

/** The link of every "Yeni oyun" button. */
export const NEW_GAME_HREF = '/?again=1';

export function saveLastStep(mode, length) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ mode, length: length ?? null, at: Date.now() }));
  } catch {
    // no storage: "Yeni oyun" opens the main screen
  }
}

/** The remembered step, or null. */
export function lastStep() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (!s?.mode || Date.now() - Number(s.at) > MAX_AGE_MS) return null;
    return { mode: s.mode, length: s.length ?? null };
  } catch {
    return null;
  }
}
