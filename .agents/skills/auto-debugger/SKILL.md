---
name: auto-debugger
description: "Diagnoses and fixes defects with a reproduce, root-cause, regression-test, fix, re-test loop and records each bug in a project bug log. Use when anything is broken, failing or regressing."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Auto-debugger: find, fix, re-test, remember

## Loop (max 3 cycles per defect, then stop and report)
1. **Check memory first**: `python3 scripts/bug_log.py search <keywords>`. A known bug has a known fix.
2. **Reproduce** with the smallest possible case; capture exact error, screenshot, or failing assertion.
3. **Write a failing regression test** (unit test, Playwright step, or check script) that shows the bug.
4. **Find the root cause** (not the symptom): read the code path, bisect recent changes (`git log -p`, `git bisect`), inspect computed styles for visual bugs.
5. **Fix minimally**; do not refactor unrelated code.
6. **Re-run** the regression test, then the full quality gate; re-capture screenshots for visual bugs.
7. **Record** it:
   `python3 scripts/bug_log.py add --title "..." --symptom "..." --root-cause "..." --fix "..." --test "..." --tags rtl,math --fingerprint "<regex that matches the buggy code>"`
8. If three cycles fail: stop, report what was tried, evidence, and the blocker.

## Preventing repeats
- The log lives in the project at `.hameed/bug-log.jsonl` (commit it). `python3 scripts/bug_log.py export-md` writes a readable BUGLOG.md.
- Before delivery run `python3 scripts/bug_log.py check .`: any fingerprint match means a known bug is back.
- New project: `python3 scripts/bug_log.py seed` adds the engine's known cross-project pitfalls (math reversal in RTL, gold text, numeric input direction, stale service worker, iPhone safe areas).
- Debugging recipes for common classes: [references/debug-recipes.md](references/debug-recipes.md).

## Done when
Regression test passes, quality gate passes, bug logged with root cause and fingerprint.
