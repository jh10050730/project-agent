import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './src/tests',
  outputDir: '.artifacts/test-results',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:5173', browserName: 'chromium', channel: 'chrome', headless: true, viewport: { width: 1440, height: 1000 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR', screenshot: 'only-on-failure' }
});
