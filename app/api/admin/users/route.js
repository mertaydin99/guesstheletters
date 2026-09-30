import { route } from '@/lib/api';
import { findPlayerForAdmin, requireAdmin } from '@/lib/moderation';

// Admins (ADMIN_USERNAMES): look up a player by exact username: GET /api/admin/users?username=…
export const GET = route(async ({ req, user }) => {
  requireAdmin(user);
  const username = new URL(req.url).searchParams.get('username');
  return { player: await findPlayerForAdmin(username) };
});
