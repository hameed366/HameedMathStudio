#!/usr/bin/env python3
"""Static PWA readiness check for a built site directory (stdlib only).

Checks: manifest link + required fields, icon files exist with 192/512 + maskable,
apple-touch-icon, theme-color, service-worker registration, versioned cache names,
update handling (skipWaiting / controllerchange), offline fallback, HTTPS hints.
Usage: check_pwa.py SITE_DIR [--index index.html] [--json]
Exit: 0 ready (warnings allowed), 1 errors, 2 usage. Offline behaviour itself must be
tested in a browser (see pwa-offline.spec.mjs in assets/).
"""
import argparse, json, os, re, struct, sys


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", head[16:24])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("site"); ap.add_argument("--index", default="index.html"); ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    idx = os.path.join(a.site, a.index)
    if not os.path.isfile(idx):
        print(f"no {idx}", file=sys.stderr); sys.exit(2)
    html = open(idx, encoding="utf-8", errors="replace").read()
    F = []
    def f(sev, rule, msg): F.append(dict(severity=sev, rule=rule, message=msg))
    m = re.search(r'<link[^>]+rel=["\']manifest["\'][^>]*href=["\']([^"\']+)', html) or re.search(r'<link[^>]+href=["\']([^"\']+)["\'][^>]*rel=["\']manifest', html)
    man = None
    if not m:
        f("error", "manifest-link", "index has no <link rel=\"manifest\">")
    else:
        mp = os.path.join(a.site, m.group(1).lstrip("/"))
        try:
            man = json.load(open(mp, encoding="utf-8"))
        except (OSError, ValueError) as e:
            f("error", "manifest-read", f"cannot read manifest {mp}: {e}")
    if man is not None:
        for k in ("name", "short_name", "start_url", "display", "icons"):
            if k not in man:
                f("error", "manifest-field", f"manifest missing '{k}'")
        if man.get("display") not in ("standalone", "fullscreen", "minimal-ui", None):
            f("warning", "display", f"display '{man.get('display')}' will not install as an app")
        if "dir" not in man or "lang" not in man:
            f("warning", "manifest-i18n", "set manifest 'lang' (e.g. ar) and 'dir' (rtl) for Arabic apps")
        sizes, maskable = set(), False
        for ic in man.get("icons", []):
            p = os.path.join(a.site, ic.get("src", "").lstrip("/"))
            if not os.path.isfile(p):
                f("error", "icon-missing", f"icon file not found: {ic.get('src')}"); continue
            real = png_size(p) if p.endswith(".png") else None
            if real and ic.get("sizes") and f"{real[0]}x{real[1]}" not in ic["sizes"].split():
                f("error", "icon-size", f"{ic['src']} is {real[0]}x{real[1]} but declared {ic['sizes']}")
            sizes |= set(ic.get("sizes", "").split())
            maskable |= "maskable" in ic.get("purpose", "")
        for need in ("192x192", "512x512"):
            if need not in sizes:
                f("error", "icon-required", f"no {need} icon")
        if not maskable:
            f("warning", "maskable", "no maskable icon (Android adaptive icons will be letterboxed)")
    if "apple-touch-icon" not in html:
        f("warning", "apple-touch-icon", "no apple-touch-icon link (iPhone/iPad home-screen icon)")
    if 'name="theme-color"' not in html:
        f("warning", "theme-color", "no theme-color meta")
    js = html
    for root, dirs, files in os.walk(a.site):
        dirs[:] = [d for d in dirs if d != "node_modules"]
        for fn in files:
            if fn.endswith((".js", ".mjs")):
                js += open(os.path.join(root, fn), encoding="utf-8", errors="replace").read()
    if "serviceWorker.register" not in js:
        f("error", "sw-register", "no navigator.serviceWorker.register call found")
    else:
        if not re.search(r"caches\.open\(\s*[`'\"][^`'\"]*(v\d|\$\{|\d+\.\d+)", js) and "workbox" not in js.lower():
            f("warning", "cache-version", "cache name does not look versioned; old assets may persist after release")
        if "skipWaiting" not in js and "controllerchange" not in js and "workbox" not in js.lower():
            f("warning", "sw-update", "no skipWaiting/controllerchange handling; users may keep a stale version")
        if not re.search(r"offline", js, re.I):
            f("warning", "offline-fallback", "no offline fallback page/handler detected")
    if re.search(r'(src|href)=["\']http://', html):
        f("error", "mixed-content", "http:// resource in index; PWAs require HTTPS")
    e = sum(x["severity"] == "error" for x in F); w = sum(x["severity"] == "warning" for x in F)
    if a.json:
        print(json.dumps({"errors": e, "warnings": w, "findings": F}, indent=2))
    else:
        for x in F:
            print(f"{x['severity'].upper():7} [{x['rule']}] {x['message']}")
        print(f"\nPWA check: {e} error(s), {w} warning(s). Offline/update behaviour still needs a browser test.")
    sys.exit(1 if e else 0)


if __name__ == "__main__":
    main()
