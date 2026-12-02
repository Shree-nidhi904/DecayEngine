"""Which memory rule best predicts recall? A benchmark on MaiMemo's review data.

Data: MaiMemo student memory logs, the aggregated forgetting curves
(opensource_dataset_forgetting_curve.tsv), from Ye, Su and Cao, KDD 2022,
CC BY-NC 4.0: https://doi.org/10.7910/DVN/VAGUL0
This script downloads nothing. Unpack the .7z and pass the TSV:

    python3 scripts/memory-benchmark.py path/to/opensource_dataset_forgetting_curve.tsv

Each row is one point on a real forgetting curve: for words of difficulty d
(1 to 10) with a given review history (t_history: days between reviews, the
first is 0, the first sight; r_history: 1 recalled, 0 forgotten), the share
recalled (p_recall) after delta_t more days, over total_cnt reviews.

Every history is replayed through each rule to get a predicted recall. Whole
histories are held out (a stable 20%), so the scores are on histories the
fitted rules never saw. Scores are weighted by total_cnt. Log loss is the main
score, because it rewards honest probabilities.

Pure standard library.
"""

import csv
import math
import sys
import zlib

LO, HI = 1e-4, 1 - 1e-4


def clamp(x, lo, hi):
    return min(hi, max(lo, x))


def exp_curve(days, h):
    return 2.0 ** (-days / h)


def power_curve(days, s):
    # The FSRS forgetting curve: 90% recalled after s days, a heavier tail than exponential.
    return (1 + (19 / 81) * days / s) ** -0.5


# ---------------------------------------------------------------- rules
# Each rule replays one history and returns (strength, health): predicted
# recall after `days` is health * curve(days, strength).

def study_dungeon_default(d, t_hist, r_hist):
    # apps/study-dungeon/src/policy.ts. First sight: known -> "solid" (10 days), else "new" (2 days).
    h = 10.0 if r_hist[0] == 1 else 2.0
    health = 1.0
    for t, r in zip(t_hist[1:], r_hist[1:]):
        if r == 1:
            h, health = clamp(h * 2, 1, 180), 1.0
        else:
            h, health = clamp(h / 2, 1, 180), 0.45
    return h, health


def study_dungeon_memory(d, t_hist, r_hist):
    # apps/study-dungeon/src/policy-memory.ts, as shipped.
    h = 10.0 if r_hist[0] == 1 else 2.0
    diff = 3.0 if r_hist[0] == 1 else 7.0
    health = 1.0
    for t, r in zip(t_hist[1:], r_hist[1:]):
        recalled = clamp(health * exp_curve(t, h), 0, 1)
        if r == 1:
            ease = (11 - diff) / 10
            spacing = math.exp(0.9 * (1 - recalled)) - 1
            growth = 1 + 1.6 * ease * h ** -0.2 * spacing * 3
            h, health, diff = clamp(h * growth, 1, 180), 1.0, clamp(diff - 0.3, 1, 10)
        else:
            h, health, diff = clamp(h * 0.4, 1, 180), 0.45, clamp(diff + 1, 1, 10)
    return h, health


def maimemo_dhp(d, t_hist, r_hist):
    # MaiMemo's DHP model with its published parameters (SSP-MMC, model/utils.py).
    h = -1 / math.log2(max(0.925 - 0.05 * d, 0.025))
    for t, r in zip(t_hist[1:], r_hist[1:]):
        p = clamp(exp_curve(t, h), LO, HI)
        if r == 1:
            h = h * (1 + math.exp(3.81) * d ** -0.534 * h ** -0.127 * (1 - p) ** 0.97)
        else:
            h = math.exp(-0.041) * d ** -0.041 * h ** 0.377 * (1 - p) ** -0.227
    return max(h, 1e-3), 1.0


def fitted_rule(params, with_difficulty):
    # Study Dungeon's shape: start, multiply on right, multiply on wrong, health after wrong.
    # With difficulty: the start and the growth both depend on d.
    def rule(d, t_hist, r_hist):
        if with_difficulty:
            a0, a1, known, b0, b1, down, h_wrong = params
            h = math.exp(a0 + a1 * (d - 5)) * (known if r_hist[0] == 1 else 1)
            up = math.exp(b0 + b1 * (d - 5))
        else:
            h_new, known, up, down, h_wrong = params
            h = h_new * (known if r_hist[0] == 1 else 1)
        h = clamp(h, 0.05, 3650)
        health = 1.0
        for t, r in zip(t_hist[1:], r_hist[1:]):
            if r == 1:
                h, health = clamp(h * up, 0.05, 3650), 1.0
            else:
                h, health = clamp(h * down, 0.05, 3650), h_wrong
        return h, health
    return rule


# ---------------------------------------------------------------- data and scores

def load(path):
    groups = {}
    with open(path, newline="") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            key = (int(row["d"]), row["t_history"], row["r_history"])
            g = groups.setdefault(key, [])
            g.append((int(row["delta_t"]), float(row["p_recall"]), int(row["total_cnt"])))
    train, test = {}, {}
    for key, pts in groups.items():
        d, t, r = key
        parsed = (d, tuple(int(x) for x in t.split(",")), tuple(int(x) for x in r.split(",")))
        held_out = zlib.crc32(f"{d}|{t}|{r}".encode()) % 5 == 0
        (test if held_out else train)[parsed] = pts
    return train, test


def scores(groups, rule, curve):
    n = ll = se = ae = 0.0
    for (d, t_hist, r_hist), pts in groups.items():
        s, health = rule(d, t_hist, r_hist)
        for days, p, cnt in pts:
            q = clamp(health * curve(days, s), LO, HI)
            ll -= cnt * (p * math.log(q) + (1 - p) * math.log(1 - q))
            se += cnt * (p - q) ** 2
            ae += cnt * abs(p - q)
            n += cnt
    return ll / n, math.sqrt(se / n), ae / n


def calibration(groups, rule, curve):
    bins = {}
    for (d, t_hist, r_hist), pts in groups.items():
        s, health = rule(d, t_hist, r_hist)
        for days, p, cnt in pts:
            q = clamp(health * curve(days, s), LO, HI)
            b = bins.setdefault(min(int(q * 5), 4), [0.0, 0.0, 0])
            b[0] += q * cnt
            b[1] += p * cnt
            b[2] += cnt
    total = sum(b[2] for b in bins.values())
    return [(k, b[0] / b[2], b[1] / b[2], b[2] / total) for k, b in sorted(bins.items())]


def fit(train, start, ranges, make_rule, curve):
    params = list(start)

    def loss(ps):
        return scores(train, make_rule(ps), curve)[0]

    best = loss(params)
    g = (math.sqrt(5) - 1) / 2
    for _ in range(3):
        for i, (lo, hi, log_scale) in enumerate(ranges):
            f = (math.log if log_scale else (lambda x: x))
            inv = (math.exp if log_scale else (lambda x: x))
            a, b = f(lo), f(hi)
            for _ in range(20):
                c, e = b - g * (b - a), a + g * (b - a)
                pc, pe = list(params), list(params)
                pc[i], pe[i] = inv(c), inv(e)
                if loss(pc) < loss(pe):
                    b = e
                else:
                    a = c
            cand = list(params)
            cand[i] = inv((a + b) / 2)
            s = loss(cand)
            if s < best:
                best, params = s, cand
    return params


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    train, test = load(sys.argv[1])
    count = lambda gs: sum(c for pts in gs.values() for _, _, c in pts)
    print(f"histories: train {len(train):,}, held-out {len(test):,}; reviews: train {count(train):,}, held-out {count(test):,}")

    mean = sum(p * c for pts in train.values() for _, p, c in pts) / count(train)
    constant = (lambda d, t, r: (1.0, mean), lambda days, s: 1.0)

    simple = fit(train, [2.0, 3.0, 2.0, 0.5, 0.45],
                 [(0.05, 60, True), (0.2, 20, True), (1.0, 10, True), (0.05, 1.0, True), (0.05, 1.0, False)],
                 lambda ps: fitted_rule(ps, False), exp_curve)
    diff_exp = fit(train, [math.log(2.0), 0.0, 3.0, math.log(2.0), 0.0, 0.5, 0.45],
                   [(-3, 5, False), (-1, 1, False), (0.2, 20, True), (-2, 3, False), (-1, 1, False), (0.05, 1.0, True), (0.05, 1.0, False)],
                   lambda ps: fitted_rule(ps, True), exp_curve)
    diff_pow = fit(train, list(diff_exp),
                   [(-3, 6, False), (-1, 1, False), (0.2, 20, True), (-2, 3, False), (-1, 1, False), (0.05, 1.0, True), (0.05, 1.0, False)],
                   lambda ps: fitted_rule(ps, True), power_curve)

    models = [
        ("Always the average", *constant),
        ("Study Dungeon default (as shipped)", study_dungeon_default, exp_curve),
        ("Study Dungeon memory model (as shipped)", study_dungeon_memory, exp_curve),
        ("Default rule, refitted", fitted_rule(simple, False), exp_curve),
        ("Refitted, with difficulty", fitted_rule(diff_exp, True), exp_curve),
        ("Refitted, with difficulty, power-law curve", fitted_rule(diff_pow, True), power_curve),
        ("MaiMemo DHP (reference, fitted on this data by its authors)", maimemo_dhp, exp_curve),
    ]
    print()
    print("| Rule | Log loss | RMSE | MAE |")
    print("|---|---|---|---|")
    for name, rule, curve in models:
        ll, rmse, mae = scores(test, rule, curve)
        print(f"| {name} | {ll:.4f} | {rmse:.4f} | {mae:.4f} |")

    h_new, known, up, down, h_wrong = simple
    print()
    print(f"Default rule, refitted: first half-life {h_new:.2f} days (x{known:.2f} if known at first sight), "
          f"right x{up:.2f}, wrong x{down:.2f}, health after wrong {h_wrong:.2f}")
    a0, a1, known, b0, b1, down, h_wrong = diff_exp
    print("Refitted with difficulty (exponential): first half-life "
          + ", ".join(f"d{d} {math.exp(a0 + a1 * (d - 5)):.2f}d" for d in (1, 5, 10))
          + f"; right x" + ", ".join(f"d{d} {math.exp(b0 + b1 * (d - 5)):.2f}" for d in (1, 5, 10))
          + f"; wrong x{down:.2f}; health after wrong {h_wrong:.2f}; known at first sight x{known:.2f}")

    for name, rule, curve in models[1:2] + models[4:5]:
        print()
        print(f"Calibration, {name} (held-out):")
        print("| Predicted | Average predicted | Average recalled | Share of reviews |")
        print("|---|---|---|---|")
        for k, pred, obs, share in calibration(test, rule, curve):
            print(f"| {k * 20}-{k * 20 + 20}% | {pred:.2f} | {obs:.2f} | {share:.1%} |")


if __name__ == "__main__":
    main()
