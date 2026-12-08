#!/usr/bin/env python3
"""Detect and run a project's real checks, recording exact outcomes (stdlib only).

Detects: package.json scripts (lint, typecheck/type-check/tsc, test, test:e2e, build),
Python (ruff, mypy, pytest when configured), Makefile targets (lint, test, build).
Statuses: PASS | FAIL | UNTESTED (not configured / not run) | BLOCKED (tool missing).
Nothing is PASS unless the command actually ran and exited 0.

Writes quality-report.md (for people) and quality-report.json (for release_check.py), both tied to
the code fingerprint + version + git commit, so the result cannot be reused after the code changes.

Usage:
  run_checks.py [PROJECT_DIR] [--only lint,test] [--require lint,test,build] [--dry-run] [--timeout 900]
Exit: 0 every required check PASS, 1 a check FAILED, 2 a required check BLOCKED/UNTESTED, 3 no checks detected.
"""
import argparse, json, os, shutil, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hm_report  # noqa: E402

ORDER = ["lint", "typecheck", "test", "e2e", "build"]
DEFAULT_REQUIRED = ["lint", "test", "build"]


def detect(root):
    found = {}
    pj = os.path.join(root, "package.json")
    if os.path.exists(pj):
        scripts = json.load(open(pj, encoding="utf-8")).get("scripts", {})
        runner = "pnpm" if os.path.exists(os.path.join(root, "pnpm-lock.yaml")) else "yarn" if os.path.exists(os.path.join(root, "yarn.lock")) else "npm"
        alias = {"lint": ["lint"], "typecheck": ["typecheck", "type-check", "tsc", "check-types"], "test": ["test", "test:unit"], "e2e": ["test:e2e", "e2e"], "build": ["build"]}
        for kind, names in alias.items():
            for n in names:
                if n in scripts and "no test specified" not in scripts[n]:
                    found[kind] = [runner, "run", n]
                    break
    has_py = any(os.path.exists(os.path.join(root, f)) for f in ("pyproject.toml", "setup.cfg", "pytest.ini", "requirements.txt"))
    if has_py:
        if "lint" not in found and shutil.which("ruff"):
            found["lint"] = ["ruff", "check", "."]
        if "typecheck" not in found and shutil.which("mypy") and os.path.exists(os.path.join(root, "mypy.ini")):
            found["typecheck"] = ["mypy", "."]
        if "test" not in found and (os.path.isdir(os.path.join(root, "tests")) or os.path.exists(os.path.join(root, "pytest.ini"))):
            found["test"] = [sys.executable, "-m", "pytest", "-q"]
    mk = os.path.join(root, "Makefile")
    if os.path.exists(mk):
        text = open(mk, encoding="utf-8", errors="replace").read()
        for kind in ("lint", "test", "build"):
            if kind not in found and f"\n{kind}:" in "\n" + text:
                found[kind] = ["make", kind]
    return found


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--only")
    ap.add_argument("--require", default=",".join(DEFAULT_REQUIRED), help="checks that must PASS (default lint,test,build)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--report", default="quality-report.md")
    ap.add_argument("--timeout", type=int, default=900)
    a = ap.parse_args()
    checks = detect(a.root)
    if a.only:
        keep = set(a.only.split(","))
        checks = {k: v for k, v in checks.items() if k in keep}
    if not checks:
        print("No lint/typecheck/test/build commands detected. Report this as UNTESTED, not as passed.")
        sys.exit(3)
    required = {x for x in a.require.split(",") if x}
    rep = hm_report.new_report(a.root, "quality-gate")
    rows = []
    for kind in ORDER:
        req = kind in required
        if kind not in checks:
            hm_report.add(rep, kind, "UNTESTED", "not configured in this project", required=req)
            rows.append((kind, "UNTESTED", "", 0, ""))
            continue
        cmd = checks[kind]
        if a.dry_run:
            rows.append((kind, "would run", " ".join(cmd), 0, ""))
            continue
        t0 = time.time()
        try:
            p = subprocess.run(cmd, cwd=a.root, capture_output=True, text=True, timeout=a.timeout)
            status = "PASS" if p.returncode == 0 else "FAIL"
            detail = f"exit {p.returncode}"
            tail = (p.stdout + p.stderr)[-1500:]
        except subprocess.TimeoutExpired:
            status, detail, tail = "FAIL", f"timeout after {a.timeout}s", ""
        except FileNotFoundError as e:
            status, detail, tail = "BLOCKED", f"command not found: {e}", str(e)
        secs = round(time.time() - t0, 1)
        hm_report.add(rep, kind, status, detail, required=req, cmd=" ".join(cmd), seconds=secs)
        rows.append((kind, status if status != "FAIL" else f"FAIL ({detail})", " ".join(cmd), secs, tail))
        print(f"{kind:10} {status:8} ({' '.join(cmd)})")
    if a.dry_run:
        for r in rows:
            print(f"{r[0]:10} {r[1]:10} {r[2]}")
        sys.exit(0)
    hm_report.write(rep, os.path.join(a.root, "quality-report.json"))
    fp = rep["fingerprint"]["value"]
    lines = ["# Quality gate report", "",
             f"Version: {rep['version']} · Code fingerprint: `{fp[:16]}` ({rep['fingerprint']['files']} files) · Commit: {rep['git']['commit'] or 'none'}{' (uncommitted changes)' if rep['git']['dirty'] else ''} · {rep['when']}",
             f"Verdict: **{rep['verdict']}** (required: {', '.join(sorted(required))})", "",
             "| Check | Status | Required | Command | Time (s) |", "|---|---|---|---|---|"]
    lines += [f"| {k} | {st} | {'yes' if k in required else 'no'} | `{cmd}` | {sec} |" for k, st, cmd, sec, _ in rows]
    for k, st, cmd, sec, tail in rows:
        if st.startswith(("FAIL", "BLOCKED")):
            lines += ["", f"## {k} output (tail)", "```", tail, "```"]
    lines += ["", "UNTESTED and BLOCKED checks did not run: they are not passes. These results apply only to the fingerprint above."]
    open(os.path.join(a.root, a.report), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print(f"verdict: {rep['verdict']}  report: {os.path.join(a.root, a.report)} (+ quality-report.json)")
    v = rep["verdict"]
    sys.exit(0 if v == "PASS" else 1 if v == "FAIL" else 2)


if __name__ == "__main__":
    main()
