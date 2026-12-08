---
name: kuwait-math-notation
description: "Writes and checks Arabic math notation per Kuwait Ministry of Education textbooks: Hindi digits, RTL equations, exponents, fractions, negatives, coordinates. Use for any Kuwaiti curriculum math."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Kuwaiti math notation (مناهج وزارة التربية - الكويت)

Use this skill whenever math is written for Kuwaiti students (worksheets, tests, apps, the Hameed Math Studio). It **overrides** the generic math-typography rule "every equation is an LTR run": in Kuwaiti Arabic context an equation is a **right-to-left mathematical structure**. The non-negotiables from math-typography still hold: structured rendering only, never string reversal, never RLM/RLO hacks, one convention per document.


**Declare the notation** in the project: `.hameed/project.json` → `{"math_notation": "kuwait"}`, or `"bilingual"` for Arabic + English apps. The RTL and memory checks then treat RTL numeric inputs (sign on the right) as correct, and flag a forced `dir="ltr"` instead. Inputs that can never be negative (counts, marks, lengths) may add `data-hm-unsigned`.
## Core rules (Arabic context)
| Topic | Rule | Example (as printed) |
|---|---|---|
| Digits | Hindi digits ٠١٢٣٤٥٦٧٨٩ (U+0660-0669). Never Persian ۰-۹ (U+06F0-06F9). Never mix with 0-9 in one document. | ٣ + ٤ = ٧ |
| Direction | The whole equation flows right to left (`<math dir="rtl">`), isolated from surrounding text. | س + ٢ = ٥ reads from the right |
| Variables | Arabic letters: س، ص، ع (x، y، z), ن for counting, م، ل for constants. Points: أ، ب، جـ، د، هـ. | ٢س + ٣ص |
| Exponent | Script at the **top-left** of the base (mirrored script position). | س² with ² on the left of س |
| Negative sign | Attached to the number, on its **right** (the reading start), no space. Use U+2212 or a structural prefix operator. | −٥ printed as ٥− visually: the sign precedes the number in reading order |
| Fraction | Horizontal bar, numerator above. Slash fractions only in running text, never in exercises. | ٣ over ٤ |
| Mixed number | Whole part to the **left** of the fraction (as Kuwaiti books print it). | ٢ ½ with ٢ on the left |
| Decimal | Arabic decimal separator ٫ (U+066B), not "." or ",". Repeating decimal: bar over the repeating digits only: ٠٫٣̅ | ٠٫٢٥ |
| Lists, pairs | Arabic comma ، (U+060C) between elements. | {١، ٢، ٣} |
| Coordinates | (السيني، الصادي): x first on the **right**, Arabic comma, Hindi digits, negative sign on the right of each number. Point name before the pair. | أ(٣، −٢) |
| Functions | د(س); derivative د′(س). ق is reserved for measure: ق(∠أ) = ٦٠°. Do not use ق for a function. | د(س) = ٢س + ١ |
| Trigonometry | جا، جتا، ظا (sin، cos، tan) in Arabic context. | جا ٣٠° = ½ |
| Integral | Mirrored integral sign (setting), differential دس not dx. | ∫ ... دس |
| Limits | "lim" stays Latin and "x → a" is written left to right even inside Arabic equations (studio rule). | lim x→٢ |
| Degree, units | Degree sign raised: ٦٠°. Unit exponents: سم²، م³. | ٢٥ سم² |
| Radical, brackets, comparison | Mirrored in Arabic context (radical opens to the left; > and < keep their meaning: ٣ > ٢ still means "3 greater than 2"). Some books keep shapes unmirrored: follow the student's book and record the choice. | |
| π | π kept as the Greek letter. | ٢ π نق |
| Radius | نق for radius. | م = π نق² |

English context (Kuwaiti English-medium or bilingual): Western digits, LTR, x/y, normal script positions; `sin⁻¹` exponent on the right.

## Workflow
1. Decide the context per document (Arabic or English) and record it in the project brief; when in doubt ask which textbook/grade.
2. Generate notation with the helper instead of typing it:
   - `python3 scripts/kuwait_notation.py convert --to hindi "x = -2.5"` → digits and decimal mark converted.
   - `python3 scripts/kuwait_notation.py mathml power س 2`, `... fraction 3 4`, `... negative 5`, `... point أ 3 -2`, `... mixed 2 1 2`, `... decimal 0.25` → ready MathML with `dir="rtl"`.
   - `python3 scripts/kuwait_notation.py normalize "٣٫٥"` → `3.5` for answer checking (accepts Hindi, Persian, Western digits, ٫ , . and −).
3. Audit content: `python3 scripts/kuwait_notation.py check <file-or-dir> [--context ar]` flags Western/Persian digits in Arabic math, "." decimals between Hindi digits, Latin commas in pairs, x/y in Arabic equations, ق used as a function, dx in Arabic integrals, spaced negative signs, Arabic `<math>` without `dir="rtl"`.
4. Render and look: browser rendering of `dir="rtl"` MathML differs by engine (glyph mirroring of radicals needs a font with `rtlm`, e.g. XITS; Chromium may not mirror). Verify with screenshots; the visual probe in `assets/kuwait-render-probe.mjs` measures that exponents sit left of their base and pairs start from the right.
5. Full rule table with MathML snippets and sources: [references/kuwait-rules.md](references/kuwait-rules.md).

## Done when
`check` reports 0 errors for the chosen context, rendered output was inspected (state the browser), and any rule that depends on the student's textbook (mirrored radical, trig names) is written down as a choice.
