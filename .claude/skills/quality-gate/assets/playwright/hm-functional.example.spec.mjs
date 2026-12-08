// Template: functional tests that lock in existing features BEFORE you change an app.
// Copy to hm-functional.spec.mjs and replace selectors/expectations with the app's real ones.
// Rule: every feature that works today gets a test here first; it must still pass after your change.
import { test, expect } from '@playwright/test';

test.skip(!process.env.HM_URL, 'Set HM_URL');

test('example: checking an answer shows feedback', async ({ page }) => {
  await page.goto(process.env.HM_URL);
  const input = page.getByLabel(/الإجابة|answer/i).first();
  test.skip(!(await input.count()), 'template: adapt selectors to this app');
  await input.fill('-2');
  // Arabic labels may carry diacritics (تحقّق): allow optional harakat between letters.
  await page.getByRole('button', { name: /تح[\u064B-\u0652]*ق[\u064B-\u0652]*ق|check/i }).click();
  await expect(page.getByRole('status')).toBeVisible();
  await expect(input).toHaveValue('-2'); // minus sign must survive RTL
});
