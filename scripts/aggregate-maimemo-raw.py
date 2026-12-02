"""Turn MaiMemo's raw review logs into forgetting curves, split by user.

Data: MaiMemo student memory logs (Ye, Su and Cao, KDD 2022), CC BY-NC 4.0:
https://doi.org/10.7910/DVN/VAGUL0. Unpack opensource_dataset_raw.tsv.7z first
(11 GB). This script downloads nothing.

    python3 scripts/aggregate-maimemo-raw.py opensource_dataset.tsv OUT_DIR

The raw file has one row per review: user u, word w, review number i,
t_history, r_history, days since the last review delta_t, and the result r.

Every user is assigned to one side: a stable 20% of user ids are held out.
  Pass 1: each word's difficulty is recomputed from training users only, the
          same way as MaiMemo's published difficulties: the share recalled one
          day after first sight, over at least 100 such reviews; 85% or more
          is difficulty 1, then one step per 5 points, below 45% is 10.
          Words without enough training reviews are left out on both sides.
  Pass 2: reviews are counted per (difficulty, t_history, r_history, delta_t),
          separately for each side. As in MaiMemo's published curves, only
          points with at least 100 reviews and at most 24 reviews of a word
          are written.

Writes OUT_DIR/train_users.tsv and OUT_DIR/test_users.tsv, in the format of
opensource_dataset_forgetting_curve.tsv. Pure standard library.
"""

import math
import os
import sys
import zlib

MIN_FIRST = 100
MIN_POINT = 100
MAX_I = 24
SHARDS = 16


def held_out(user):
    return zlib.crc32(user.encode()) % 5 == 0


def difficulty(p):
    if p >= 0.85:
        return 1
    return min(10, 2 + int(math.floor((0.85 - p) / 0.05 + 1e-9)))


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    side = {}

    # Pass 1: first-review recall per word, training users only.
    first = {}
    with open(src) as f:
        next(f)
        for n, line in enumerate(f):
            u, w, i, t, r, dt, res = line.rstrip("\n").split("\t")
            if i == "2" and dt == "1":
                s = side.get(u)
                if s is None:
                    s = side[u] = held_out(u)
                if not s:
                    x = first.get(w)
                    if x is None:
                        first[w] = [1, int(res)]
                    else:
                        x[0] += 1
                        x[1] += int(res)
            if n % 20_000_000 == 0:
                print(f"pass 1: {n:,} rows", flush=True)
    diff = {w: difficulty(s / c) for w, (c, s) in first.items() if c >= MIN_FIRST}
    print(f"pass 1 done: {len(diff):,} words with a difficulty from training users", flush=True)

    # Pass 2: write each kept review to one of SHARDS files on disk (by its history), then
    # count one shard at a time, so memory holds only a fraction of the distinct histories.
    shard_dir = os.path.join(out, "shards")
    os.makedirs(shard_dir, exist_ok=True)
    shards = [open(os.path.join(shard_dir, f"{k}.tsv"), "w") for k in range(SHARDS)]
    skipped = kept = 0
    with open(src) as f:
        next(f)
        for n, line in enumerate(f):
            u, w, i, t, r, dt, res = line.rstrip("\n").split("\t")
            d = diff.get(w)
            if d is None or int(i) > MAX_I:
                skipped += 1
                continue
            s = side.get(u)
            if s is None:
                s = side[u] = held_out(u)
            shards[zlib.crc32(t.encode()) % SHARDS].write(f"{1 if s else 0}\t{d}\t{i}\t{t}\t{r}\t{dt}\t{res}\n")
            kept += 1
            if n % 20_000_000 == 0:
                print(f"pass 2: {n:,} rows", flush=True)
    for fh in shards:
        fh.close()
    print(f"pass 2 done: {kept:,} reviews kept, {skipped:,} left out (no training difficulty, or i > {MAX_I})", flush=True)
    print(f"users: {sum(1 for v in side.values() if not v):,} training, {sum(1 for v in side.values() if v):,} held out", flush=True)

    outs = [open(os.path.join(out, name), "w") for name in ("train_users.tsv", "test_users.tsv")]
    for fh in outs:
        fh.write("d\ti\tt_history\tr_history\tdelta_t\tp_recall\ttotal_cnt\n")
    totals = [[0, 0], [0, 0]]
    for k in range(SHARDS):
        counts = {}
        path = os.path.join(shard_dir, f"{k}.tsv")
        with open(path) as f:
            for line in f:
                side_, d, i, t, r, dt, res = line.rstrip("\n").split("\t")
                key = (side_, d, i, t, r, dt)
                counts[key] = counts.get(key, 0) + (1 << 32) + int(res)
        for (side_, d, i, t, r, dt), v in sorted(counts.items()):
            cnt, rec = v >> 32, v & 0xFFFFFFFF
            if cnt >= MIN_POINT:
                j = int(side_)
                outs[j].write(f"{d}\t{i}\t{t}\t{r}\t{dt}\t{rec / cnt:.4f}\t{cnt}\n")
                totals[j][0] += 1
                totals[j][1] += cnt
        os.remove(path)
        print(f"shard {k + 1}/{SHARDS} counted", flush=True)
    for fh in outs:
        fh.close()
    for name, (rows, reviews) in zip(("train_users.tsv", "test_users.tsv"), totals):
        print(f"{name}: {rows:,} points, {reviews:,} reviews", flush=True)

if __name__ == "__main__":
    main()
