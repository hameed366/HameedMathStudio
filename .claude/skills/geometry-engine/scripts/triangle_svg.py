#!/usr/bin/env python3
"""Build mathematically exact triangle figures as SVG, with verification (stdlib only).

Coordinates come from the constraints, never from eyeballing. After drawing, the script
re-measures the SVG geometry and fails if any side or angle deviates from the request.

Usage:
  triangle_svg.py sss 3 4 5 [--labels A,B,C] [--show-lengths] [--out tri.svg]
  triangle_svg.py sas 5 60 7        # side b, included angle A (deg), side c
  triangle_svg.py asa 50 6 70       # angle A, side c (=AB), angle B
  triangle_svg.py verify tri.svg    # re-measure an SVG produced by this tool
Labels are placed outside the triangle along the angle bisector so they never sit on a line.
Right angles get a square mark; other angles get an arc. Exit 1 on invalid/failed geometry.
"""
import argparse, json, math, re, sys

TOL = 1e-6


def from_sss(a, b, c):
    if min(a, b, c) <= 0 or a + b <= c + TOL or a + c <= b + TOL or b + c <= a + TOL:
        raise ValueError(f"no triangle with sides {a}, {b}, {c} (triangle inequality)")
    # A at origin, B on +x axis (AB = c), C above
    cx = (b * b + c * c - a * a) / (2 * c)
    cy = math.sqrt(max(0.0, b * b - cx * cx))
    return (0.0, 0.0), (c, 0.0), (cx, cy)


def from_sas(b, A, c):
    if not 0 < A < 180:
        raise ValueError("angle must be between 0 and 180")
    a = math.sqrt(b * b + c * c - 2 * b * c * math.cos(math.radians(A)))
    return from_sss(a, b, c)


def from_asa(A, c, B):
    if A + B >= 180:
        raise ValueError("angles A + B must be < 180")
    C = 180 - A - B
    a = c * math.sin(math.radians(A)) / math.sin(math.radians(C))
    b = c * math.sin(math.radians(B)) / math.sin(math.radians(C))
    return from_sss(a, b, c)


def dist(p, q):
    return math.hypot(p[0] - q[0], p[1] - q[1])


def angle_at(p, q, r):
    v1 = (q[0] - p[0], q[1] - p[1]); v2 = (r[0] - p[0], r[1] - p[1])
    cosv = (v1[0] * v2[0] + v1[1] * v2[1]) / (math.hypot(*v1) * math.hypot(*v2))
    return math.degrees(math.acos(max(-1, min(1, cosv))))


def measure(P):
    A, B, C = P
    return dict(a=dist(B, C), b=dist(A, C), c=dist(A, B), A=angle_at(A, B, C), B=angle_at(B, A, C), C=angle_at(C, A, B))


def fmt(x):
    return f"{x:.2f}".rstrip("0").rstrip(".")


def to_svg(P, labels, show_lengths, size=360, pad=48):
    xs = [p[0] for p in P]; ys = [p[1] for p in P]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    k = (size - 2 * pad) / max(w, h)
    # SVG y grows downward: flip
    S = [((x - min(xs)) * k + pad, (max(ys) - y) * k + pad) for x, y in P]
    W, H = w * k + 2 * pad, h * k + 2 * pad
    m = measure(P)
    cen = (sum(p[0] for p in S) / 3, sum(p[1] for p in S) / 3)
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(W)} {fmt(H)}" width="{fmt(W)}" height="{fmt(H)}" role="img" aria-label="triangle {"".join(labels)}" data-hm-geometry=\'{json.dumps({"points": P, "measure": m})}\'>',
             '<style>.edge{fill:none;stroke:#20242B;stroke-width:2;stroke-linejoin:round}.mark{fill:none;stroke:#286B66;stroke-width:1.5}.lbl{font:600 18px "STIX Two Math","Cambria Math",serif;fill:#20242B}.len{font:15px "STIX Two Math",serif;fill:#4E5562}</style>',
             f'<polygon class="edge" points="{" ".join(f"{fmt(x)},{fmt(y)}" for x, y in S)}"/>']
    names = ["A", "B", "C"]
    for i, p in enumerate(S):
        q, r = S[(i + 1) % 3], S[(i + 2) % 3]
        u1 = ((q[0] - p[0]) / dist(p, q), (q[1] - p[1]) / dist(p, q))
        u2 = ((r[0] - p[0]) / dist(p, r), (r[1] - p[1]) / dist(p, r))
        ang = m[names[i]]
        if abs(ang - 90) < 1e-6:
            s = 14
            a1 = (p[0] + u1[0] * s, p[1] + u1[1] * s); a2 = (p[0] + u2[0] * s, p[1] + u2[1] * s)
            c = (a1[0] + u2[0] * s, a1[1] + u2[1] * s)
            parts.append(f'<path class="mark" d="M{fmt(a1[0])},{fmt(a1[1])} L{fmt(c[0])},{fmt(c[1])} L{fmt(a2[0])},{fmt(a2[1])}"/>')
        else:
            rr = 22
            s1 = (p[0] + u1[0] * rr, p[1] + u1[1] * rr); s2 = (p[0] + u2[0] * rr, p[1] + u2[1] * rr)
            cross = u1[0] * u2[1] - u1[1] * u2[0]
            parts.append(f'<path class="mark" d="M{fmt(s1[0])},{fmt(s1[1])} A{rr},{rr} 0 0 {1 if cross > 0 else 0} {fmt(s2[0])},{fmt(s2[1])}"/>')
        # label outside along the external bisector direction (away from centroid)
        vx, vy = p[0] - cen[0], p[1] - cen[1]; n = math.hypot(vx, vy)
        lx, ly = p[0] + vx / n * 20, p[1] + vy / n * 20 + 6
        parts.append(f'<text class="lbl" x="{fmt(lx)}" y="{fmt(ly)}" text-anchor="middle" direction="ltr">{labels[i]}</text>')
    if show_lengths:
        for (i, j, side) in ((1, 2, "a"), (0, 2, "b"), (0, 1, "c")):
            mx, my = (S[i][0] + S[j][0]) / 2, (S[i][1] + S[j][1]) / 2
            ex, ey = S[j][0] - S[i][0], S[j][1] - S[i][1]; el = math.hypot(ex, ey)
            nx, ny = -ey / el, ex / el                      # unit normal to the edge
            if nx * (mx - cen[0]) + ny * (my - cen[1]) < 0:  # point it away from the triangle
                nx, ny = -nx, -ny
            txt = fmt(m[side]); half_w = len(txt) * 4.3; half_h = 6
            d = 8 + abs(nx) * half_w + abs(ny) * half_h      # clear the stroke by the label's half-extent
            parts.append(f'<text class="len" x="{fmt(mx + nx * d)}" y="{fmt(my + ny * d + 5)}" text-anchor="middle" direction="ltr">{txt}</text>')
    parts.append("</svg>")
    return "\n".join(parts)


def verify(svg_text, expect=None):
    mm = re.search(r"data-hm-geometry='([^']+)'", svg_text)
    if not mm:
        raise ValueError("SVG has no data-hm-geometry metadata (not produced by triangle_svg.py)")
    meta = json.loads(mm.group(1))
    m = measure([tuple(p) for p in meta["points"]])
    errs = []
    if abs(m["A"] + m["B"] + m["C"] - 180) > 1e-6:
        errs.append("angle sum != 180")
    for k, v in (expect or {}).items():
        if abs(m[k] - v) > 1e-6 * max(1, abs(v)):
            errs.append(f"{k}: expected {v}, got {m[k]:.6f}")
    # drawn polygon must be a uniform scale of the points (same angles)
    pts = re.search(r'<polygon class="edge" points="([^"]+)"', svg_text).group(1).split()
    S = [tuple(map(float, p.split(","))) for p in pts]
    S = [(x, -y) for x, y in S]  # undo the flip; orientation-only change
    ms = measure(S)
    for k in "ABC":
        if abs(ms[k] - m[k]) > 0.05:
            errs.append(f"drawn angle {k} {ms[k]:.2f} differs from model {m[k]:.2f}")
    return m, errs


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["sss", "sas", "asa", "verify"])
    ap.add_argument("values", nargs="+")
    ap.add_argument("--labels", default="A,B,C")
    ap.add_argument("--show-lengths", action="store_true")
    ap.add_argument("--out")
    a = ap.parse_args()
    try:
        if a.mode == "verify":
            m, errs = verify(open(a.values[0], encoding="utf-8").read())
            print(json.dumps({k: round(v, 4) for k, v in m.items()}), "OK" if not errs else "FAIL: " + "; ".join(errs))
            sys.exit(1 if errs else 0)
        v = [float(x) for x in a.values]
        if len(v) != 3:
            raise ValueError("need exactly 3 values")
        P = {"sss": from_sss, "sas": from_sas, "asa": from_asa}[a.mode](*v)
        expect = {"sss": dict(a=v[0], b=v[1], c=v[2]), "sas": dict(b=v[0], A=v[1], c=v[2]), "asa": dict(A=v[0], c=v[1], B=v[2])}[a.mode]
        labels = a.labels.split(",")
        svg = to_svg(P, labels, a.show_lengths)
        m, errs = verify(svg, expect)
        if errs:
            print("FAIL: " + "; ".join(errs), file=sys.stderr); sys.exit(1)
        if a.out:
            open(a.out, "w", encoding="utf-8").write(svg)
            print(f"wrote {a.out}: " + ", ".join(f"{k}={fmt(x)}" for k, x in m.items()) + " (verified)")
        else:
            print(svg)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr); sys.exit(1)


if __name__ == "__main__":
    main()
