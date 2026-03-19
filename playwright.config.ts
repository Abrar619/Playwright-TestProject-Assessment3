import { defineConfig, devices } from '@playwright/test';

/**
 * Base URLs are sourced from environment variables so they can be overridden
 * in CI without touching source code.  Sensible defaults are supplied so the
 * suite runs locally out of the box.
 */
const UI_BASE_URL  = process.env.UI_BASE_URL  ?? 'https://openlibrary.org';
const API_BASE_URL = process.env.API_BASE_URL ?? 'https://openlibrary.org';

export { UI_BASE_URL, API_BASE_URL };

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* Run test files in parallel but keep tests within a file sequential so
     UI state stays consistent inside one spec. */
  fullyParallel: true,
  /* Fail CI builds if test.only is accidentally committed. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only – keeps local output clean. */
  retries: process.env.CI ? 2 : 0,
  /* Serialise on CI to avoid overloading the shared runner. */
  workers: process.env.CI ? 1 : undefined,
  /* Emit an HTML report + a concise console summary. */
  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: UI_BASE_URL,
    /* Keep the viewport consistent so result counts are stable. */
    viewport: { width: 1280, height: 800 },
    /* Capture a trace on the first retry to ease debugging. */
    trace: 'on-first-retry',
    /* Record a screenshot on failure automatically. */
    screenshot: 'only-on-failure',
    /* Global navigation timeout – Open Library can be slow. */
    navigationTimeout: 30_000,
    actionTimeout:     15_000,
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    /* Mobile viewports are commented out but ready to enable. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
