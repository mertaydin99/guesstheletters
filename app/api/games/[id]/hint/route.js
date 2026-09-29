import { route } from '@/lib/api';
import { revealLetter } from '@/lib/game';

// "Harf al": reveal one letter of the current word (Kelime anlamı, Deyim, Atasözü).
export const POST = route(async ({ user, params }) => revealLetter(params.id, user.id));
