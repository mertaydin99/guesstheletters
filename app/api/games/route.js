import { route, readJson, parseChoice } from '@/lib/api';
import { createGame, pickWordIds } from '@/lib/game';
import { wordCountFor } from '@/lib/scoring';
import { ApiError } from '@/lib/errors';
import { createLettersGame } from '@/lib/letters';

// Start a single-player challenge.
export const POST = route(async ({ req, user, lang: uiLang }) => {
  const { mode, length, type, lang } = parseChoice(await readJson(req), uiLang);
  if (mode === 'opponent' || mode === 'liar') throw new ApiError(400, 'Bu mod sadece çok oyunculu oynanır.');
  if (mode === 'letters') return { id: await createLettersGame({ userId: user.id, lang }) };
  const wordIds = await pickWordIds(length, wordCountFor(type), user.id, mode, lang);
  const id = await createGame({ userId: user.id, length, type, mode, lang, wordIds });
  return { id };
});
