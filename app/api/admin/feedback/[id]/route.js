import { route } from '@/lib/api';
import { requireAdmin } from '@/lib/moderation';
import { closeFeedback } from '@/lib/feedback';

export const dynamic = 'force-dynamic';

// Admins: mark a feedback message as handled.
export const POST = route(async ({ user, params }) => {
  requireAdmin(user);
  await closeFeedback(params.id);
  return { ok: true };
});
