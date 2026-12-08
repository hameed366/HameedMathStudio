#!/usr/bin/env python3
"""Audit mathematical notation in HTML / Markdown / text (stdlib only).

Finds plain-text math that should be structured, wrong minus/multiplication glyphs,
TeX without a renderer, reversed-string hacks, and math not isolated from RTL text.

Usage:
  python3 check_math.py PATH [PATH ...] [--json] [--strict]
Exit: 0 ok, 1 errors (or warnings with --strict), 2 usage.
"""
import argparse, json, os, re, sys

EXTS = (".html", ".htm", ".md", ".mdx", ".txt", ".jsx", ".tsx", ".vue", ".svelte", ".js", ".ts")
ARABIC = re.compile(r"[\u0600-\u06FF]")

RULES = [
    # (rule, severity, regex, message)
    ("caret-power", "warning", re.compile(r"(?<![\\\w$])[A-Za-z0-9)]\^[0-9A-Za-z(]"), "Plain-text power like x^2: render as a superscript (MathML <msup>, KaTeX x^{2}, or <sup>)."),
    ("sqrt-text", "warning", re.compile(r"(?<![\\\w])sqrt\s*\("), "Plain 'sqrt(...)': render a radical (MathML <msqrt>, KaTeX \\sqrt{})."),
    ("slash-fraction", "info", re.compile(r"(?<![\w/.<])\b\d+\s*/\s*\d+\b(?![\w/])"), "Slash fraction like 3/4 in prose: consider a stacked fraction (<mfrac>, \\frac) for teaching material."),
    ("star-multiply", "warning", re.compile(r"\b\d+\s*\*\s*\d+\b"), "'*' used as multiplication in displayed math: use × (U+00D7) or · (U+22C5)."),
    ("x-multiply", "info", re.compile(r"\b\d+\s+x\s+\d+\b"), "Letter 'x' between numbers: use × (U+00D7)."),
    ("hyphen-minus", "info", re.compile(r"(?:(?<=\s)|(?<=\())-\d"), "ASCII hyphen as minus sign: in rendered math prefer − (U+2212)."),
    ("reversed-string", "error", re.compile(r"split\(\s*['\"]{2}\s*\)\s*\.\s*reverse\(\)\s*\.\s*join|\[::-1\]|strrev\("), "String reversal detected: never reverse math strings to fake RTL; isolate an LTR run instead."),
    ("rlm-hack", "warning", re.compile(r"[\u200F\u202E]"), "RLM/RLO characters near math are a bidi hack; use dir=\"ltr\" + unicode-bidi:isolate."),
    ("ellipsis", "info", re.compile(r"\.\.\.(?=\s*\d)"), "Three dots in a sequence: use … (U+2026) or \\ldots."),
]
TEX = re.compile(r"\\(frac|sqrt|times|div|cdot|left|right|begin)\b|\$\$|\\\(|\\\[")
RENDERER = re.compile(r"katex|mathjax|<math[\s>]|temml|mathlive", re.I)
CODE_BLOCK = re.compile(r"```.*?```|<code>.*?</code>|<pre>.*?</pre>|<script.*?</script>|<style.*?</style>", re.S | re.I)
MATH_REGION = re.compile(r"<math.*?</math>", re.S | re.I)


def scrub(text, keep_code):
    """Blank code/script regions (preserving newlines) so their content is not linted as prose."""
    def blank(m):
        return re.sub(r"[^\n]", " ", m.group(0))
    if not keep_code:
        text = CODE_BLOCK.sub(blank, text)
    return MATH_REGION.sub(blank, text)


def audit(path, out):
    raw = open(path, encoding="utf-8", errors="replace").read()
    is_code = path.endswith((".js", ".ts", ".jsx", ".tsx", ".vue", ".svelte"))
    for n, line in enumerate(raw.splitlines(), 1):
        m = RULES[6][2].search(line)
        if m:
            out.append(dict(severity="error", file=path, line=n, rule="reversed-string", message=RULES[6][3]))
    if is_code:
        return  # only the reversal rule applies to source code
    text = scrub(raw, keep_code=False)
    for n, line in enumerate(text.splitlines(), 1):
        if re.match(r"\s*(https?:|<link|<meta|import |@import)", line):
            continue
        for rule, sev, rx, msg in RULES:
            if rule == "reversed-string":
                continue
            if rule == "slash-fraction" and re.search(r"\d{1,2}/\d{1,2}/\d{2,4}", line):
                continue  # dates
            if rx.search(line):
                out.append(dict(severity=sev, file=path, line=n, rule=rule, message=msg))
        if ARABIC.search(line) and re.search(r"[=+×÷−]\s*\d|\d\s*[=+×÷−]", line) and "hm-math" not in line and "dir=\"ltr\"" not in line and "<math" not in raw.splitlines()[n - 1]:
            out.append(dict(severity="warning", file=path, line=n, rule="unisolated-equation", message="Equation inside Arabic text without an LTR-isolated wrapper (<span class=\"hm-math\"> or <math>)."))
    if TEX.search(raw) and not RENDERER.search(raw) and path.endswith((".html", ".htm")):
        out.append(dict(severity="error", file=path, line=1, rule="tex-no-renderer", message="TeX notation found but no math renderer (KaTeX/MathJax/MathML) is loaded; it will show as raw text."))


def iter_paths(paths):
    for p in paths:
        if os.path.isdir(p):
            for root, dirs, files in os.walk(p):
                dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "dist", "build")]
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
    ap.add_argument("--strict", action="store_true")
    a = ap.parse_args()
    out, files = [], list(iter_paths(a.paths))
    for p in files:
        audit(p, out)
    e = sum(f["severity"] == "error" for f in out)
    w = sum(f["severity"] == "warning" for f in out)
    if a.json:
        print(json.dumps({"files": len(files), "errors": e, "warnings": w, "findings": out}, ensure_ascii=False, indent=2))
    else:
        for f in out:
            print(f"{f['severity'].upper():7} {f['file']}:{f['line']} [{f['rule']}] {f['message']}")
        print(f"\nMath audit: {len(files)} file(s), {e} error(s), {w} warning(s)")
    sys.exit(1 if e or (a.strict and w) else 0)


if __name__ == "__main__":
    main()
