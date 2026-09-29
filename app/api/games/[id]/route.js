import { route } from '@/lib/api';
import { getGameState } from '@/lib/game';

export const dynamic = 'force-dynamic';

export const GET = route(async ({ user, params }) => getGameState(params.id, user.id));
