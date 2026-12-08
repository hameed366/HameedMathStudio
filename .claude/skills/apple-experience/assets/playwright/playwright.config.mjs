// Hameed Math — Playwright config for device-compatibility tests.
// HM_URL      page or app URL under test (http://localhost:5173, or file:///abs/index.html)
// HM_ENGINE   "native" (default): iPhone/iPad on WebKit, desktop on Chromium + WebKit
//             "chromium": run every device profile in Chromium emulation (when WebKit is not installed)
// HM_CHROME   optional path to a local Chrome binary
// HM_START    optional command that starts the dev server (e.g. "npm run dev"); HM_URL must then be http
import { defineConfig, devices } from '@playwright/test';

const chromiumOnly = process.env.HM_ENGINE === 'chromium';
const launchOptions = process.env.HM_CHROME ? { executablePath: process.env.HM_CHROME } : {};
const on = (dev, name) => {
  const { defaultBrowserType, ...rest } = dev;
  return { name, use: { ...rest, browserName: chromiumOnly ? 'chromium' : (defaultBrowserType || 'chromium'), launchOptions } };
};

export default defineConfig({
  testDir: '.',
  testMatch: /hm-.*\.spec\.mjs$/,
  timeout: 30_000,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'hm-results/results.json' }], ['html', { outputFolder: 'hm-results/html', open: 'never' }]],
  outputDir: 'hm-results/artifacts',
  use: { baseURL: process.env.HM_URL, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: process.env.HM_START ? { command: process.env.HM_START, url: process.env.HM_URL, reuseExistingServer: true, timeout: 120_000 } : undefined,
  projects: [
    on(devices['Desktop Chrome'], 'desktop-chrome'),
    ...(chromiumOnly ? [] : [on(devices['Desktop Safari'], 'desktop-safari')]),
    on({ viewport: { width: 1440, height: 900 } }, 'desktop-1440'),
    on({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, defaultBrowserType: 'webkit' }, 'phone-320'),
    on(devices['iPhone 15'], 'iphone-15'),
    on(devices['iPhone 15 landscape'], 'iphone-15-landscape'),
    on(devices['iPad Mini'], 'ipad-mini'),
    on(devices['iPad Pro 11'], 'ipad-pro-11'),
    on(devices['iPad Pro 11 landscape'], 'ipad-pro-11-landscape'),
  ],
});
