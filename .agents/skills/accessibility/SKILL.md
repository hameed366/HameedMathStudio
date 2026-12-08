---
name: accessibility
description: "Audits and fixes accessibility: semantics, labels, keyboard, focus, contrast, screen readers, zoom. Use for every UI deliverable, especially forms, exercises and interactive math."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Accessibility (WCAG 2.2 AA)

## Rules
1. Semantic HTML first: real `<button>`, `<a href>`, `<label for>`, landmarks (`<main>`, `<nav>`), one `<h1>`, no skipped heading levels.
2. Every control has an accessible name; icon buttons get `aria-label` (in the page language).
3. Keyboard: everything reachable with Tab in a logical (RTL-aware) order, visible focus ring (3px teal), no traps, Esc closes dialogs.
4. Contrast: text 4.5:1, large text and UI parts 3:1. Never rely on colour alone for right/wrong; add words or icons.
5. Feedback for answers is announced: `role="status"`/`aria-live="polite"`.
6. Math is accessible: MathML (read by VoiceOver/NVDA) or KaTeX with its MathML output; figures need `role="img"` + `aria-label` describing the content (e.g. "right triangle with sides 3, 4, 5").
7. Allow zoom to 200% and text spacing changes without loss; honour `prefers-reduced-motion`.
8. Time limits on exercises can be extended or turned off.
9. Overflow menus («المزيد»): `aria-haspopup`/`aria-expanded`/`aria-controls`, a name that lists what is hidden in the UI language, arrow keys inside, Esc returns focus to the button, and a shortcut matched by `e.code` so it works on Arabic layouts. See `references/adaptive-toolbar.md`.
10. Ids are unique (the page audit reports duplicates); prefix ids you add.

## Workflow
1. Static: `python3 scripts/a11y_static.py <src-dir>`.
2. In browser: run the Playwright suite in `assets/playwright/` (labels, alt, contrast, focus-visible, touch targets) on desktop and mobile projects.
3. Manual: keyboard-only pass; VoiceOver (Mac: Cmd+F5; iPhone: Settings → Accessibility) reading one exercise including its math; 200% zoom.
4. Record limitations honestly (e.g. "screen reader not tested").

## Done when
0 static errors, Playwright accessibility tests pass, manual checks listed with results.
