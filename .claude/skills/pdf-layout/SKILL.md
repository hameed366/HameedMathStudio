---
name: pdf-layout
description: "Produces printable Arabic/English math worksheets and PDFs with correct RTL, embedded fonts, pagination and answer spaces, and renders every page for inspection. Use for any printable or PDF output."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Printable worksheets & PDF layout

## Rules
1. Author worksheets as HTML + print CSS (`assets/print.css` + `assets/tokens.css`), then render to PDF with Chromium. This keeps RTL shaping and MathML correct.
2. `@page { size: A4; margin: 15mm 18mm }`; exercises `break-inside: avoid`; headings never last on a page (`break-after: avoid`).
3. Fonts must be embedded (self-hosted OFL fonts via `@font-face`); Arabic must be real text, not manually shaped glyphs.
4. Answer spaces sized for handwriting: lines ≥ 9mm apart, boxes ≥ 12mm. Numbering consistent with the digit system chosen.
5. Header: title, grade, date/name fields; footer: page X of Y and the wordmark. Black on white for print, accent as rules only.
6. Answer key on separate pages, aligned to the same numbering.

## Workflow
1. Build HTML from `assets/worksheet-template.html`.
2. Render: `node scripts/render_pdf.mjs worksheet.html worksheet.pdf` (needs Playwright + Chromium, or `HM_CHROME`).
3. Inspect: `python3 scripts/check_pdf.py worksheet.pdf --render --expect-pages 2` (poppler: `brew install poppler`). It reports page count/size, unembedded fonts, Arabic extractability, blank pages, and renders PNGs.
4. **Open every page image**: check RTL order, clipping at margins, math rendering, answer alignment, page breaks.

## Done when
check_pdf passes and every page image was inspected; report page count and any print caveats.
