// Hameed Math — device compatibility + RTL/math + accessibility smoke tests.
// Runs against HM_URL on every project in playwright.config.mjs.
import { test, expect } from '@playwright/test';
import { audit } from './hm-page-audit.mjs';

const URL = process.env.HM_URL;
test.skip(!URL, 'Set HM_URL to the page under test');

test.describe('Hameed Math device suite', () => {
  let errors;
  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(URL, { waitUntil: 'load' });
  });

  test('loads without script errors', async () => {
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('document declares language and direction', async ({ page }) => {
    const { lang, dir } = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
    expect(lang, '<html lang> missing').toBeTruthy();
    if (lang.startsWith('ar')) expect(dir).toBe('rtl');
  });

  test('no horizontal scrolling', async ({ page }) => {
    const r = await page.evaluate(audit, {});
    expect(r.horizontalOverflow, `overflowing: ${JSON.stringify(r.offscreen.slice(0, 5))}`).toBe(0);
  });

  test('touch targets are at least 44px on touch devices', async ({ page }, info) => {
    test.skip(!info.project.use.hasTouch, 'pointer device');
    const r = await page.evaluate(audit, {});
    expect(r.smallTargets, JSON.stringify(r.smallTargets.slice(0, 8))).toEqual([]);
  });

  test('math is rendered as isolated LTR runs', async ({ page }) => {
    const r = await page.evaluate(audit, {});
    expect(r.mathNotIsolated).toEqual([]);
    expect(r.mathOrderErrors, 'equation tokens appear out of left-to-right order').toEqual([]);
  });

  test('text meets WCAG AA contrast', async ({ page }) => {
    const r = await page.evaluate(audit, {});
    expect(r.lowContrast, JSON.stringify(r.lowContrast.slice(0, 6))).toEqual([]);
  });

  test('form controls have labels and images have alt', async ({ page }) => {
    const r = await page.evaluate(audit, {});
    expect(r.unlabeledControls).toEqual([]);
    expect(r.imagesWithoutAlt).toEqual([]);
  });

  test('keyboard focus is visible', async ({ page }, info) => {
    test.skip(info.project.use.isMobile, 'no hardware keyboard assumed');
    const focusables = await page.locator('a[href], button, input, select, textarea').count();
    test.skip(focusables === 0, 'nothing focusable');
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const el = document.activeElement; if (!el || el === document.body) return null;
      const s = getComputedStyle(el); return { outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0, shadow: s.boxShadow !== 'none' };
    });
    expect(ring, 'Tab did not move focus').not.toBeNull();
    expect(ring.outline || ring.shadow, 'focused element has no visible focus indicator').toBeTruthy();
  });

  test('iPhone/iPad: viewport supports safe areas', async ({ page }, info) => {
    test.skip(!/iphone|ipad|phone/.test(info.project.name), 'not an iOS profile');
    const vp = await page.evaluate(() => document.querySelector('meta[name=viewport]')?.content || '');
    expect(vp).toContain('width=device-width');
    expect(vp, 'add viewport-fit=cover and env(safe-area-inset-*) padding').toContain('viewport-fit=cover');
  });

  test('visual snapshot for review', async ({ page }, info) => {
    await page.screenshot({ path: `hm-results/screens/${info.project.name}.png`, fullPage: true });
  });
});
