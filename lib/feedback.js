// Player feedback: a problem with a word or its meaning (reported from a game's word list), or a
// general message (bug, idea…). Admins review it in /yonetim and mark it done.

import { query } from './db.js';
import { ApiError } from './errors.js';
import { FEEDBACK_KINDS, FEEDBACK_MAX } from './feedback-rules.js';
import { LANGUAGES } from './lang.js';
import { BOARD_MODES } from './leaderboard-query.js';
import { bumpStat } from './stats.js';

const MAX_PER_HOUR = 20;
const clip = (s, max) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  return t || null;
};

export async function sendFeedback(userId, body, now = new Date()) {
  const kind = String(body?.kind ?? '');
  if (!FEEDBACK_KINDS.includes(kind)) throw new ApiError(400, 'Geçersiz istek.');
  const word = clip(body.word, 80);
  const message = clip(body.message, FEEDBACK_MAX);
  if (!word && !message) throw new ApiError(400, 'Lütfen kısaca ne olduğunu yaz.');
  const [recent] = await query('SELECT COUNT(*) AS n FROM feedback WHERE user_id = ? AND created_at >= ?', [
    userId,
    new Date(now.getTime() - 3600 * 1000),
  ]);
  if (Number(recent?.n ?? 0) >= MAX_PER_HOUR) throw new ApiError(429, 'Çok fazla geri bildirim gönderdin; biraz sonra tekrar dene.');
  await query(
    'INSERT INTO feedback (user_id, kind, lang, mode, word, clue, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      userId,
      kind,
      LANGUAGES.includes(body.lang) ? body.lang : null,
      BOARD_MODES.includes(body.mode) ? body.mode : null,
      word,
      clip(body.clue, 400),
      message,
      'open',
      now,
    ],
  );
  await bumpStat('feedback');
}

/** Open feedback for the admin page, newest first. */
export function openFeedback() {
  return query(
    `SELECT f.*, u.username FROM feedback f LEFT JOIN users u ON u.id = f.user_id
      WHERE f.status = 'open' ORDER BY f.created_at DESC LIMIT 200`,
  );
}

export async function closeFeedback(id) {
  await query("UPDATE feedback SET status = 'done', handled_at = ? WHERE id = ?", [new Date(), Number(id)]);
}
