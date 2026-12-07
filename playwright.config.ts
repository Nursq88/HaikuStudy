import { defineConfig, devices } from '@playwright/test';

// e2e идут по готовой сборке, отданной из подпапки /HaikuStudy/ — так проверяется и работа с base-путём.
const PORT = 4180;
export const BASE = `http://127.0.0.1:${PORT}/HaikuStudy/`;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: BASE,
    locale: 'ru-RU',
    timezoneId: 'Asia/Almaty',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `node scripts/serve.mjs dist ${PORT} /HaikuStudy/`,
    url: BASE,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'webkit', use: { ...devices['iPhone 14'] } },
  ],
});
