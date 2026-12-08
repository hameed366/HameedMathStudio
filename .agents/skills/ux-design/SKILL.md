---
name: ux-design
description: "Designs user flows for learners, teachers and parents: task mapping, fewer steps, clear feedback, and empty, loading, error and success states. Use when planning features or reviewing flows."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# UX design

## Rules
1. Start from the primary tasks of each audience (student, teacher, parent); write them as "When…, I want to…, so I can…".
2. Minimise steps to the core task (e.g. open app → first exercise in ≤ 2 taps).
3. Every screen designs five states: empty, loading, error, success, offline. Errors say what happened and what to do, in the user's language.
4. Feedback on answers is immediate, specific and kind; wrong answers get a hint, not just "wrong".
5. Never lose user input or progress: autosave drafts, confirm destructive actions, allow undo.
6. Forms: labels above fields, input types/keyboards that fit (`inputmode`), inline validation after blur.
7. Navigation stays predictable; back always works (including in standalone PWA mode).

## Workflow
1. Fill `assets/flow-map.md` (tasks, steps, decision points) and `assets/state-matrix.md` for each screen.
2. Walk the flow on a phone-width screenshot sequence (visual-critic).
3. Check that existing flows still work (architecture feature snapshot + functional tests).

## Done when
Flow map and state matrix complete; every state exists in the UI and was seen in a screenshot or test.
