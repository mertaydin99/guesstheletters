import bcrypt from 'bcryptjs';
import { route, readJson } from '@/lib/api';
import { createSession } from '@/lib/auth';
import { query, isDuplicateError } from '@/lib/db';
import { ApiError } from '@/lib/errors';
import { isOffensiveUsername } from '@/lib/profanity';
import { isBannedSignup } from '@/lib/moderation';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[\p{L}\p{N}_.-]{3,20}$/u;

export const POST = route(
  async ({ req }) => {
    const body = await readJson(req);
    const email = String(body.email ?? '').trim().toLowerCase();
    const username = String(body.username ?? '').trim();
    const password = String(body.password ?? '');

    if (!EMAIL_RE.test(email) || email.length > 191) throw new ApiError(400, 'Geçerli bir e-posta adresi girin.');
    if (!USERNAME_RE.test(username)) {
      throw new ApiError(400, 'Kullanıcı adı 3-20 karakter olmalı (harf, rakam, _ . -).');
    }
    // No swear words, slurs or staff-like names (lib/profanity.js).
    if (isOffensiveUsername(username)) {
      throw new ApiError(400, 'Bu kullanıcı adı kullanılamaz. Lütfen başka bir ad seçin.');
    }
    if (password.length < 8 || password.length > 72) throw new ApiError(400, 'Şifre 8-72 karakter olmalı.');

    if (await isBannedSignup(email, username)) {
      throw new ApiError(403, 'Bu hesapla kayıt olunamaz.');
    }
    const emailTaken = await query('SELECT id FROM users WHERE email = ?', [email]);
    if (emailTaken.length > 0) {
      throw new ApiError(409, 'Bu e-posta adresi zaten kayıtlı. Lütfen giriş yapın.');
    }
    const nameTaken = await query('SELECT id FROM users WHERE username = ?', [username]);
    if (nameTaken.length > 0) throw new ApiError(409, 'Bu kullanıcı adı alınmış, başka bir tane deneyin.');

    const hash = await bcrypt.hash(password, 10);
    let res;
    try {
      res = await query(
        'INSERT INTO users (email, username, password_hash, created_at) VALUES (?, ?, ?, ?)',
        [email, username, hash, new Date()],
      );
    } catch (err) {
      if (isDuplicateError(err)) throw new ApiError(409, 'Bu e-posta adresi veya kullanıcı adı zaten kayıtlı.');
      throw err;
    }

    const user = { id: res.insertId, username };
    await createSession(user);
    return { user };
  },
  { auth: false },
);
