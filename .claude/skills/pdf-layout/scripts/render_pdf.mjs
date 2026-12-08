#!/usr/bin/env node
// Render an HTML worksheet to PDF with Chromium (Playwright), A4 by default.
// Usage: node render_pdf.mjs input.html output.pdf [--format A4|Letter] [--landscape]
// Needs: npm i -D playwright && npx playwright install chromium   (or HM_CHROME=/path/to/chrome)
// Then inspect with: python3 check_pdf.py output.pdf --render
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.cwd(), 'noop.js'));
let pw; try { pw = require('playwright'); } catch { try { pw = require('@playwright/test'); } catch { console.error('Install Playwright: npm i -D playwright'); process.exit(2); } }
const [input, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!input || !output) { console.error('usage: node render_pdf.mjs input.html output.pdf [--format A4] [--landscape]'); process.exit(2); }
const fi = process.argv.indexOf('--format'); const format = fi > 0 ? process.argv[fi + 1] : 'A4';
let browser;
try { browser = await pw.chromium.launch(process.env.HM_CHROME ? { executablePath: process.env.HM_CHROME } : {}); }
catch { browser = await pw.chromium.launch({ channel: 'chrome' }); }
const page = await browser.newPage();
await page.goto(pathToFileURL(path.resolve(input)).href, { waitUntil: 'networkidle' });
await page.emulateMedia({ media: 'print' });
await page.evaluate(() => document.fonts && document.fonts.ready);
await page.pdf({ path: output, format, landscape: process.argv.includes('--landscape'), printBackground: true, preferCSSPageSize: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } });
await browser.close();
console.log(`wrote ${output}`);
