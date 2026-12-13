import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { createMemoryDatabase } from './database.ts';
import { seedDemo } from './seed.ts';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? '3000');
const secure = process.env.COOKIE_SECURE === 'true';
const webRoot = fileURLToPath(new URL('../dist/', import.meta.url));
const database = createMemoryDatabase();
await seedDemo(database);

const app = createApp(database, {
  secure,
  webRoot: existsSync(webRoot + 'index.html') ? webRoot : undefined,
});

const server = app.listen(port, host, () => {
  console.log(`CLB Gia sư (Mock in-memory) · http://${host}:${port}`);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => server.close(() => { void database.client.close(); }));
}
