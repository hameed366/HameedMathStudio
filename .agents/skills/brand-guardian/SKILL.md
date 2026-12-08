---
name: brand-guardian
description: "Applies the Hameed Math design system (tokens, colours, type, components) and checks contrast and token use. Use when styling any Hameed Math product or reviewing its visual consistency."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Brand guardian: Hameed Math design system

The full system is in [references/design-system.md](references/design-system.md). Tokens: `assets/tokens.json` (source), `assets/tokens.css` (generated CSS variables, light + dark), components: `assets/components.css`.

## Rules
1. If the product already has an identity, **keep it** unless a redesign was requested; map its colours onto semantic roles instead of replacing them.
2. Style only with semantic variables (`--hm-text`, `--hm-surface`, `--hm-accent`, `--hm-interactive`…). No raw hex in product CSS.
3. Gold `#C6A15B` is an accent for fills, rules and large marks; it fails as text on ivory/white (2.2:1). Gold-looking text uses `--hm-text-accent` (#8A6A2B, 5:1).
4. One accent per view, about 5% of the area. Navy for brand surfaces and primary actions, teal for interaction and focus.
5. Spacing, radius, motion from the token scales only.
6. No logo exists yet: use the text wordmark; never invent an "official" logo.
7. A product may override accent colours for its personality (premium-frontend) as long as contrast passes.

## Workflow
1. Copy `assets/tokens.css` and `assets/components.css` into the project (or import), add `class="hm-root"` on `<body>`.
2. Check token contrast after any palette change: `python3 scripts/contrast.py tokens assets/tokens.json` (must report 0 below 4.5:1).
3. Check a single pair: `python3 scripts/contrast.py pair "#8A6A2B" "#F6F3EB"`.
4. Find hard-coded colours: `python3 scripts/contrast.py scan-css src/ --tokens assets/tokens.json`.
5. Confirm in rendered screenshots (visual-critic) because computed backgrounds can differ from intent.

## Done when
- Token audit passes in light and dark; no off-token colours (or each is justified).
- The identity is consistent across screens; report any deliberate override.
