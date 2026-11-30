import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1, // one shared dist/ and server; update test rebuilds dist
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    trace: 'off',
    serviceWorkers: 'allow',
  },
  webServer: {
    command: 'node scripts/serve.mjs dist 4173',
    url: 'http://localhost:4173/index.html',
    reuseExistingServer: false,
  },
});
