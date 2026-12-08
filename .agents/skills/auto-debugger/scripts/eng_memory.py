#!/usr/bin/env python3
"""Hameed Engineering Memory: lessons shared by every project, with a review gate.

The central memory lives in the engine repository:
  memory/entries.jsonl     approved entries (what skills and projects rely on)
  memory/proposals.jsonl   proposed entries waiting for review (status: proposed / rejected)

A project fix becomes a central rule or test only in two steps:
  1. propose  (or promote --bug-log ...)  -> a proposal, never used by checks
  2. approve ID --by NAME                  -> moved into entries.jsonl (records who and when)

Kinds: code-bug, design-bug, decision, kuwait-math, bilingual, device, preference, regression-test

Usage:
  eng_memory.py list [--kind K] [--tag T] [--all]
  eng_memory.py search WORDS...
  eng_memory.py show ID
  eng_memory.py propose --kind K --title T --rule R [--problem P] [--cause C] [--evidence E]
                        [--fingerprint REGEX] [--test T] [--tags a,b] [--source PROJECT@REF]
  eng_memory.py promote --bug-log PATH --id BUG-007 --source PROJECT@REF [--kind code-bug]
  eng_memory.py review                       # list pending proposals
  eng_memory.py approve ID --by NAME [--note N]
  eng_memory.py reject ID --by NAME --reason R
  eng_memory.py check [PATH] [--exclude REL] [--notation auto|kuwait|latin|bilingual]
                                             # approved fingerprints found in code -> exit 1 (skips fixtures/);
                                             # numeric-input lesson follows the project's math notation
  eng_memory.py validate                     # schema, unique ids, regexes, tests on bug entries
  eng_memory.py export-md [--out FILE]
Global: --memory DIR (default: $HM_MEMORY, else the engine's memory/ or the copy bundled in the skill)
"""
import argparse, datetime, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hm_notation  # noqa: E402  (copied next to this script by tools/build.py)

KINDS = ["code-bug", "design-bug", "decision", "kuwait-math", "bilingual", "device", "preference", "regression-test"]
KIND_AR = {"code-bug": "أخطاء برمجية", "design-bug": "أخطاء تصميم", "decision": "قرارات هندسية وتصميمية",
           "kuwait-math": "قواعد الرياضيات الكويتية", "bilingual": "مشكلات العربية/الإنجليزية",
           "device": "مشكلات iPhone/iPad/الحاسوب", "preference": "تفضيلات المستخدم المعتمدة",
           "regression-test": "اختبارات منع التراجع"}
REQUIRED = ["id", "kind", "title", "rule", "status", "date"]
SKIP_DIRS = {".git", "node_modules", "dist", "dist-single", "build", ".hameed", "__pycache__", "memory", "test-results", "fixtures"}
CODE_EXT = (".js", ".mjs", ".ts", ".tsx", ".jsx", ".html", ".css", ".py", ".vue", ".svelte")


def mem_dir(a):
    if a.memory:
        return a.memory
    if os.environ.get("HM_MEMORY"):
        return os.environ["HM_MEMORY"]
    here = os.path.dirname(os.path.abspath(__file__))
    for cand in (os.path.join(here, "..", "memory"),                       # engine shared/ or tools/
                 os.path.join(here, "..", "..", "..", "memory"),           # engine skills/<name>/scripts
                 os.path.join(here, "..", "references", "memory")):        # copy bundled in a skill
        if os.path.exists(os.path.join(cand, "entries.jsonl")):
            return os.path.normpath(cand)
    return os.path.join(os.getcwd(), "memory")


def load(path):
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


def save(path, rows):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False, sort_keys=False) + "\n")
    os.replace(tmp, path)


def paths(a):
    d = mem_dir(a)
    return os.path.join(d, "entries.jsonl"), os.path.join(d, "proposals.jsonl")


def next_id(rows, prefix):
    n = 0
    for r in rows:
        m = re.match(re.escape(prefix) + r"-(\d+)$", r.get("id", ""))
        if m:
            n = max(n, int(m.group(1)))
    return f"{prefix}-{n + 1:03d}"


def today():
    return datetime.date.today().isoformat()


def fmt(e, long=False):
    s = f"{e['id']}  [{e['kind']}] {e['title']}"
    if long:
        for k in ("problem", "cause", "rule", "evidence", "test", "fingerprint", "source", "tags", "status",
                  "approved_by", "approved_on", "rejected_reason"):
            if e.get(k):
                s += f"\n  {k}: {e[k]}"
    return s


def validate(rows, where):
    errs, seen = [], set()
    for e in rows:
        for k in REQUIRED:
            if not e.get(k):
                errs.append(f"{where}: {e.get('id', '?')} missing '{k}'")
        if e.get("id") in seen:
            errs.append(f"{where}: duplicate id {e['id']}")
        seen.add(e.get("id"))
        if e.get("kind") not in KINDS:
            errs.append(f"{where}: {e.get('id')} unknown kind {e.get('kind')!r}")
        if e.get("fingerprint"):
            try:
                re.compile(e["fingerprint"])
            except re.error as x:
                errs.append(f"{where}: {e['id']} bad fingerprint regex: {x}")
        if where == "entries" and e.get("status") != "approved":
            errs.append(f"entries: {e['id']} is in entries.jsonl but status is {e.get('status')!r}")
        if where == "entries" and e.get("kind") in ("code-bug", "design-bug") and not (e.get("test") or e.get("fingerprint")):
            errs.append(f"entries: {e['id']} is a bug without a test or fingerprint (cannot stop a repeat)")
    return errs


def entry_pattern(e, notation):
    """Fingerprint for this project. Notation-aware lessons (numeric inputs) use the Kuwaiti/Latin/bilingual rule."""
    if e.get("notation_rule") == "numeric-input" or hm_notation.is_legacy_numeric(e.get("fingerprint")):
        rx, why = hm_notation.rule_for(notation)
        return re.compile(rx), why
    return (re.compile(e["fingerprint"]), e["rule"]) if e.get("fingerprint") else (None, None)


def cmd_check(rows, root, exclude=(), notation=None):
    notation, src = hm_notation.project_notation(root, notation)
    print(f"math notation: {notation} ({src})")
    pats = [(e,) + entry_pattern(e, notation) for e in rows if e.get("fingerprint") or e.get("notation_rule")]
    pats = [p for p in pats if p[1] is not None]
    hits = 0
    for dp, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and os.path.relpath(os.path.join(dp, d), root) not in exclude]
        for fn in files:
            if not fn.endswith(CODE_EXT) or os.path.relpath(os.path.join(dp, fn), root) in exclude:
                continue
            p = os.path.join(dp, fn)
            try:
                text = open(p, encoding="utf-8", errors="ignore").read()
            except OSError:
                continue
            for e, rx, why in pats:
                m = rx.search(text)
                if m:
                    line = text.count("\n", 0, m.start()) + 1
                    print(f"KNOWN BUG {e['id']} ({e['title']}): {os.path.relpath(p, root)}:{line}\n  rule: {why}")
                    hits += 1
    print(f"{hits} known-bug match(es) from {len(pats)} approved fingerprint(s)")
    return 1 if hits else 0


def export_md(rows):
    out = ["# الذاكرة الهندسية لمحرك حميد / Hameed Engineering Memory", "",
           f"{len(rows)} approved entries. Generated by `eng_memory.py export-md`; edit memory/entries.jsonl, not this file.", ""]
    for k in KINDS:
        grp = [e for e in rows if e["kind"] == k]
        if not grp:
            continue
        out += [f"## {KIND_AR[k]} ({k})", ""]
        for e in grp:
            out.append(f"### {e['id']} — {e['title']}")
            for lab, key in (("المشكلة", "problem"), ("السبب", "cause"), ("القاعدة / الإصلاح", "rule"),
                             ("الاختبار", "test"), ("الدليل", "evidence"), ("المصدر", "source")):
                if e.get(key):
                    out.append(f"- **{lab}:** {e[key]}")
            if e.get("fingerprint"):
                out.append(f"- **بصمة الكود:** `{e['fingerprint']}`")
            out.append(f"- اعتمده: {e.get('approved_by', '?')} ({e.get('approved_on', e.get('date'))})")
            out.append("")
    return "\n".join(out) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--memory")
    sub = ap.add_subparsers(dest="cmd", required=True)
    ls = sub.add_parser("list"); ls.add_argument("--kind", choices=KINDS); ls.add_argument("--tag"); ls.add_argument("--all", action="store_true")
    se = sub.add_parser("search"); se.add_argument("words", nargs="+")
    sh = sub.add_parser("show"); sh.add_argument("id")
    pr = sub.add_parser("propose")
    pr.add_argument("--kind", required=True, choices=KINDS); pr.add_argument("--title", required=True); pr.add_argument("--rule", required=True)
    for k in ("problem", "cause", "evidence", "fingerprint", "test", "tags", "source"):
        pr.add_argument("--" + k)
    po = sub.add_parser("promote"); po.add_argument("--bug-log", required=True); po.add_argument("--id", required=True)
    po.add_argument("--source", required=True); po.add_argument("--kind", default="code-bug", choices=KINDS)
    sub.add_parser("review")
    apv = sub.add_parser("approve"); apv.add_argument("id"); apv.add_argument("--by", required=True); apv.add_argument("--note")
    rj = sub.add_parser("reject"); rj.add_argument("id"); rj.add_argument("--by", required=True); rj.add_argument("--reason", required=True)
    ck = sub.add_parser("check"); ck.add_argument("path", nargs="?", default="."); ck.add_argument("--exclude", action="append", default=[], help="relative path to skip (repeatable)"); ck.add_argument("--notation", choices=["auto", "kuwait", "latin", "bilingual"], default="auto")
    sub.add_parser("validate")
    ex = sub.add_parser("export-md"); ex.add_argument("--out")
    a = ap.parse_args()
    ep, pp = paths(a)
    entries, props = load(ep), load(pp)

    if a.cmd == "list":
        rows = entries + (props if a.all else [])
        for e in rows:
            if (not a.kind or e["kind"] == a.kind) and (not a.tag or a.tag in e.get("tags", [])):
                print(fmt(e) + ("" if e["status"] == "approved" else f"  ({e['status']})"))
        return 0
    if a.cmd == "search":
        words = [w.lower() for w in a.words]
        n = 0
        for e in entries:
            blob = json.dumps(e, ensure_ascii=False).lower()
            if all(w in blob for w in words):
                print(fmt(e, True)); n += 1
        print(f"{n} match(es)")
        return 0 if n else 1
    if a.cmd == "show":
        for e in entries + props:
            if e["id"] == a.id:
                print(fmt(e, True)); return 0
        print(f"no entry {a.id}"); return 1
    if a.cmd in ("propose", "promote"):
        if a.cmd == "propose":
            e = {k: getattr(a, k) for k in ("kind", "title", "rule", "problem", "cause", "evidence", "fingerprint", "test", "source") if getattr(a, k)}
            e["tags"] = [t for t in (a.tags or "").split(",") if t]
        else:
            bug = next((b for b in load(a.bug_log) if b.get("id") == a.id), None)
            if not bug:
                print(f"{a.id} not found in {a.bug_log}"); return 1
            e = dict(kind=a.kind, title=bug["title"], problem=bug.get("symptom"), cause=bug.get("root_cause"), rule=bug.get("fix"),
                     fingerprint=bug.get("fingerprint"), test=bug.get("test"), tags=bug.get("tags", []), source=a.source)
            e = {k: v for k, v in e.items() if v}
        if e.get("fingerprint"):
            re.compile(e["fingerprint"])
        dup = [x["id"] for x in entries + props if x["title"].strip().lower() == e["title"].strip().lower()]
        if dup:
            print(f"already recorded as {', '.join(dup)}; not added"); return 1
        e.update(id=next_id(props, "PROP"), status="proposed", date=today())
        save(pp, props + [e])
        print(f"proposed {e['id']}: {e['title']}\n  waiting for review: eng_memory.py approve {e['id']} --by NAME")
        return 0
    if a.cmd == "review":
        pend = [p for p in props if p["status"] == "proposed"]
        for p in pend:
            print(fmt(p, True)); print()
        print(f"{len(pend)} proposal(s) waiting for review")
        return 0
    if a.cmd in ("approve", "reject"):
        p = next((x for x in props if x["id"] == a.id and x["status"] == "proposed"), None)
        if not p:
            print(f"no pending proposal {a.id}"); return 1
        if a.cmd == "reject":
            p.update(status="rejected", rejected_reason=a.reason, reviewed_by=a.by, reviewed_on=today())
            save(pp, props); print(f"rejected {a.id}"); return 0
        e = {k: v for k, v in p.items() if k not in ("id", "status")}
        e.update(id=next_id(entries, "EM"), status="approved", approved_by=a.by, approved_on=today(), proposal=p["id"])
        if a.note:
            e["review_note"] = a.note
        errs = validate([e], "entries")
        if errs:
            print("\n".join(errs)); return 1
        save(ep, entries + [e])
        save(pp, [x for x in props if x["id"] != a.id])
        print(f"approved {a.id} -> {e['id']}: {e['title']} (by {a.by})")
        return 0
    if a.cmd == "check":
        return cmd_check(entries, a.path, tuple(os.path.normpath(x) for x in a.exclude), a.notation)
    if a.cmd == "validate":
        errs = validate(entries, "entries") + validate(props, "proposals")
        print("\n".join(errs) if errs else f"OK: {len(entries)} approved, {len(props)} proposal(s), {mem_dir(a)}")
        return 1 if errs else 0
    if a.cmd == "export-md":
        md = export_md(entries)
        if a.out:
            with open(a.out, "w", encoding="utf-8") as f:
                f.write(md)
            print(f"wrote {a.out} ({len(entries)} entries)")
        else:
            sys.stdout.write(md)
        return 0


if __name__ == "__main__":
    sys.exit(main())
