import { route, readJson, parseRoomChoice } from '@/lib/api';
import { createRoom } from '@/lib/rooms';

// Create a multiplayer challenge. Only the mode is chosen; the length and single/series are picked
// at random (like "Oyuncu bul"), and the words are fixed now for every player.
export const POST = route(async ({ req, user, lang }) => {
  const choice = parseRoomChoice(await readJson(req), lang);
  const code = await createRoom(user.id, choice);
  return { code };
});
