import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: process.env.E2E_URL || 'http://localhost:3100', viewport: { width: 390, height: 844 } },
  webServer: process.env.E2E_URL ? undefined : { command: 'npx next dev -p 3100', url: 'http://localhost:3100/next', reuseExistingServer: true, timeout: 120_000 },
});
