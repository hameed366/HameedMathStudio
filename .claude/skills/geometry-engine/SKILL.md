---
name: geometry-engine
description: "Draws mathematically exact geometry figures as SVG (triangles, angles, marks, labels) from real constraints and verifies them. Use for any geometry diagram in lessons, worksheets or apps."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Geometry engine

## Rules
1. Coordinates are **computed from the given constraints** (side lengths, angles, coordinates), never eyeballed. A figure labelled "not to scale" still must not contradict the data.
2. Verify after drawing: lengths and angles re-measured from the SVG must match within tolerance.
3. Labels sit outside the figure along the angle bisector / edge normal; never on a line; vertex letters upright Latin (A, B, C) unless the curriculum uses Arabic letters (أ، ب، ج), then consistently.
4. Marks: right angle = small square; equal sides = matching tick counts; equal angles = matching arcs; parallel lines = matching arrowheads.
5. Stroke 2px for figures, 1.5px for marks, `stroke-linejoin: round`; text via the math font; `role="img"` + `aria-label` describing the figure.
6. SVG text inside RTL pages gets `direction="ltr"` for labels and measurements.
7. Coordinate planes: equal unit scale on both axes, labelled axes, origin marked, grid light (`--hm-border`).

## Tools
- `python3 scripts/triangle_svg.py sss 3 4 5 --show-lengths --out tri.svg` (also `sas b A c`, `asa A c B`). It refuses impossible triangles, places labels outside, adds right-angle squares and angle arcs, and verifies the result.
- `python3 scripts/triangle_svg.py verify tri.svg` re-measures a generated figure.
- Construction notes and formulas for other figures: [references/constructions.md](references/constructions.md).

## Done when
Every figure is verified (script output or written calculation) and checked visually at phone width.
