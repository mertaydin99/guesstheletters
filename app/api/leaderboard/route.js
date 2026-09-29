import { route } from '@/lib/api';
import { getLeaderboard } from '@/lib/leaderboard';
import { parseLeaderboardQuery } from '@/lib/leaderboard-query';

export const dynamic = 'force-dynamic';

export const GET = route(
  async ({ req, user }) =>
    getLeaderboard({ ...parseLeaderboardQuery(new URL(req.url).searchParams), userId: user?.id ?? null }),
  { auth: false },
);
