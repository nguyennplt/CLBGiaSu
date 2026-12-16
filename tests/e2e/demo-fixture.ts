import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import { createApp } from '../../server/app.ts';
import { createMemoryDatabase, type Database } from '../../server/database.ts';
import { seedBase } from '../../server/seed.ts';

type TestDemo = { url: string; database: Database };

export const test = base.extend<object, { demo: TestDemo }>({
  demo: [async ({}, use) => {
    const database = createMemoryDatabase();
    await seedBase(database);
    const webRoot = fileURLToPath(new URL('../../.playwright-web/', import.meta.url));
    const server = createApp(database, { webRoot }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const { port } = server.address() as AddressInfo;
      await use({ url: `http://127.0.0.1:${port}`, database });
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
      });
    }
  }, { scope: 'worker', timeout: 60_000 }],
  baseURL: async ({ demo }, use) => use(demo.url),
});
