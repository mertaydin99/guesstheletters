import { route, readJson } from '@/lib/api';
import { banAndDelete, requireAdmin } from '@/lib/moderation';

// Admins (ADMIN_USERNAMES): ban a player and delete their account: POST { username }.
export const POST = route(async ({ req, user }) => {
  requireAdmin(user);
  const { username } = await readJson(req);
  return banAndDelete(username, user);
});
