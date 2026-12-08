#!/usr/bin/env python3
"""Project bug log: record defects, root causes and fixes; detect known bugs returning.

The log is a JSON-Lines file (default: ./.hameed/bug-log.jsonl) committed with the project.
Each entry may carry a 'fingerprint' regex; `check` scans the code for fingerprints so a
fixed bug that reappears is caught before delivery.

Usage:
  bug_log.py add --title T --symptom S --root-cause R --fix F [--fingerprint REGEX] [--files a,b] [--test T] [--tags rtl,math]
  bug_log.py list [--tag rtl]
  bug_log.py search WORDS
  bug_log.py check [PATH] [--notation auto|kuwait|latin|bilingual]   # exit 1 if any fingerprint matches;
                                       # the numeric-input lesson follows .hameed/project.json math_notation
  bug_log.py export-md [--out BUGLOG.md]
  bug_log.py seed                      # add the engine's known cross-project pitfalls
Global: --log PATH
"""
import argparse, datetime, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hm_notation  # noqa: E402

SEED = [
    dict(title="Math reversed inside Arabic text", symptom="'3 - 5 = -2' shows as '2- = 5 - 3' in RTL", root_cause="Equation placed in RTL run without isolation; someone 'fixed' it by reversing the string", fix="Wrap in <span class=\"hm-math\" dir=\"ltr\"> or MathML; delete reversal code", fingerprint=r"split\(\s*['\"]{2}\s*\)\s*\.reverse\(\)\.join", tags=["rtl", "math"], test="check_math.py + Playwright bidi test"),
    dict(title="Gold used for small text", symptom="Labels unreadable on ivory/white", root_cause="Accent colour gold #C6A15B used as text (2.2:1 on ivory)", fix="Use --hm-text-accent (gold-600 #8A6A2B) for text; keep gold-500 for fills/rules", fingerprint=r"color\s*:\s*(#C6A15B|var\(--hm-accent\))", tags=["brand", "a11y"], test="contrast.py tokens"),
    dict(title="Negative numbers lose their minus in RTL inputs", symptom="'-4' typed in a Latin-math answer box displays as '4-'", root_cause="numeric <input> inherits dir=rtl in a page whose math is Latin", fix="Follow .hameed/project.json math_notation: latin -> dir=\"ltr\" + text-align:end; kuwait -> keep RTL, sign on the right (٤−), never force dir=\"ltr\"; bilingual -> no fixed dir (inherit the page direction)", fingerprint=None, notation_rule="numeric-input", tags=["rtl", "forms", "kuwait"], test="check_rtl.py --notation, eng_memory.py check"),
    dict(title="Service worker serves stale app after release", symptom="Users keep the old version after deploy", root_cause="Cache name never versioned, no skipWaiting/update prompt", fix="Version the cache name per release and prompt to reload on 'controllerchange'", fingerprint=r"caches\.open\(\s*['\"][a-z-]+['\"]\s*\)", tags=["pwa"], test="pwa offline/update test"),
    dict(title="Content hidden under the iPhone notch/home bar", symptom="Bottom toolbar overlaps the home indicator", root_cause="Missing viewport-fit=cover and env(safe-area-inset-*) padding", fix="Add viewport-fit=cover and .hm-safe padding", fingerprint=r"name=\"viewport\"(?![^>]*viewport-fit)", tags=["ios", "responsive"], test="devices.spec iPhone project"),
    dict(title="Arabic diacritics break text matching", symptom="Test or search cannot find the button 'تحقّق' when looking for 'تحقق'", root_cause="Label contains shadda/harakat (U+064B-U+0652); exact string or regex match fails", fix="Strip harakat before comparing, or allow [\\u064B-\\u0652]* between letters in selectors", fingerprint=None, tags=["arabic", "tests"], test="hm-functional spec on demo page"),
    dict(title="File truncated before it is read", symptom="Edited file ends up empty; a test that expects 'some items removed' passes because ALL items vanished", root_cause="open(p, 'w') is evaluated before open(p).read(), and mode 'w' truncates immediately", fingerprint=r"open\(\s*(\w+)\s*,\s*['\"]w['\"]\s*\)\.write\(\s*open\(\s*\1\b", fix="Read into a variable inside a with-block first, then open for writing; assert the new content is non-empty", tags=["python", "tests"], test="run_tests.py: features fixture edit check"),
    dict(title="Toolbar buttons shrink and overlap on narrow screens", symptom="On a phone/iPad/Split View the header or ribbon buttons are 15-30px wide and overlap; nothing tells the user more tools exist", root_cause="Global '*{min-width:0}' lets every flex child shrink, and the toolbar has no overflow strategy", fix="Adaptive toolbar: items keep 44x44 on touch (flex:none), trailing items move (same DOM nodes) into a «المزيد» popover; see responsive-design/references/adaptive-toolbar.md", tags=["responsive", "touch", "toolbar"], test="HameedMathStudio tests/toolbar_playwright.py"),
    dict(title="New UI id collides with an existing id", symptom="Adding a «More» button with id=qMore silently removed the question bank's own #qMore button", root_cause="document.querySelector('#id').remove() hit the older element with the same id; ids were not checked for uniqueness", fix="Prefix new ids (e.g. hm…), grep the codebase before adding an id, and let the page audit flag duplicate ids", tags=["dom", "regression"], test="hm-page-audit duplicateIds + Studio toolbar test '#qMore untouched'"),
    dict(title="Overflow menu measured before its own button exists", symptom="After moving items into «More», the bar still overflows by the width of the More button", root_cause="Items were moved while the More button was not yet in the bar, so its width was not part of the measurement", fix="Insert the More button first (placeholder), then move items until it fits, then fill in its label", tags=["responsive", "toolbar"], test="Studio toolbar test 'header and toolbar fit'"),
    dict(title="Popover anchor measured after the popover closed", symptom="A gallery opened from inside an overflow menu appears in the top corner", root_cause="openGallery() closed all popovers (hiding its own anchor) before calling getBoundingClientRect()", fix="Measure the anchor first, then close other popovers", tags=["popover", "toolbar"], test="Studio toolbar test (gallery from «المزيد»)"),
]


def log_path(a):
    return a.log or os.path.join(os.getcwd(), ".hameed", "bug-log.jsonl")


def load(p):
    if not os.path.exists(p):
        return []
    with open(p, encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


def save_entry(p, e):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
    entries = load(p)
    e.setdefault("id", f"BUG-{len(entries) + 1:03d}")
    e.setdefault("date", datetime.date.today().isoformat())
    if e.get("fingerprint"):
        re.compile(e["fingerprint"])  # fail early on a bad regex
    with open(p, "a", encoding="utf-8") as f:
        f.write(json.dumps(e, ensure_ascii=False) + "\n")
    return e


def cmd_check(p, root, notation=None):
    notation, src = hm_notation.project_notation(root, notation)
    print(f"math notation: {notation} ({src})")
    entries = []
    for e in load(p):
        if e.get("notation_rule") == "numeric-input" or hm_notation.is_legacy_numeric(e.get("fingerprint")):
            rx, why = hm_notation.rule_for(notation)
            entries.append(dict(e, fingerprint=rx, fix=why))
        elif e.get("fingerprint"):
            entries.append(e)
    found = 0
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "dist", "build", ".hameed", ".claude", ".agents", "skills")]
        for fn in files:
            if not fn.endswith((".html", ".htm", ".css", ".js", ".ts", ".jsx", ".tsx", ".vue", ".svelte", ".py")):
                continue
            fp = os.path.join(dirpath, fn)
            text = open(fp, encoding="utf-8", errors="replace").read()
            for e in entries:
                for m in re.finditer(e["fingerprint"], text):
                    found += 1
                    print(f"{fp}:{text[:m.start()].count(chr(10)) + 1} matches known bug {e['id']} '{e['title']}'. Fix: {e['fix']}")
    print(f"\nKnown-bug check: {len(entries)} fingerprint(s), {found} match(es)")
    return 1 if found else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--log")
    sub = ap.add_subparsers(dest="cmd", required=True)
    ad = sub.add_parser("add")
    for k in ("title", "symptom", "root-cause", "fix"):
        ad.add_argument(f"--{k}", required=True)
    ad.add_argument("--fingerprint"); ad.add_argument("--files", default=""); ad.add_argument("--test", default=""); ad.add_argument("--tags", default="")
    ls = sub.add_parser("list"); ls.add_argument("--tag")
    se = sub.add_parser("search"); se.add_argument("words", nargs="+")
    ch = sub.add_parser("check"); ch.add_argument("path", nargs="?", default="."); ch.add_argument("--notation", choices=["auto", "kuwait", "latin", "bilingual"], default="auto")
    ex = sub.add_parser("export-md"); ex.add_argument("--out", default="BUGLOG.md")
    sub.add_parser("seed")
    a = ap.parse_args()
    p = log_path(a)
    if a.cmd == "add":
        if a.fingerprint:
            try:
                re.compile(a.fingerprint)
            except re.error as err:
                print(f"error: invalid --fingerprint regex: {err}", file=sys.stderr); sys.exit(2)
        e = save_entry(p, dict(title=a.title, symptom=a.symptom, root_cause=a.root_cause, fix=a.fix, fingerprint=a.fingerprint,
                               files=[x for x in a.files.split(",") if x], test=a.test, tags=[x for x in a.tags.split(",") if x]))
        print(f"added {e['id']} to {p}")
    elif a.cmd == "seed":
        have = {e["title"] for e in load(p)}
        n = 0
        for e in SEED:
            if e["title"] not in have:
                save_entry(p, dict(e)); n += 1
        print(f"seeded {n} known pitfall(s) into {p}")
    elif a.cmd in ("list", "search"):
        words = [w.lower() for w in getattr(a, "words", [])]
        for e in load(p):
            if a.cmd == "list" and a.tag and a.tag not in e.get("tags", []):
                continue
            blob = json.dumps(e, ensure_ascii=False).lower()
            if words and not all(w in blob for w in words):
                continue
            print(f"{e['id']} [{','.join(e.get('tags', []))}] {e['title']}\n   cause: {e['root_cause']}\n   fix:   {e['fix']}")
    elif a.cmd == "check":
        sys.exit(cmd_check(p, a.path, a.notation))
    elif a.cmd == "export-md":
        lines = ["# Bug log", "", "| ID | Date | Title | Root cause | Fix | Regression test |", "|---|---|---|---|---|---|"]
        for e in load(p):
            lines.append(f"| {e['id']} | {e['date']} | {e['title']} | {e['root_cause']} | {e['fix']} | {e.get('test', '')} |")
        open(a.out, "w", encoding="utf-8").write("\n".join(lines) + "\n")
        print(f"wrote {a.out}")


if __name__ == "__main__":
    main()
