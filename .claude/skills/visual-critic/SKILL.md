---
name: visual-critic
description: "Screenshots rendered interfaces on phone, tablet and desktop and reviews them for layout, hierarchy, contrast, clipping and math rendering defects. Use before delivering any visual work."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Visual critic

Automatic checks find facts; you still have to look at every screenshot.

## Workflow
1. Capture (needs Node + Playwright, see Setup):
   `node scripts/capture.mjs <url-or-file.html> --out hm-review --devices core`
   Device sets: `core` (320, iPhone 15, iPad Pro 11, 1024, 1440), `phones`, `all`, or a comma list. `--full` for full-page shots, `--engine webkit` for Safari's engine.
   It records per device: horizontal overflow and the offending elements, touch targets < 44px, clipped text, low-contrast text, console errors, unlabeled controls, images without alt, heading structure, math runs that are not LTR.
1b. On iPad also capture `--devices split` (Split View 320/590/780 px). Toolbar defects (shrunk or overlapping buttons, duplicate ids): see `references/adaptive-toolbar.md`.
2. Report: `python3 scripts/critique_report.py hm-review/audit.json` writes `hm-review/REVIEW.md` with defects by severity (exit 1 on major or worse; exit 3 = nothing was captured, so the page is untested, never "clean").
3. **Open every PNG** and fill the rubric in REVIEW.md: concept, hierarchy, alignment and rhythm, typography (Arabic + Latin), math notation, colour, states, touch/devices. Use [references/rubric.md](references/rubric.md).
4. Fix, re-capture, compare before/after images. Record each real defect with auto-debugger's bug log.

## Setup
`npm i -D playwright && npx playwright install chromium webkit`. If the browser download is blocked, set `HM_CHROME=/path/to/chrome` (Chromium only).

## Honesty
- Chromium device emulation ≠ real iPhone Safari. Say which engine produced each screenshot; WebKit runs are closer; real device checks are best.
- If no browser could run, say "visual review not performed", never imply it was.

## Done when
REVIEW.md has no blocker/major defects open, the rubric is filled with evidence, and final screenshots are attached.
