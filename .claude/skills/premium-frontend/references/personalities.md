# Visual personalities — Hameed Math Design System v2.3

The design system gives shared structure (type scale, spacing, radius, motion, touch, components). A **personality**
gives each product its own face: colours (light + dark), shape, type treatment, motion character and one signature element.
No colour scheme is forced. Navy/gold is the `manuscript` personality, one option among 11.

Use: `<html data-hm-personality="ID">` with `themes.css`. Every personality is checked in light and dark
(`contrast.py personalities personalities.json --tokens tokens.json`; text 4.5:1, focus rings and borders 3:1).
Existing products keep their own identity unless a redesign is asked; they can register their palette as a new personality.

| id | Name | Concept | Signature element | Layout grammar | Domains | Motion | Never |
|---|---|---|---|---|---|---|---|
| `core` | Core neutral (محايد) | Quiet neutral base for prototypes before a personality is chosen | none; content first | single column, generous whitespace | admin, notes, education, math | minimal: fades 120-200ms | Do not ship with this personality unchanged: pick one for the product |
| `manuscript` | Manuscript (مخطوطة) | A scholar's notebook: ivory paper, navy ink, gold rules and margin notes | inline-start margin column with hints written like annotations | single column + margin notes | education, math | ink fades in (opacity only) | No gold text on light surfaces (2.2:1); gold is fills and rules |
| `chalk` | Chalk & Slate (سبورة) | Classroom board in dark mode; one problem per screen | hand-drawn-feel underline under the active step | large type, one problem per screen | education, math | strokes draw along the equation (off in reduced motion) | No pure black, no neon chalk colours |
| `zellige` | Geometric Tiles (زليج) | Islamic geometric patterns as structure, not decoration | 8-point star grid that aligns content | modular 8-column grid; sections are tiles | education, math, games | tiles rotate 45° on completion (none in reduced motion) | Pattern never behind text; one ornament per screen |
| `blueprint` | Blueprint (مخطط هندسي) | Engineering drawing for geometry tools | dimension lines with measurements on figures | canvas first, tools docked inline-end | math, education | snap-to-grid micro movements | No skeuomorphic paper, no drop shadows |
| `exam-paper` | Exam Paper (ورقة اختبار) | Calm printed test sheet | numbered exercise column + answer lines | print-like page, wide margins | education, math | almost none | No colour except score and feedback |
| `abacus` | Abacus (معداد) | Tactile counting for early grades | bead and counter manipulatives | big touch targets, bottom-anchored controls | education, games | springy bead movement (spring 300ms; none in reduced motion) | No tiny controls, no text-only feedback for children |
| `observatory` | Observatory (مرصد) | Astronomy-inspired for advanced and olympiad students | constellation-style concept map | wide canvas, focus + context | math, education | slow parallax (off in reduced motion) | No starfield behind text |
| `ledger` | Ledger (دفتر حسابات) | Precise tables for statistics, finance math and admin | ruled tables, tabular numerals, sticky headers | dense data grid with filters on top | admin, math | row highlight only | No decorative charts; every number aligned and labelled |
| `notebook` | Notebook (دفتر ملاحظات) | Paper notebook with a highlighter for notes apps | highlighter marks on selected text, dotted grid | list + editor split, editor wins on phones | notes, education | highlighter sweep 200ms on selection | No skeuomorphic leather, no fake handwriting fonts for body text |
| `arcade` | Arcade (ساحة لعب) | Bold, playful learning games with clear scoring | score ribbon and level badges | full-screen stage, HUD at the edges, controls bottom | games, education | energetic but short: 150-250ms pops; none in reduced motion | No flashing faster than 3 per second; no colour-only scoring |

## Add a personality for a new product
1. Copy an entry in `personalities.json`; give it a new `id`, concept, signature, layout, motion, shape, type, avoid.
2. Fill all 19 roles for light and dark.
3. `python3 tools/build.py` regenerates `themes.css`; `python3 skills/brand-guardian/scripts/contrast.py personalities design-system/personalities.json --tokens design-system/tokens.json` must report 0 failing.
4. Write the concept before coding:
```
Product: ____  Audience/grade: ____  Domain: ____
Personality: ____ (from the table or new)
Concept sentence: "It should feel like ____, not like a generic dashboard."
Signature element: ____ (one thing users will remember)
What we will NOT do: ____
```
Build one representative screen, run capture.mjs, critique, then extend.
