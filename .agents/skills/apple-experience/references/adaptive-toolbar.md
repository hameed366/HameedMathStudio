# Adaptive toolbar with «المزيد» (More)

Learned on HameedMathStudio v1.7 (December 2026). Use it for any toolbar, ribbon or header that can run out of room
on phones, iPad portrait or iPad Split View.

## The problem it solves
- With a global reset like `*{min-width:0}`, flex toolbars do not overflow: every button shrinks. On a 320px phone
  the header buttons became 15x36px and overlapped. On iPad portrait the quick-access buttons were 26px wide.
- Horizontal scrolling hides tools, and nothing tells the user that more tools exist.

## The pattern (priority+ overflow)
1. **Order by importance.** List groups and buttons most-used first, so trailing items are the ones that overflow.
   In a maths editor: fractions, powers, roots stay; ratio, recurring decimals and similar move first.
2. **Never shrink, move instead.** On touch screens items are `flex:none` and at least 44x44 CSS px.
   When the bar overflows, move whole trailing groups into a popover opened by a «المزيد» / "More" button.
3. **Move the same DOM nodes.** Don't clone and don't re-render. Handlers, canvases, selects and galleries keep
   working, nothing is removed, and putting a node back is just moving it again.
   Before every re-fit, return all nodes to the bar in their original order (keep a `data-gi` index).
4. **Reserve the More button first.** Insert it (with a placeholder) before measuring. Then move items until
   `scrollWidth <= clientWidth`, then write its label. If you measure first, the bar still overflows by the
   button's width.
5. **Fold the menus first.** If the header still does not fit, collapse the menu bar into one menu button that
   lists every command, then overflow the quick-access buttons.
6. **Re-fit only when the width changes.** Re-fit on `resize` and with a `ResizeObserver` (width only, to avoid
   loops), after fonts load, after re-render, and after language change. This also covers rotation and Split View.
7. **Clear parked nodes on re-render.** When the panel is rebuilt (for example on a tab switch), empty the
   popover. Otherwise old groups mix with new ones.

## Caret and selection (editors)
- `pointerdown` → `preventDefault()` on the More button and inside the popover, except on `select`, `input` and
  `label`. Focus stays in the editor, so the caret and any document selection stay put.
- After a tool is used, close the popover and let the tool return focus to the editor (`insert(); focus()`).
- If a popover item opens another popover (a gallery), **measure the anchor before closing popovers**.

## Keyboard and screen readers
- The button: `aria-haspopup="true"`, `aria-expanded`, `aria-controls`. Its `aria-label` is
  `المزيد: الجذور، الأقواس` (or `More: Roots, Brackets`) and lists the hidden groups in the UI language.
- Each moved group: `role="group"` plus `aria-label` (its visible label).
- Shortcut **Ctrl/⌘ + .**, matched with `e.code === 'Period'` so it also works on Arabic keyboard layouts. It opens
  the popover and focuses the first tool. Arrow keys move between tools (direction follows RTL/LTR), Home/End jump,
  Escape closes and returns focus to the button. Opening with Enter or Space focuses the first tool; opening by
  pointer does not move focus.
- **Ids:** prefix new ids (`hmRibMore`, `hmQatPop`) and grep the codebase first. In Studio, `id="qMore"` already
  existed in the question bank. `querySelector('#qMore').remove()` deleted that button. The page audit now reports
  duplicate ids.

## Regression tests to copy (Playwright)
For every size (320, 393, iPad 820x1180, 1180x820, Split View 320, 590 and 780, plus 1024 and 1440), check:
- the page has no sideways scroll, and `scrollWidth - clientWidth <= 1` for both the header and the toolbar
- for every tab, the set of tools (bar + popover) equals the set on a wide desktop, so nothing is removed
- on touch, every visible bar button is at least 44x44
- the quick-access commands are all kept, and pre-existing ids are untouched
- rotating from 820x1180 to 1180x820 leaves fewer items in the popover
- a tool used from the popover gives the same equation as a direct insert at the same caret, the popover closes, and
  the editor keeps focus
- Ctrl+. opens and focuses, arrows move, Escape returns focus, and Enter uses a tool
- the label is "المزيد: …" in Arabic and "More: …" in English
- a document text selection survives opening the popover

Run with Chromium emulation, and report it as such. VoiceOver, Safari/WebKit and real iPad Split View need a real
device.
