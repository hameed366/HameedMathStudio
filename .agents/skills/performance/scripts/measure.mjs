#!/usr/bin/env node
// Measure page performance with Playwright (Chromium): navigation timing, FCP, LCP, CLS,
// transferred bytes by type, request count, long tasks. Median of N runs.
// Usage: node measure.mjs <url-or-file> [--runs 3] [--mobile] [--out perf.json]
// Compare two results: python3 compare_perf.py before.json after.json
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.cwd(), 'noop.js'));
let pw; try { pw = require('playwright'); } catch { try { pw = require('@playwright/test'); } catch { console.error('Install Playwright: npm i -D playwright'); process.exit(2); } }
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const target = args.find((a, i) => !a.startsWith('--') && !['--runs', '--out'].includes(args[i - 1]));
if (!target) { console.error('usage: node measure.mjs <url-or-file> [--runs 3] [--mobile] [--out perf.json]'); process.exit(2); }
const url = /^https?:/.test(target) ? target : pathToFileURL(path.resolve(target)).href;
const runs = +opt('--runs', '3');
let browser;
try { browser = await pw.chromium.launch(process.env.HM_CHROME ? { executablePath: process.env.HM_CHROME } : {}); }
catch { browser = await pw.chromium.launch({ channel: 'chrome' }); }
const samples = [];
for (let i = 0; i < runs; i++) {
  const ctx = await browser.newContext(args.includes('--mobile') ? { ...pw.devices['iPhone 15'], defaultBrowserType: undefined } : { viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__hm = { lcp: 0, cls: 0, longTasks: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__hm.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__hm.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    try { new PerformanceObserver((l) => { window.__hm.longTasks += l.getEntries().length; }).observe({ type: 'longtask', buffered: true }); } catch {}
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  samples.push(await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const res = performance.getEntriesByType('resource');
    const bytes = {}; for (const r of res) { const t = r.initiatorType || 'other'; bytes[t] = (bytes[t] || 0) + (r.transferSize || r.encodedBodySize || 0); }
    return { ttfb: nav.responseStart, domContentLoaded: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, fcp: fcp ? fcp.startTime : null, lcp: window.__hm.lcp, cls: +window.__hm.cls.toFixed(4), longTasks: window.__hm.longTasks, requests: res.length, bytesByType: bytes, totalBytes: Object.values(bytes).reduce((a, b) => a + b, 0) };
  }));
  await ctx.close();
}
await browser.close();
const med = (k) => { const v = samples.map((s) => s[k]).filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
const result = { url, runs, when: new Date().toISOString(), median: Object.fromEntries(['ttfb', 'fcp', 'lcp', 'cls', 'domContentLoaded', 'load', 'requests', 'totalBytes', 'longTasks'].map((k) => [k, med(k)])), samples };
const out = opt('--out', 'perf.json'); fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result.median, null, 1)); console.log(`wrote ${out}`);
