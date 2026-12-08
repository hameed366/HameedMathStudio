#!/usr/bin/env python3
"""Static accessibility audit of HTML (stdlib only). Complements the in-browser checks
(hm-devices.spec.mjs / capture.mjs) — run both; neither replaces a screen-reader pass.

Checks: lang, title, img alt, form labels, button/link names, heading order, single h1,
positive tabindex, autoplay media, zoom-blocking viewport, click handlers on non-buttons.
Usage: a11y_static.py PATH [--json]     Exit: 0 no errors, 1 errors, 2 usage.
"""
import argparse, json, os, re, sys
from html.parser import HTMLParser


class A(HTMLParser):
    def __init__(self, fp, out):
        super().__init__(convert_charrefs=True)
        self.fp, self.out = fp, out
        self.labels_for, self.inputs, self.headings = set(), [], []
        self.open_btn = None; self.btn_text = ""; self.in_label = 0; self.title = False; self.title_text = ""

    def f(self, sev, rule, msg):
        self.out.append(dict(severity=sev, rule=rule, file=self.fp, line=self.getpos()[0], message=msg))

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html" and not a.get("lang"):
            self.f("error", "lang", "<html> missing lang")
        if tag == "title":
            self.title = True
        if tag == "img" and "alt" not in a:
            self.f("error", "img-alt", f"<img src=\"{a.get('src', '')[:40]}\"> missing alt (use alt=\"\" if decorative)")
        if tag == "label":
            self.in_label += 1
            if a.get("for"):
                self.labels_for.add(a["for"])
        if tag in ("input", "select", "textarea") and a.get("type") not in ("hidden", "submit", "button", "reset", "image"):
            self.inputs.append((a.get("id"), bool(a.get("aria-label") or a.get("aria-labelledby") or a.get("title")) or self.in_label > 0, self.getpos()[0]))
        if tag in ("button", "a"):
            self.open_btn = (tag, a, self.getpos()[0]); self.btn_text = a.get("aria-label") or a.get("title") or ""
        if tag == "img" and self.open_btn:
            self.btn_text += a.get("alt", "")
        if tag == "svg" and self.open_btn and (a.get("aria-label") or a.get("role") == "img"):
            self.btn_text += a.get("aria-label", "x")
        if re.fullmatch(r"h[1-6]", tag):
            self.headings.append((int(tag[1]), self.getpos()[0]))
        if a.get("tabindex", "0").lstrip("-").isdigit() and int(a.get("tabindex", "0")) > 0:
            self.f("warning", "tabindex", f"positive tabindex={a['tabindex']} breaks natural focus order")
        if tag in ("video", "audio") and "autoplay" in a and "muted" not in a:
            self.f("error", "autoplay", "media autoplays with sound")
        if tag == "meta" and a.get("name") == "viewport" and re.search(r"user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b", a.get("content", "")):
            self.f("error", "zoom-blocked", "viewport blocks pinch-zoom (user-scalable=no / maximum-scale=1)")
        if tag in ("div", "span") and "onclick" in a and a.get("role") not in ("button", "link"):
            self.f("error", "click-div", f"<{tag} onclick> is not keyboard accessible; use <button>")

    def handle_endtag(self, tag):
        if tag == "label":
            self.in_label = max(0, self.in_label - 1)
        if tag == "title":
            self.title = False
        if self.open_btn and tag == self.open_btn[0]:
            if not self.btn_text.strip():
                self.out.append(dict(severity="error", rule="name", file=self.fp, line=self.open_btn[2], message=f"<{tag}> has no accessible name"))
            self.open_btn = None

    def handle_data(self, d):
        if self.open_btn:
            self.btn_text += d
        if self.title:
            self.title_text += d

    def finish(self, is_page):
        for id_, ok, ln in self.inputs:
            if not ok and id_ not in self.labels_for:
                self.out.append(dict(severity="error", rule="label", file=self.fp, line=ln, message=f"form control id={id_} has no label"))
        lv = [h for h, _ in self.headings]
        if is_page and lv.count(1) != 1:
            self.out.append(dict(severity="warning", rule="h1", file=self.fp, line=1, message=f"{lv.count(1)} <h1> elements (expected 1)"))
        for (p, _), (c, ln) in zip(self.headings, self.headings[1:]):
            if c - p > 1:
                self.out.append(dict(severity="warning", rule="heading-skip", file=self.fp, line=ln, message=f"heading jumps h{p} -> h{c}"))
        if is_page and not self.title_text.strip():
            self.out.append(dict(severity="error", rule="title", file=self.fp, line=1, message="page has no <title>"))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path"); ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    if not os.path.exists(a.path):
        print("not found", file=sys.stderr); sys.exit(2)
    files = [a.path] if os.path.isfile(a.path) else [os.path.join(r, f) for r, d, fs in os.walk(a.path) if "node_modules" not in r for f in fs if f.endswith((".html", ".htm"))]
    out = []
    for fp in files:
        text = open(fp, encoding="utf-8", errors="replace").read()
        p = A(fp, out); p.feed(text); p.finish("<html" in text.lower())
    e = sum(x["severity"] == "error" for x in out); w = len(out) - e
    if a.json:
        print(json.dumps({"files": len(files), "errors": e, "warnings": w, "findings": out}, indent=2))
    else:
        for x in out:
            print(f"{x['severity'].upper():7} {x['file']}:{x['line']} [{x['rule']}] {x['message']}")
        print(f"\nAccessibility (static): {len(files)} file(s), {e} error(s), {w} warning(s)")
    sys.exit(1 if e else 0)


if __name__ == "__main__":
    main()
