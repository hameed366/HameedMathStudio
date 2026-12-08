# Design standards — Hameed Math Design System v2.3

Rules every product follows, whatever its personality. Each rule has a check you can run.

## 1. Typography
- One Arabic family + one Latin family + one math font per product (tokens `--hm-font-arabic/latin/math`). Licensed or OFL fonts only; never claim a font is "official" without the licence in the repo.
- Scale: xs 13, sm 15, md 17 (16-20 by domain), lg 21, xl 28, 2xl 38, 3xl 52 px. Use at most 4 sizes on one screen.
- Body line height 1.7 for Arabic, 1.5 for dense English tables; math 1.9.
- Line length 45-75 characters (`max-inline-size: 68ch`).
- Numbers in tables and scores: `font-variant-numeric: tabular-nums`. One digit system per document (Hindi digits for Kuwaiti Arabic math, Western for English).
- Weights: 400 body, 500 labels/buttons, 700 headings and key numbers. No light (300) text below 21 px.
- Check: `check_math.py`, `kuwait_notation.py check`, `check_rtl.py`.

## 2. Spacing and layout
- 4-px grid: 4, 8, 12, 16, 24, 32, 48, 64 (`--hm-space-1..8`). No other values in product CSS.
- Group with whitespace and rules before reaching for cards; a screen of identical cards is a defect.
- Widths to design and test: 320, 390, 768, 1024, 1440 + iPad Split View 320/590/780.
- Safe areas on iOS: `viewport-fit=cover` + `.hm-safe`.
- Check: `capture.mjs --devices everything`, `anti_generic_lint.py`.

## 3. Colour
- One personality per product (`data-hm-personality`), light and dark. Every personality passes `contrast.py personalities` (text 4.5:1, focus/borders 3:1).
- Accent colours are fills, rules and highlights; text uses `--hm-text-accent`.
- Never use colour alone for state: add an icon, label or pattern.
- Check: `contrast.py personalities design-system/personalities.json --tokens design-system/tokens.json`, `contrast.py scan-css`.

## 4. Icons
- One icon family per product, outline, 1.75 px stroke, sizes 16/20/24 (`--hm-icon-*`), drawn on a 24-px grid.
- Every icon-only button has an Arabic and English accessible name (aria-label + title) and a 44×44 box on touch.
- Directional icons (back, next, undo, redo, indent) mirror in RTL; math, clock, media-play and check marks do not.
- Inline SVG with `currentColor`; no icon fonts (they break screen readers and fallback rendering).
- Check: page audit (unlabelled buttons, touch targets).

## 5. Motion
- Motion explains a change (where it came from, what changed). Decoration-only motion is removed.
- Durations: 120 ms (press, hover), 200 ms (panels, toasts), 320 ms (page-level). Easing `--hm-easing`.
- Animate transform and opacity only. No flashing more than 3 times per second.
- `prefers-reduced-motion: reduce` turns all of it off (components.css does this globally).
- Check: `check_motion.py`.

## 6. Usability
- Touch targets ≥ 44×44 CSS px under `pointer: coarse`; 8 px between targets.
- Every screen designs its states: empty, loading, error, partial, success, offline (`ux-design/references/state-matrix.md`).
- Keyboard: everything reachable by Tab, visible focus ring (3 px `--hm-focus`), Escape closes popovers, shortcuts matched by `e.code`.
- Inputs: visible label, 16 px minimum font on iOS, correct `inputmode`, errors next to the field and announced.
- Undo for destructive actions; confirm only when undo is impossible.
- Arabic first: `lang`/`dir` on `<html>`, logical CSS properties only, isolated math runs.
- Check: `a11y_static.py`, Playwright suite, axe-core, `ios_check.py`.

## 7. Anti-generic checklist (fail any → redesign)
- Could this screen belong to any other app? Then the personality's signature element is missing.
- Gradients, glassmorphism or glow without a reason from the concept.
- Three or more identical cards in a row.
- Emoji used as icons in a professional tool.
- Default system blue/purple accent with no decision behind it.
- Check: `anti_generic_lint.py` (score ≤ 35) + visual critique.
