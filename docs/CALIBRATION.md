# Study Dungeon's memory rules against real review data

> **Superseded by [DHP_VALIDATION.md](DHP_VALIDATION.md)**, which audits this report, fixes two problems in it (the first entry of every MaiMemo history marks the first sight, and related histories leaked across the split), and tests on held-out users. This page is kept as it was.

Study Dungeon predicts how much of a fact you still remember. Its default rule says recall halves every half-life: the first half-life is 2 days (10 if you already knew the fact), a right answer doubles it, a wrong one halves it and drops health to 45, within 1 to 180 days. The optional memory model adds a spacing effect and a per-fact difficulty. All of these numbers were chosen by hand. This page tests them on two public datasets.

## 1. MaiMemo: real forgetting curves (main benchmark)

**Data.** MaiMemo student memory logs (Ye, Su and Cao, KDD 2022), CC BY-NC 4.0: <https://doi.org/10.7910/DVN/VAGUL0>. The file used is the aggregated forgetting curves: 71,699 points from 193 million vocabulary reviews. Each point gives, for words of a difficulty from 1 to 10 with a given review history (the gaps between reviews and whether each was recalled), the share recalled after a further number of days.

**Method.** Each history is replayed through each rule to predict recall. Whole histories are held out (a stable 20%: 13,241 histories, 39 million reviews), so fitted rules are scored on histories they never saw. Scores are weighted by the number of reviews. Log loss is the main score, because it rewards honest probabilities. For Study Dungeon, a word known at first sight starts as "solid" and an unknown one as "new". Script: [`scripts/memory-benchmark.py`](../scripts/memory-benchmark.py) (standard library only; it reads a local copy of the data and downloads nothing).

**Results (held-out, lower is better):**

| Rule | Log loss | RMSE | MAE |
|---|---|---|---|
| Always predict the average | 0.540 | 0.136 | 0.123 |
| Study Dungeon default, as shipped | 0.646 | 0.261 | 0.219 |
| Study Dungeon memory model, as shipped | 0.758 | 0.346 | 0.308 |
| Default rule, refitted | 0.564 | 0.147 | 0.124 |
| Refitted, with word difficulty | 0.553 | 0.133 | 0.115 |
| Refitted, with difficulty and a power-law curve | 0.541 | 0.127 | 0.112 |
| MaiMemo's DHP model (reference) | **0.507** | **0.068** | **0.036** |

The DHP row uses its authors' published parameters, which were fitted on this same dataset, held-out histories included, so it is an upper reference, not a fair rival.

**Refitted values.** The default rule, refitted: first half-life 3.2 days (3 times longer if known at first sight), ×2.17 on a right answer, ×0.74 on a wrong one, health after a wrong answer 0.85. With difficulty, the first half-life runs from 5.7 days for the easiest words to 1.7 days for the hardest.

**How the shipped default's predictions compare with real recall:**

| Predicted recall | Average predicted | Average recalled | Share of reviews |
|---|---|---|---|
| 20 to 40% | 28% | 71% | 11.8% |
| 40 to 60% | 51% | 83% | 28.2% |
| 60 to 80% | 70% | 73% | 51.0% |
| 80 to 100% | 90% | 88% | 9.0% |

## 2. Duolingo: practice sessions (secondary)

**Data.** Duolingo's half-life regression traces (Settles and Meeder, ACL 2016), CC BY-NC 4.0: <https://doi.org/10.7910/DVN/N8XJME>. The first 3,000,000 rows, with a stable 20% of learners held out. Script: [`scripts/calibrate-memory.py`](../scripts/calibrate-memory.py).

| Prediction | RMSE | MAE |
|---|---|---|
| Always the average (89.6%) | 0.275 | 0.176 |
| Study Dungeon default, as shipped | 0.355 | 0.187 |
| Default shape, refitted | 0.292 | 0.122 |

Where the shipped default predicts 6% recall, these learners recalled 85%. In this data recall stays at 85 to 90% almost regardless of the gap, so it cannot separate good rules from bad ones; it is kept as a second, different platform.

## What it means

- **Both shipped rules are miscalibrated and too pessimistic.** On both datasets they score worse than always predicting the average. Where the default says 28% is left, learners recalled 71%. A wrong answer is the main cause: the shipped rules halve the half-life and drop health to 45, while the data says a miss costs far less (×0.74, health 0.85).
- **The memory model, as shipped, is worse than the default**, not better.
- **Refitting the same simple rule helps a lot but is not enough.** With difficulty and a power-law curve it only matches the average on log loss.
- **What works on this data is DHP's idea:** how much a right answer strengthens a memory depends on how much had been forgotten at that moment (the spacing effect) and on the word's difficulty, and a lapse sets the half-life from its old value rather than simply halving it.

These results come from vocabulary learning in one app; other kinds of facts may behave differently. A replication on Anki review logs would test real flashcards.
