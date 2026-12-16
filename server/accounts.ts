
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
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

// ==================================================
// 1. KIỂM TRA VÀ CHUẨN HÓA DỮ LIỆU
// ==================================================

// Kiểm tra mật khẩu.
const passwordSchema = z
  .string()
  .min(10, 'Mật khẩu cần ít nhất 10 ký tự.')
  .max(128);

// Kiểm tra định dạng số điện thoại.
const accountPhone = phone.refine(value => {
  if (value.startsWith('0')) {
    return /^0[1-9]\d{8,9}$/.test(value);
  }

  if (value.startsWith('+84')) {
    return /^\+84[1-9]\d{8,9}$/.test(value);
  }

  return /^\+[1-9]\d{7,14}$/.test(value);
}, 'Số điện thoại không đúng định dạng.');

// Kiểm tra dữ liệu đăng ký.
const register = z.object({
  name: text(100),
  email: z.string()
    .trim()
    .toLowerCase()
    .pipe(z.email())
    .optional(),
  phone: accountPhone.optional(),
  password: passwordSchema,
})
  .strict()
  .refine(
    value => value.email || value.phone,
    'Cần email hoặc số điện thoại.',
  );

// Chuẩn hóa số điện thoại Việt Nam về dạng 0.
function normalizePhone(value: string): string {
  const normalized = value.trim();

  if (/^\+84[1-9]\d{8,9}$/.test(normalized)) {
    return '0' + normalized.slice(3);
  }

  return normalized;
}

// Hỗ trợ tra cứu cả dạng 0 và +84.
function phoneVariants(value: string): string[] {
  const normalized = normalizePhone(value);

  if (/^0[1-9]\d{8,9}$/.test(normalized)) {
    return [
      normalized,
      '+84' + normalized.slice(1),
    ];
  }

  return [normalized];
}

// Nhận diện lỗi trùng dữ liệu.
function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

// Chỉ trả về thông tin tài khoản cần thiết.
function publicAccount({
  _id,
  name,
  role,
}: Account): User {
  return { _id, name, role };
}

// ==================================================
// 2. UC01 - ĐĂNG KÝ TÀI KHOẢN
// ==================================================

export async function createAccount(
  database: Database,
  input: z.infer<typeof register> & {
    role: Role;
    username?: string;
  },
): Promise<User> {
  const { password, ...fields } = input;

  const email = fields.email?.trim().toLowerCase();

  const normalizedPhone = fields.phone
    ? normalizePhone(fields.phone)
    : undefined;

  // Kiểm tra email đã tồn tại.
  if (email) {
    const existingEmail =
      await database.accounts.findOne({ email });

    if (existingEmail) {
      throw new HttpError(
        409,
        'Email đã được đăng ký. Vui lòng sử dụng email khác hoặc đăng nhập.',
      );
    }
  }

  // Kiểm tra số điện thoại đã tồn tại.
  if (normalizedPhone) {
    const existingPhone =
      await database.accounts.findOne({
        phone: {
          $in: phoneVariants(normalizedPhone),
        },
      });

    if (existingPhone) {
      throw new HttpError(
        409,
        'Số điện thoại đã được đăng ký. Vui lòng sử dụng số khác hoặc đăng nhập.',
      );
    }
  }

  // Băm mật khẩu bằng scrypt.
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64) as Buffer;

  // Khởi tạo tài khoản mới.
  const account = {
    ...fields,
    email,
    phone: normalizedPhone,
    _id: randomUUID(),
    locked: false,
    passwordHash: salt + ':' + key.toString('hex'),
    createdAt: new Date(),
  };

  try {
    await database.accounts.insertOne(account);
  } catch (error) {
    // Ngăn trùng dữ liệu khi đăng ký đồng thời.
    if (isDuplicateKey(error)) {
      throw new HttpError(
        409,
        'Thông tin tài khoản đã tồn tại. Vui lòng sử dụng thông tin khác hoặc đăng nhập.',
      );
    }

    throw error;
  }

  return publicAccount(account);
}

// ==================================================
// 3. XÁC THỰC MẬT KHẨU
// ==================================================

async function verifyPassword(
  password: string,
  passwordHash?: string,
): Promise<boolean> {
  // Kiểm tra cấu trúc mật khẩu băm.
  const matched = typeof passwordHash === 'string'
    ? /^([a-f0-9]{32}):([a-f0-9]{128})$/i.exec(
        passwordHash,
      )
    : null;

  const salt = matched ? matched[1] : dummySalt;

  const storedHash = matched
    ? Buffer.from(matched[2], 'hex')
    : dummyHash;

  const candidate = await derive(
    password,
    salt,
    64,
  ) as Buffer;

  // So sánh hai Buffer có cùng độ dài.
  const valid = timingSafeEqual(
    candidate,
    storedHash,
  );

  return Boolean(matched) && valid;
}

// ==================================================
// 4. QUẢN LÝ TOKEN PHIÊN ĐĂNG NHẬP
// ==================================================

function hashToken(token: string): string {
  return createHash('sha256')
    .update(token)
    .digest('hex');
}

function getToken(
  request: Request,
): string | undefined {
  return /(?:^|;\s*)club_session=([a-f0-9]{64})(?=;|$)/
    .exec(request.get('cookie') ?? '')?.[1];
}

// ==================================================
// 5. CÁC API TÀI KHOẢN
// ==================================================

export function accountsRouter(
  database: Database,
  secure: boolean,
) {
  const router = Router();

  // Cấu hình bảo mật cookie.
  const cookie = {
    httpOnly: true,
    secure,
    sameSite: 'strict' as const,
    path: '/',
  };

  // Giới hạn số lượt đăng ký và đăng nhập.
  const limit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: 'Quá nhiều lượt xác thực. Hãy thử lại sau.',
    },
  });

  // UC01 - Đăng ký tài khoản.
  router.post('/register', limit, async (req, res) => {
    const input = register.parse(req.body);

    // Chỉ gia sư được tự đăng ký.
    const account = await createAccount(database, {
      ...input,
      role: 'tutor',
    });

    res.status(201).json(account);
  });

  // UC02 - Đăng nhập.
  router.post('/login', limit, async (req, res) => {
    const input = z.object({
      login: text(254).toLowerCase(),
      password: z.string().min(1).max(128),
    }).parse(req.body);

    // Tìm tài khoản bằng username, email hoặc SĐT.
    const accounts = await database.accounts.find({
      $or: [
        { username: input.login },
        { email: input.login },
        {
          phone: {
            $in: phoneVariants(input.login),
          },
        },
      ],
    }).limit(2).toArray();

    // Từ chối khi định danh khớp nhiều tài khoản.
    const account = accounts.length === 1
      ? accounts[0]
      : undefined;

    const passwordMatches = await verifyPassword(
      input.password,
      account?.passwordHash,
    );

    // Kiểm tra thông tin xác thực.
    if (!account || !passwordMatches) {
      throw new HttpError(
        401,
        'Thông tin đăng nhập không hợp lệ.',
      );
    }

    // Kiểm tra trạng thái khóa tài khoản.
    if (account.locked) {
      throw new HttpError(
        401,
        'Tài khoản đã bị khóa. Vui lòng liên hệ CLB.',
      );
    }

    // Hủy phiên cũ của trình duyệt hiện tại.
    const oldToken = getToken(req);

    if (oldToken) {
      await database.sessions.deleteOne({
        _id: hashToken(oldToken),
      });
    }

    // Tạo phiên đăng nhập mới.
    const token = randomBytes(32).toString('hex');

    await database.sessions.insertOne({
      _id: hashToken(token),
      accountId: account._id,
      expiresAt: new Date(
        Date.now() + sessionLifetime,
      ),
    });

    // Trả về cookie và thông tin người dùng.
    res.cookie(cookieName, token, {
      ...cookie,
      maxAge: sessionLifetime,
    }).json(publicAccount(account));
  });

  // Đăng xuất.
  router.post('/logout', async (req, res) => {
    const token = getToken(req);

    if (token) {
      await database.sessions.deleteOne({
        _id: hashToken(token),
      });
    }

    res.clearCookie(cookieName, cookie)
      .status(204)
      .end();
  });

  // Lấy thông tin người dùng hiện tại.
  router.get('/me', (req, res) => {
    res.json(actor(req));
  });

  return router;
}

// ==================================================
// 6. KIỂM TRA PHIÊN ĐĂNG NHẬP
// ==================================================

export async function sessionUser(
  database: Database,
  request: Request,
): Promise<User | undefined> {
  const token = getToken(request);

  if (!token) return;

  // Kiểm tra phiên đăng nhập còn hiệu lực.
  const session = await database.sessions.findOne({
    _id: hashToken(token),
    expiresAt: {
      $gt: new Date(),
    },
  });

  if (!session) return;

  // Kiểm tra tài khoản còn được phép đăng nhập.
  const account = await database.accounts.findOne({
    _id: session.accountId,
    locked: false,
  });

  if (account) {
    return publicAccount(account);
  }
}
