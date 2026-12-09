import { defineConfig } from '@playwright/test';

// Uses the locally installed Google Chrome (no browser download).
// In CI, `npx playwright install chromium` and set PW_CHANNEL= (empty) to use bundled Chromium.
const channel = process.env.PW_CHANNEL ?? 'chrome';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 60_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    ...(channel ? { channel } : {}),
    colorScheme: 'light',
    acceptDownloads: true,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
