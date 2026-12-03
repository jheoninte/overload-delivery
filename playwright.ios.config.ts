import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/ios-browser',
  workers: 1,
  timeout: 60_000,
  use: { baseURL: 'http://127.0.0.1:5190', viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'en-US' },
  webServer: { command: 'npm run preview:ios', url: 'http://127.0.0.1:5190', reuseExistingServer: !process.env.CI },
});
