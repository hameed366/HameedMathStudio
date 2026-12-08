#!/usr/bin/env python3
"""Pre-release gate (stdlib only). Verifies facts; never deploys anything.

A project is READY only when ALL of these hold:
  - quality-report.json exists (quality-gate run_checks.py) and describes THIS code:
    same code fingerprint and same version (a report from before the last change is rejected)
  - every required check in it is PASS. FAIL, UNTESTED (not run) and BLOCKED (could not run) all block.
    Use --allow-untested e2e,typecheck to accept named checks as untested ON PURPOSE (listed in the output).
  - the build output directory exists, is NOT empty, and is newer than the newest source file
  - version agrees across package.json / manifest / VERSION and the CHANGELOG top entry
  - git working tree clean (unless --allow-dirty), no 'release-blocker' markers in sources
  - bug-log check clean (if .hameed/bug-log.jsonl exists and bug_log.py is available)
Usage: release_check.py [PROJECT_DIR] [--build-dir dist] [--allow-untested a,b] [--allow-dirty] [--json out.json]
Exit: 0 ready, 1 blockers. 'Ready' means locally verified, NOT deployed.
"""
import argparse, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hm_report  # noqa: E402

SRC_EXT = (".js", ".mjs", ".ts", ".tsx", ".jsx", ".py", ".html", ".css", ".vue", ".svelte", ".json")


def newest_source(root):
    newest, path = 0, None
    for rel in hm_report.source_files(root):
        if rel.endswith(SRC_EXT) and not rel.endswith(("package-lock.json",)):
            m = os.path.getmtime(os.path.join(root, rel))
            if m > newest:
                newest, path = m, rel
    return newest, path


def build_state(root, bd):
    """(ok, message) for the build directory."""
    p = os.path.join(root, bd)
    if not os.path.isdir(p):
        return False, f"build directory '{bd}' does not exist (run the build)"
    files = [os.path.join(r, f) for r, _, fs in os.walk(p) for f in fs]
    real = [f for f in files if os.path.getsize(f) > 0]
    if not real:
        return False, f"build directory '{bd}' is empty ({len(files)} empty file(s)): the build produced nothing"
    newest_b = max(os.path.getmtime(f) for f in real)
    newest_s, src = newest_source(root)
    if newest_s > newest_b + 1:
        return False, f"build in '{bd}' is older than the source ({src} changed after the build): rebuild"
    return True, f"build output: {bd} ({len(real)} file(s))"


def versions(root):
    found = {}
    for fn in ("package.json", "manifest.json", "public/manifest.json", "public/manifest.webmanifest"):
        p = os.path.join(root, fn)
        if os.path.exists(p):
            try:
                v = json.load(open(p, encoding="utf-8")).get("version")
                if v:
                    found[fn] = v
            except ValueError:
                found[fn] = "INVALID JSON"
    p = os.path.join(root, "VERSION")
    if os.path.exists(p):
        found["VERSION"] = open(p, encoding="utf-8").read().strip()
    return found


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--build-dir", default=None)
    ap.add_argument("--allow-untested", default="", help="comma list of checks that may be UNTESTED on purpose")
    ap.add_argument("--allow-dirty", action="store_true")
    ap.add_argument("--json", default=None)
    a = ap.parse_args(); r = a.root
    blockers, notes = [], []
    allowed = {x for x in a.allow_untested.split(",") if x}

    g = subprocess.run(["git", "-C", r, "status", "--porcelain"], capture_output=True, text=True)
    if g.returncode == 0:
        dirty = [ln for ln in g.stdout.splitlines() if not ln.endswith(("quality-report.md", "quality-report.json"))]
        if dirty and not a.allow_dirty:
            blockers.append(f"uncommitted changes ({len(dirty)} file(s))")
        br = subprocess.run(["git", "-C", r, "rev-parse", "--abbrev-ref", "HEAD"], capture_output=True, text=True).stdout.strip()
        notes.append(f"branch: {br}")
    else:
        notes.append("not a git repository")

    vs = versions(r)
    if "INVALID JSON" in vs.values():
        blockers.append("a manifest/package.json is not valid JSON")
    distinct = {v for v in vs.values() if v != "INVALID JSON"}
    if len(distinct) > 1:
        blockers.append("version numbers disagree: " + ", ".join(f"{k}={v}" for k, v in vs.items()))
    version = next(iter(distinct)) if len(distinct) == 1 else None
    notes.append(f"version: {version}")
    cl = os.path.join(r, "CHANGELOG.md")
    if os.path.exists(cl):
        top = re.search(r"^##\s*\[?v?(\d+\.\d+(?:\.\d+)?)", open(cl, encoding="utf-8").read(), re.M)
        if version and top and top.group(1) != version:
            blockers.append(f"CHANGELOG top entry {top.group(1)} != version {version}")
        notes.append(f"changelog top: {top.group(1) if top else 'none'}")
    else:
        notes.append("no CHANGELOG.md")

    bd = a.build_dir or next((d for d in ("dist", "build", "out", ".next") if os.path.isdir(os.path.join(r, d))), None)
    if not bd:
        blockers.append("no build output directory found (run the build first)")
    else:
        ok, msg = build_state(r, bd)
        (notes if ok else blockers).append(msg)

    qj = os.path.join(r, "quality-report.json")
    if not os.path.exists(qj):
        blockers.append("no quality-report.json (run quality-gate run_checks.py): nothing proves the tests ran")
    else:
        rep = hm_report.load(qj)
        for why in hm_report.stale_reasons(rep, r):
            blockers.append(f"quality report is stale: {why}")
        for c in rep.get("checks", []):
            if not c.get("required"):
                continue
            if c["status"] == "PASS":
                continue
            if c["status"] == "UNTESTED" and c["name"] in allowed:
                notes.append(f"{c['name']}: UNTESTED (accepted with --allow-untested)")
                continue
            blockers.append(f"required check '{c['name']}' is {c['status']}" + (f" ({c.get('detail')})" if c.get("detail") else ""))
        notes.append(f"quality report: verdict {rep.get('verdict')}, fingerprint {rep.get('fingerprint', {}).get('value', '')[:12]}, commit {str(rep.get('git', {}).get('commit'))[:10]}")

    for rel in hm_report.source_files(r):
        if rel.endswith(SRC_EXT) and "release_check" not in rel:
            if "release-blocker" in open(os.path.join(r, rel), encoding="utf-8", errors="replace").read():
                blockers.append(f"release-blocker marker in {rel}")

    bl = os.path.join(r, ".hameed", "bug-log.jsonl")
    bug_log = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "auto-debugger", "scripts", "bug_log.py")
    if os.path.exists(bl) and os.path.exists(bug_log):
        p = subprocess.run([sys.executable, bug_log, "check", r], cwd=r, capture_output=True, text=True)
        if p.returncode == 1:
            blockers.append("bug-log check found known bugs again (run bug_log.py check)")

    deploy = [f for f in ("vercel.json", "netlify.toml", "firebase.json", ".github/workflows") if os.path.exists(os.path.join(r, f))]
    notes.append(f"deploy config: {', '.join(deploy) or 'none found'}")
    for n in notes:
        print("info   ", n)
    for b in blockers:
        print("BLOCKER", b)
    print("\nRelease note skeleton:\n  ## v%s\n  - Changes:\n  - Tests run (with results and fingerprint):\n  - Untested / blocked:\n  - Known issues:\n  - Deployed to: (fill only after verifying the live URL)" % (version or "?"))
    print(f"\n{'READY (locally verified, not deployed)' if not blockers else f'{len(blockers)} blocker(s): NOT READY'}")
    if a.json:
        json.dump({"ready": not blockers, "blockers": blockers, "notes": notes, "version": version}, open(a.json, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sys.exit(1 if blockers else 0)


if __name__ == "__main__":
    main()
