---
name: architecture
description: "Inspects an existing codebase before changes, preserves working features, and keeps modules coherent. Use at the start of any coding task on an existing app and before refactors."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Architecture & feature preservation

## Rules
1. **Inspect before editing**: stack, entry points, build/test commands, data storage, deployment. Read existing CLAUDE.md/AGENTS.md/README and follow them.
2. **Preserve every working feature and user data.** Removing or changing behaviour needs an explicit request.
3. Smallest change that solves the problem; no rewrites or framework swaps without approval.
4. Keep modules cohesive: UI, state, maths logic, and storage separate; maths logic pure and unit-testable.
5. Migrations for stored data (localStorage/IndexedDB/DB) are versioned and reversible; never drop user progress.
6. Record significant decisions with the template in `assets/adr-template.md`.

## Workflow
1. Snapshot features before work: `python3 scripts/feature_snapshot.py snapshot . > .hameed/features-before.json`
   (ids, buttons, form fields, routes, exported functions, storage keys, npm scripts).
2. Write or extend functional tests for the features you will touch (quality-gate / Playwright template).
3. Make the change.
4. Snapshot again and compare: `python3 scripts/feature_snapshot.py compare .hameed/features-before.json .hameed/features-after.json`. Every REMOVED line must be intentional and reported.
5. Run the quality gate.

## Done when
Feature diff shows no unintended removals, tests pass, decisions recorded.
