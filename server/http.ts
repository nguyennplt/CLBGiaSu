import type { RequestHandler, Request } from 'express';
import { z } from 'zod';
import type { Role, User } from '../shared/domain.ts';

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function requireValue<T>(value: T | null | undefined, status: number, message: string): T {
  if (value === null || value === undefined) throw new HttpError(status, message);
  return value;
}

export function actor(request: Request, role?: Role): User {
  const user = requireValue(request.res?.locals.user as User | undefined, 401, 'Bạn cần đăng nhập.');
  if (role && user.role !== role) throw new HttpError(403, 'Bạn không có quyền thực hiện thao tác này.');
  return user;
}

export const text = (max = 250) => z.string().trim().min(1, 'Vui lòng điền thông tin bắt buộc.').max(max);
export const optionalText = (max = 250) => z.string().trim().max(max).default('');
export const money = z.number().int().min(1).max(1_000_000_000);
export const id = z.uuid();
export const date = z.iso.date();
export const phone = text(16).regex(/^\+?[0-9]{8,15}$/, 'Số điện thoại không hợp lệ.');
export const reference = text(100).toUpperCase();

export const evidence = z.object({ name: text(128), dataUrl: text(700000) }).refine(file => {
  const parts = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(file.dataUrl);
  if (!parts) return false;
  const bytes = Buffer.from(parts[2], 'base64');
  if (bytes.length > 512 * 1024) return false;
  if (parts[1] === 'png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (parts[1] === 'jpeg') return bytes.subarray(0, 3).toString('hex') === 'ffd8ff';
  return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
}, 'Ảnh minh chứng phải là PNG, JPEG hoặc WebP, tối đa 512 KB.');

export const jsonWrites: RequestHandler = (req, _res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && (!req.is('application/json') || req.get('Sec-Fetch-Site') === 'cross-site')) {
    throw new HttpError(415, 'Yêu cầu cập nhật phải dùng JSON cùng nguồn.');
  }
  next();
};
