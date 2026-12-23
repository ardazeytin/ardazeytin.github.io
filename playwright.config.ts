import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests', fullyParallel: true, workers: 4, reporter: 'line',
  use: { baseURL: 'http://localhost:4322', channel: 'chrome' },
  webServer: { command: 'npx astro preview --port 4322 --ignore-lock', url: 'http://localhost:4322', reuseExistingServer: true },
});
