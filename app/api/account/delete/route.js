import { route, readJson } from '@/lib/api';
import { clearSession } from '@/lib/auth';
import { deleteAccount } from '@/lib/account';

export const POST = route(async ({ req, user }) => {
  const { password } = await readJson(req);
  await deleteAccount(user.id, password);
  await clearSession();
  return { ok: true };
});
