---
name: responsive-design
description: "Makes layouts work from 320px phones to 1440px desktops and tests them with Playwright device profiles. Use for any layout work or when checking overflow, breakpoints or touch targets."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Responsive design

## Rules
1. Mobile-first CSS; breakpoints from tokens: 390, 768, 1024, 1440. Test at **320, 390, 768, 1024, 1440** CSS px.
2. No horizontal scrolling of the page. Wide content (tables, display equations, figures) scrolls inside its own container (`overflow-x: auto`) or reflows.
3. Touch targets ≥ 44×44 px; spacing between targets ≥ 8 px.
4. Use `clamp()` for type that must scale; keep body text ≥ 16px on phones; line length ≤ 75ch on desktop.
5. Use `100dvh` (with `100vh` fallback), never rely on `100vh` alone on iOS.
6. Images and SVG: `max-inline-size: 100%; height: auto`; give width/height attributes to avoid layout shift.
7. Toolbars never shrink buttons below 44×44 or overlap: use the adaptive «المزيد» pattern in `references/adaptive-toolbar.md` (move the same nodes, reserve the More button, Ctrl/⌘+., no feature removed).

## Test
- Quick look: `node scripts/capture.mjs <url-or-file> --devices core --out hm-review` then visual-critic's report.
- iPad Split View: `--devices split` (320 / 590 / 780 px, touch) or `--devices tablets`; rotation: re-run at portrait and landscape.
- Automated suite: copy `assets/playwright/` into the project (e.g. `tests/hm/`), then
  `npm i -D @playwright/test && npx playwright install chromium webkit`
  `HM_URL=http://localhost:5173 npx playwright test -c tests/hm/playwright.config.mjs`
  Projects: desktop-chrome, desktop-safari, desktop-1440, phone-320, iphone-15 (+landscape), ipad-mini, ipad-pro-11 (+landscape). Without WebKit: `HM_ENGINE=chromium` (emulation only; say so).
- Lock existing features with `assets/playwright/hm-functional.example.spec.mjs` before changing layouts.

## Done when
All device projects pass (or each failure is reported with a screenshot), and screenshots at the five widths were reviewed.
