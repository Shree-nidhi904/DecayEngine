"""Compare Study Dungeon's default memory rule with real review data.

Data: Duolingo's half-life regression learning traces (Settles and Meeder,
ACL 2016), CC BY-NC 4.0: https://doi.org/10.7910/DVN/N8XJME
This script never downloads anything. Pass it a local CSV (or a prefix of one):

    python3 scripts/calibrate-memory.py path/to/learning_traces.csv

Each row is one word reviewed in one session: how long since it was last seen
(delta, seconds), how often it was seen and answered right before
(history_seen, history_correct), and the share answered right this session
(p_recall). Study Dungeon's default rule (apps/study-dungeon/src/policy.ts)
predicts recall as 2^(-days / half-life), with a first half-life of 2 days that
doubles on a right answer and halves on a wrong one, kept between 1 and 180 days.

Models compared on held-out learners (a stable 20% of user ids):
  - mean:    always predict the average recall seen in training
  - default: Study Dungeon's rule as shipped
  - fitted:  the same shape, with the first half-life and the two multipliers
             fitted to the training learners (the 1 to 180 day limits kept)

Pure standard library (no numpy), so it runs anywhere Python 3 does.
"""

import csv
import math
import sys
import zlib
from collections import Counter

DAY = 86400.0
CAP = 30  # counts above this are grouped (rare)
BINS_PER_DOUBLING = 6  # delta bins: 6 per doubling of time, from 1 minute up


def delta_bin(days):
    minutes = max(days * 1440.0, 1.0)
    return int(math.log2(minutes) * BINS_PER_DOUBLING)


def bin_days(b):
    # Centre of the bin, in days.
    return (2 ** ((b + 0.5) / BINS_PER_DOUBLING)) / 1440.0


def load(path):
    train, test = Counter(), Counter()
    rows = 0
    with open(path, newline="") as f:
        for r in csv.DictReader(f):
            seen = int(r["history_seen"])
            right = int(r["history_correct"])
            key = (
                min(right, CAP),
                min(seen - right, CAP),
                delta_bin(float(r["delta"]) / DAY),
                round(float(r["p_recall"]) * 20) / 20,
            )
            held_out = zlib.crc32(r["user_id"].encode()) % 5 == 0
            (test if held_out else train)[key] += 1
            rows += 1
    return train, test, rows


def predict(h0, up, down, right, wrong, days):
    h = min(180.0, max(1.0, h0 * (up ** right) * (down ** wrong)))
    p = 2.0 ** (-days / h)
    return min(0.9999, max(0.0001, p))


def mae(groups, model):
    total = err = 0.0
    for (right, wrong, b, p), n in groups.items():
        err += abs(p - model(right, wrong, bin_days(b))) * n
        total += n
    return err / total


def rmse(groups, model):
    total = err = 0.0
    for (right, wrong, b, p), n in groups.items():
        err += (p - model(right, wrong, bin_days(b))) ** 2 * n
        total += n
    return math.sqrt(err / total)


def fit(train):
    # Coordinate search on (first half-life, multiplier when right, multiplier when wrong).
    params = [2.0, 2.0, 0.5]
    ranges = [(0.05, 180.0), (1.0, 8.0), (0.05, 1.0)]

    # Squared error rewards a calibrated probability; absolute error would
    # reward always predicting the typical answer (most sessions are all right).
    def score(ps):
        return rmse(train, lambda r, w, d: predict(ps[0], ps[1], ps[2], r, w, d))

    best = score(params)
    for _ in range(4):
        for i, (lo, hi) in enumerate(ranges):
            # Golden-section search on a log scale for parameter i.
            a, b = math.log(lo), math.log(hi)
            g = (math.sqrt(5) - 1) / 2
            for _ in range(22):
                c, d = b - g * (b - a), a + g * (b - a)
                pc, pd = list(params), list(params)
                pc[i], pd[i] = math.exp(c), math.exp(d)
                if score(pc) < score(pd):
                    b = d
                else:
                    a = c
            cand = list(params)
            cand[i] = math.exp((a + b) / 2)
            s = score(cand)
            if s < best:
                best, params = s, cand
    return params


def calibration(groups, model):
    # Predicted recall in 5 bins against the recall actually seen.
    bins = {}
    for (right, wrong, b, p), n in groups.items():
        q = model(right, wrong, bin_days(b))
        k = min(int(q * 5), 4)
        s = bins.setdefault(k, [0.0, 0.0, 0])
        s[0] += q * n
        s[1] += p * n
        s[2] += n
    total = sum(s[2] for s in bins.values())
    out = []
    for k in sorted(bins):
        pred, obs, n = bins[k]
        out.append((f"{k * 20}-{k * 20 + 20}%", pred / n, obs / n, n / total))
    return out


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    train, test, rows = load(sys.argv[1])
    n_train, n_test = sum(train.values()), sum(test.values())
    mean = sum(p * n for (_, _, _, p), n in train.items()) / n_train

    def default(r, w, d):
        return predict(2.0, 2.0, 0.5, r, w, d)

    h0, up, down = fit(train)

    def fitted(r, w, d):
        return predict(h0, up, down, r, w, d)

    print(f"rows: {rows:,} (train {n_train:,}, held-out {n_test:,})")
    print(f"mean recall (train): {mean:.3f}")
    print()
    print("| Model | First half-life | Right answer | Wrong answer | RMSE | MAE |")
    print("|---|---|---|---|---|---|")
    m = lambda r, w, d: mean
    print(f"| Always predict the mean | | | | {rmse(test, m):.3f} | {mae(test, m):.3f} |")
    print(f"| Study Dungeon default | 2 days | x2 | x0.5 | {rmse(test, default):.3f} | {mae(test, default):.3f} |")
    print(f"| Same shape, fitted | {h0:.1f} days | x{up:.2f} | x{down:.2f} | {rmse(test, fitted):.3f} | {mae(test, fitted):.3f} |")
    for name, model in (("Study Dungeon default", default), ("Same shape, fitted", fitted)):
        print()
        print(f"Calibration, {name} (held-out):")
        print("| Predicted | Mean predicted | Mean observed | Share of reviews |")
        print("|---|---|---|---|")
        for label, pred, obs, share in calibration(test, model):
            print(f"| {label} | {pred:.2f} | {obs:.2f} | {share:.1%} |")


if __name__ == "__main__":
    main()
