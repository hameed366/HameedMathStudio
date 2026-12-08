"""Which math notation a project uses, so checks can tell Kuwaiti Arabic from Latin cases (stdlib only).

Declared in <project>/.hameed/project.json:  {"math_notation": "kuwait" | "latin" | "bilingual"}
  kuwait     Arabic curriculum math (kuwait-math-notation): numeric inputs stay RTL, so "-3" shows "٣−" with the
             sign on the right. Forcing dir="ltr" on a numeric input breaks the convention.
  latin      Latin math (English, or Arabic UI with Latin math): numeric inputs need dir="ltr" so "-3" keeps its
             sign on the left.
  bilingual  Arabic + English UI: numeric inputs must NOT fix a direction; they inherit the page direction, which
             follows the language (RTL in Arabic = Kuwaiti, LTR in English = Latin).
An input that can never be negative (count, marks, length) may carry data-hm-unsigned: every rule skips it.
Missing file -> "unknown": checks fall back to the Latin rule and say how to declare the notation.
"""
import json, os, re

NOTATIONS = ("kuwait", "latin", "bilingual")

# Numeric <input> rules per notation (attribute order does not matter).
_NUM = r'(?=[^>]*\s(?:inputmode="(?:decimal|numeric)"|type="(?:number|tel)"))'
# Inputs that can never hold a negative number (counts, marks, lengths) opt out with data-hm-unsigned: without a
# sign, the direction does not change how the value reads, so a fixed dir there is not a notation bug.
UNSIGNED_ATTR = "data-hm-unsigned"
_NUM += r'(?![^>]*\s' + UNSIGNED_ATTR + r'[\s=>])'
NUMERIC_INPUT_RULES = {
    "latin": (r'<input' + _NUM + r'(?![^>]*\sdir="ltr")[^>]*>',
              'numeric input without dir="ltr": in Latin math the minus sign and decimals display reversed'),
    "kuwait": (r'<input' + _NUM + r'(?=[^>]*\sdir="ltr")[^>]*>',
               'numeric input forced to dir="ltr": Kuwaiti notation keeps the sign on the right (٣−); remove dir="ltr"'),
    "bilingual": (r'<input' + _NUM + r'(?=[^>]*\sdir="(?:ltr|rtl)")[^>]*>',
                  'numeric input with a fixed dir: in a bilingual app it must inherit the page direction '
                  '(Kuwaiti RTL in Arabic, LTR in English); remove the dir attribute'),
}


def find_project_root(path):
    p = os.path.abspath(path if os.path.isdir(path) else os.path.dirname(path))
    while True:
        if os.path.isfile(os.path.join(p, ".hameed", "project.json")):
            return p
        parent = os.path.dirname(p)
        if parent == p:
            return None
        p = parent


def project_notation(path, override=None):
    """Return (notation, source). override wins; then .hameed/project.json; else ("unknown", hint)."""
    if override and override != "auto":
        return override, "command line"
    root = find_project_root(path)
    if root:
        try:
            n = json.load(open(os.path.join(root, ".hameed", "project.json"), encoding="utf-8")).get("math_notation")
        except (OSError, ValueError):
            n = None
        if n in NOTATIONS:
            return n, os.path.join(root, ".hameed", "project.json")
    return "unknown", 'not declared: add .hameed/project.json {"math_notation": "kuwait" | "latin" | "bilingual"}'


def rule_for(notation):
    """Fingerprint + message for numeric inputs under a notation ('unknown' uses the Latin rule)."""
    return NUMERIC_INPUT_RULES.get(notation, NUMERIC_INPUT_RULES["latin"])


def numeric_input_ok(attrs, notation, effective_lang=None):
    """For HTML parsers: True when a numeric <input> with these attributes follows the notation.
    effective_lang ('ar'/'en') refines 'bilingual' and 'unknown' pages whose language is known statically."""
    if UNSIGNED_ATTR in attrs:
        return True
    d = (attrs.get("dir") or "").lower()
    if notation == "bilingual":
        if effective_lang and effective_lang.startswith("en"):
            return d in ("", "ltr")
        if effective_lang and effective_lang.startswith("ar"):
            return d in ("", "rtl")
        return d == ""
    if notation == "kuwait":
        return d != "ltr"
    return d == "ltr"



# The fingerprint that v2.0-v2.3.0 stored for the numeric-input lesson (bug logs seeded from those versions keep it).
LEGACY_NUMERIC_FINGERPRINT = r"<input(?![^>]*dir=\"ltr\")[^>]*inputmode=\"(decimal|numeric)\""


def is_legacy_numeric(fingerprint):
    """True for the old Latin-only numeric-input fingerprint, written with or without backslash-escaped quotes."""
    norm = lambda x: (x or "").replace('\\"', '"')
    return bool(fingerprint) and norm(fingerprint) == norm(LEGACY_NUMERIC_FINGERPRINT)
