#!/usr/bin/env python3
"""Detect the 'generic AI interface' look in HTML/CSS/JSX (stdlib only).

Scores a project 0-100 (higher = more generic) from weighted signals:
default indigo/violet gradients, gradient overuse, glassmorphism, emoji-as-icons,
default font stacks, uniform card grids, centred-hero boilerplate, buzzword copy,
identical rounded-shadow utility chains. It cannot judge taste: use it to catch
defaults, then do a real visual critique (visual-critic skill).

Usage:
  python3 anti_generic_lint.py PATH [--json] [--max-score 35]
Exit: 0 if score <= max-score, 1 otherwise, 2 usage.
"""
import argparse, collections, json, os, re, sys

EXTS = (".html", ".htm", ".css", ".scss", ".jsx", ".tsx", ".vue", ".svelte")
SIGNALS = [
    # id, weight per hit, cap, regex, explanation
    ("ai-gradient", 8, 24, re.compile(r"(#6366f1|#8b5cf6|#a855f7|#7c3aed|#4f46e5|#ec4899|from-(indigo|violet|purple)-\d00|to-(pink|purple|fuchsia)-\d00)", re.I), "Default indigo/violet/pink palette (the stock AI-demo look)."),
    ("gradient-overuse", 2, 14, re.compile(r"(linear|radial|conic)-gradient\(|bg-gradient-to-", re.I), "Gradients used decoratively; use them only with a reason."),
    ("glassmorphism", 4, 12, re.compile(r"backdrop-filter\s*:\s*blur|backdrop-blur", re.I), "Frosted-glass panels: a common template cliché; hurts contrast."),
    ("emoji-icons", 3, 15, re.compile(r"<(h[1-6]|button|li|span)[^>]*>\s*[\U0001F300-\U0001FAFF✨⚡✅]"), "Emoji used as icons in headings/buttons."),
    ("default-font", 4, 8, re.compile(r"font-family\s*:\s*['\"]?(Inter|Poppins|Roboto)\b|fontFamily.*(Inter|Poppins)", re.I), "Default template font (Inter/Poppins/Roboto) with no product reason."),
    ("buzzword-copy", 3, 15, re.compile(r"\b(unlock the power|seamless(ly)?|revolutioni[sz]e|supercharge|next[- ]level|elevate your|cutting[- ]edge|game[- ]changer|effortless(ly)?)\b", re.I), "Marketing filler copy; write specific, product-true text."),
    ("hero-boilerplate", 5, 10, re.compile(r"(get started|learn more)\s*</(a|button)>", re.I), "Boilerplate hero CTAs ('Get started' / 'Learn more')."),
    ("pill-badge", 2, 6, re.compile(r"rounded-full[^\"']*\b(px-3|px-4)\b[^\"']*\btext-xs\b", re.I), "Stock 'New ✨' pill badge above the hero."),
]
CARD_CLASS = re.compile(r"class(Name)?=\"([^\"]*\b(card|feature|tile)\b[^\"]*)\"", re.I)
UTILITY_CHAIN = re.compile(r"rounded-(xl|2xl|3xl)\s+shadow-(md|lg|xl|2xl)")


def files_in(path):
    if os.path.isfile(path):
        return [path]
    out = []
    for root, dirs, fs in os.walk(path):
        dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "dist", "build", ".next")]
        out += [os.path.join(root, f) for f in sorted(fs) if f.endswith(EXTS)]
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--max-score", type=int, default=35)
    a = ap.parse_args()
    if not os.path.exists(a.path):
        print(f"not found: {a.path}", file=sys.stderr); sys.exit(2)
    fs = files_in(a.path)
    hits = collections.defaultdict(list)
    card_classes = collections.Counter()
    chains = 0
    for fp in fs:
        text = open(fp, encoding="utf-8", errors="replace").read()
        for sid, w, cap, rx, why in SIGNALS:
            for m in rx.finditer(text):
                hits[sid].append(f"{fp}:{text[:m.start()].count(chr(10)) + 1}")
        for m in CARD_CLASS.finditer(text):
            card_classes[m.group(2).strip()] += 1
        chains += len(UTILITY_CHAIN.findall(text))
    score, report = 0, []
    for sid, w, cap, rx, why in SIGNALS:
        if hits[sid]:
            pts = min(cap, w * len(hits[sid]))
            score += pts
            report.append(dict(signal=sid, points=pts, count=len(hits[sid]), why=why, where=hits[sid][:5]))
    uniform = [c for c, n in card_classes.items() if n >= 6]
    if uniform:
        pts = min(15, 5 * len(uniform))
        score += pts
        report.append(dict(signal="uniform-card-grid", points=pts, count=sum(card_classes[c] for c in uniform), why="Six or more identical cards: vary hierarchy, use lists, tables or a featured item.", where=uniform[:3]))
    if chains >= 5:
        pts = min(10, chains)
        score += pts
        report.append(dict(signal="rounded-shadow-chain", points=pts, count=chains, why="Same 'rounded-2xl shadow-lg' on everything flattens hierarchy.", where=[]))
    score = min(100, score)
    verdict = "distinct" if score <= 15 else "watch" if score <= a.max_score else "generic"
    if a.json:
        print(json.dumps({"files": len(fs), "score": score, "verdict": verdict, "signals": report}, ensure_ascii=False, indent=2))
    else:
        for r in sorted(report, key=lambda r: -r["points"]):
            print(f"+{r['points']:>2}  {r['signal']:<22} x{r['count']:<3} {r['why']}")
            for wh in r["where"][:3]:
                print(f"       {wh}")
        print(f"\nGeneric-look score: {score}/100 ({verdict}); threshold {a.max_score}; {len(fs)} file(s)")
    sys.exit(0 if score <= a.max_score else 1)


if __name__ == "__main__":
    main()
