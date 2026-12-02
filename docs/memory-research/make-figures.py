"""Draws the figures for docs/MEMORY_RESEARCH.md as SVG files in this folder.

    python3 docs/memory-research/make-figures.py path/to/opensource_dataset_forgetting_curve.tsv

The MaiMemo figures are computed from that file (CC BY-NC 4.0,
https://doi.org/10.7910/DVN/VAGUL0). The other figures use the numbers in
docs/CALIBRATION.md and docs/dhp-validation/results-user.md, written in below.
Pure standard library.
"""

import csv
import math
import os
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
INK, MUTED, GRID = "#1f2430", "#6b7280", "#e5e7eb"
RED, TEAL, GOLD, BLUE, GREEN, PURPLE = "#d1495b", "#00798c", "#edae49", "#30638e", "#3b8f5a", "#8d6a9f"
FONT = 'font-family="Helvetica, Arial, sans-serif"'


def svg(name, w, h, body):
    with open(os.path.join(HERE, name), "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" {FONT} font-size="13">\n')
        f.write(f'<rect width="{w}" height="{h}" fill="#ffffff"/>\n')
        f.write("\n".join(body))
        f.write("\n</svg>\n")
    print("wrote", name)


def text(x, y, s, size=13, anchor="start", fill=INK, weight="normal"):
    s = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" text-anchor="{anchor}" fill="{fill}" font-weight="{weight}">{s}</text>'


def axes(x0, y0, x1, y1, xticks, yticks, fx, fy, xlabel, ylabel):
    out = []
    for v, lab in yticks:
        out.append(f'<line x1="{x0}" y1="{fy(v):.1f}" x2="{x1}" y2="{fy(v):.1f}" stroke="{GRID}"/>')
        out.append(text(x0 - 8, fy(v) + 4, lab, 12, "end", MUTED))
    for v, lab in xticks:
        out.append(text(fx(v), y1 + 18, lab, 12, "middle", MUTED))
    out.append(f'<line x1="{x0}" y1="{y1}" x2="{x1}" y2="{y1}" stroke="{MUTED}"/>')
    out.append(text((x0 + x1) / 2, y1 + 40, xlabel, 13, "middle", INK))
    out.append(f'<text x="18" y="{(y0 + y1) / 2:.1f}" font-size="13" text-anchor="middle" fill="{INK}" transform="rotate(-90 18 {(y0 + y1) / 2:.1f})">{ylabel}</text>')
    return out


def legend(x, y, items):
    out = []
    for i, (lab, col) in enumerate(items):
        out.append(f'<rect x="{x}" y="{y + i * 22 - 10}" width="14" height="14" rx="3" fill="{col}"/>')
        out.append(text(x + 22, y + i * 22 + 2, lab, 12))
    return out


# ------------------------------------------------------------------ 1. the journey

def journey():
    steps = [
        ("The start", ["Two hand-picked", "memory rules,", "never checked"], MUTED),
        ("1. Duolingo", ["13 million practice", "sessions: recall too", "flat to judge"], BLUE),
        ("2. MaiMemo", ["193 million reviews:", "real forgetting,", "full histories"], TEAL),
        ("3. Audit", ["Checked our own", "experiment: two", "problems fixed"], GOLD),
        ("4. Fair test", ["165,020 unseen", "learners, 9 models,", "error bars"], PURPLE),
        ("5. Decision", ["FSRS-6 becomes", "Study Dungeon's", "memory model"], GREEN),
    ]
    w, bw, bh, gap = 1160, 168, 112, 30
    body = [text(w / 2, 30, "How the memory model was chosen", 18, "middle", INK, "bold")]
    for i, (title, lines, col) in enumerate(steps):
        x = 12 + i * (bw + gap)
        body.append(f'<rect x="{x}" y="52" width="{bw}" height="{bh}" rx="10" fill="{col}" fill-opacity="0.12" stroke="{col}" stroke-width="2"/>')
        body.append(text(x + bw / 2, 78, title, 15, "middle", col, "bold"))
        for j, line in enumerate(lines):
            body.append(text(x + bw / 2, 102 + j * 18, line, 13, "middle"))
        if i < len(steps) - 1:
            ax = x + bw + 4
            body.append(f'<path d="M {ax} 108 L {ax + gap - 8} 108 M {ax + gap - 14} 102 L {ax + gap - 8} 108 L {ax + gap - 14} 114" stroke="{MUTED}" stroke-width="2" fill="none"/>')
    svg("journey.svg", w, 180, body)


# ------------------------------------------------------------------ 2. Duolingo was flat

def duolingo():
    bins = [(0.06, 0.85, 4.9), (0.31, 0.86, 2.8), (0.52, 0.87, 3.8), (0.72, 0.88, 6.6), (0.98, 0.90, 81.9)]
    W, H, x0, x1, y0, y1 = 560, 400, 70, 530, 60, 330
    fx = lambda v: x0 + v * (x1 - x0)
    fy = lambda v: y1 - v * (y1 - y0)
    body = [text(W / 2, 28, "Duolingo: recall barely moves, whatever the prediction", 15, "middle", INK, "bold")]
    body += axes(x0, y0, x1, y1, [(v / 10, f"{v * 10}%") for v in range(0, 11, 2)], [(v / 10, f"{v * 10}%") for v in range(0, 11, 2)],
                 fx, fy, "Recall predicted by Study Dungeon's default rule", "Share actually recalled")
    body.append(f'<line x1="{fx(0)}" y1="{fy(0)}" x2="{fx(1)}" y2="{fy(1)}" stroke="{MUTED}" stroke-dasharray="5 4"/>')
    body.append(text(fx(0.55), fy(0.47), "perfect prediction", 11, "start", MUTED))
    pts = " ".join(f"{fx(p):.1f},{fy(o):.1f}" for p, o, _ in bins)
    body.append(f'<polyline points="{pts}" fill="none" stroke="{BLUE}" stroke-width="2.5"/>')
    for p, o, share in bins:
        body.append(f'<circle cx="{fx(p):.1f}" cy="{fy(o):.1f}" r="{4 + 10 * math.sqrt(share / 100):.1f}" fill="{BLUE}" fill-opacity="0.6"/>')
    body.append(text(fx(0.06) + 10, fy(0.85) + 32, "predicts 6%, yet 85% recalled", 12, "start", BLUE))
    body.append(text(W / 2, H - 12, "3,000,000 Duolingo sessions, 20% of learners held out. Dot size = share of sessions.", 11, "middle", MUTED))
    svg("duolingo-flat.svg", W, H, body)


# ------------------------------------------------------------------ 3 and 4. MaiMemo

def maimemo(path):
    rows = list(csv.DictReader(open(path), delimiter="\t"))
    # One review after first sight (i = 2): real forgetting curves, by difficulty.
    curve = defaultdict(lambda: [0.0, 0])
    for r in rows:
        if r["i"] == "2":
            k = (int(r["d"]), int(r["delta_t"]))
            curve[k][0] += float(r["p_recall"]) * int(r["total_cnt"])
            curve[k][1] += int(r["total_cnt"])
    W, H, x0, x1, y0, y1 = 600, 420, 70, 470, 60, 330
    days_max = 3
    fx = lambda v: x0 + (v - 1) / (days_max - 1) * (x1 - x0)
    fy = lambda v: y1 - (v - 0.3) / 0.7 * (y1 - y0)
    body = [text(W / 2, 28, "MaiMemo: real forgetting, and harder words fade faster", 15, "middle", INK, "bold")]
    body += axes(x0, y0, x1, y1, [(d, str(d)) for d in range(1, days_max + 1)], [(v / 10, f"{v * 10}%") for v in range(3, 11)],
                 fx, fy, "Days after first seeing the word", "Share recalled")
    cols = {1: GREEN, 3: TEAL, 5: BLUE, 7: GOLD, 9: RED}
    items = []
    for d, col in cols.items():
        pts = [(dt, s / n) for (dd, dt), (s, n) in sorted(curve.items()) if dd == d and n >= 500 and dt <= days_max]
        if len(pts) < 2:
            pts = [(dt, s / n) for (dd, dt), (s, n) in sorted(curve.items()) if dd == d and n >= 100 and dt <= days_max]
        if not pts:
            continue
        body.append(f'<polyline points="{" ".join(f"{fx(t):.1f},{fy(p):.1f}" for t, p in pts)}" fill="none" stroke="{col}" stroke-width="2.5"/>')
        for t, p in pts:
            body.append(f'<circle cx="{fx(t):.1f}" cy="{fy(p):.1f}" r="4" fill="{col}"/>')
        items.append((f"difficulty {d}", col))
    body += legend(490, 90, items)
    body.append(text(W / 2, H - 12, "Words seen once, then reviewed 1 to 3 days later (the app rarely waits longer). At least 100 reviews per point.", 11, "middle", MUTED))
    svg("maimemo-forgetting.svg", W, H, body)

    # Pooled recall by gap: rises, because the app gives longer gaps to stronger words.
    buckets = [(1, 1, "1"), (2, 3, "2-3"), (4, 7, "4-7"), (8, 14, "8-14"), (15, 30, "15-30"), (31, 99, "31+")]
    sums = []
    for lo, hi, lab in buckets:
        s = n = 0
        for r in rows:
            dt = int(r["delta_t"])
            if lo <= dt <= hi:
                s += float(r["p_recall"]) * int(r["total_cnt"])
                n += int(r["total_cnt"])
        sums.append((lab, s / n, n))
    total = sum(n for _, _, n in sums)
    W, H, x0, x1, y0, y1 = 600, 380, 70, 570, 60, 300
    bw = (x1 - x0) / len(sums)
    fy = lambda v: y1 - (v - 0.5) / 0.5 * (y1 - y0)
    body = [text(W / 2, 28, "Why you cannot just pool the data: recall rises with the gap", 15, "middle", INK, "bold")]
    body += axes(x0, y0, x1, y1, [], [(v / 10, f"{v * 10}%") for v in range(5, 11)], lambda v: v, fy, "", "Share recalled")
    for i, (lab, p, n) in enumerate(sums):
        x = x0 + i * bw + 10
        body.append(f'<rect x="{x:.1f}" y="{fy(p):.1f}" width="{bw - 20:.1f}" height="{y1 - fy(p):.1f}" rx="4" fill="{TEAL}" fill-opacity="0.75"/>')
        body.append(text(x + (bw - 20) / 2, fy(p) - 6, f"{p:.0%}", 12, "middle", INK, "bold"))
        body.append(text(x + (bw - 20) / 2, y1 + 18, f"{lab} day" if lab == "1" else f"{lab} days", 12, "middle", MUTED))
        body.append(text(x + (bw - 20) / 2, y1 + 34, f"{n / total:.0%} of reviews", 11, "middle", MUTED))
    body.append(text(W / 2, H - 10, "The app schedules strong words for long gaps, so long gaps look easy. Models must be compared within each history.", 11, "middle", MUTED))
    svg("maimemo-selection.svg", W, H, body)


# ------------------------------------------------------------------ 5. the splits

def splits():
    W, H = 1000, 300
    body = [text(W / 2, 28, "Three ways to hold data back for testing", 18, "middle", INK, "bold")]
    cols = [
        ("By history group", "Each review history goes to one side at random.",
         ["Problem: a history and its own", "one-step-shorter version can land", "on different sides (76% of tests did).", "Scores look better than they are."], RED, "Used first; leaky"),
        ("By history family", "Histories that share their first review",
         ["stay together, so no prefix crosses.", "Problem: only a few families exist,", "so just 6 were held out: too few", "for reliable error bars."], GOLD, "Leak-free, but coarse"),
        ("By learner", "Built from the raw 11 GB log: every review",
         ["of a learner is on one side.", "662,812 learners to fit,", "165,020 learners to test.", "Word difficulty from fitting side only."], GREEN, "Primary result"),
    ]
    bw = 300
    for i, (title, a, lines, col, tag) in enumerate(cols):
        x = 25 + i * (bw + 25)
        body.append(f'<rect x="{x}" y="50" width="{bw}" height="220" rx="12" fill="{col}" fill-opacity="0.08" stroke="{col}" stroke-width="2"/>')
        body.append(text(x + 16, 80, title, 16, "start", col, "bold"))
        body.append(text(x + 16, 104, a, 12))
        for j, line in enumerate(lines):
            body.append(text(x + 16, 124 + j * 20, line, 12))
        body.append(f'<rect x="{x + 16}" y="226" width="{len(tag) * 8 + 20}" height="26" rx="13" fill="{col}"/>')
        body.append(text(x + 26, 244, tag, 12, "start", "#ffffff", "bold"))
    svg("splits.svg", W, H, body)


# ------------------------------------------------------------------ 6. the models compared (user split)

def models():
    res = [  # docs/dhp-validation/results-user.md: held-out log loss and 95% CI
        ("Study Dungeon memory model (old)", 0.7836, 0.7685, 0.7978, RED),
        ("Study Dungeon default (shipped)", 0.6639, 0.6444, 0.6843, RED),
        ("Always guess the average", 0.5067, 0.4870, 0.5285, MUTED),
        ("Old rule's shape, refitted", 0.5000, 0.4849, 0.5149, GOLD),
        ("Same, power-law curve", 0.4900, 0.4747, 0.5051, GOLD),
        ("DHP, authors' procedure", 0.4778, 0.4614, 0.4947, BLUE),
        ("DHP, fitted by likelihood", 0.4677, 0.4514, 0.4841, BLUE),
        ("FSRS-6, default numbers (shipped now)", 0.4690, 0.4498, 0.4889, GREEN),
        ("FSRS-6, refitted on MaiMemo", 0.4611, 0.4443, 0.4780, GREEN),
    ]
    W, H, x0, x1, top, row = 860, 470, 290, 830, 70, 38
    lo, hi = 0.40, 0.82
    fx = lambda v: x0 + (v - lo) / (hi - lo) * (x1 - x0)
    body = [text(W / 2, 28, "Held-out learners: how wrong is each model? (log loss, lower is better)", 16, "middle", INK, "bold")]
    for v in [0.4, 0.5, 0.6, 0.7, 0.8]:
        body.append(f'<line x1="{fx(v):.1f}" y1="{top - 10}" x2="{fx(v):.1f}" y2="{top + row * len(res)}" stroke="{GRID}"/>')
        body.append(text(fx(v), top + row * len(res) + 18, f"{v:.1f}", 12, "middle", MUTED))
    body.append(f'<line x1="{fx(0.5067):.1f}" y1="{top - 10}" x2="{fx(0.5067):.1f}" y2="{top + row * len(res)}" stroke="{MUTED}" stroke-dasharray="5 4"/>')
    for i, (name, v, a, b, col) in enumerate(res):
        y = top + i * row
        body.append(text(x0 - 12, y + 20, name, 12.5, "end", INK, "bold" if "shipped now" in name else "normal"))
        body.append(f'<rect x="{fx(lo):.1f}" y="{y + 7}" width="{fx(v) - fx(lo):.1f}" height="20" rx="4" fill="{col}" fill-opacity="0.75"/>')
        body.append(f'<line x1="{fx(a):.1f}" y1="{y + 17}" x2="{fx(b):.1f}" y2="{y + 17}" stroke="{INK}" stroke-width="1.5"/>')
        body.append(text(fx(b) + 6, y + 21, f"{v:.3f}", 12, "start", INK))
    body.append(text(W / 2, H - 14, "165,020 learners never used for fitting, 29 million reviews. Black bars: 95% confidence intervals. Dashed: guessing the average.", 11, "middle", MUTED))
    svg("models.svg", W, H, body)


# ------------------------------------------------------------------ 7. health scale and curves

DECAY = 0.1542
FACTOR = 0.9 ** (-1 / DECAY) - 1


def recall(days, s):
    return (1 + FACTOR * days / s) ** -DECAY


def health_from_recall(r):
    if r >= 0.9:
        return 60 + (r - 0.9) / 0.1 * 40
    if r >= 0.7:
        return 10 + (r - 0.7) / 0.2 * 50
    return r / 0.7 * 10


def health_scale():
    W, H, x0, x1, y0, y1 = 560, 400, 70, 530, 60, 330
    fx = lambda v: x0 + v * (x1 - x0)
    fy = lambda v: y1 - v / 100 * (y1 - y0)
    body = [text(W / 2, 28, "The memory model's health bar shows predicted recall", 15, "middle", INK, "bold")]
    body += axes(x0, y0, x1, y1, [(v / 10, f"{v * 10}%") for v in range(0, 11, 2)], [(v, str(v)) for v in range(0, 101, 20)],
                 fx, fy, "Predicted recall (FSRS-6)", "Health")
    body.append(f'<rect x="{fx(0.9):.1f}" y="{y0}" width="{fx(1) - fx(0.9):.1f}" height="{y1 - y0}" fill="{GREEN}" fill-opacity="0.08"/>')
    body.append(f'<rect x="{fx(0.7):.1f}" y="{y0}" width="{fx(0.9) - fx(0.7):.1f}" height="{y1 - y0}" fill="{GOLD}" fill-opacity="0.10"/>')
    body.append(f'<rect x="{fx(0):.1f}" y="{y0}" width="{fx(0.7) - fx(0):.1f}" height="{y1 - y0}" fill="{RED}" fill-opacity="0.06"/>')
    pts = " ".join(f"{fx(r / 200):.1f},{fy(health_from_recall(r / 200)):.1f}" for r in range(0, 201))
    body.append(f'<polyline points="{pts}" fill="none" stroke="{TEAL}" stroke-width="3"/>')
    for r, h, lab in ((0.9, 60, "90% recall = 60: weak"), (0.7, 10, "70% recall = 10: dead")):
        body.append(f'<circle cx="{fx(r):.1f}" cy="{fy(h):.1f}" r="5" fill="{INK}"/>')
        body.append(text(fx(r) - 10, fy(h) - 10, lab, 12, "end", INK, "bold"))
    body.append(text(fx(0.95), y0 + 18, "alive", 12, "middle", GREEN, "bold"))
    body.append(text(fx(0.8), y0 + 18, "weak", 12, "middle", "#a06a00", "bold"))
    body.append(text(fx(0.35), y0 + 18, "dead", 12, "middle", RED, "bold"))
    body.append(text(W / 2, H - 12, "90% is FSRS's usual review target, so 'weak' means 'time to review'.", 11, "middle", MUTED))
    svg("health-scale.svg", W, H, body)


def curves():
    W, H, x0, x1, y0, y1 = 660, 440, 70, 450, 60, 330
    days = 20
    fx = lambda v: x0 + v / days * (x1 - x0)
    fy = lambda v: y1 - v / 100 * (y1 - y0)
    body = [text(W / 2, 28, "A 'shaky' fact left alone: old rule against FSRS-6", 15, "middle", INK, "bold")]
    body += axes(x0, y0, x1, y1, [(d, str(d)) for d in range(0, days + 1, 5)], [(v, str(v)) for v in range(0, 101, 20)],
                 fx, fy, "Days since it was added", "Health")
    for h, lab in ((60, "weak"), (10, "dead")):
        body.append(f'<line x1="{x0}" y1="{fy(h):.1f}" x2="{x1}" y2="{fy(h):.1f}" stroke="{MUTED}" stroke-dasharray="4 4"/>')
        body.append(text(x1 - 4, fy(h) - 6, lab, 11, "end", MUTED))
    old = " ".join(f"{fx(t / 10):.1f},{fy(100 * 0.5 ** (t / 10 / 5)):.1f}" for t in range(0, days * 10 + 1))
    new = " ".join(f"{fx(t / 10):.1f},{fy(health_from_recall(recall(t / 10, 1.2931))):.1f}" for t in range(0, days * 10 + 1))
    body.append(f'<polyline points="{old}" fill="none" stroke="{RED}" stroke-width="3"/>')
    body.append(f'<polyline points="{new}" fill="none" stroke="{GREEN}" stroke-width="3"/>')
    body += legend(475, 110, [("Old default rule", RED), ("FSRS-6 memory model", GREEN)])
    body.append(text(475, 170, "Old rule: weak on day 3.7,", 12))
    body.append(text(475, 188, "dead on day 16.6.", 12))
    body.append(text(475, 216, "FSRS-6: weak on day 1.3,", 12))
    body.append(text(475, 234, "dead on day 12.", 12))
    body.append(text(W / 2, H - 12, "Both start at full health. FSRS-6 asks for the first review much sooner, as the MaiMemo data does.", 11, "middle", MUTED))
    svg("old-vs-new.svg", W, H, body)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    journey()
    duolingo()
    maimemo(sys.argv[1])
    splits()
    models()
    health_scale()
    curves()


if __name__ == "__main__":
    main()
