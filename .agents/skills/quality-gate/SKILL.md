---
name: quality-gate
description: "Runs the project's real lint, typecheck, unit, end-to-end and build commands and reports exact results before delivery. Use before declaring any coding task done or handing work over."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Quality gate: verify before delivery

## Rule zero
Never report a check as passed unless it ran and exited 0 in this session. "Not configured" and "could not run" are reported as such.

## Workflow
Every task follows the bounded self-correcting cycle in [references/dev-cycle.md](references/dev-cycle.md) (analyse → skills → design → implement → test → visual critique → bugs → fix → retest → final verification → lessons; max 3 fix cycles per defect, 5 full-gate runs per task).

1. Detect and run: `python3 scripts/run_checks.py <project-dir>` (npm/pnpm/yarn scripts, ruff/mypy/pytest, Makefile). `--dry-run` shows what would run; `--only lint,test` limits it; `--require lint,test,build` (default) names the checks that must PASS.
   It writes `quality-report.json` + `quality-report.md`: each check is **PASS, FAIL, UNTESTED** (not configured) or **BLOCKED** (tool missing), with the code fingerprint (sha256 of the source files), the version and the git commit. Exit 0 = verdict PASS, 1 = FAIL, 2 = a required check UNTESTED/BLOCKED, 3 = nothing detected.
   release-engine's `release_check.py` refuses a report whose fingerprint or version no longer matches the code.
2. UI projects: run the Playwright device suite (`assets/playwright/`, see responsive-design) and the functional template for features that must keep working.
3. Engine checks relevant to the change:
   arabic-rtl `check_rtl.py` · math-typography `check_math.py` · accessibility `a11y_static.py` · brand-guardian `contrast.py` · premium-frontend `anti_generic_lint.py` · security `secret_scan.py` · auto-debugger `bug_log.py check`.
4. Visual work: visual-critic capture + REVIEW.md.
5. Fix failures through auto-debugger; re-run only what failed while fixing, then the full gate once at the end.

## Delivery report (always include)
| Check | Command | Result |
plus: what was **not** tested and why, known limitations, screenshots.

## Mandatory release gate
Before asking for approval of any release, all 8 items of the gate in [references/dev-cycle.md](references/dev-cycle.md) hold: functions and math correct, no feature removed, design quality, Arabic and English, devices, accessibility, performance and security, required tests passing (release_check.py READY).

## Done when
Verdict PASS in a fresh quality-report.json, or each FAIL/UNTESTED/BLOCKED is reported with output and the reason.
