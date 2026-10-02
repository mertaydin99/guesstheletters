import { route } from '@/lib/api';
import { rematchRoom } from '@/lib/rooms';

export const dynamic = 'force-dynamic';

// "Rövanş": the new room after an invite-room game (opened by whoever asks first).
export const POST = route(async ({ user, params }) => ({ code: await rematchRoom(params.code, user.id) }));
