#!/usr/bin/env node
// Hameed Math — multi-device screenshot + layout audit.
//
// Usage:
//   node capture.mjs <url-or-html-file> [--out hm-review] [--devices all|phones|core|split|tablets|everything] [--full]
//                    [--engine chromium|webkit|firefox] [--wait 500]
// Needs Playwright:  npm i -D playwright   (or @playwright/test) and a browser:
//   npx playwright install chromium webkit
// If the bundled browser is missing, set HM_CHROME=/path/to/chrome to use a local Chrome.
//
// Writes <out>/<device>.png and <out>/audit.json. Exit 0 always unless the page fails to load
// (judgement is done by critique_report.py).

import { audit } from './hm-page-audit.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.join(process.cwd(), 'noop.js'));
let pw;
try { pw = require('playwright'); } catch { try { pw = require('@playwright/test'); } catch {
  console.error('Playwright not found. Run: npm i -D playwright && npx playwright install chromium webkit'); process.exit(2); } }

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const VALUED = new Set(['--out', '--devices', '--engine', '--wait']);
const target = args.find((a, i) => !a.startsWith('--') && !VALUED.has(args[i - 1]));
if (!target) { console.error('usage: node capture.mjs <url-or-file> [--out dir] [--devices all|phones|core|split|tablets|everything]'); process.exit(2); }
const url = /^(https?|file):\/\//.test(target) ? target : pathToFileURL(path.resolve(target)).href; // a file:// URL is used as given (it used to be resolved as a relative path)
const outDir = opt('--out', 'hm-review');
const set = opt('--devices', 'core');
const engine = opt('--engine', process.env.HM_ENGINE || 'chromium');
const wait = +opt('--wait', '500');
const full = args.includes('--full');

const D = pw.devices;
const PROFILES = {
  'phone-320': { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'iphone-se': D['iPhone SE'],
  'iphone-15': D['iPhone 15'] || D['iPhone 14'],
  'iphone-15-landscape': D['iPhone 15 landscape'] || D['iPhone 14 landscape'],
  'ipad-mini': D['iPad Mini'],
  'ipad-pro-11': D['iPad Pro 11'],
  'ipad-pro-11-landscape': D['iPad Pro 11 landscape'],
  'laptop-1024': { viewport: { width: 1024, height: 768 } },
  'desktop-1440': { viewport: { width: 1440, height: 900 } },
  // iPad Split View / Slide Over widths (iPad Pro 11 in landscape and portrait), touch
  'ipad-split-third': { viewport: { width: 320, height: 834 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'ipad-split-half': { viewport: { width: 590, height: 834 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'ipad-split-two-thirds': { viewport: { width: 780, height: 834 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const SETS = {
  core: ['phone-320', 'iphone-15', 'ipad-pro-11', 'laptop-1024', 'desktop-1440'],
  phones: ['phone-320', 'iphone-se', 'iphone-15', 'iphone-15-landscape'],
  all: ['phone-320', 'iphone-se', 'iphone-15', 'iphone-15-landscape', 'ipad-mini', 'ipad-pro-11', 'ipad-pro-11-landscape', 'laptop-1024', 'desktop-1440'],
  split: ['ipad-split-third', 'ipad-split-half', 'ipad-split-two-thirds'],
  tablets: ['ipad-mini', 'ipad-pro-11', 'ipad-pro-11-landscape', 'ipad-split-third', 'ipad-split-half', 'ipad-split-two-thirds'],
  everything: Object.keys(PROFILES),
};
const names = SETS[set] || set.split(',');

fs.mkdirSync(outDir, { recursive: true });
let browser;
const launch = pw[engine];
try { browser = await launch.launch(); }
catch (e) {
  if (engine === 'chromium' && process.env.HM_CHROME) browser = await launch.launch({ executablePath: process.env.HM_CHROME });
  else if (engine === 'chromium') { try { browser = await launch.launch({ channel: 'chrome' }); } catch { console.error(String(e).split('\n')[0]); process.exit(2); } }
  else { console.error(`Cannot launch ${engine}: ${String(e).split('\n')[0]}`); process.exit(2); }
}

const report = { url, engine, engineVersion: browser.version(), when: new Date().toISOString(), devices: {} };
for (const name of names) {
  const prof = PROFILES[name];
  if (!prof) { console.error(`unknown device ${name}`); continue; }
  const { defaultBrowserType, ...ctxOpts } = prof;
  if (engine === 'firefox') delete ctxOpts.isMobile;
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  const resp = await page.goto(url, { waitUntil: 'load' }).catch((e) => ({ error: String(e) }));
  if (resp?.error) { console.error(`${name}: ${resp.error}`); process.exitCode = 1; await ctx.close(); continue; }
  await page.waitForTimeout(wait);
  const shot = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: shot, fullPage: full });
  const facts = await page.evaluate(audit, {});
  report.devices[name] = { screenshot: shot, consoleErrors, ...facts };
  const flags = [facts.horizontalOverflow ? `overflow ${facts.horizontalOverflow}px` : null, facts.smallTargets.length ? `${facts.smallTargets.length} small targets` : null,
    facts.lowContrast.length ? `${facts.lowContrast.length} low-contrast` : null, consoleErrors.length ? `${consoleErrors.length} console errors` : null].filter(Boolean);
  console.log(`${name.padEnd(22)} ${facts.viewport.w}x${facts.viewport.h}  ${flags.join(', ') || 'no automatic flags'}`);
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(outDir, 'audit.json'), JSON.stringify(report, null, 2));
console.log(`\nScreenshots + audit.json in ${outDir}/ (engine ${engine} ${report.engineVersion}). Now LOOK at the screenshots.`);
