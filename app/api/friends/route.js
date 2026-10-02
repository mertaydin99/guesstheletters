import { route, readJson } from '@/lib/api';
import { friendAction, friendsOverview } from '@/lib/friends';

export const dynamic = 'force-dynamic';

// The friends page: friends (with who's online), requests to me, my requests.
export const GET = route(async ({ user }) => friendsOverview(user.id));

// { action: 'request' | 'accept' | 'decline' | 'cancel' | 'remove', username }
export const POST = route(async ({ req, user }) => {
  const { action, username } = await readJson(req);
  const result = await friendAction(user.id, String(action ?? ''), username);
  return { result, ...(await friendsOverview(user.id)) };
});
