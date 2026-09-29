// Reporting rules without a database (shared by the server, the browser and the tests).

/** Why a player can be reported. */
export const REPORT_REASONS = ['offensive', 'harassment', 'spam', 'username', 'cheating', 'other'];

export const NOTE_MAX = 300;

/** A report's optional note: one line of plain text, at most NOTE_MAX characters, or null. */
export function cleanNote(note) {
  const text = String(note ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NOTE_MAX);
  return text || null;
}
