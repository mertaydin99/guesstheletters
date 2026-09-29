import { route, readJson, parseChoice } from '@/lib/api';
import { createRoom } from '@/lib/rooms';

// Create a multiplayer challenge; its words are fixed now for every player.
export const POST = route(async ({ req, user, lang }) => {
  const choice = parseChoice(await readJson(req), lang);
  const code = await createRoom(user.id, choice);
  return { code };
});
