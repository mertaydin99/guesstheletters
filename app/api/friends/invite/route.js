import { route, readJson } from '@/lib/api';
import { inviteFriend } from '@/lib/friends';

export const dynamic = 'force-dynamic';

// Invite a friend to an "Arkadaşlarınla oyna" room: { username, code }.
export const POST = route(async ({ req, user }) => {
  const { username, code } = await readJson(req);
  await inviteFriend(user.id, username, code);
  return { ok: true };
});
