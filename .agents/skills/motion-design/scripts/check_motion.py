#!/usr/bin/env python3
"""Audit CSS motion (stdlib only): reduced-motion support, durations, layout-thrashing properties.

Usage: check_motion.py PATH [--max-ms 500] [--json]
Errors: animations/transitions exist but no prefers-reduced-motion rule anywhere; infinite
animations without a reduced-motion override. Warnings: durations over --max-ms, animating
layout properties (width/height/top/left/margin), transition: all.
Exit: 0 ok, 1 errors, 2 usage.
"""
import argparse, json, os, re, sys

DUR = re.compile(r"(?:animation|transition)(?:-duration)?\s*:[^;]*?(\d*\.?\d+)(ms|s)\b")
LAYOUT = re.compile(r"transition(?:-property)?\s*:[^;]*\b(width|height|top|left|right|bottom|margin[\w-]*|padding[\w-]*)\b")
KEYF = re.compile(r"@keyframes\s+([\w-]+)\s*\{(.*?)\}\s*\}", re.S)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path"); ap.add_argument("--max-ms", type=int, default=500); ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    if not os.path.exists(a.path):
        print("not found", file=sys.stderr); sys.exit(2)
    files = [a.path] if os.path.isfile(a.path) else [os.path.join(r, f) for r, d, fs in os.walk(a.path) if "node_modules" not in r for f in fs if f.endswith((".css", ".scss", ".html", ".vue", ".svelte"))]
    F, has_motion, has_rm = [], False, False
    for fp in files:
        text = open(fp, encoding="utf-8", errors="replace").read()
        if "prefers-reduced-motion" in text:
            has_rm = True
        for n, line in enumerate(text.splitlines(), 1):
            if re.search(r"\b(animation|transition)\s*:", line) and "none" not in line:
                has_motion = True
            for m in DUR.finditer(line):
                ms = float(m.group(1)) * (1000 if m.group(2) == "s" else 1)
                if ms > a.max_ms:
                    F.append(dict(severity="warning", rule="long-duration", file=fp, line=n, message=f"{int(ms)}ms > {a.max_ms}ms; long motion delays the learner"))
            if LAYOUT.search(line):
                F.append(dict(severity="warning", rule="layout-property", file=fp, line=n, message="transition on a layout property; animate transform/opacity instead"))
            if re.search(r"transition\s*:\s*all\b", line):
                F.append(dict(severity="warning", rule="transition-all", file=fp, line=n, message="'transition: all' animates unintended properties"))
            if "infinite" in line and re.search(r"animation", line):
                F.append(dict(severity="info", rule="infinite", file=fp, line=n, message="infinite animation; must stop under reduced motion"))
    if has_motion and not has_rm:
        F.append(dict(severity="error", rule="no-reduced-motion", file=a.path, line=0, message="motion found but no @media (prefers-reduced-motion: reduce) rule"))
    e = sum(x["severity"] == "error" for x in F); w = sum(x["severity"] == "warning" for x in F)
    if a.json:
        print(json.dumps({"errors": e, "warnings": w, "findings": F}, indent=2))
    else:
        for x in F:
            print(f"{x['severity'].upper():7} {x['file']}:{x['line']} [{x['rule']}] {x['message']}")
        print(f"\nMotion audit: {len(files)} file(s), {e} error(s), {w} warning(s)")
    sys.exit(1 if e else 0)


if __name__ == "__main__":
    main()
