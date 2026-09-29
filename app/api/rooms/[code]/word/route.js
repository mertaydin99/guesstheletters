import { route, readJson } from '@/lib/api';
import { submitRoomWord } from '@/lib/rooms';

// Rakibine sor modu: submit your word (checked against the TDK dictionary).
export const POST = route(async ({ req, user, params }) => {
  const { word } = await readJson(req);
  await submitRoomWord(params.code, user.id, word);
  return { ok: true };
});
