import bcrypt from 'bcryptjs';
import { route, readJson } from '@/lib/api';
import { createSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { ApiError } from '@/lib/errors';

export const POST = route(
  async ({ req }) => {
    const body = await readJson(req);
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    const rows = await query('SELECT id, username, password_hash, banned_at FROM users WHERE email = ?', [email]);
    const found = rows[0];
    const ok = found ? await bcrypt.compare(password, found.password_hash) : false;
    if (!ok) throw new ApiError(401, 'E-posta veya şifre hatalı.');
    if (found.banned_at) throw new ApiError(403, 'Bu hesap topluluk kurallarına aykırı davranış nedeniyle kapatıldı.');

    const user = { id: found.id, username: found.username };
    await createSession(user);
    return { user };
  },
  { auth: false },
);
