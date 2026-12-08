// Playwright: verifies the app shell loads offline after the first visit. HM_URL must be http(s).
import { test, expect } from '@playwright/test';
test.skip(!process.env.HM_URL?.startsWith('http'), 'Set HM_URL to an http(s) URL served with the service worker');

test('app shell works offline after first load', async ({ page, context }) => {
  await page.goto(process.env.HM_URL);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // ensure the page is controlled
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('body')).not.toBeEmpty();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(false);
});
