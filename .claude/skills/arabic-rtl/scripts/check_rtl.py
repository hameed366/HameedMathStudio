#!/usr/bin/env python3
"""Static RTL / bilingual audit for HTML and CSS files (stdlib only).

Usage:
  python3 check_rtl.py PATH [PATH ...] [--json] [--strict] [--notation auto|kuwait|latin|bilingual]

Numeric inputs follow the project's math notation (.hameed/project.json "math_notation", or --notation):
  kuwait = RTL, sign on the right (٣−), dir="ltr" is the defect;  latin = dir="ltr" required;
  bilingual = no fixed dir (inherits the page direction, which follows the language). Not declared = Latin rule + hint.

PATH may be a file or a directory (scans .html .htm .css .vue .jsx .tsx .svelte).
Exit code: 0 = no errors, 1 = errors found (warnings only fail with --strict), 2 = bad usage.
"""
import argparse, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hm_notation  # noqa: E402  (copied next to this script by tools/build.py)
from html.parser import HTMLParser

ARABIC = re.compile(r"[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]")
ARABIC_INDIC = re.compile(r"[٠-٩]")
EXT_INDIC = re.compile(r"[۰-۹]")
WESTERN = re.compile(r"[0-9]")
PHYSICAL_CSS = [
    (re.compile(r"(?<![-\w])(margin|padding|border)-(left|right)\s*:"), "use margin/padding/border-inline-start|end"),
    (re.compile(r"(?<![-\w])(left|right)\s*:\s*[-\d.]"), "use inset-inline-start|end"),
    (re.compile(r"text-align\s*:\s*(left|right)\b"), "use text-align: start|end"),
    (re.compile(r"(?<![-\w])float\s*:\s*(left|right)\b"), "use float: inline-start|inline-end"),
    (re.compile(r"border-(top|bottom)-(left|right)-radius\s*:"), "use border-start-start-radius etc."),
]
MATH_CLASS = re.compile(r"\b(math|katex|mjx|MathJax|equation|hm-math)\b")
LATIN_PUNCT_AFTER_AR = re.compile(r"[؀-ۿ]\s?([,;?])")
TEX_INLINE = re.compile(r"\\\(|\\\[|\$\$|\\frac|\\sqrt")
BIDI_CONTROLS = re.compile(r"[‪-‮]")
EXTS = (".html", ".htm", ".css", ".vue", ".jsx", ".tsx", ".svelte")


class Finding(dict):
    pass


def add(out, sev, path, line, rule, msg):
    out.append(Finding(severity=sev, file=path, line=line, rule=rule, message=msg))


class Walker(HTMLParser):
    def __init__(self, path, out, notation="unknown"):
        super().__init__(convert_charrefs=True)
        self.path, self.out, self.notation = path, out, notation
        self.stack = []  # (tag, dir, is_math, lang)
        self.html_seen = False
        self.has_arabic = False

    def cur(self, idx):
        for item in reversed(self.stack):
            if item[idx]:
                return item[idx]
        return None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        line = self.getpos()[0]
        d = (a.get("dir") or "").lower() or None
        cls = a.get("class") or ""
        is_math = tag == "math" or bool(MATH_CLASS.search(cls))
        if tag == "html":
            self.html_seen = True
            if not a.get("lang"):
                add(self.out, "error", self.path, line, "html-lang", "<html> has no lang attribute (use lang=\"ar\" or \"en\").")
            if not d:
                add(self.out, "warning", self.path, line, "html-dir", "<html> has no dir attribute; set dir=\"rtl\" for Arabic pages.")
        if tag == "meta" and a.get("name") == "viewport" and "viewport-fit=cover" not in (a.get("content") or ""):
            add(self.out, "info", self.path, line, "viewport-fit", "viewport meta lacks viewport-fit=cover (needed for iPhone safe areas).")
        if is_math:
            parent_dir = self.cur(1)
            if parent_dir == "rtl" and d != "ltr" and tag != "math" and "hm-math" not in cls:
                add(self.out, "error", self.path, line, "math-isolation", f"<{tag} class=\"{cls}\"> inside RTL without dir=\"ltr\"; math must be an isolated LTR run.")
        if tag in ("input",) and (a.get("type") in ("number", "tel") or a.get("inputmode") in ("decimal", "numeric")):
            lang = (a.get("lang") or self.cur(3) or "").lower()
            if not hm_notation.numeric_input_ok(a, self.notation, lang or None):
                msg = hm_notation.rule_for(self.notation if self.notation != "bilingual" or not lang else ("kuwait" if lang.startswith("ar") else "latin"))[1]
                if self.notation == "unknown":
                    msg += '. Kuwaiti Arabic project? declare .hameed/project.json {"math_notation": "kuwait"} (RTL inputs are then correct)'
                add(self.out, "warning", self.path, line, "numeric-input-dir", msg + ".")
        void = tag in ("meta", "link", "img", "br", "hr", "input", "source", "col", "area", "base", "wbr", "track", "embed", "param")
        if not void:
            self.stack.append((tag, d, is_math, a.get("lang")))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if not data.strip():
            return
        line = self.getpos()[0]
        in_math = self.cur(2)
        tag = self.stack[-1][0] if self.stack else ""
        if tag in ("script", "style"):
            return
        if ARABIC.search(data):
            self.has_arabic = True
            if self.cur(1) == "ltr" and not in_math:
                add(self.out, "warning", self.path, line, "arabic-in-ltr", "Arabic text inside an LTR container; check direction.")
            for m in LATIN_PUNCT_AFTER_AR.finditer(data):
                ch = m.group(1)
                rep = {",": "،", ";": "؛", "?": "؟"}[ch]
                add(self.out, "warning", self.path, line, "arabic-punctuation", f"Latin '{ch}' after Arabic text; use '{rep}'.")
            if ARABIC_INDIC.search(data) and WESTERN.search(data) and not in_math:
                add(self.out, "warning", self.path, line, "mixed-digits", "Arabic-Indic and Western digits mixed in one text run; pick one system per document.")
            if EXT_INDIC.search(data):
                add(self.out, "warning", self.path, line, "persian-digits", "Extended (Persian/Urdu) digits U+06F0-06F9 found; Arabic uses U+0660-0669.")
        if BIDI_CONTROLS.search(data):
            add(self.out, "warning", self.path, line, "bidi-controls", "Embedding/override control characters (U+202A-202E) found; prefer dir attributes or <bdi>.")


def audit_css(path, text, out):
    for n, line in enumerate(text.splitlines(), 1):
        stripped = line.split("/*")[0]
        for rx, hint in PHYSICAL_CSS:
            if rx.search(stripped):
                add(out, "warning", path, n, "physical-css", f"Physical property '{stripped.strip()[:60]}': {hint}.")


def audit_file(path, out, notation="unknown"):
    with open(path, encoding="utf-8", errors="replace") as f:
        text = f.read()
    if path.endswith(".css"):
        audit_css(path, text, out)
        return
    for m in re.finditer(r"<style[^>]*>(.*?)</style>", text, re.S | re.I):
        offset = text[: m.start(1)].count("\n")
        sub = []
        audit_css(path, m.group(1), sub)
        for f_ in sub:
            f_["line"] += offset
        out.extend(sub)
    for m in re.finditer(r"style=\"([^\"]*)\"", text):
        ln = text[: m.start()].count("\n") + 1
        sub = []
        audit_css(path, m.group(1), sub)
        for f_ in sub:
            f_["line"] = ln
        out.extend(sub)
    w = Walker(path, out, notation)
    w.feed(text)
    if path.endswith((".html", ".htm")) and not w.html_seen:
        add(out, "info", path, 1, "fragment", "No <html> element (fragment/component); page-level lang/dir not checked.")
    if w.html_seen and w.has_arabic and not re.search(r"<html[^>]*dir=\"rtl\"", text, re.I) and not re.search(r"dir=\"rtl\"", text):
        add(out, "error", path, 1, "rtl-missing", "Arabic text found but no dir=\"rtl\" anywhere in the document.")


def iter_paths(paths):
    for p in paths:
        if os.path.isdir(p):
            for root, dirs, files in os.walk(p):
                dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "dist", "build", ".next")]
                for fn in sorted(files):
                    if fn.endswith(EXTS):
                        yield os.path.join(root, fn)
        elif os.path.isfile(p):
            yield p
        else:
            print(f"not found: {p}", file=sys.stderr)
            sys.exit(2)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--strict", action="store_true", help="warnings also fail")
    ap.add_argument("--notation", choices=["auto", "kuwait", "latin", "bilingual"], default="auto",
                    help="math notation for numeric inputs (default: .hameed/project.json, else the Latin rule)")
    args = ap.parse_args()
    out = []
    files = list(iter_paths(args.paths))
    for p in files:
        audit_file(p, out, hm_notation.project_notation(p, args.notation)[0])
    errors = sum(1 for f in out if f["severity"] == "error")
    warnings = sum(1 for f in out if f["severity"] == "warning")
    if args.json:
        print(json.dumps({"files": len(files), "errors": errors, "warnings": warnings, "findings": out}, ensure_ascii=False, indent=2))
    else:
        for f in out:
            print(f"{f['severity'].upper():7} {f['file']}:{f['line']} [{f['rule']}] {f['message']}")
        print(f"\nRTL audit: {len(files)} file(s), {errors} error(s), {warnings} warning(s)")
    sys.exit(1 if errors or (args.strict and warnings) else 0)


if __name__ == "__main__":
    main()
