---
name: motion-design
description: "Adds purposeful, accessible motion (feedback, transitions, step reveals) that respects reduced-motion settings. Use when adding or reviewing animations and transitions in any interface."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Motion design

## Rules
1. Motion must explain something: a state change, a cause and effect, spatial continuity, or feedback on an answer. Decoration-only motion is cut.
2. Durations from tokens: 120 ms (micro feedback), 200 ms (state change), 320 ms (larger transitions). Nothing over 500 ms blocks the learner.
3. Animate `transform` and `opacity` only; no layout properties (`width`, `top`, `margin`). No `transition: all`.
4. Respect `prefers-reduced-motion: reduce`: replace movement with instant change or a fade; stop infinite animations.
5. Never delay input: buttons respond immediately; animations are interruptible.
6. Math step reveals: one step at a time, learner-controlled (button/arrow key), not auto-playing.
7. Direction-aware: slide directions mirror in RTL (`translateX` sign flips under `[dir=rtl]`).

## Workflow
1. `python3 scripts/check_motion.py <src-dir>` flags missing reduced-motion rules, long durations, layout-property transitions, `transition: all`.
2. Test with reduced motion on (macOS: System Settings → Accessibility → Display → Reduce motion; Playwright `page.emulateMedia({ reducedMotion: 'reduce' })`).
3. Patterns: [references/patterns.md](references/patterns.md).

## Done when
0 errors from check_motion; behaviour verified with reduced motion on and off.
