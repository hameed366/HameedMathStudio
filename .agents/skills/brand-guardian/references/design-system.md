# Hameed Math Design System v2.3

A **foundation**, not a uniform. Shared structure (type scale, spacing, radius, motion, touch, components) +
one **personality** per product for colour and character (PERSONALITIES.md) + a **domain preset** for density
(DOMAINS.md). Standards every product meets: STANDARDS.md.

## 1. Token layers
| Layer | Example | Use in code? |
|---|---|---|
| Primitive | `--hm-gold-500`, raw hex in personalities.json | Only inside the design system |
| Semantic | `--hm-text`, `--hm-accent`, `--hm-surface` | Yes: always style with these |
| Personality | `data-hm-personality="ledger"` (themes.css) | Set once on `<html>` |
| Domain | `data-hm-domain="admin"` → `--hm-control`, `--hm-gap`, `--hm-size-md` | Set once on `<html>` |
| Component | `.hm-button`, `.hm-toolbar`, `.hm-keypad` | Yes |

Sources of truth: `tokens.json`, `personalities.json`, `domains.json`. `tokens.css` and `themes.css` are generated (`python3 tools/build.py`).
Light and dark switch automatically (`prefers-color-scheme`) or by `data-theme`.

## 2. Colour
No product is forced into navy/gold. Without a personality the page gets the neutral `core` palette, which is
for prototypes only. Roles (19): surface, surface-raised, surface-sunken, surface-inverse, text, text-muted, text-inverse,
text-accent, brand, accent, interactive, interactive-hover, focus, border, border-strong, success, success-surface, danger, danger-surface.

| Role | Rule |
|---|---|
| surface / surface-raised / surface-sunken | Page, raised areas, wells |
| text / text-muted | Body text ≥ 4.5:1 on every surface |
| brand + text-inverse | Primary buttons and headers |
| accent | Fills, rules, highlights only, never small text; text that must look like the accent uses text-accent |
| interactive / focus | Links, selected states, 3 px focus ring (≥ 3:1) |
| success / danger (+ surfaces) | Feedback, always with an icon or words |

Accent budget: ~5% of a screen, one accent per view.
Check after any change: `python3 skills/brand-guardian/scripts/contrast.py personalities design-system/personalities.json --tokens design-system/tokens.json`.

## 3. Typography
- Arabic: `IBM Plex Sans Arabic` (OFL, self-host) → Noto Naskh Arabic → Geeza Pro (Apple) → Segoe UI → Tahoma.
- Latin: `Source Sans 3` (OFL) → system UI.
- Math: a real math renderer (MathML Core, KaTeX or MathJax) with `STIX Two Math`/`Latin Modern Math`. Never images of equations for live text.
- No font files ship with this package; self-host OFL fonts per product (check licence).
- Scale (rem): 0.8125 / 0.9375 / **1.0625 body** / 1.3125 / 1.75 / 2.375 / 3.25. Arabic needs line-height 1.7; math 1.9.
- Line length 45–75 characters. Numerals: choose Western (0-9) or Arabic-Indic (٠-٩) per product and audience, never mixed in one document.

## 4. Space, shape, depth, motion
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64 px. Nothing off-scale.
- Radius: 4 (inputs, chips), 8 (panels, buttons). No 24px "bubble" radii by default.
- Elevation: flat by default; `raised` for floating elements only. Prefer rules and whitespace over shadows.
- Motion: 120 / 200 / 320 ms, easing `cubic-bezier(.2,.7,.2,1)`. Animate transform/opacity. Always honour reduced motion.

## 5. Layout and direction
- Arabic pages: `<html lang="ar" dir="rtl">`. Use logical properties only (`margin-inline-start`, `inset-inline-end`, `text-align: start`).
- Every equation is an isolated run: LTR `<math>`/`.hm-math` for Latin math; `<math dir="rtl">` for Kuwaiti Arabic curriculum math (kuwait-math-notation).
- Numeric inputs: `dir="ltr"` + `inputmode="decimal"` in Latin UI; in Kuwaiti Arabic UI they stay RTL so the sign sits on the right (٣−).
- Touch targets ≥ 44×44 px. Test 320, 390, 768, 1024, 1440 px.
- iPhone/iPad: `viewport-fit=cover` + `.hm-safe` padding; inputs ≥ 16px font.

## 6. Components (components.css)
`.hm-root` base · `.hm-button` (+ `--quiet`) · `.hm-field` · `.hm-panel` · `.hm-rule` · `.hm-exercise` (number, prompt, answer line) · `.hm-feedback--success|danger` · `.hm-table` with `.hm-num` · `.hm-math` / `.hm-math-block` · `.hm-safe`.

v2.3: `.hm-toolbar` + `.hm-icon-button` + `.hm-popover` (adaptive toolbar with «المزيد») · `.hm-segmented` · `.hm-tabs` · `.hm-chip` · `.hm-badge` · `.hm-switch` · `.hm-progress` · `.hm-stepper` · `.hm-hint` · `.hm-keypad` · `.hm-stat` · `.hm-filterbar` · `.hm-empty` · `.hm-score` · `.hm-note` · `.hm-dialog` · `.hm-toast`.
Live gallery of every personality × domain: `demo/gallery.html`.

## 7. Logo
No final logo is included. Until one is approved, use the wordmark "حميد للرياضيات / Hameed Math" set in the brand typeface. Never generate a logo and call it official.

## 8. Anti-generic rules (enforced by premium-frontend)
No indigo-violet gradients, no glassmorphism, no emoji as icons, no grid of six identical cards, no "Get started / Learn more" hero, no buzzword copy. Each product must name its own concept before code.
