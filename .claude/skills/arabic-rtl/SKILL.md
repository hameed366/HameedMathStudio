---
name: arabic-rtl
description: "Builds and audits Arabic and bilingual (Arabic/English) RTL interfaces and documents. Use for any Arabic UI, lang/dir setup, digits, punctuation, or mixed-direction text with math."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Arabic & bilingual RTL

## Rules
1. Root: `<html lang="ar" dir="rtl">` (or `lang="en" dir="ltr"`). Mark English islands with `lang="en"`; use `<bdi>` for user-generated names.
2. CSS uses **logical properties only**: `margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`, `float: inline-start`, `border-start-start-radius`.
3. Every equation/expression is an isolated run: LTR for Latin math, or an RTL math structure (`<math dir="rtl">`) for Kuwaiti Arabic math (see kuwait-math-notation). In both cases it is isolated from the surrounding text.
   Generic LTR form: `<math>` or `<span class="hm-math" dir="ltr">` (CSS in `assets/components.css`). Never reverse strings, never insert RLM/RLO hacks.
4. One digit system per document: Western `0-9` or Arabic-Indic `٠-٩` (U+0660-0669). Never Persian `۰-۹` in Arabic content. Decide in the project brief.
5. Arabic punctuation in Arabic prose: `،` `؛` `؟`. Latin punctuation inside English/maths.
6. Numeric inputs follow the project's math notation, declared in `.hameed/project.json` as `{"math_notation": "kuwait" | "latin" | "bilingual"}`:
   - **kuwait**: keep inputs RTL, so the sign sits on the right (٣−). Never force `dir="ltr"`.
   - **latin**: `dir="ltr" inputmode="decimal"`, value aligned to end.
   - **bilingual**: no fixed `dir`; the input inherits the page direction, which follows the UI language.
   - An input that can never hold a negative number (count, marks, length) may add `data-hm-unsigned`: without a sign the direction does not change the reading, so the checks skip it.

   `check_rtl.py`, `eng_memory.py check` and `bug_log.py check` read the same file (or take `--notation`). Whatever the notation, accept both digit systems when parsing.
7. Icons with direction (arrows, back, progress) mirror in RTL; clocks, media play, and graphs' axes do not.
8. Line-height ≥ 1.7 for Arabic body text; don't letter-space Arabic; don't use italic for Arabic emphasis (use weight or colour).

## Workflow
1. Run the static audit: `python3 scripts/check_rtl.py <src-dir>` (add `--json` for machine output, `--strict` to fail on warnings).
2. Fix errors first (missing lang/dir, unisolated math, Arabic page without RTL), then warnings.
3. Verify in a browser on phone and desktop widths (visual-critic `capture.mjs`); check mixed lines containing math, numbers, and English.
4. Read [references/bidi-cases.md](references/bidi-cases.md) for the test strings every Arabic math UI must render correctly.

## Done when
- `check_rtl.py` reports 0 errors; remaining warnings are justified in the report.
- Screenshots show the bidi test strings rendered correctly.
- Report lists what was verified in a real browser vs only statically.
