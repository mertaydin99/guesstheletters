import { route, readJson, parseChoice } from '@/lib/api';
import { createGame, pickWordIds } from '@/lib/game';
import { wordCountFor } from '@/lib/scoring';
import { ApiError } from '@/lib/errors';
import { createLettersGame } from '@/lib/letters';
import { createGridGame } from '@/lib/grid';
import { createTornadoGame } from '@/lib/tornado';
import { createWordcalcGame } from '@/lib/wordcalc';

// Start a single-player challenge.
export const POST = route(async ({ req, user, lang: uiLang }) => {
  const { mode, length, type, lang } = parseChoice(await readJson(req), uiLang);
  if (mode === 'opponent' || mode === 'liar') throw new ApiError(400, 'Bu mod sadece çok oyunculu oynanır.');
  if (mode === 'letters') return { id: await createLettersGame({ userId: user.id, lang }) };
  if (mode === 'grid') return { id: await createGridGame({ userId: user.id, lang }) };
  if (mode === 'tornado') return { id: await createTornadoGame({ userId: user.id, lang }) };
  if (mode === 'wordcalc') return { id: await createWordcalcGame({ userId: user.id, lang, type }) };
  const wordIds = await pickWordIds(length, wordCountFor(type), user.id, mode, lang);
  const id = await createGame({ userId: user.id, length, type, mode, lang, wordIds });
  return { id };
});
