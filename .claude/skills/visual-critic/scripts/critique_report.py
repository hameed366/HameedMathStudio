#!/usr/bin/env python3
"""Turn capture.mjs audit.json into a visual-review scorecard (Markdown).

Automatic facts (overflow, touch targets, contrast, clipping, console errors, math
isolation, headings) become defects with severities. The human/agent review of the
screenshots is added through the rubric section, which this script leaves for you to
fill in: automatic checks never replace looking at the images.

Usage:
  critique_report.py hm-review/audit.json [--out hm-review/REVIEW.md] [--fail-on major]
Exit: 0 if no defect at/above --fail-on (blocker|major|minor), 1 otherwise, 2 usage.
"""
import argparse, json, os, sys

RANK = {"blocker": 3, "major": 2, "minor": 1}
RUBRIC = [
    ("Concept", "Does the screen express the product's own visual concept (not a template)?"),
    ("Hierarchy", "Is the single most important thing obvious in 3 seconds?"),
    ("Alignment & rhythm", "Do edges line up; is spacing from the token scale and consistent?"),
    ("Typography", "Arabic and Latin both well set; line length 45-75ch; math sized with text?"),
    ("Math notation", "Fractions, powers, roots, negatives render correctly and LTR-isolated?"),
    ("Colour & contrast", "Accent used sparingly; gold never small text on light backgrounds?"),
    ("States", "Empty, loading, error, success states designed and visible?"),
    ("Touch & devices", "Comfortable on iPhone (safe areas, thumbs) and iPad (both orientations)?"),
]


def defects_for(name, d):
    out = []
    add = lambda sev, what: out.append((sev, name, what))
    if d.get("horizontalOverflow", 0) > 0:
        add("major", f"Horizontal scroll of {d['horizontalOverflow']}px; offenders: " + ", ".join(o["el"] for o in d.get("offscreen", [])[:4]))
    for t in d.get("smallTargets", [])[:8]:
        add("major" if min(t["w"], t["h"]) < 32 else "minor", f"Touch target {t['el']} '{t['label']}' is {t['w']}x{t['h']}px (< 44)")
    for c in d.get("lowContrast", [])[:8]:
        add("major", f"Low contrast {c['ratio']}:1 (needs {c['need']}) on {c['el']} '{c['text']}'")
    for c in d.get("clippedText", [])[:5]:
        add("major", f"Clipped text in {c['el']} '{c['text']}'")
    for e in d.get("consoleErrors", [])[:5]:
        add("blocker", f"Console error: {e[:140]}")
    for m in d.get("mathNotIsolated", []):
        add("blocker", f"Math run {m} is not LTR (will render reversed in RTL)")
    for m in d.get("mathOrderErrors", []):
        add("blocker", f"Equation drawn out of order in {m['el']} '{m['text']}' at {m['at']}")
    if d.get("imagesWithoutAlt"):
        add("minor", f"Images without alt: {', '.join(d['imagesWithoutAlt'][:4])}")
    if d.get("duplicateIds"):
        add("major", f"Duplicate ids (querySelector hits the wrong element): {', '.join(d['duplicateIds'][:5])}")
    if d.get("unlabeledControls"):
        add("major", f"Form controls without labels: {', '.join(d['unlabeledControls'][:4])}")
    if d.get("h1Count", 1) != 1:
        add("minor", f"Page has {d.get('h1Count')} <h1> elements (expected 1)")
    if d.get("headingSkips"):
        add("minor", f"{d['headingSkips']} heading level skip(s)")
    vp = d.get("viewportMeta") or ""
    if name.startswith(("iphone", "ipad", "phone")) and "viewport-fit=cover" not in vp:
        add("minor", "viewport meta lacks viewport-fit=cover (safe areas on iPhone)")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("audit")
    ap.add_argument("--out")
    ap.add_argument("--fail-on", default="major", choices=list(RANK))
    a = ap.parse_args()
    try:
        data = json.load(open(a.audit, encoding="utf-8"))
    except (OSError, ValueError) as e:
        print(f"cannot read audit: {e}", file=sys.stderr); sys.exit(2)
    if not data.get("devices"):
        # Nothing was captured (bad URL, browser failure): never report this as "0 defects".
        print("UNTESTED: audit.json has no captured devices; check the capture log (page failed to load?)", file=sys.stderr); sys.exit(3)
    allx = []
    for name, d in data.get("devices", {}).items():
        allx += defects_for(name, d)
    # collapse identical defects seen on several devices
    merged = {}
    for sev, dev, what in allx:
        merged.setdefault((sev, what), []).append(dev)
    rows = sorted(merged.items(), key=lambda kv: -RANK[kv[0][0]])
    counts = {s: sum(1 for (sv, _), _d in rows if sv == s) for s in RANK}
    md = [f"# Visual review: {data.get('url')}", "", f"Engine: {data.get('engine')} {data.get('engineVersion', '')} · {data.get('when', '')}", "",
          f"**Automatic defects:** {counts['blocker']} blocker, {counts['major']} major, {counts['minor']} minor", "",
          "| Severity | Defect | Devices |", "|---|---|---|"]
    md += [f"| {sev} | {what} | {', '.join(devs)} |" for (sev, what), devs in rows] or ["| - | none detected automatically | - |"]
    md += ["", "## Screenshots", ""] + [f"- {n}: `{d['screenshot']}`" for n, d in data.get("devices", {}).items()]
    md += ["", "## Rubric (fill in after viewing every screenshot; score 1-5, note evidence)", "", "| Criterion | Question | Score | Evidence |", "|---|---|---|---|"]
    md += [f"| {c} | {q} |  |  |" for c, q in RUBRIC]
    md += ["", "## Fix list and recheck", "", "- [ ] Fix each blocker/major, re-run capture.mjs, attach the new screenshot.", ""]
    out = a.out or os.path.join(os.path.dirname(a.audit) or ".", "REVIEW.md")
    open(out, "w", encoding="utf-8").write("\n".join(md))
    print(f"{counts['blocker']} blocker, {counts['major']} major, {counts['minor']} minor -> {out}")
    worst = max([RANK[s] for (s, _), _d in rows], default=0)
    sys.exit(1 if worst >= RANK[a.fail_on] else 0)


if __name__ == "__main__":
    main()
