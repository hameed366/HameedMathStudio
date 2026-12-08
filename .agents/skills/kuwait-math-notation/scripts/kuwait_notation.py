#!/usr/bin/env python3
"""Kuwaiti Arabic math notation helper (stdlib only).

Subcommands
  convert  --to hindi|western|persian TEXT   convert digits (and the decimal mark) in TEXT
  normalize TEXT                             canonical ASCII number/expression for answer checking
  format   NUMBER [--context ar|en]          print a number the Kuwaiti way (Hindi digits, ٫, −)
  mathml   KIND ARGS... [--context ar|en]    emit MathML in Kuwaiti style; KIND is one of
           number N | negative N | power BASE EXP | fraction NUM DEN | mixed WHOLE NUM DEN |
           decimal N | point NAME X Y | function NAME VAR | equation "TEXT"
  check    PATH [--context ar|en] [--json]   audit HTML/MD/TXT for Kuwaiti notation errors

Exit codes: 0 ok, 1 findings with errors (check) or invalid input, 2 usage.
"""
import argparse, html, json, os, re, sys

HINDI = "٠١٢٣٤٥٦٧٨٩"
PERSIAN = "۰۱۲۳۴۵۶۷۸۹"
WESTERN = "0123456789"
DEC_AR = "٫"      # ٫ Arabic decimal separator
THOU_AR = "٬"     # ٬ Arabic thousands separator
COMMA_AR = "،"    # ، Arabic comma
MINUS = "−"       # − minus sign
ARABIC_LETTER = re.compile(r"[ء-ي]")
LATIN_VARS = {"x": "س", "y": "ص", "z": "ع", "n": "ن"}

T_TO_HINDI = str.maketrans(WESTERN + PERSIAN, HINDI * 2)
T_TO_WEST = str.maketrans(HINDI + PERSIAN, WESTERN * 2)
T_TO_PERS = str.maketrans(WESTERN + HINDI, PERSIAN * 2)


def convert(text, to):
    if to == "hindi":
        out = text.translate(T_TO_HINDI)
        out = re.sub(r"(?<=[٠-٩])[.,](?=[٠-٩])", DEC_AR, out)          # decimal mark
        out = re.sub(r"(?<![\w٠-٩])-(?=[٠-٩])", MINUS, out)             # unary minus
        out = re.sub(r"(?<=[٠-٩)])\s*,\s*(?=[−٠-٩(])", COMMA_AR + " ", out)  # list/pair comma
        return out
    if to == "western":
        out = text.translate(T_TO_WEST).replace(DEC_AR, ".").replace(THOU_AR, "").replace(COMMA_AR, ",").replace(MINUS, "-")
        return out
    if to == "persian":
        return text.translate(T_TO_PERS)
    raise ValueError(f"unknown target {to}")


def normalize(text):
    """Canonical form for comparing learner answers: Western digits, '.', '-', no spaces/tatweel/harakat."""
    t = re.sub(r"[ً-ْـ\s]", "", text)
    t = convert(t, "western")
    t = t.replace("–", "-").replace("—", "-")
    return t


def fmt_number(n, context="ar"):
    s = str(n).strip()
    if not re.fullmatch(r"[-−]?[0-9٠-٩۰-۹]+([.,٫][0-9٠-٩۰-۹]+)?", s):
        raise ValueError(f"not a number: {n}")
    s = convert(s, "western")
    if context == "en":
        return s.replace("-", MINUS)
    return convert(s, "hindi").replace("-", MINUS)


def esc(s):
    return html.escape(s, quote=False)


def mn(n, ctx):
    s = fmt_number(n, ctx)
    if s.startswith(MINUS):
        return f'<mrow><mo form="prefix">{MINUS}</mo><mn>{esc(s[1:])}</mn></mrow>'
    return f"<mn>{esc(s)}</mn>"


def mi(v, ctx):
    if ctx == "ar":
        v = LATIN_VARS.get(v, v)
        return f'<mi mathvariant="normal">{esc(v)}</mi>' if ARABIC_LETTER.search(v) else f"<mi>{esc(v)}</mi>"
    return f"<mi>{esc(v)}</mi>"


def atom(x, ctx):
    return mn(x, ctx) if re.fullmatch(r"[-−]?[0-9٠-٩۰-۹.,٫]+", x) else mi(x, ctx)


def wrap(inner, ctx, display=False):
    d = ' dir="rtl"' if ctx == "ar" else ""
    disp = ' display="block"' if display else ""
    return f'<math{d}{disp}>{inner}</math>'


def build(kind, args, ctx):
    need = {"number": 1, "negative": 1, "power": 2, "fraction": 2, "mixed": 3, "decimal": 1, "point": 3, "function": 2, "equation": 1}
    if kind not in need:
        raise ValueError(f"unknown kind {kind}")
    if len(args) != need[kind]:
        raise ValueError(f"{kind} needs {need[kind]} argument(s)")
    if kind in ("number", "decimal"):
        return wrap(mn(args[0], ctx), ctx)
    if kind == "negative":
        v = args[0].lstrip("-−")
        return wrap(mn("-" + v, ctx), ctx)
    if kind == "power":
        return wrap(f"<msup>{atom(args[0], ctx)}{atom(args[1], ctx)}</msup>", ctx)
    if kind == "fraction":
        return wrap(f"<mfrac>{atom(args[0], ctx)}{atom(args[1], ctx)}</mfrac>", ctx)
    if kind == "mixed":
        whole, frac = mn(args[0], ctx), f"<mfrac>{mn(args[1], ctx)}{mn(args[2], ctx)}</mfrac>"
        # Kuwaiti books print the whole part on the LEFT of the fraction. Inside an RTL math run the
        # first child is drawn on the right, so in Arabic context the fraction comes first.
        inner = f"{frac}{whole}" if ctx == "ar" else f"{whole}{frac}"
        return wrap(f"<mrow>{inner}</mrow>", ctx)
    if kind == "point":
        sep = COMMA_AR if ctx == "ar" else ","
        name = esc(args[0])
        return wrap(f'<mrow><mi mathvariant="normal">{name}</mi><mo>(</mo>{mn(args[1], ctx)}<mo separator="true">{sep}</mo>{mn(args[2], ctx)}<mo>)</mo></mrow>', ctx)
    if kind == "function":
        f = "د" if ctx == "ar" and args[0] in ("f", "د") else args[0]
        return wrap(f'<mrow><mi mathvariant="normal">{esc(f)}</mi><mo>(</mo>{mi(args[1], ctx)}<mo>)</mo></mrow>', ctx)
    if kind == "equation":
        toks = re.findall(r"\d+(?:[.,]\d+)?|[٠-٩]+(?:٫[٠-٩]+)?|[A-Za-zء-ي]+|[=+×÷<>≤≥()−-]", args[0])
        parts, prev_op = [], True
        for t in toks:
            if re.fullmatch(r"[-−]", t) and prev_op:
                parts.append(f'<mo form="prefix">{MINUS}</mo>'); continue
            if re.fullmatch(r"[=+×÷<>≤≥()−-]", t):
                parts.append(f"<mo>{esc(MINUS if t in '-−' else t)}</mo>"); prev_op = t != ")"; continue
            parts.append(atom(t, ctx)); prev_op = False
        return wrap("<mrow>" + "".join(parts) + "</mrow>", ctx)


# ---------- check ----------
def findings_for(path, text, ctx):
    F = []
    def f(sev, rule, line, msg): F.append(dict(severity=sev, rule=rule, file=path, line=line, message=msg))
    lines = text.splitlines()
    for m in re.finditer(r"<math\b([^>]*)>(.*?)</math>", text, re.S | re.I):
        ln = text[: m.start()].count("\n") + 1
        attrs, body = m.group(1), m.group(2)
        inner = re.sub(r"<[^>]+>", "", body)
        arabic = bool(ARABIC_LETTER.search(inner) or re.search(r"[٠-٩]", inner))
        if ctx == "ar":
            if arabic and 'dir="rtl"' not in attrs:
                f("error", "math-dir", ln, "Arabic math without dir=\"rtl\": Kuwaiti equations are RTL structures.")
            if re.search(r"<mn>[^<]*[0-9]", body):
                f("error", "western-digits", ln, "Western digits inside Arabic math; use Hindi digits ٠-٩.")
            if re.search(r"<mi>\s*[xyz]\s*</mi>", body):
                f("warning", "latin-variable", ln, "Latin variable in Arabic math; Kuwaiti books use س، ص، ع.")
            if re.search(r"<mo[^>]*>\s*-\s*</mo>", body):
                f("warning", "hyphen-minus", ln, "ASCII hyphen as minus; use − (U+2212).")
            if re.search(r"<mi[^>]*>\s*ق\s*</mi>\s*<mo[^>]*>\s*\(\s*</mo>\s*<mi[^>]*>\s*س", body):
                f("warning", "q-function", ln, "ق(س) used as a function; Kuwaiti books use د(س) (ق is for measure).")
            if re.search(r"<mi[^>]*>\s*d\s*</mi>\s*<mi[^>]*>\s*[xس]\s*</mi>|<mi>dx</mi>", body):
                f("warning", "dx-in-arabic", ln, "dx in an Arabic integral; write دس.")
        if re.search(r"[۰-۹]", inner):
            f("error", "persian-digits", ln, "Persian digits (U+06F0-06F9); Kuwait uses Hindi digits U+0660-0669.")
    stripped = re.sub(r"<math\b.*?</math>|<script.*?</script>|<style.*?</style>", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S | re.I)
    for n, line in enumerate(stripped.splitlines(), 1):
        plain = re.sub(r"<[^>]+>", " ", line)
        if re.search(r"[۰-۹]", plain):
            f("error", "persian-digits", n, "Persian digits; use Hindi digits ٠-٩.")
        if ctx == "ar" and ARABIC_LETTER.search(plain):
            if re.search(r"[٠-٩]\.[٠-٩]", plain):
                f("error", "decimal-point", n, "'.' between Hindi digits; the Arabic decimal separator is ٫ (U+066B).")
            if re.search(r"\([−-]?[٠-٩][٠-٩٫]*\s*,\s*[−-]?[٠-٩]", plain):
                f("warning", "pair-comma", n, "Latin comma in a coordinate pair; use the Arabic comma ، .")
            if re.search(r"[٠-٩]", plain) and re.search(r"(?<![A-Za-z])[0-9]", plain):
                f("warning", "mixed-digits", n, "Hindi and Western digits on one line in Arabic context.")
            if re.search(r"(?:^|[\s(=،])[-−]\s+[٠-٩]", plain):
                f("warning", "spaced-negative", n, "Space between the negative sign and the number; attach it.")
            if re.search(r"(?<![A-Za-z])[0-9]+(?:\.[0-9]+)?\s*[=+×÷]", plain) and not re.search(r"[٠-٩]", plain):
                f("info", "western-in-arabic", n, "Arabic line uses Western digits in a calculation; Kuwaiti Arabic context uses Hindi digits.")
    return F


def cmd_check(path, ctx, as_json):
    exts = (".html", ".htm", ".md", ".txt", ".xml", ".mml", ".svg")
    files = [path] if os.path.isfile(path) else [os.path.join(r, fn) for r, d, fs in os.walk(path) if "node_modules" not in r and ".git" not in r for fn in sorted(fs) if fn.endswith(exts)]
    if not files:
        print("no files to check", file=sys.stderr); return 2
    F = []
    for fp in files:
        F += findings_for(fp, open(fp, encoding="utf-8", errors="replace").read(), ctx)
    e = sum(x["severity"] == "error" for x in F); w = sum(x["severity"] == "warning" for x in F)
    if as_json:
        print(json.dumps({"context": ctx, "files": len(files), "errors": e, "warnings": w, "findings": F}, ensure_ascii=False, indent=2))
    else:
        for x in F:
            print(f"{x['severity'].upper():7} {x['file']}:{x['line']} [{x['rule']}] {x['message']}")
        print(f"\nKuwaiti notation ({ctx}): {len(files)} file(s), {e} error(s), {w} warning(s)")
    return 1 if e else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("convert"); c.add_argument("--to", required=True, choices=["hindi", "western", "persian"]); c.add_argument("text")
    nz = sub.add_parser("normalize"); nz.add_argument("text")
    fm = sub.add_parser("format"); fm.add_argument("number"); fm.add_argument("--context", default="ar", choices=["ar", "en"])
    ml = sub.add_parser("mathml"); ml.add_argument("kind"); ml.add_argument("args", nargs="*"); ml.add_argument("--context", default="ar", choices=["ar", "en"])
    ck = sub.add_parser("check"); ck.add_argument("path"); ck.add_argument("--context", default="ar", choices=["ar", "en"]); ck.add_argument("--json", action="store_true")
    a = ap.parse_args()
    try:
        if a.cmd == "convert":
            print(convert(a.text, a.to))
        elif a.cmd == "normalize":
            print(normalize(a.text))
        elif a.cmd == "format":
            print(fmt_number(a.number, a.context))
        elif a.cmd == "mathml":
            print(build(a.kind, a.args, a.context))
        elif a.cmd == "check":
            if not os.path.exists(a.path):
                print("not found", file=sys.stderr); sys.exit(2)
            sys.exit(cmd_check(a.path, a.context, a.json))
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr); sys.exit(1)


if __name__ == "__main__":
    main()
