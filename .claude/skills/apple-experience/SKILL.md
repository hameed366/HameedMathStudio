---
name: apple-experience
description: "Optimises web apps for iPhone and iPad: safe areas, touch, Safari quirks, home-screen install, orientation. Use when the product will be used on iOS or iPadOS devices."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# iPhone & iPad experience

## Rules
1. Viewport: `width=device-width, initial-scale=1, viewport-fit=cover`; never block zoom.
2. Safe areas: pad with `env(safe-area-inset-*)` (`.hm-safe` in the design system), especially fixed bottom bars.
3. Form fields ≥ 16px font (smaller makes Safari zoom on focus). Use `inputmode="decimal"` for numeric answers so the right keyboard appears.
4. Use `100dvh`/`svh`, not bare `100vh`. Avoid `position: fixed` inside scroll containers.
5. No hover-only features; wrap hover styles in `@media (hover: hover)`. Provide `:active` feedback.
6. iPad: support both orientations, split view widths (~320-700px; capture with `--devices split`), hardware keyboard (Tab order, visible focus, ⌘ shortcuts) and Apple Pencil pointer (`pointer: fine` with `hover`). Toolbars adapt with a «المزيد» menu instead of shrinking (`references/adaptive-toolbar.md`).
7. Home-screen apps: `apple-touch-icon` (180×180), `theme-color`, manifest `display: standalone`; test that state survives the app being killed.
8. Never claim "works on iPhone" from Chromium emulation alone.

## Workflow
1. Static check: `python3 scripts/ios_check.py <src-dir>`.
2. WebKit device runs: copy `assets/playwright/` into the project and run the `iphone-15`, `iphone-15-landscape`, `ipad-mini`, `ipad-pro-11*` projects (see responsive-design for commands). Screenshots: `node scripts/capture.mjs <url> --devices phones --engine webkit`.
3. Real device (best evidence): open the dev server on the iPhone/iPad over the LAN (`npm run dev -- --host`) or a preview URL; check notch, keyboard, rotation, Add to Home Screen. Safari Web Inspector (Mac Safari → Develop menu) shows console errors from the device.
4. Use [references/ios-checklist.md](references/ios-checklist.md) for the manual pass and report which items were verified on which device/engine.

## Done when
Static check has 0 errors; WebKit or device evidence exists for the claims in the report.
