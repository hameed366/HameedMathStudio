---
name: performance
description: "Measures and improves real page performance (LCP, CLS, bytes, requests) with before and after numbers. Use when an app feels slow, before releases, or when adding heavy assets, fonts or libraries."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Performance

## Rules
1. **Measure before changing**, and after. No claims without numbers from the same setup.
2. Budgets for learner devices (mid-range phone): LCP < 2.5 s, CLS < 0.1, JS < 170 KB gzipped on first load, total < 1 MB.
3. Fonts: subset Arabic fonts, `font-display: swap`, preload the one body font, max 2 families.
4. Math: MathML costs nothing; load KaTeX CSS/fonts only on pages with math; avoid MathJax full bundle unless needed.
5. Images: modern formats (AVIF/WebP), explicit width/height, lazy below the fold; SVG for diagrams.
6. Split code by route; defer non-critical scripts; avoid layout thrash in loops.

## Workflow
1. Baseline: `node scripts/measure.mjs <url> --runs 5 --out perf-before.json` (`--mobile` for iPhone profile). Reports median TTFB, FCP, LCP, CLS, load, requests, bytes, long tasks.
2. Change one thing at a time.
3. Re-measure to `perf-after.json`, then `python3 scripts/compare_perf.py perf-before.json perf-after.json` (exit 1 on > 5% regression).
4. Lighthouse (optional, if installed): `npx lighthouse <url> --preset=desktop`.

## Done when
Before/after table in the report, no regressions, budgets met or gaps explained. Note that local file:// or localhost numbers are not real-network numbers.
