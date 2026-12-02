"""Does MaiMemo's DHP memory model generalise? A fair, held-out comparison.

Data: MaiMemo student memory logs (Ye, Su and Cao, KDD 2022), CC BY-NC 4.0:
https://doi.org/10.7910/DVN/VAGUL0. This script downloads nothing.

Requires Python 3.10+, numpy and scipy.

Modes:
  python3 scripts/validate-dhp.py curves.tsv [--split family|group] [--out DIR]
      One aggregated forgetting-curve file (opensource_dataset_forgetting_curve.tsv),
      split 80/20 inside this script.
  python3 scripts/validate-dhp.py --train train.tsv --test test.tsv [--out DIR]
      Two files in the same format, already split (for example by user, built
      from the raw logs by scripts/aggregate-maimemo-raw.py).

A history group is (difficulty d, t_history, r_history): t_history is the days
between reviews (the first is 0, the first sight) and r_history whether each
review was recalled (the first entry is always 0, the first sight). Each group
has points (delta_t days later, share recalled p_recall, reviews total_cnt).

Splits for a single file:
  family (default): every group that shares its first real review
      (d, t_history[1], r_history[1]) goes to the same side, so no history and
      its own prefix or extension are on different sides. Groups with only the
      first sight (one per difficulty) are the root of every family; they stay
      in training and are not scored.
  group: whole groups are split at random (the earlier benchmark's split;
      related histories then cross sides).

Every fitted quantity uses training groups only. Scores are weighted by
total_cnt. Log loss treats each point as cnt*p recalls and cnt*(1-p) lapses.
Confidence intervals: paired bootstrap over held-out units (families, or
groups in --train/--test mode), 2000 resamples.
"""

import argparse
import csv
import math
import os
import sys
import zlib

import numpy as np
from scipy.optimize import minimize

LO, HI = 1e-4, 1 - 1e-4
LN2 = math.log(2)
BOOT = 2000
RNG = np.random.default_rng(20261202)


# ------------------------------------------------------------------ data

def read_groups(path):
    groups = {}
    with open(path, newline="") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            key = (int(row["d"]), tuple(int(x) for x in row["t_history"].split(",")),
                   tuple(int(x) for x in row["r_history"].split(",")))
            groups.setdefault(key, []).append((int(row["delta_t"]), float(row["p_recall"]), int(row["total_cnt"])))
    return groups


def family_of(key):
    d, t, r = key
    return None if len(t) < 2 else (d, t[1], r[1])


def stable_hash(obj):
    return zlib.crc32(repr(obj).encode())


class Data:
    """Groups as padded arrays, plus their points."""

    def __init__(self, groups, units):
        # Longest histories first, so the groups still replaying at step j are rows [:active[j]].
        keys = sorted(groups, key=lambda k: -len(k[1]))
        self.keys = keys
        g = len(keys)
        self.L = max(len(k[1]) for k in keys)
        self.d = np.array([k[0] for k in keys], dtype=float)
        self.n = np.array([len(k[1]) for k in keys])
        self.T = np.zeros((g, self.L))
        self.R = np.zeros((g, self.L))
        for i, (_, t, r) in enumerate(keys):
            self.T[i, : len(t)] = t
            self.R[i, : len(r)] = r
        self.active = [int(np.sum(self.n > j)) for j in range(self.L)]
        self.logd = np.log(self.d)
        gi, dt, p, c, u = [], [], [], [], []
        for i, k in enumerate(keys):
            for days, pr, cnt in groups[k]:
                gi.append(i), dt.append(days), p.append(pr), c.append(cnt), u.append(units[k])
        self.gi = np.array(gi)
        self.dt = np.array(dt, dtype=float)
        self.p = np.array(p)
        self.c = np.array(c, dtype=float)
        uniq = {x: j for j, x in enumerate(sorted(set(u), key=repr))}
        self.unit = np.array([uniq[x] for x in u])
        self.n_units = len(uniq)


# ------------------------------------------------------------------ curves and rules
# A rule replays every history and returns (strength, health) per group:
# predicted recall after `days` = health * curve(days, strength).

def exp_curve(days, s):
    return np.power(2.0, -days / s)


def fsrs_curve(decay):
    factor = 0.9 ** (1 / -decay) - 1

    def curve(days, s):
        return np.power(1 + factor * days / s, -decay)
    return curve


def sd_default(D, _=None):
    h = np.full(len(D.d), 2.0)  # first sight: "new" (MaiMemo's first entry is always the first sight)
    health = np.ones(len(D.d))
    for j in range(1, D.L):
        k = D.active[j]
        right = D.R[:k, j] == 1
        h[:k] = np.clip(np.where(right, h[:k] * 2, h[:k] / 2), 1, 180)
        health[:k] = np.where(right, 1.0, 0.45)
    return h, health


def sd_memory(D, _=None):
    h = np.full(len(D.d), 2.0)
    diff = np.full(len(D.d), 7.0)
    health = np.ones(len(D.d))
    for j in range(1, D.L):
        k = D.active[j]
        hk, dk = h[:k], diff[:k]
        recalled = np.clip(health[:k] * np.power(2.0, -D.T[:k, j] / hk), 0, 1)
        growth = 1 + 1.6 * ((11 - dk) / 10) * np.power(hk, -0.2) * (np.exp(0.9 * (1 - recalled)) - 1) * 3
        right = D.R[:k, j] == 1
        h[:k] = np.clip(np.where(right, hk * growth, hk * 0.4), 1, 180)
        diff[:k] = np.clip(np.where(right, dk - 0.3, dk + 1), 1, 10)
        health[:k] = np.where(right, 1.0, 0.45)
    return h, health


def shape_rule(D, w):
    # Study Dungeon's shape, with difficulty: start, x up on right, x down on wrong, health after wrong.
    a0, a1, b0, b1, log_down, logit_hw = w
    h = np.exp(a0 + a1 * (D.d - 5))
    up = np.exp(b0 + b1 * (D.d - 5))
    down = math.exp(log_down)
    hw = 1 / (1 + math.exp(-logit_hw))
    health = np.ones(len(D.d))
    h = np.clip(h, 0.01, 3650)
    for j in range(1, D.L):
        k = D.active[j]
        right = D.R[:k, j] == 1
        h[:k] = np.clip(np.where(right, h[:k] * up[:k], h[:k] * down), 0.01, 3650)
        health[:k] = np.where(right, 1.0, hw)
    return h, health


PUBLISHED_DHP = (0.925, 0.05, 3.81, -0.534, -0.127, 0.97, -0.041, -0.041, 0.377, -0.227)


def dhp_rule(D, w):
    c0, c1, r0, r1, r2, r3, f0, f1, f2, f3 = w
    h = -1 / np.log2(np.maximum(c0 - c1 * D.d, 0.025))
    for j in range(1, D.L):
        k = D.active[j]
        hk = h[:k]
        lh = np.log(hk)
        lf = np.log(1 - np.clip(np.exp(-LN2 * D.T[:k, j] / hk), LO, HI))
        ld = D.logd[:k]
        rec = hk * (1 + np.exp(r0 + r1 * ld + r2 * lh + r3 * lf))
        fgt = np.exp(f0 + f1 * ld + f2 * lh + f3 * lf)
        h[:k] = np.clip(np.where(D.R[:k, j] == 1, rec, fgt), 1e-3, 1e5)
    return h, np.ones(len(D.d))


FSRS6_DEFAULT = (0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
                 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542)


def fsrs_rule(first_rating):
    # py-fsrs (FSRS-6) Scheduler: recall -> Good (3), lapse -> Again (1). Stability is
    # updated with the old difficulty, then difficulty. MaiMemo gaps are whole days >= 1,
    # so FSRS's same-day (short-term) branch never applies.
    def rule(D, w):
        w = list(w)
        decay = w[20]
        factor = 0.9 ** (1 / -decay) - 1

        def d0(rating):
            return w[4] - math.exp(w[5] * (rating - 1)) + 1

        g = len(D.d)
        s = np.full(g, max(w[first_rating - 1], 0.001))
        dif = np.full(g, min(max(d0(first_rating), 1), 10))
        for j in range(1, D.L):
            k = D.active[j]
            sk, dk = s[:k], dif[:k]
            r = np.power(1 + factor * D.T[:k, j] / sk, -decay)
            good = D.R[:k, j] == 1
            s_rec = sk * (1 + math.exp(w[8]) * (11 - dk) * np.power(sk, -w[9]) * (np.exp((1 - r) * w[10]) - 1))
            s_fgt = np.minimum(w[11] * np.power(dk, -w[12]) * (np.power(sk + 1, w[13]) - 1) * np.exp((1 - r) * w[14]),
                               sk / math.exp(w[17] * w[18]))
            rating = np.where(good, 3.0, 1.0)
            nd = dk + (10 - dk) * (-(w[6] * (rating - 3))) / 9
            nd = w[7] * d0(4) + (1 - w[7]) * nd
            s[:k] = np.clip(np.where(good, s_rec, s_fgt), 0.001, 36500)
            dif[:k] = np.clip(nd, 1, 10)
        return s, np.ones(g)
    return rule


# ------------------------------------------------------------------ scoring

def predict(D, rule, w, curve):
    s, health = rule(D, w)
    return np.clip(health[D.gi] * curve(D.dt, s[D.gi]), LO, HI)


def point_losses(D, q):
    ll = -(D.p * np.log(q) + (1 - D.p) * np.log(1 - q))
    return ll, (D.p - q) ** 2, np.abs(D.p - q)


def logloss(D, q):
    return float(np.sum(point_losses(D, q)[0] * D.c) / np.sum(D.c))


def fit_likelihood(train, rule, curve_of, w0, bounds):
    def obj(w):
        q = predict(train, rule, w, curve_of(w))
        return logloss(train, q)
    res = minimize(obj, np.array(w0, dtype=float), method="L-BFGS-B", bounds=bounds,
                   options={"maxiter": 150, "eps": 1e-6})
    return res.x, res.fun


# ------------------------------------------------------------------ DHP, the authors' procedure

def wls(X, y, wt):
    X1 = np.column_stack([np.ones(len(y)), X])
    W = np.sqrt(wt)
    coef, *_ = np.linalg.lstsq(X1 * W[:, None], y * W, rcond=None)
    return coef


def fit_dhp_authors(train_groups):
    """SSP-MMC data_preprocessing.py + cal_model_param.py, on training groups only."""
    half, gcnt = {}, {}
    for k, pts in train_groups.items():
        use = [(dt, p, c) for dt, p, c in pts if 0 < p < 1]
        num = sum(dt * math.log(p) * c for dt, p, c in use)
        den = sum(dt * dt * c for dt, p, c in use)
        if use and num < 0:
            half[k] = math.log(0.5) / (num / den)
        gcnt[k] = sum(c for _, _, c in pts)
    rec, fgt = [], []
    for k in train_groups:
        d, t, r = k
        if len(t) < 2 or k not in half or gcnt[k] <= 1000:
            continue
        parent = (d, t[:-1], r[:-1])
        if parent not in half:
            continue
        last_p = next((p for dt, p, _ in train_groups[parent] if dt == t[-1]), None)
        if last_p is None or not 0 < last_p < 1:
            continue
        row = (math.log(d), math.log(half[parent]), math.log(1 - last_p), half[k], half[parent], gcnt[k])
        if r[-1] == 1 and half[k] / half[parent] > 1 and r.count(0) == 1:
            rec.append(row)
        elif r[-1] == 0:
            fgt.append(row)
    rec, fgt = np.array(rec), np.array(fgt)
    rc = wls(rec[:, :3], np.log(rec[:, 3] / rec[:, 4] - 1), rec[:, 5])
    fc = wls(fgt[:, :3], np.log(fgt[:, 3]), fgt[:, 5])
    # Start: the authors' start half-life is -1/log2(c0 - c1*d), i.e. recall after one day
    # falls linearly with difficulty. Refit c0, c1 on the training first-sight groups.
    xs, ys, ws = [], [], []
    for (d, t, r), pts in train_groups.items():
        if len(t) == 1:
            for dt, p, c in pts:
                if dt == 1:
                    xs.append(d), ys.append(p), ws.append(c)
    sc = wls(np.array(xs)[:, None], np.array(ys), np.array(ws))
    return (sc[0], -sc[1], *rc, *fc), len(rec), len(fgt)


# ------------------------------------------------------------------ report helpers

BUCKETS = [(1, 1, "1 day"), (2, 3, "2-3 days"), (4, 7, "4-7 days"), (8, 30, "8-30 days"), (31, 10 ** 6, "31+ days")]


def bootstrap(D, losses):
    """losses: {name: (ll, se, ae) per point}. Returns per-model CIs and paired diffs vs the first model."""
    u = D.unit
    cnt = np.bincount(u, weights=D.c, minlength=D.n_units)
    sums = {m: [np.bincount(u, weights=x * D.c, minlength=D.n_units) for x in v] for m, v in losses.items()}
    W = RNG.multinomial(D.n_units, np.full(D.n_units, 1 / D.n_units), size=BOOT).astype(float)
    tot = W @ cnt
    out = {}
    base = None
    for m, (sl, ss, sa) in sums.items():
        ll = (W @ sl) / tot
        rm = np.sqrt((W @ ss) / tot)
        ma = (W @ sa) / tot
        if base is None:
            base = ll
        out[m] = {
            "ll": np.percentile(ll, [2.5, 97.5]), "rmse": np.percentile(rm, [2.5, 97.5]),
            "mae": np.percentile(ma, [2.5, 97.5]), "diff": np.percentile(ll - base, [2.5, 97.5]), "ll_draws": ll,
        }
    return out


def calibration_bins(D, q, n=10):
    k = np.minimum((q * n).astype(int), n - 1)
    rows = []
    for b in range(n):
        m = k == b
        if D.c[m].sum() == 0:
            continue
        w = D.c[m]
        rows.append((b, float(np.sum(q[m] * w) / w.sum()), float(np.sum(D.p[m] * w) / w.sum()), float(w.sum() / D.c.sum())))
    return rows


def svg_calibration(path, title, series):
    W, H, M = 520, 520, 60
    x = lambda v: M + v * (W - 2 * M)
    y = lambda v: H - M - v * (H - 2 * M)
    colours = ["#d1495b", "#00798c", "#edae49", "#30638e", "#66a182", "#8d6a9f"]
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H + 30 * len(series)}" font-family="sans-serif" font-size="13">',
           f'<rect width="100%" height="100%" fill="#ffffff"/>',
           f'<text x="{W / 2}" y="28" text-anchor="middle" font-size="15" font-weight="bold">{title}</text>']
    for t in range(0, 11, 2):
        v = t / 10
        out.append(f'<line x1="{x(0)}" y1="{y(v)}" x2="{x(1)}" y2="{y(v)}" stroke="#eeeeee"/>')
        out.append(f'<text x="{x(0) - 8}" y="{y(v) + 4}" text-anchor="end">{t * 10}%</text>')
        out.append(f'<text x="{x(v)}" y="{y(0) + 18}" text-anchor="middle">{t * 10}%</text>')
    out.append(f'<line x1="{x(0)}" y1="{y(0)}" x2="{x(1)}" y2="{y(1)}" stroke="#999999" stroke-dasharray="5 4"/>')
    out.append(f'<text x="{W / 2}" y="{H - 14}" text-anchor="middle">Predicted recall</text>')
    out.append(f'<text x="16" y="{H / 2}" text-anchor="middle" transform="rotate(-90 16 {H / 2})">Recalled</text>')
    for i, (name, rows) in enumerate(series):
        col = colours[i % len(colours)]
        pts = " ".join(f"{x(pr):.1f},{y(ob):.1f}" for _, pr, ob, _ in rows)
        out.append(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="2"/>')
        for _, pr, ob, share in rows:
            r = 3 + 12 * math.sqrt(share)
            out.append(f'<circle cx="{x(pr):.1f}" cy="{y(ob):.1f}" r="{r:.1f}" fill="{col}" fill-opacity="0.6"/>')
        ly = H + 10 + 30 * i
        out.append(f'<rect x="{M}" y="{ly}" width="14" height="14" fill="{col}"/>')
        out.append(f'<text x="{M + 22}" y="{ly + 12}">{name}</text>')
    out.append("</svg>")
    with open(path, "w") as f:
        f.write("\n".join(out))


# ------------------------------------------------------------------ main

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("curves", nargs="?")
    ap.add_argument("--split", choices=["family", "group"], default="family")
    ap.add_argument("--train")
    ap.add_argument("--test")
    ap.add_argument("--out", default="docs/dhp-validation")
    a = ap.parse_args()

    if a.train and a.test:
        train_g, test_g = read_groups(a.train), read_groups(a.test)
        test_g = {k: v for k, v in test_g.items() if len(k[1]) > 1}
        units_tr = {k: k for k in train_g}
        units_te = {k: k for k in test_g}
        label = "split by user (separate files)"
    elif a.curves:
        allg = read_groups(a.curves)
        train_g, test_g = {}, {}
        for k, v in allg.items():
            unit = family_of(k) if a.split == "family" else k
            if len(k[1]) > 1 and stable_hash(unit) % 5 == 0:
                test_g[k] = v
            else:
                train_g[k] = v
        units_tr = {k: (family_of(k) if a.split == "family" else k) for k in train_g}
        units_te = {k: (family_of(k) if a.split == "family" else k) for k in test_g}
        label = f"{a.split} split"
    else:
        ap.error("give one curves file, or --train and --test")

    tr, te = Data(train_g, units_tr), Data(test_g, units_te)
    os.makedirs(a.out, exist_ok=True)
    print(f"## {label}")
    print(f"train: {len(train_g):,} histories, {int(tr.c.sum()):,} reviews; "
          f"held-out: {len(test_g):,} histories, {int(te.c.sum()):,} reviews, {te.n_units:,} bootstrap units")

    mean = float(np.sum(tr.p * tr.c) / tr.c.sum())
    models = {}  # name -> (rule, params, curve)
    models["Always the training average"] = (lambda D, w: (np.ones(len(D.d)), np.full(len(D.d), mean)), None, lambda d, s: np.ones_like(d))
    models["Study Dungeon default (shipped)"] = (sd_default, None, exp_curve)
    models["Study Dungeon memory model (shipped)"] = (sd_memory, None, exp_curve)

    w, _ = fit_likelihood(tr, shape_rule, lambda w: exp_curve, [math.log(2), 0, math.log(2), 0, math.log(0.5), 0],
                          [(-4, 5), (-1, 1), (-2, 3), (-1, 1), (-4, 0), (-5, 5)])
    models["Study Dungeon shape, refitted, exponential"] = (shape_rule, w, exp_curve)
    wp, _ = fit_likelihood(tr, shape_rule, lambda w: fsrs_curve(0.5), list(w),
                           [(-4, 6), (-1, 1), (-2, 3), (-1, 1), (-4, 0), (-5, 5)])
    models["Study Dungeon shape, refitted, power-law"] = (shape_rule, wp, fsrs_curve(0.5))

    dhp_auth, n_rec, n_fgt = fit_dhp_authors(train_g)
    models["DHP, refitted with the authors' procedure (train only)"] = (dhp_rule, dhp_auth, exp_curve)
    dhp_bounds = [(0.5, 1.2), (0.0, 0.1), (-2, 8), (-3, 1), (-2, 1), (0, 3), (-4, 3), (-2, 1), (-1, 2), (-2, 1)]
    dhp_ml, _ = fit_likelihood(tr, dhp_rule, lambda w: exp_curve, [min(max(v, lo), hi) for v, (lo, hi) in zip(dhp_auth, dhp_bounds)], dhp_bounds)
    models["DHP, fitted by likelihood (train only)"] = (dhp_rule, dhp_ml, exp_curve)

    # FSRS: choose how the first sight maps to a rating on training data only.
    first = min((1, 3), key=lambda fr: logloss(tr, predict(tr, fsrs_rule(fr), FSRS6_DEFAULT, fsrs_curve(FSRS6_DEFAULT[20]))))
    models[f"FSRS-6, default parameters (first sight = {'Again' if first == 1 else 'Good'})"] = (fsrs_rule(first), FSRS6_DEFAULT, fsrs_curve(FSRS6_DEFAULT[20]))
    fb = [(0.001, 100)] * 4 + [(1, 10), (0.001, 4), (0.001, 4), (0.001, 0.75), (0, 4.5), (0, 0.8), (0.001, 3.5),
                               (0.001, 5), (0.001, 0.25), (0.001, 0.9), (0, 4), (0, 1), (1, 6), (0, 2), (0, 2), (0, 0.8), (0.1, 0.8)]
    wf, _ = fit_likelihood(tr, fsrs_rule(first), lambda w: fsrs_curve(w[20]), list(FSRS6_DEFAULT), fb)
    models["FSRS-6, refitted (train only)"] = (fsrs_rule(first), wf, fsrs_curve(wf[20]))
    models["DHP, published parameters (in-sample reference)"] = (dhp_rule, PUBLISHED_DHP, exp_curve)

    q_te = {m: predict(te, r, w, c) for m, (r, w, c) in models.items()}
    q_tr = {m: predict(tr, r, w, c) for m, (r, w, c) in models.items()}
    losses = {m: point_losses(te, q) for m, q in q_te.items()}
    ci = bootstrap(te, losses)

    print()
    print("| Model | Train log loss | Held-out log loss (95% CI) | vs average (95% CI) | RMSE (95% CI) | MAE (95% CI) |")
    print("|---|---|---|---|---|---|")
    for m, q in q_te.items():
        ll, se, ae = (float(np.sum(x * te.c) / te.c.sum()) for x in losses[m])
        b = ci[m]
        print(f"| {m} | {logloss(tr, q_tr[m]):.4f} | {ll:.4f} ({b['ll'][0]:.4f} to {b['ll'][1]:.4f}) | "
              f"{ll - float(np.sum(losses['Always the training average'][0] * te.c) / te.c.sum()):+.4f} "
              f"({b['diff'][0]:+.4f} to {b['diff'][1]:+.4f}) | {math.sqrt(se):.4f} ({b['rmse'][0]:.4f} to {b['rmse'][1]:.4f}) | "
              f"{ae:.4f} ({b['mae'][0]:.4f} to {b['mae'][1]:.4f}) |")

    fair = [m for m in models if "in-sample" not in m]
    best = min(fair, key=lambda m: float(np.sum(losses[m][0] * te.c)))
    print()
    print(f"Best held-out model (excluding the in-sample reference): {best}")
    for m in fair:
        if m == best:
            continue
        d = ci[m]["ll_draws"] - ci[best]["ll_draws"]
        lo, hi = np.percentile(d, [2.5, 97.5])
        print(f"- {m} minus best: {np.mean(d):+.4f} (95% CI {lo:+.4f} to {hi:+.4f})")

    print()
    print("Held-out log loss by days since the last review:")
    print("| Model | " + " | ".join(b[2] for b in BUCKETS) + " |")
    print("|---|" + "---|" * len(BUCKETS))
    for m in models:
        cells = []
        for lo, hi, _ in BUCKETS:
            mk = (te.dt >= lo) & (te.dt <= hi)
            cells.append(f"{np.sum(losses[m][0][mk] * te.c[mk]) / te.c[mk].sum():.4f}" if te.c[mk].sum() else "-")
        print(f"| {m} | " + " | ".join(cells) + " |")
    print("| Share of held-out reviews | " + " | ".join(
        f"{te.c[(te.dt >= lo) & (te.dt <= hi)].sum() / te.c.sum():.1%}" for lo, hi, _ in BUCKETS) + " |")

    print()
    print("Fitted parameters (train only):")
    print(f"- DHP, authors' procedure: start c0={dhp_auth[0]:.3f} c1={dhp_auth[1]:.4f}; recall "
          + ", ".join(f"{v:.3f}" for v in dhp_auth[2:6]) + "; forget " + ", ".join(f"{v:.3f}" for v in dhp_auth[6:])
          + f" ({n_rec} recall rows, {n_fgt} forget rows)")
    print("- DHP, likelihood: " + ", ".join(f"{v:.3f}" for v in dhp_ml))
    print("- DHP, published:  " + ", ".join(f"{v:.3f}" for v in PUBLISHED_DHP))
    print("- Shape, exponential: " + ", ".join(f"{v:.3f}" for v in w))
    print("- FSRS-6, refitted: " + ", ".join(f"{v:.3f}" for v in wf))

    tag = "user" if a.train else a.split
    picks = ["Study Dungeon default (shipped)", "Study Dungeon shape, refitted, exponential", best, "FSRS-6, refitted (train only)"]
    picks = list(dict.fromkeys(picks))
    svg_calibration(os.path.join(a.out, f"calibration-{tag}.svg"), f"Calibration on held-out data ({label})",
                    [(m, calibration_bins(te, q_te[m])) for m in picks])
    print()
    print(f"Calibration chart: {os.path.join(a.out, f'calibration-{tag}.svg')}")
    for m in picks:
        print(f"Calibration, {m}:")
        print("| Predicted | Average predicted | Average recalled | Share |")
        print("|---|---|---|---|")
        for b, pr, ob, sh in calibration_bins(te, q_te[m]):
            print(f"| {b * 10}-{b * 10 + 10}% | {pr:.3f} | {ob:.3f} | {sh:.1%} |")


if __name__ == "__main__":
    main()
