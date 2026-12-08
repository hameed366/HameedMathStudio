#!/usr/bin/env python3
"""Check Lighthouse JSON reports against minimum category scores.
Usage: python3 tests/lh_assert.py report.json [...] [--min accessibility=0.95,best-practices=0.9,performance=0.8]
Exit 0 when every report meets every minimum; prints each score."""
import json, sys

args = sys.argv[1:]
mins = {"accessibility": 0.95, "best-practices": 0.9, "performance": 0.8}
if "--min" in args:
    i = args.index("--min")
    mins = {k: float(v) for k, v in (p.split("=") for p in args[i + 1].split(","))}
    args = args[:i] + args[i + 2:]
bad = 0
for path in args:
    d = json.load(open(path, encoding="utf-8"))
    if d.get("runtimeError"):
        print(f"{path}: runtime error {d['runtimeError'].get('code')}: BLOCKED"); bad += 1; continue
    scores = {k: v.get("score") for k, v in d["categories"].items()}
    for k, cat in d["categories"].items():
        for ref in cat.get("auditRefs", []):
            au = d["audits"].get(ref["id"], {})
            if ref.get("weight", 0) > 0 and au.get("score") is not None and au["score"] < 1:
                print(f"  {k}: {ref['id']} score {au['score']}: {au.get('title')} {au.get('displayValue', '')}")
    for k, m in mins.items():
        s = scores.get(k)
        ok = s is not None and s >= m
        bad += not ok
        print(f"{'PASS' if ok else 'FAIL'} {d.get('finalDisplayedUrl', d.get('finalUrl', path))} {k} {s} (min {m})")
print(f"lighthouse: {len(args)} report(s), {bad} below minimum")
sys.exit(1 if bad else 0)
