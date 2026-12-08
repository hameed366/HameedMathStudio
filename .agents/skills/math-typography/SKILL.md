---
name: math-typography
description: "Renders and checks mathematical notation (fractions, powers, roots, negatives, mixed numbers) in web pages, worksheets and apps. Use whenever math appears in output."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Math typography

## Rules
1. Use structured rendering: **MathML Core** (native in Safari, Chrome, Firefox) for static pages; **KaTeX** for TeX authoring; MathJax when accessibility/explorer features are needed. No images of equations for live text; no ASCII like `x^2`, `sqrt(x)`, `3*4` in learner-facing output.
2. Glyphs: minus `−` U+2212 (not hyphen), times `×` U+00D7, divide `÷` U+00F7, dot `·` U+22C5, ellipsis `…`.
3. Mixed numbers: `<mn>1</mn><mfrac><mn>1</mn><mn>2</mn></mfrac>` with no plus sign shown; a thin space is acceptable.
4. Negative bases need parentheses: `(−2)³` vs `−2³`. Check which one the curriculum means.
5. Every math run is LTR-isolated inside Arabic text (see arabic-rtl). Variable names stay Latin italic unless the curriculum uses Arabic letters (س، ص); if so, be consistent and set them upright.
6. Size math with the surrounding text; display equations centred with `.hm-math-block` and horizontal scroll on small screens instead of overflow.
7. Answers and inputs accept `-`, `−`, and Arabic-Indic digits; normalise before comparing.

## Kuwaiti curriculum
For Kuwaiti Arabic context use the **kuwait-math-notation** skill: equations become RTL structures (`<math dir="rtl">`), Hindi digits, exponent top-left, Arabic decimal ٫ and comma ،. Rule 5 above (LTR isolation) applies to Latin/English math only.

## Workflow
1. Audit sources: `python3 scripts/check_math.py <dir>` (flags plain-text math, wrong glyphs, TeX without renderer, string reversal, unisolated equations).
2. Render and compare against the expected notation using the cases in [references/notation-cases.md](references/notation-cases.md); screenshot each at phone width.
3. For TeX content, confirm the renderer actually loads (no raw `\frac` visible in screenshots).

## Done when
- 0 errors from `check_math.py`; every learner-facing expression is structured.
- The notation cases render correctly in at least one real browser (state which).
