import { route } from '@/lib/api';
import { pollFriends } from '@/lib/friends';

export const dynamic = 'force-dynamic';

// Every open page checks in (~45 s, while visible): marks the player online and returns new game
// invites and friend requests (each shown once). Body (optional): { queued: [room codes of invites
// still waiting on the page] } → the ones that expired come back in `expired`.
export const POST = route(async ({ req, user }) => {
  let queued = [];
  try {
    const body = await req.json();
    if (Array.isArray(body?.queued)) queued = body.queued;
  } catch {
    // no body (older pages)
  }
  return pollFriends(user.id, new Date(), queued);
});
