import { route } from '@/lib/api';
import { leaveRoom } from '@/lib/rooms';

// Leave a lobby match before it starts.
export const POST = route(async ({ user, params }) => {
  await leaveRoom(params.code, user.id);
  return { ok: true };
});
