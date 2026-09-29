import { route, readJson } from '@/lib/api';
import { blockPlayer, blockedNames, unblockPlayer } from '@/lib/moderation';

export const dynamic = 'force-dynamic';

// The players I blocked.
export const GET = route(async ({ user }) => ({ blocked: await blockedNames(user.id) }));

// Block a player: { username }.
export const POST = route(async ({ req, user }) => blockPlayer(user.id, (await readJson(req)).username));

// Unblock a player: { username }.
export const DELETE = route(async ({ req, user }) => unblockPlayer(user.id, (await readJson(req)).username));
