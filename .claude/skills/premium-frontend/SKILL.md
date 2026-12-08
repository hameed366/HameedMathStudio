---
name: premium-frontend
description: "Designs distinctive, non-generic interfaces with their own visual personality for each product. Use when creating or redesigning any UI screen, landing page or app layout."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Premium, distinctive front-end

Goal: every product looks like itself, never like a template. The Hameed Math system supplies foundations (`assets/tokens.css`, `assets/components.css`); this skill supplies the personality.

## Before any code
1. Inspect what exists (architecture skill). Preserve current behaviour and any identity users know.
2. Choose a personality from [references/personalities.md](references/personalities.md) or define a new one. Write the concept card (concept sentence, signature element, layout grammar, accent override, motion, what we will NOT do) into the project brief.
3. Define hierarchy: the one primary task per screen, then secondary items.

## Building
4. Build **one representative screen** first; screenshot it (visual-critic) and critique before extending.
5. Use real content (real Arabic text, real exercises) instead of lorem ipsum.
6. Prefer typography, rules, whitespace and alignment over boxes; vary rhythm; a featured item beats a grid of equal cards.
7. States are part of design: empty, loading, error, success, offline (ux-design).
8. See the reference implementation `assets/demo.html` ("Exam Paper" personality) for how tokens, math, RTL and states combine.

## Forbidden defaults (unless the product has a reason, written down)
Indigo/violet/pink gradients · glassmorphism · emoji as icons · six+ identical cards · centred hero with "Get started / Learn more" · Inter/Poppins by habit · "rounded-2xl shadow-lg" on everything · buzzword copy ("seamless", "unlock", "revolutionize").

## Check
`python3 scripts/anti_generic_lint.py <src-dir>` scores the generic look 0-100 (≤15 distinct, ≤35 acceptable, >35 fails). It catches defaults only; a human-quality visual critique is still required.

## Done when
- Concept card written; lint score ≤ 35 with remaining signals justified.
- Screenshots on phone, tablet and desktop reviewed with the visual-critic rubric.
