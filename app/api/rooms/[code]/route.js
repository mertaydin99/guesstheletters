import { route } from '@/lib/api';
import { getRoomView } from '@/lib/rooms';

export const dynamic = 'force-dynamic';

export const GET = route(async ({ user, params }) => getRoomView(params.code, user.id));
