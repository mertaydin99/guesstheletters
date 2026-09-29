import { route } from '@/lib/api';
import { onlineCount, touchPresence } from '@/lib/presence';

export const dynamic = 'force-dynamic';

// A page (website or Android app) checks in (logged-in players are marked online) and gets the count back.
export const POST = route(
  async ({ user }) => {
    const now = new Date();
    if (user) await touchPresence(user.id, now);
    // The player's own first check-in always counts, even when the cached number is older.
    return { online: Math.max(user ? 1 : 0, await onlineCount(now)) };
  },
  { auth: false },
);
