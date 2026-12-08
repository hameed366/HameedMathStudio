#!/usr/bin/env node
// Renders Kuwaiti-style MathML in a real browser and MEASURES the layout:
//   exponent drawn left of its base, negative sign drawn right of its number,
//   coordinate pair starts (x) on the right, mixed number whole part on the left,
//   Hindi digits present, no LTR leakage.
// Usage: node kuwait-render-probe.mjs [page.html] [--engine chromium|webkit|firefox]
//   With no page, it renders built-in samples. With a page, it probes every <math dir="rtl"> in it.
// Needs: npm i -D @playwright/test (or playwright) + a browser (HM_CHROME=/path/to/chrome works for Chromium).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.cwd(), 'noop.js'));
let pw; try { pw = require('playwright'); } catch { try { pw = require('@playwright/test'); } catch { console.error('Install Playwright: npm i -D @playwright/test'); process.exit(2); } }
const args = process.argv.slice(2);
const ei = args.indexOf('--engine'); const engine = ei >= 0 ? args[ei + 1] : (process.env.HM_ENGINE || 'chromium');
const page = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--engine');

const SAMPLES = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-size:40px">
<p id="power">القوة <math dir="rtl"><msup><mi mathvariant="normal">س</mi><mn>٢</mn></msup></math></p>
<p id="negative">السالب <math dir="rtl"><mrow><mo form="prefix">−</mo><mn>٥</mn></mrow></math></p>
<p id="point">النقطة <math dir="rtl"><mrow><mi mathvariant="normal">أ</mi><mo>(</mo><mn>٣</mn><mo separator="true">،</mo><mrow><mo form="prefix">−</mo><mn>٢</mn></mrow><mo>)</mo></mrow></math></p>
<p id="mixed">العدد الكسري <math dir="rtl"><mrow><mfrac><mn>١</mn><mn>٢</mn></mfrac><mn>٢</mn></mrow></math></p>
<p id="equation">المعادلة <math dir="rtl"><mrow><mn>٢</mn><mi mathvariant="normal">س</mi><mo>+</mo><mn>٣</mn><mo>=</mo><mn>٧</mn></mrow></math></p>
</body></html>`;

let browser;
const launch = pw[engine];
try { browser = await launch.launch(engine === 'chromium' && process.env.HM_CHROME ? { executablePath: process.env.HM_CHROME } : {}); }
catch (e) { console.error(`cannot launch ${engine}: ${String(e).split('\n')[0]}`); process.exit(2); }
const p = await browser.newPage();
if (page) await p.goto(pathToFileURL(path.resolve(page)).href); else await p.setContent(SAMPLES);
const res = await p.evaluate(() => {
  const L = (el) => el.getBoundingClientRect();
  const cx = (el) => { const r = L(el); return r.left + r.width / 2; };
  const out = [];
  for (const m of document.querySelectorAll('math[dir="rtl"]')) {
    const id = m.closest('[id]')?.id || m.textContent.trim().slice(0, 20);
    const checks = [];
    for (const s of m.querySelectorAll('msup')) { const [b, e] = s.children; checks.push({ rule: 'exponent-left-of-base', ok: cx(e) < cx(b) }); }
    for (const r of m.querySelectorAll('mrow')) {
      const k = [...r.children];
      if (k.length === 2 && k[0].tagName.toLowerCase() === 'mo' && k[0].textContent.trim() === '−' && k[1].tagName.toLowerCase() === 'mn') checks.push({ rule: 'negative-sign-right-of-number', ok: cx(k[0]) > cx(k[1]) });
    }
    const sep = [...m.querySelectorAll('mo')].find((o) => o.textContent.trim() === '،');
    if (sep) { const prev = sep.previousElementSibling, next = sep.nextElementSibling; checks.push({ rule: 'pair-x-on-right', ok: cx(prev) > cx(next) }); }
    const top = m.firstElementChild;
    if (top && top.tagName.toLowerCase() === 'mrow' && top.children.length === 2 && top.children[0].tagName.toLowerCase() === 'mfrac' && top.children[1].tagName.toLowerCase() === 'mn')
      checks.push({ rule: 'mixed-whole-left-of-fraction', ok: cx(top.children[1]) < cx(top.children[0]) });
    const toks = [...m.querySelectorAll(':scope > mrow > *')];
    if (toks.length >= 3) checks.push({ rule: 'equation-flows-right-to-left', ok: toks.every((t, i) => i === 0 || cx(t) <= cx(toks[i - 1]) + 0.5) });
    checks.push({ rule: 'hindi-digits-only', ok: !/[0-9۰-۹]/.test(m.textContent) });
    out.push({ id, checks });
  }
  return out;
});
await browser.close();
let fails = 0;
for (const r of res) for (const c of r.checks) { if (!c.ok) fails++; console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(12)} ${c.rule}`); }
console.log(`\n${engine}: ${res.length} RTL formula(s), ${fails} failure(s)`);
process.exit(fails ? 1 : 0);
