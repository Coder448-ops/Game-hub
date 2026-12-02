import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  timeout: 60000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    baseURL: process.env.TEST_URL || 'http://localhost:4177',
    viewport: { width: 1440, height: 960 },
    headless: true,
    reducedMotion: 'reduce',
    launchOptions: process.env.BROWSER_PATH
      ? {
          executablePath: process.env.BROWSER_PATH,
          args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
        }
      : {},
  },
  webServer: {
    command: 'npm run preview -- --port 4177',
    url: 'http://localhost:4177',
    reuseExistingServer: true,
    timeout: 30000,
  },
});
