import { defineConfig } from '@playwright/test';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: { browserName: 'chromium', launchOptions: { executablePath } },
});
