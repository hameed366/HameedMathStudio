#!/usr/bin/env python3
"""Inspect a generated PDF: page count/size, font embedding, Arabic text extractability,
and render every page to PNG for visual inspection.

Uses poppler-utils (pdfinfo, pdffonts, pdftotext, pdftoppm). macOS: brew install poppler.
Usage: check_pdf.py file.pdf [--render] [--out pdf-pages] [--dpi 110] [--expect-pages N]
Exit: 0 ok, 1 problems, 2 tools missing / bad input.
"""
import argparse, os, re, shutil, subprocess, sys


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pdf"); ap.add_argument("--render", action="store_true"); ap.add_argument("--out", default="pdf-pages")
    ap.add_argument("--dpi", type=int, default=110); ap.add_argument("--expect-pages", type=int)
    a = ap.parse_args()
    missing = [t for t in ("pdfinfo", "pdffonts", "pdftotext", "pdftoppm") if not shutil.which(t)]
    if missing:
        print(f"missing tools: {', '.join(missing)} (install poppler: brew install poppler / apt install poppler-utils)", file=sys.stderr); sys.exit(2)
    if not os.path.isfile(a.pdf):
        print("no such file", file=sys.stderr); sys.exit(2)
    problems = []
    info = run(["pdfinfo", a.pdf]).stdout
    pages = int(re.search(r"Pages:\s+(\d+)", info).group(1))
    size = re.search(r"Page size:\s+(.+)", info).group(1).strip()
    print(f"pages: {pages}   size: {size}")
    if a.expect_pages and pages != a.expect_pages:
        problems.append(f"expected {a.expect_pages} pages, got {pages} (overflow or blank page?)")
    fonts = run(["pdffonts", a.pdf]).stdout.splitlines()[2:]
    for ln in fonts:
        cols = ln.split()
        if len(cols) >= 5:
            emb = cols[-5] if len(cols) >= 7 else "?"
            if emb == "no":
                problems.append(f"font not embedded: {cols[0]}")
    print(f"fonts: {len(fonts)} ({'all embedded' if not any('not embedded' in p for p in problems) else 'some NOT embedded'})")
    txt = run(["pdftotext", "-layout", a.pdf, "-"]).stdout
    ar = len(re.findall(r"[؀-ۿ]", txt))
    pres = len(re.findall(r"[ﭐ-﷿ﹰ-﻿]", txt))
    print(f"arabic letters extractable: {ar}; presentation-form glyphs: {pres}")
    if pres > ar * 0.5 and pres > 20:
        problems.append("Arabic extracted as presentation forms: text was likely shaped manually; search/copy will break")
    blank = [i + 1 for i, p in enumerate(txt.split("\f")[:pages]) if not p.strip()]
    if blank:
        problems.append(f"page(s) with no text: {blank} (blank page or text rasterised)")
    if a.render:
        os.makedirs(a.out, exist_ok=True)
        r = run(["pdftoppm", "-r", str(a.dpi), "-png", a.pdf, os.path.join(a.out, "page")])
        if r.returncode:
            problems.append("pdftoppm failed: " + r.stderr[:200])
        else:
            print(f"rendered {pages} page(s) to {a.out}/page-*.png  -> open and inspect EVERY page (RTL, clipping, answer alignment)")
    for p in problems:
        print("PROBLEM", p)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
