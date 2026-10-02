import { route, readJson } from '@/lib/api';
import { sendFeedback } from '@/lib/feedback';

export const dynamic = 'force-dynamic';

// Feedback: { kind, message?, word?, clue?, lang?, mode? } (see lib/feedback-rules.js).
export const POST = route(async ({ req, user }) => {
  await sendFeedback(user.id, await readJson(req));
  return { ok: true };
});
