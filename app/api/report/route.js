import { route, readJson } from '@/lib/api';
import { reportPlayer } from '@/lib/moderation';

// Report a player or one of their chat messages: { username, messageId?, reason, note? }.
export const POST = route(async ({ req, user }) => {
  const body = await readJson(req);
  return reportPlayer(user.id, body);
});
