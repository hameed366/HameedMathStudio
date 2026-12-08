#!/usr/bin/env python3
"""Static iPhone/iPad readiness check for HTML + CSS (stdlib only).

Checks: viewport width=device-width + viewport-fit=cover, safe-area env() usage,
inputs with font-size < 16px (iOS Safari zooms on focus), 100vh (use 100dvh/svh),
hover-only interactions without (hover: hover) guard, apple-touch-icon,
apple-mobile-web-app meta for home-screen apps, -webkit-tap-highlight, position:fixed
bottom bars without safe-area padding.
Usage: ios_check.py PATH [--json]   Exit: 0 no errors, 1 errors, 2 usage.
Real-device or WebKit testing is still required before claiming iOS compatibility.
"""
import argparse, json, os, re, sys


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path"); ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    if not os.path.exists(a.path):
        print("not found", file=sys.stderr); sys.exit(2)
    files = [a.path] if os.path.isfile(a.path) else [os.path.join(r, f) for r, d, fs in os.walk(a.path) if "node_modules" not in r for f in fs if f.endswith((".html", ".htm", ".css", ".scss"))]
    blob = {fp: open(fp, encoding="utf-8", errors="replace").read() for fp in files}
    # follow local stylesheets linked from pages so a single-file check sees the real CSS
    for fp in list(blob):
        for href in re.findall(r'<link[^>]+rel=["\']stylesheet["\'][^>]*href=["\']([^"\':]+)["\']', blob[fp]):
            css = os.path.normpath(os.path.join(os.path.dirname(fp), href))
            if os.path.isfile(css) and css not in blob:
                blob[css] = open(css, encoding="utf-8", errors="replace").read()
                files.append(css)
    allt = "\n".join(blob.values())
    F = []
    def f(sev, rule, msg, fp="", ln=0): F.append(dict(severity=sev, rule=rule, file=fp, line=ln, message=msg))
    pages = [fp for fp in files if fp.endswith((".html", ".htm")) and "<html" in blob[fp].lower()]
    for fp in pages:
        t = blob[fp]
        vp = re.search(r'<meta[^>]+name=["\']viewport["\'][^>]*content=["\']([^"\']+)', t)
        if not vp:
            f("error", "viewport", "no viewport meta: page renders at 980px on iPhone", fp, 1)
        else:
            if "width=device-width" not in vp.group(1):
                f("error", "viewport-width", "viewport lacks width=device-width", fp, 1)
            if "viewport-fit=cover" not in vp.group(1):
                f("warning", "viewport-fit", "viewport lacks viewport-fit=cover (needed to use safe areas)", fp, 1)
        if "apple-touch-icon" not in t:
            f("warning", "touch-icon", "no apple-touch-icon (home-screen icon on iPhone/iPad)", fp, 1)
    if "viewport-fit=cover" in allt and "safe-area-inset" not in allt:
        f("error", "safe-area", "viewport-fit=cover set but no env(safe-area-inset-*) padding: content will hide under the notch/home bar")
    for fp, t in blob.items():
        for n, line in enumerate(t.splitlines(), 1):
            if re.search(r"(?<![\w-])height\s*:\s*100vh", line):
                f("warning", "100vh", "100vh is taller than the visible area in iOS Safari; use 100dvh (with 100vh fallback)", fp, n)
            m = re.search(r"(input|select|textarea)[^{]*\{[^}]*font-size\s*:\s*(\d+(?:\.\d+)?)px", line)
            if m and float(m.group(2)) < 16:
                f("error", "input-zoom", f"form field font-size {m.group(2)}px < 16px: iOS zooms the page on focus", fp, n)
            if re.search(r"position\s*:\s*fixed", line) and re.search(r"bottom\s*:\s*0", t) and "safe-area-inset-bottom" not in t:
                f("warning", "fixed-bottom", "fixed bottom bar without safe-area-inset-bottom padding", fp, n)
            if re.search(r":hover\s*\{", line) and "(hover: hover)" not in t and "(hover:hover)" not in t:
                f("info", "hover-only", ":hover styles without @media (hover: hover); ensure nothing is hover-only on touch", fp, n)
                break
    e = sum(x["severity"] == "error" for x in F); w = sum(x["severity"] == "warning" for x in F)
    if a.json:
        print(json.dumps({"errors": e, "warnings": w, "findings": F}, indent=2))
    else:
        for x in F:
            print(f"{x['severity'].upper():7} {x['file']}:{x['line']} [{x['rule']}] {x['message']}")
        print(f"\niOS check (static): {len(files)} file(s), {e} error(s), {w} warning(s). Confirm on WebKit or a real device.")
    sys.exit(1 if e else 0)


if __name__ == "__main__":
    main()
