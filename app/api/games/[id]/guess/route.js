import { route, readJson } from '@/lib/api';
import { submitGuess } from '@/lib/game';

export const POST = route(async ({ req, user, params }) => {
  const { guess } = await readJson(req);
  return submitGuess(params.id, user.id, guess);
});
