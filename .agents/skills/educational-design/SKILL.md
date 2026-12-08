---
name: educational-design
description: "Designs math learning experiences: objectives, grade-appropriate exercises, scaffolding, feedback and assessment aligned to the curriculum. Use for lessons, exercises, worksheets and learning apps."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Educational design for mathematics

## Rules
1. Every activity states a measurable objective ("The student can add fractions with unlike denominators").
2. Match the grade and curriculum given in the brief; do not introduce methods or notation the curriculum does not use. If unsure, ask or mark as an assumption.
3. Sequence: concrete → pictorial → abstract; worked example → guided practice → independent practice → check.
4. Exercises vary in difficulty (easy/medium/challenge) and type (compute, explain, find the error, real context). Contexts are culturally relevant to Arabic-speaking learners.
5. Feedback: correct → confirm and why; incorrect → targeted hint addressing the likely misconception; never only "wrong".
6. Every answer key is computed and double-checked (solve twice, or verify by substitution). Mathematical accuracy is a blocker-level requirement.
7. Accessibility and language: short sentences, consistent terminology (see references), math notation per math-typography.

## Workflow
1. Fill `assets/lesson-template.md`.
2. Write exercises; verify every answer (show the check).
3. Use [references/misconceptions.md](references/misconceptions.md) to design hints.
4. For print, hand off to pdf-layout; for apps, ux-design + visual-critic.

## Done when
Objectives, exercises, verified answer key, and hints exist; assumptions about curriculum are stated.
