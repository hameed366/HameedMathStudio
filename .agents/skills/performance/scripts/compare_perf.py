#!/usr/bin/env python3
"""Compare two measure.mjs results. Usage: compare_perf.py before.json after.json [--tolerance 0.05]
Exit 1 if any metric regressed by more than tolerance (default 5%)."""
import json, sys

LOWER_IS_BETTER = ["ttfb", "fcp", "lcp", "cls", "domContentLoaded", "load", "requests", "totalBytes", "longTasks"]


def main():
    args = [x for x in sys.argv[1:] if not x.startswith("--")]
    tol = float(sys.argv[sys.argv.index("--tolerance") + 1]) if "--tolerance" in sys.argv else 0.05
    if len(args) < 2:
        print(__doc__); sys.exit(2)
    a, b = (json.load(open(p))["median"] for p in args[:2])
    worse = 0
    print(f"{'metric':18} {'before':>12} {'after':>12} {'change':>9}")
    for k in LOWER_IS_BETTER:
        x, y = a.get(k), b.get(k)
        if x is None or y is None:
            continue
        ch = (y - x) / x if x else 0
        flag = "REGRESSED" if ch > tol and (y - x) > (0.01 if k == "cls" else 1) else ""
        worse += bool(flag)
        print(f"{k:18} {x:>12.1f} {y:>12.1f} {ch:>+8.1%} {flag}")
    sys.exit(1 if worse else 0)


if __name__ == "__main__":
    main()
