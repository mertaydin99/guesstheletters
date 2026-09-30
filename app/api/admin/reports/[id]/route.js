import { route, readJson } from '@/lib/api';
import { handleReport, requireAdmin } from '@/lib/moderation';

// Admins (ADMIN_USERNAMES): act on a report: { action: 'dismiss' | 'delete_message' | 'ban' }.
export const POST = route(async ({ req, user, params }) => {
  requireAdmin(user);
  const { action } = await readJson(req);
  return handleReport(params.id, action, user);
});
