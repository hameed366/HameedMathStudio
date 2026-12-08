#!/usr/bin/env python3
"""WCAG 2.x contrast checker and design-token auditor (stdlib only).

Usage:
  python3 contrast.py pair "#C6A15B" "#FFFFFF"          # one pair
  python3 contrast.py tokens path/to/tokens.json [--json] # audit semantic contrast-pairs, light+dark
  python3 contrast.py scan-css path/ --tokens tokens.json # hard-coded colours not in the token set
  python3 contrast.py personalities personalities.json [--tokens tokens.json] [--only ID] [--json]
                                                          # every personality, light+dark, against the contrast pairs
A pair is [fg, bg] (needs 4.5) or [fg, bg, minimum] (3.0 for focus rings, borders, icons).

Thresholds: AA normal text 4.5, AA large text / UI 3.0, AAA 7.0.
Exit: 0 pass, 1 failures, 2 usage.
"""
import argparse, json, os, re, sys

HEX = re.compile(r"#(?:[0-9a-fA-F]{3}){1,2}\b")


def norm(h):
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if not re.fullmatch(r"[0-9a-fA-F]{6}", h):
        raise ValueError(f"not a hex colour: {h}")
    return "#" + h.upper()


def lum(h):
    h = norm(h)
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return round((la + 0.05) / (lb + 0.05), 2)


def grade(r):
    return "AAA" if r >= 7 else "AA" if r >= 4.5 else "AA-large/UI" if r >= 3 else "FAIL"


def resolve(tokens, mode, role):
    prim = tokens["color"]["primitive"]
    ref = tokens["color"]["semantic"][mode][role]
    return norm(prim.get(ref, ref))


def pair_min(pair):
    return (pair[0], pair[1], float(pair[2]) if len(pair) > 2 else 4.5)


DEFAULT_PAIRS = [["text", "surface"], ["text-muted", "surface"], ["text-accent", "surface"], ["text", "surface-raised"],
                 ["text-inverse", "surface-inverse"], ["text-inverse", "brand"], ["interactive", "surface"],
                 ["success", "success-surface"], ["danger", "danger-surface"], ["focus", "surface", 3.0], ["border-strong", "surface", 3.0]]


def cmd_personalities(path, tokens_path, only, as_json):
    data = json.load(open(path, encoding="utf-8"))
    pairs = DEFAULT_PAIRS
    if tokens_path:
        pairs = json.load(open(tokens_path, encoding="utf-8"))["color"].get("contrast-pairs", pairs)
    rows, failed = [], 0
    for p in data["personalities"]:
        if only and p["id"] != only:
            continue
        for mode in ("light", "dark"):
            for pr in pairs:
                fg, bg, mn = pair_min(pr)
                r = ratio(p[mode][fg], p[mode][bg])
                ok = r >= mn
                failed += not ok
                rows.append(dict(personality=p["id"], mode=mode, fg=fg, bg=bg, ratio=r, need=mn, ok=ok))
    if as_json:
        print(json.dumps({"failed": failed, "rows": rows}, indent=2))
    else:
        for x in rows:
            if not x["ok"]:
                print(f"FAIL {x['personality']:12} {x['mode']:5} {x['fg']:>17} on {x['bg']:<16} {x['ratio']:>5} < {x['need']}")
        n = len({x['personality'] for x in rows})
        print(f"{n} personalit(ies), {len(rows)} pair(s), {failed} failing")
    return 1 if failed else 0


def cmd_tokens(path, as_json):
    t = json.load(open(path, encoding="utf-8"))
    rows, failed = [], 0
    for mode in t["color"]["semantic"]:
        for pr in t["color"].get("contrast-pairs", []):
            fg, bg, mn = pair_min(pr)
            r = ratio(resolve(t, mode, fg), resolve(t, mode, bg))
            ok = r >= mn
            failed += not ok
            rows.append(dict(mode=mode, fg=fg, bg=bg, ratio=r, grade=grade(r), pass_text=ok))
    if as_json:
        print(json.dumps({"failed": failed, "rows": rows}, indent=2))
    else:
        for x in rows:
            print(f"{x['mode']:5} {x['fg']:>14} on {x['bg']:<16} {x['ratio']:>5}  {x['grade']}")
        print(f"\n{len(rows)} pair(s), {failed} below their minimum")
    return 1 if failed else 0


def cmd_scan(path, tokens_path):
    allowed = set()
    if tokens_path:
        t = json.load(open(tokens_path, encoding="utf-8"))
        allowed = {norm(v) for v in t["color"]["primitive"].values()}
    hits = 0
    files = [path] if os.path.isfile(path) else [os.path.join(r, f) for r, d, fs in os.walk(path) if "node_modules" not in r for f in fs if f.endswith((".css", ".scss", ".html", ".jsx", ".tsx", ".vue"))]
    for fp in files:
        for n, line in enumerate(open(fp, encoding="utf-8", errors="replace"), 1):
            for m in HEX.finditer(line):
                try:
                    h = norm(m.group(0))
                except ValueError:
                    continue
                if h not in allowed:
                    hits += 1
                    print(f"{fp}:{n} hard-coded colour {h} is not a design token")
    print(f"\n{hits} off-token colour(s) in {len(files)} file(s)")
    return 1 if hits else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("pair"); p.add_argument("fg"); p.add_argument("bg")
    t = sub.add_parser("tokens"); t.add_argument("path"); t.add_argument("--json", action="store_true")
    s = sub.add_parser("scan-css"); s.add_argument("path"); s.add_argument("--tokens")
    pe = sub.add_parser("personalities"); pe.add_argument("path"); pe.add_argument("--tokens"); pe.add_argument("--only"); pe.add_argument("--json", action="store_true")
    a = ap.parse_args()
    try:
        if a.cmd == "pair":
            r = ratio(a.fg, a.bg)
            print(f"{norm(a.fg)} on {norm(a.bg)}: {r}:1  {grade(r)}")
            sys.exit(0 if r >= 4.5 else 1)
        if a.cmd == "personalities":
            sys.exit(cmd_personalities(a.path, a.tokens, a.only, a.json))
        if a.cmd == "tokens":
            sys.exit(cmd_tokens(a.path, a.json))
        sys.exit(cmd_scan(a.path, a.tokens))
    except (ValueError, KeyError, FileNotFoundError) as e:
        print(f"error: {e}", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
