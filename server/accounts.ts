import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Role, User } from '../shared/domain.ts';
import type { Account, Database } from './database.ts';
import { actor, HttpError, phone, text } from './http.ts';

const derive = promisify(scrypt);
const sessionLifetime = 8 * 60 * 60 * 1000;
const cookieName = 'club_session';
const dummySalt = randomBytes(16).toString('hex');
const dummyHash = randomBytes(64);
const passwordSchema = z.string().min(10, 'Mật khẩu cần ít nhất 10 ký tự.').max(128);
const register = z.object({
  name: text(100), email: z.email().toLowerCase().optional(), phone: phone.optional(), password: passwordSchema,
}).strict().refine(value => value.email || value.phone, 'Cần email hoặc số điện thoại.');

function publicAccount({ _id, name, role }: Account): User {
  return { _id, name, role };
}

export async function createAccount(database: Database, input: z.infer<typeof register> & { role: Role; username?: string }): Promise<User> {
  const { password, ...fields } = input;
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64) as Buffer;
  const account = { ...fields, _id: randomUUID(), locked: false, passwordHash: salt + ':' + key.toString('hex') };
  await database.accounts.insertOne(account);
  return publicAccount(account);
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getToken(request: Request): string | undefined {
  return /(?:^|;\s*)club_session=([a-f0-9]{64})(?=;|$)/.exec(request.get('cookie') ?? '')?.[1];
}

export function accountsRouter(database: Database, secure: boolean) {
  const router = Router();
  const cookie = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/' };
  const limit = rateLimit({
    windowMs: 15 * 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Quá nhiều lượt xác thực. Hãy thử lại sau.' },
  });
  router.post('/register', limit, async (req, res) => {
    res.status(201).json(await createAccount(database, { ...register.parse(req.body), role: 'tutor' }));
  });
  router.post('/login', limit, async (req, res) => {
    const input = z.object({ login: text(254).toLowerCase(), password: z.string().min(1).max(128) }).parse(req.body);
    const account = await database.accounts.findOne({ $or: [{ username: input.login }, { email: input.login }, { phone: input.login }] });
    const [salt, stored] = account?.passwordHash.split(':') ?? [];
    const candidate = await derive(input.password, salt ?? dummySalt, 64) as Buffer;
    const passwordMatches = timingSafeEqual(candidate, stored ? Buffer.from(stored, 'hex') : dummyHash);
    if (!account || account.locked || !passwordMatches) throw new HttpError(401, 'Thông tin đăng nhập không hợp lệ hoặc tài khoản đã bị khóa.');
    const oldToken = getToken(req);
    if (oldToken) await database.sessions.deleteOne({ _id: hashToken(oldToken) });
    const token = randomBytes(32).toString('hex');
    await database.sessions.insertOne({ _id: hashToken(token), accountId: account._id, expiresAt: new Date(Date.now() + sessionLifetime) });
    res.cookie(cookieName, token, { ...cookie, maxAge: sessionLifetime }).json(publicAccount(account));
  });
  router.post('/logout', async (req, res) => {
    const token = getToken(req);
    if (token) await database.sessions.deleteOne({ _id: hashToken(token) });
    res.clearCookie(cookieName, cookie).status(204).end();
  });
  router.get('/me', (req, res) => res.json(actor(req)));
  return router;
}

export async function sessionUser(database: Database, request: Request): Promise<User | undefined> {
  const token = getToken(request);
  if (!token) return;
  const session = await database.sessions.findOne({ _id: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return;
  const account = await database.accounts.findOne({ _id: session.accountId, locked: false });
  if (account) return publicAccount(account);
}
