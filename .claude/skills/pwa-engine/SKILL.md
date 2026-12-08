---
name: pwa-engine
description: "Builds and verifies installable, offline-capable progressive web apps: manifest, icons, service worker caching and safe updates. Use when an app should install on phones or work offline."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# PWA engine

## Rules
1. Manifest: `name`, `short_name`, `start_url`, `scope`, `display: standalone`, `lang: ar`, `dir: rtl`, `theme_color`, `background_color`, icons 192 + 512 PNG and one `purpose: maskable`. iOS also needs `<link rel="apple-touch-icon" href="/icons/180.png">`.
2. Service worker: precache the app shell, runtime-cache content with a strategy per type (network-first for HTML, cache-first for versioned assets). Cache names carry the version (`hm-v2.0.3`); delete old caches on `activate`.
3. Updates: detect a waiting worker, show "new version available, reload", then `skipWaiting` + reload on `controllerchange`. Never trap users on a stale build.
4. Offline: a real offline page/state; learner progress stored in IndexedDB is never lost on update.
5. HTTPS everywhere (localhost is allowed for development).

## Workflow
1. Starter files: `assets/manifest.template.json`, `assets/sw.template.js` (versioned cache + update flow).
2. Static check on the built output: `python3 scripts/check_pwa.py dist/`.
3. Browser test of offline + update: `assets/pwa-offline.spec.mjs` with Playwright (`context.setOffline(true)`, reload, expect app shell).
4. On iPhone: Add to Home Screen, launch offline, confirm icon/name/standalone. State honestly if not done.

## Done when
check_pwa has 0 errors, offline test passes in a browser, update flow verified, iOS install checked or listed as untested.
