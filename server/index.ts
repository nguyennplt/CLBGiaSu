import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { createMemoryDatabase } from './database.ts';
import { seedDemo } from './seed.ts';
import { loadEnvFile } from 'node:process';
import { connectMongo } from './mongo.ts';

if (existsSync('.env')) loadEnvFile('.env');

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? '3000');
const secure = process.env.COOKIE_SECURE === 'true';
const webRoot = fileURLToPath(new URL('../dist/', import.meta.url));
const demo = process.argv.includes('--demo');
const database = demo ? createMemoryDatabase() : await connectMongo().catch((err: Error) => {
  console.error(err.message);
  process.exit(1);
});
if (demo) {
  console.warn('DEMO · chỉ lưu trong RAM, không ghi lên Atlas.');
  await seedDemo(database);
} else {
  console.log('MongoDB · Đã kết nối CLB_GIA_SU, đủ 14 bộ sưu tập.');
}
if (process.argv.includes('--check')) {
  await database.client.close();
  process.exit(0);
}

const app = createApp(database, {
  secure,
  webRoot: existsSync(webRoot + 'index.html') ? webRoot : undefined,
});

const server = app.listen(port, host, () => {
  console.log(`CLB Gia sư · http://${host}:${port}`);
});
server.on('error', async (err: NodeJS.ErrnoException) => {
  console.error(err.code === 'EADDRINUSE' ? 'Cổng đang được sử dụng. Hãy tắt bản cũ bằng Ctrl+C rồi chạy lại.' : 'Không mở được máy chủ.');
  await database.client.close();
  process.exitCode = 1;
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => server.close(() => { void database.client.close(); }));
}
