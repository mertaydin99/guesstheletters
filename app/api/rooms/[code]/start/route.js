import { route } from '@/lib/api';
import { startRoom } from '@/lib/rooms';

// Rakibine sor modu: host starts word entry, or starts guessing early.
export const POST = route(async ({ user, params }) => {
  await startRoom(params.code, user.id);
  return { ok: true };
});
