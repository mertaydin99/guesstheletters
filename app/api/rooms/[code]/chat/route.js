import { route, readJson } from '@/lib/api';
import { chatInRoom } from '@/lib/rooms';

// Yalancıyı bul: post a chat message in the room.
export const POST = route(async ({ req, user, params }) => {
  const { text } = await readJson(req);
  await chatInRoom(params.code, user.id, text);
  return { ok: true };
});
