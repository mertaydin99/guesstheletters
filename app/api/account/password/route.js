import { route, readJson } from '@/lib/api';
import { changePassword } from '@/lib/account';

// Account page: { current, password } → the current password is checked first.
export const POST = route(async ({ req, user }) => {
  const { current, password } = await readJson(req);
  return changePassword(user.id, current, password);
});
