#!/usr/bin/env python3
"""Shared test-report helpers for Hameed Math engine tools (stdlib only).

Every report records WHAT was tested, so a result can never be reused for different code:
  - version      project/engine version (package.json, VERSION, manifest)
  - fingerprint  sha256 over the source files (paths + bytes), build output and reports excluded
  - git          commit + whether the tree was dirty
Statuses (only these four):
  PASS      ran and succeeded
  FAIL      ran and failed (non-zero exit, timeout, assertion)
  UNTESTED  not run (not configured, skipped, optional tool missing on purpose)
  BLOCKED   could not run because something required is missing (tool, browser, secret, device)
A release needs every REQUIRED check to be PASS. UNTESTED and BLOCKED are never success.
"""
import hashlib, json, os, platform, subprocess, sys, time

STATUSES = ("PASS", "FAIL", "UNTESTED", "BLOCKED")
SKIP_DIRS = {".git", "node_modules", "__pycache__", "dist", "dist-single", "build", "out", ".next", "coverage",
             "test-results", "playwright-report", "hm-review", ".hameed", ".cache", ".venv", "venv", "tests/out"}
SKIP_FILES = {"quality-report.md", "quality-report.json", "test-results.json", "release-report.json", ".DS_Store"}
SKIP_EXT = (".pyc", ".log", ".zip", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf")


def source_files(root, extra_skip=()):
    skip = SKIP_DIRS | set(extra_skip)
    out = []
    for r, ds, fs in os.walk(root):
        rel_dir = os.path.relpath(r, root).replace(os.sep, "/")
        ds[:] = sorted(d for d in ds if d not in skip and (d if rel_dir == "." else f"{rel_dir}/{d}") not in skip)
        for f in sorted(fs):
            if f in SKIP_FILES or f.endswith(SKIP_EXT) or (f.startswith(("test-results", "lh-")) and f.endswith(".json")):
                continue
            out.append(os.path.relpath(os.path.join(r, f), root).replace(os.sep, "/"))
    return out


def fingerprint(root, extra_skip=()):
    h = hashlib.sha256()
    files = source_files(root, extra_skip)
    for rel in files:
        h.update(rel.encode() + b"\0")
        with open(os.path.join(root, rel), "rb") as f:
            h.update(hashlib.sha256(f.read()).digest())
    return {"algorithm": "sha256(files)", "value": h.hexdigest(), "files": len(files)}


def version_of(root):
    for fn in ("VERSION",):
        p = os.path.join(root, fn)
        if os.path.exists(p):
            return open(p, encoding="utf-8").read().strip()
    for fn in ("package.json", "manifest.json", "public/manifest.json"):
        p = os.path.join(root, fn)
        if os.path.exists(p):
            try:
                v = json.load(open(p, encoding="utf-8")).get("version")
                if v:
                    return v
            except ValueError:
                pass
    return None


def git_info(root):
    def g(*a):
        p = subprocess.run(["git", "-C", root, *a], capture_output=True, text=True)
        return p.stdout.strip() if p.returncode == 0 else None
    commit = g("rev-parse", "HEAD")
    if not commit:
        return {"commit": None, "dirty": None}
    return {"commit": commit, "dirty": bool(g("status", "--porcelain"))}


def new_report(root, kind, extra_skip=()):
    return {"kind": kind, "version": version_of(root), "fingerprint": fingerprint(root, extra_skip), "git": git_info(root),
            "when": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "environment": {"os": platform.system(), "os_version": platform.release(), "python": platform.python_version()},
            "checks": []}


def add(report, name, status, detail="", required=True, **extra):
    assert status in STATUSES, status
    report["checks"].append({"name": name, "status": status, "required": bool(required), "detail": str(detail)[:2000], **extra})


def summary(report):
    c = {s: 0 for s in STATUSES}
    for x in report["checks"]:
        c[x["status"]] += 1
    return c


def verdict(report):
    """PASS only if every required check passed. Otherwise the worst required status."""
    req = [x["status"] for x in report["checks"] if x["required"]]
    if not req:
        return "UNTESTED"
    for s in ("FAIL", "BLOCKED", "UNTESTED"):
        if s in req:
            return s
    return "PASS"


def write(report, path):
    report["summary"] = summary(report)
    report["verdict"] = verdict(report)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    return report


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def stale_reasons(report, root, extra_skip=()):
    """Why this report does not describe the code in `root` (empty list = it does)."""
    why = []
    fp = fingerprint(root, extra_skip)["value"]
    if report.get("fingerprint", {}).get("value") != fp:
        why.append(f"code changed since the tests ran (fingerprint {str(report.get('fingerprint', {}).get('value'))[:12]} != {fp[:12]})")
    v = version_of(root)
    if report.get("version") != v:
        why.append(f"report is for version {report.get('version')}, project is {v}")
    return why


if __name__ == "__main__":
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    print(json.dumps({"version": version_of(root), "fingerprint": fingerprint(root), "git": git_info(root)}, indent=1))
