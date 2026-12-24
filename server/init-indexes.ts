import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { connectMongo } from './mongo.ts';

if (existsSync('.env')) loadEnvFile('.env');
try {
  const db = await connectMongo({ initialize: true });
  await db.client.close();
  console.log('Đã kiểm tra trường NGAY_TAO.');
  console.log('CLB_GIA_SU đã đủ bộ sưu tập và index duy nhất của TAI_KHOAN, HO_SO_GIA_SU.');
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
