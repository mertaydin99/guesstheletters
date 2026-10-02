import { route } from '@/lib/api';
import { pollFriends } from '@/lib/friends';

export const dynamic = 'force-dynamic';

// Every open page checks in (~20 s, while visible): marks the player online and returns new game
// invites and friend requests (each shown once).
export const POST = route(async ({ user }) => pollFriends(user.id));
