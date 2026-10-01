import { route, readJson } from '@/lib/api';
import { playWordcalc } from '@/lib/game';

// Bir kelime bir işlem: answer the current stage ({ action: 'word' | 'calc' | 'pass', ... }).
export const POST = route(async ({ req, user, params }) => playWordcalc(params.id, user.id, await readJson(req)));
