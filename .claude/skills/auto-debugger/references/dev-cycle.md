# Self-correcting development cycle (Hameed engine v2.3)

Every task runs this loop. It is bounded, and nothing is called "done" without evidence.

| # | Step | Output (evidence) | Skill / tool |
|---|---|---|---|
| 1 | Analyse | what exists, what must not break: `feature_snapshot.py snapshot > before.json`; memory lookup `eng_memory.py search <words>` and `bug_log.py search` | architecture, auto-debugger |
| 2 | Choose skills | list of skills that apply and why (one line each) | this table |
| 3 | Design | concept + personality + domain in PROJECT-BRIEF.md; state matrix for new screens | premium-frontend, brand-guardian, ux-design |
| 4 | Implement | smallest change; new ids prefixed; no feature removed | the domain skills |
| 5 | Test | `run_checks.py` → quality-report.json (PASS/FAIL/UNTESTED/BLOCKED, code fingerprint, version) | quality-gate |
| 6 | Visual critique | `capture.mjs --devices everything` → `critique_report.py` → REVIEW.md; look at the screenshots | visual-critic |
| 7 | Find bugs | every FAIL, blocker/major in REVIEW.md, known-bug match (`eng_memory.py check`, `bug_log.py check`) | auto-debugger |
| 8 | Fix | reproduce → failing regression test → root cause → minimal fix | auto-debugger |
| 9 | Retest | only the failing checks while fixing; then the full gate once | quality-gate |
| 10 | Final verification | `feature_snapshot.py compare before.json after.json` = nothing removed; release gate below | architecture, release-engine |
| 11 | Record lessons | `bug_log.py add ...` in the project; general lessons → `eng_memory.py propose` (central rule only after `approve --by <reviewer>`) | auto-debugger |

## Limits (no endless loops)
- At most **3 fix cycles per defect** and **5 full-gate runs per task**. Then stop and report: what failed, what was tried, evidence, the blocker.
- A check that could not run is UNTESTED or BLOCKED, never PASS. Emulated devices are reported as emulation, not as real iPhone/iPad.
- Do not weaken, skip or delete a test to get green.

## Mandatory release gate (all must hold before asking for approval)
1. **Functions and math correct**: unit/e2e tests PASS; every worked answer re-verified; Kuwaiti notation check 0 errors where it applies.
2. **No feature removed**: feature_snapshot compare shows 0 removed (or each removal approved by the owner in writing).
3. **Design quality**: REVIEW.md 0 blocker/0 major; anti_generic_lint ≤ 35; contrast 0 failing for the chosen personality.
4. **Arabic and English**: lang/dir correct, check_rtl 0 errors, both UI languages exercised by tests.
5. **Devices**: capture on phones, iPad (portrait, landscape, Split View) and desktop with no sideways scroll; real-device checks listed as done or UNTESTED.
6. **Accessibility**: a11y_static + axe-core 0 serious/critical; keyboard path tested; touch targets ≥ 44px.
7. **Performance and security**: performance budget met (measure.mjs / Lighthouse); secret_scan 0 findings; PWA offline test where there is a service worker.
8. **Required tests passing**: release_check.py READY with a fresh quality-report.json (same code fingerprint and version), non-empty build newer than the source, versions consistent.
Merging into main still needs the owner's explicit approval.
