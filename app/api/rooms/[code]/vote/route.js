import { route, readJson } from '@/lib/api';
import { voteInRoom } from '@/lib/rooms';

// Yalancıyı bul: vote for a player (by username) during the voting phase.
export const POST = route(async ({ req, user, params }) => {
  const { target } = await readJson(req);
  await voteInRoom(params.code, user.id, target);
  return { ok: true };
});
