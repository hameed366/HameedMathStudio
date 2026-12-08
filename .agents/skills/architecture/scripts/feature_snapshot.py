#!/usr/bin/env python3
"""Snapshot a project's user-visible features and public API, then diff after changes.

Guards the rule "preserve every working feature": take a snapshot before editing,
another after, and `compare` lists anything that disappeared.

Captured: HTML element ids, button/link labels, form field names, routes
(react-router / express / Next.js pages / Flask), exported JS/TS symbols, top-level
Python functions/classes, package.json scripts, localStorage/IndexedDB keys.

Usage:
  feature_snapshot.py snapshot PROJECT_DIR > before.json
  feature_snapshot.py compare before.json after.json     # exit 1 if features removed
"""
import json, os, re, sys

SKIP = {"node_modules", ".git", "dist", "build", ".next", "coverage", ".claude", ".agents", "__pycache__", ".venv"}
PATTERNS = {
    "html_id": re.compile(r"\sid=[\"']([\w:-]+)[\"']"),
    "button": re.compile(r"<button[^>]*>\s*([^<{]{1,60}?)\s*<", re.S),
    "field": re.compile(r"<(?:input|select|textarea)[^>]*\sname=[\"']([\w.\[\]-]+)[\"']"),
    "route": re.compile(r"(?:path=[\"'](/[^\"']*)[\"']|\.(?:get|post|put|delete|patch)\(\s*[\"'](/[^\"']*)[\"']|@\w+\.route\(\s*[\"'](/[^\"']*)[\"'])"),
    "js_export": re.compile(r"export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|class)\s+(\w+)"),
    "py_def": re.compile(r"^(?:def|class)\s+(\w+)", re.M),
    "storage_key": re.compile(r"(?:localStorage|sessionStorage)\.(?:getItem|setItem)\(\s*[\"']([^\"']+)[\"']|indexedDB\.open\(\s*[\"']([^\"']+)[\"']"),
}
EXT = {
    "html_id": (".html", ".htm", ".jsx", ".tsx", ".vue", ".svelte"),
    "button": (".html", ".htm", ".jsx", ".tsx", ".vue", ".svelte"),
    "field": (".html", ".htm", ".jsx", ".tsx", ".vue", ".svelte"),
    "route": (".js", ".ts", ".jsx", ".tsx", ".py"),
    "js_export": (".js", ".ts", ".jsx", ".tsx", ".mjs"),
    "py_def": (".py",),
    "storage_key": (".js", ".ts", ".jsx", ".tsx", ".vue", ".svelte", ".html"),
}


def snapshot(root):
    snap = {k: set() for k in PATTERNS}
    snap["npm_script"] = set()
    snap["page"] = set()
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for fn in files:
            fp = os.path.join(dirpath, fn)
            rel = os.path.relpath(fp, root)
            if fn == "package.json" and dirpath == root:
                try:
                    snap["npm_script"] |= set(json.load(open(fp)).get("scripts", {}))
                except ValueError:
                    pass
            if re.search(r"(^|/)(pages|app)/.+\.(jsx|tsx|js|ts)$", rel) or fn.endswith((".html", ".htm")):
                snap["page"].add(rel)
            for kind, rx in PATTERNS.items():
                if not fn.endswith(EXT[kind]):
                    continue
                try:
                    text = open(fp, encoding="utf-8", errors="replace").read()
                except OSError:
                    continue
                for m in rx.finditer(text):
                    val = next((g for g in m.groups() if g), "").strip()
                    if val:
                        snap[kind].add(f"{val}" if kind in ("route", "storage_key", "npm_script") else f"{rel}::{val}")
    return {k: sorted(v) for k, v in snap.items()}


def compare(a, b):
    removed, added = {}, {}
    for k in sorted(set(a) | set(b)):
        ra = sorted(set(a.get(k, [])) - set(b.get(k, [])))
        ad = sorted(set(b.get(k, [])) - set(a.get(k, [])))
        if ra:
            removed[k] = ra
        if ad:
            added[k] = ad
    return removed, added


def main():
    if len(sys.argv) >= 3 and sys.argv[1] == "snapshot" and os.path.isdir(sys.argv[2]):
        print(json.dumps(snapshot(sys.argv[2]), ensure_ascii=False, indent=1))
        return 0
    if len(sys.argv) == 4 and sys.argv[1] == "compare":
        a, b = (json.load(open(p, encoding="utf-8")) for p in sys.argv[2:4])
        removed, added = compare(a, b)
        for k, v in removed.items():
            for x in v:
                print(f"REMOVED {k}: {x}")
        for k, v in added.items():
            print(f"added   {k}: {len(v)} item(s)")
        n = sum(len(v) for v in removed.values())
        print(f"\nFeature diff: {n} removed item(s). " + ("Confirm each removal was requested." if n else "Nothing removed."))
        return 1 if n else 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
