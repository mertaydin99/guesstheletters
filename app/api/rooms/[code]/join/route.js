import { route } from '@/lib/api';
import { joinRoom } from '@/lib/rooms';

export const POST = route(async ({ user, params }) => {
  const gameId = await joinRoom(params.code, user.id);
  return { gameId };
});
