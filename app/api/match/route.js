import { route, readJson, parseChoice } from '@/lib/api';
import { findMatch } from '@/lib/rooms';
import { waitingCounts } from '@/lib/matchmaking';
import { langOf } from '@/lib/lang';

// "Find players": join a waiting lobby with the same settings (or open one) and return its code.
export const POST = route(async ({ req, user, lang }) => {
  const choice = parseChoice(await readJson(req), lang);
  const code = await findMatch(user.id, choice);
  return { code };
});

// Players waiting in each lobby queue (menu badges): GET /api/match?lang=tr
export const GET = route(async ({ req, lang }) => {
  const wordLang = langOf(new URL(req.url).searchParams.get('lang') ?? lang);
  return { waiting: await waitingCounts(wordLang) };
});
