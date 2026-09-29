import { route } from '@/lib/api';
import { finishGame } from '@/lib/game';

// Word builder: end the round before the 3 minutes are up.
export const POST = route(async ({ user, params }) => finishGame(params.id, user.id));
