<!-- hameed-math-engine:begin v2.3.0 — managed by the Hameed engine installer; edit outside this block -->
# Hameed Math AI Design Engine (project rules)

- Reply to Hameed in Arabic unless asked otherwise.
- Before design, code, math or document work, pick the relevant Hameed Math skills (accessibility, apple-experience, arabic-rtl, architecture, auto-debugger, brand-guardian, educational-design, geometry-engine, kuwait-math-notation, math-typography, motion-design, pdf-layout, performance, premium-frontend, pwa-engine, quality-gate, release-engine, responsive-design, security, ux-design, visual-critic) and follow them.
- Work in the bounded self-correcting cycle (quality-gate/references/dev-cycle.md): analyse, choose skills, design, implement, test, visual critique, find bugs, fix, retest, final verification, record lessons. Max 3 fix cycles per defect, then stop and report.
- Inspect the existing project first; preserve every working feature and user data (architecture: feature_snapshot.py before/after). Never delete a feature without the owner's written approval.
- Design: shared structure from the Hameed design system; one visual personality (data-hm-personality) and one domain preset (education, math, admin, games, notes) per product, written in PROJECT-BRIEF.md. No colour scheme is forced; an existing product keeps its identity. No generic AI look.
- Arabic pages RTL with logical CSS; structured math rendering only. Kuwaiti curriculum: follow kuwait-math-notation (RTL equations, Hindi digits, exponent top-left, ٫ and ،); Latin math stays an isolated LTR run.
- Check the engineering memory before solving a known class of problem: `eng_memory.py search <words>`; run `eng_memory.py check .` and `bug_log.py check .` before delivery.
- Test statuses are PASS, FAIL, UNTESTED or BLOCKED. Never claim a test, deployment or real-device result without evidence; emulation is reported as emulation.
- Before asking for release approval, pass the 8-item release gate (dev-cycle.md) and `release_check.py` READY. Never merge into main without the owner's approval.
- Every bug: fix through auto-debugger and record in .hameed/bug-log.jsonl. A general lesson goes to the central memory only as a proposal (`eng_memory.py propose` / `promote`) until a reviewer approves it.
- Do not overwrite existing project instructions; merge deliberately. The engine's own text lives inside the managed block only.
<!-- hameed-math-engine:end -->
