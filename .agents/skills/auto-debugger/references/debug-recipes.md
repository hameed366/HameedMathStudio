# Debug recipes

**Math looks reversed in Arabic** → inspect the element: is it inside an RTL run without `dir="ltr"`/`unicode-bidi: isolate`? Search code for `.reverse()` on strings. Fix by isolation, never by reversing.

**Layout overflows on phones** → capture.mjs lists `offscreen` elements; usually fixed widths, long unbroken words/URLs (`overflow-wrap: anywhere`), wide tables/equations (wrap in scroll container), `100vw` with scrollbar.

**Works in Chrome, broken on iPhone** → run WebKit project; suspects: `100vh`, input font-size < 16px, `position: fixed` + keyboard, unsupported CSS (check caniuse), date parsing (`new Date('2026-12-07 10:00')` is invalid in Safari; use ISO with `T`).

**Old version after deploy** → service worker cache name not versioned; check DevTools → Application; implement update prompt.

**Wrong answer marked right/wrong** → normalise input: trim, `−`→`-`, Arabic-Indic → Western digits, `,`/`٫` decimal separators, then compare numerically with tolerance for decimals; fractions compared as reduced pairs.

**Flaky Playwright test** → wait for state (`expect(locator).toBeVisible()`), not timeouts; disable animations with reduced motion; fix the test's data.

**PDF clipped / wrong page breaks** → `@page { size: A4; margin }`, `break-inside: avoid` on exercises, render pages with check_pdf.py --render and inspect each.
