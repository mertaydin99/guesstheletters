import { route } from '@/lib/api';
import { checkAchievements } from '@/lib/achievements';

// Başarımlar: unlock what the player's games reached; the new ones come back once (pop-up).
export const POST = route(async ({ user }) => checkAchievements(user.id));
