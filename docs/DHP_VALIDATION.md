# Does DHP generalise? A fair test of memory models for Study Dungeon

**Question.** Which memory model best predicts whether a learner will recall a previously learned item after a given gap, given its review history, on learners it has never seen?

**Short answer.** DHP does generalise: refitted on training data only, it scores the same as its authors' published parameters. But it is not the best model. FSRS-6 is better on every split, with the best calibration, and it needs no population-wide word difficulty, which Study Dungeon cannot supply for facts its users write. Both shipped Study Dungeon rules are far worse than simply predicting the average. **Recommendation: replace Study Dungeon's memory model with FSRS-6, using FSRS's published default parameters, after a product-level review.** Nothing in the app has been changed.

The earlier report, [CALIBRATION.md](CALIBRATION.md), is kept as it was; section 1 below lists what this audit found wrong with it.

## 1. Audit of the earlier experiment

Checked against the data and the code of `scripts/memory-benchmark.py`, `scripts/calibrate-memory.py` and [CALIBRATION.md](CALIBRATION.md):

| Check | Finding |
|---|---|
| History group | `(difficulty, t_history, r_history)`. Correct: `i` always equals the history length plus one (0 exceptions in 71,699 rows), and no `(group, delta_t)` point is duplicated. |
| First entry of a history | **Wrong in the earlier report.** `r_history` always starts with 0 (all 71,699 rows): it marks the first sight, not "did not know it". The earlier "known at first sight" mapping never applied, and its fitted multiplier was unidentifiable. Scores were unaffected; the description was wrong. |
| 80/20 split | A stable hash of the whole group, so all points of a group stay together. Correct. |
| Leakage between related histories | **Present.** 10,111 of the 13,239 held-out groups (76%) had their one-review-shorter prefix in training. These come from the same learners and words, so held-out scores were optimistic. Fixed below by splitting by user. |
| Training-only quantities | Fitted parameters and the average baseline used training groups only. Correct. DHP's published parameters were fitted on all data and are labelled as an in-sample reference. |
| Weights | Every score weighted by `total_cnt`. Correct. |
| Log loss | Each point counted as `total_cnt × p_recall` recalls and `total_cnt × (1 − p_recall)` lapses. Correct. |
| Duolingo script | Splits by user, baseline from training only. It uses the first 3 million rows (the earliest days), bins time into 6 steps per doubling and rounds recall to 0.05, and reports no log loss. These approximations are stated in CALIBRATION.md. |

## 2. Data

- **MaiMemo student memory logs** (Ye, Su and Cao, "A Stochastic Shortest Path Algorithm for Optimizing Spaced Repetition Scheduling", KDD 2022), [doi:10.7910/DVN/VAGUL0](https://doi.org/10.7910/DVN/VAGUL0), **CC BY-NC 4.0**. English vocabulary learned by Chinese-speaking learners in the MaiMemo app.
  - `opensource_dataset_forgetting_curve.tsv`: 71,699 aggregated curve points from 193 million reviews (groups with at least 100 reviews per point).
  - `opensource_dataset.tsv` (raw, 11 GB): 226 million reviews, one row per user and word review, with anonymised user ids.
- The authors' code ([maimemo/SSP-MMC](https://github.com/maimemo/SSP-MMC), MIT licence) was read for DHP's equations, preprocessing and fitting procedure.
- **FSRS-6** equations and default parameters were ported from [py-fsrs](https://github.com/open-spaced-repetition/py-fsrs) (`fsrs/scheduler.py`, MIT licence).

## 3. Method

**Splits.**

1. **By user (primary).** From the raw logs, a stable 20% of user ids is held out: 662,812 training users, 165,020 held-out users. Every review of a user is on one side. Word difficulty was recomputed from training users only, exactly as MaiMemo defines it: a word's share recalled one day after first sight, over at least 100 such reviews, binned from 1 (85% or more) to 10 (below 45%). 16,094 words got a difficulty; reviews of other words and histories longer than 24 reviews were left out (10.1 million reviews, 4.4%). Curves were then built per side in the published format (points with at least 100 reviews). Held-out: 18,018 histories, 29.0 million reviews.
2. **By history group** (as before, for comparison; related histories cross sides).
3. **By history family** (all histories sharing their first real review on one side). Leak-free within the aggregated file, but MaiMemo's first gap takes few values, so only 6 families were held out: its confidence intervals are not informative.

**Models.** All fitted on training data only.

| Model | What it is |
|---|---|
| Training average | Always predict the average recall |
| Study Dungeon default | As shipped: half-life ×2 on right, ×0.5 and health 45% on wrong |
| Study Dungeon memory model | As shipped (spacing effect and difficulty, hand-picked) |
| Shape, refitted (exponential / power-law) | Study Dungeon's update rule with difficulty, refitted; exponential or FSRS power-law curve |
| DHP, authors' procedure | The published two-stage procedure, rerun on training groups: per-group half-lives by weighted least squares, then weighted regressions for the recall and the forget updates (same filters: groups over 1,000 reviews; recall rows with no lapse after first sight), and the start half-life refitted from training first-sight curves |
| DHP, by likelihood | DHP's equations with all 10 parameters fitted by minimising training log loss |
| FSRS-6, default | py-fsrs's published default parameters. Recall maps to Good, a lapse to Again; the first sight maps to Again (chosen on training data) |
| FSRS-6, refitted | All 21 parameters fitted by minimising training log loss |
| DHP, published | The authors' parameters, fitted on all data: an in-sample reference only |

**Scores.** Log loss (main), RMSE and MAE, weighted by reviews. 95% confidence intervals from a paired bootstrap (2,000 resamples) over held-out units: history groups for the user and group splits, families for the family split.

Scripts: [`scripts/aggregate-maimemo-raw.py`](../scripts/aggregate-maimemo-raw.py) (user split from the raw logs, standard library) and [`scripts/validate-dhp.py`](../scripts/validate-dhp.py) (models, fits, bootstrap and charts; needs numpy and scipy). Neither downloads anything. Full outputs: [user](dhp-validation/results-user.md), [group](dhp-validation/results-group.md), [family](dhp-validation/results-family.md).

## 4. Results

### Split by user (primary)

Held-out: 165,020 users, 18,018 histories, 29.0 million reviews. Lower is better.

| Model | Log loss (95% CI) | vs average (95% CI) | RMSE | MAE |
|---|---|---|---|---|
| Training average | 0.507 (0.487 to 0.529) | 0 | 0.135 | 0.113 |
| Study Dungeon default, shipped | 0.664 (0.644 to 0.684) | +0.157 (+0.143 to +0.171) | 0.301 | 0.268 |
| Study Dungeon memory model, shipped | 0.784 (0.769 to 0.798) | +0.277 (+0.258 to +0.295) | 0.382 | 0.364 |
| Shape, refitted, exponential | 0.500 (0.485 to 0.515) | −0.007 (−0.017 to +0.003) | 0.107 | 0.085 |
| Shape, refitted, power-law | 0.490 (0.475 to 0.505) | −0.017 (−0.026 to −0.008) | 0.098 | 0.082 |
| DHP, authors' procedure | 0.478 (0.461 to 0.495) | −0.029 (−0.037 to −0.022) | 0.077 | 0.048 |
| DHP, by likelihood | 0.468 (0.451 to 0.484) | −0.039 (−0.046 to −0.032) | 0.063 | 0.048 |
| FSRS-6, default parameters | 0.469 (0.450 to 0.489) | −0.038 (−0.043 to −0.032) | 0.071 | 0.052 |
| **FSRS-6, refitted** | **0.461 (0.444 to 0.478)** | **−0.046 (−0.053 to −0.039)** | **0.047** | **0.036** |
| *DHP, published (in-sample)* | *0.478 (0.462 to 0.495)* | *−0.029* | *0.077* | *0.048* |

Paired differences from the best (FSRS-6, refitted), with 95% CIs: DHP by likelihood +0.0067 (+0.0051 to +0.0081); FSRS-6 default +0.0079 (+0.0050 to +0.0114); DHP authors' procedure +0.0168 (+0.0140 to +0.0196). All exclude zero.

**By days since the last review (log loss, user split):**

| Model | 1 day | 2–3 days | 4–7 days | 8–30 days | 31+ days |
|---|---|---|---|---|---|
| Training average | 0.682 | 0.497 | 0.447 | 0.431 | 0.392 |
| Study Dungeon default, shipped | 0.918 | 0.642 | 0.542 | 0.599 | 0.473 |
| DHP, authors' procedure | 0.613 | 0.492 | 0.438 | 0.410 | 0.330 |
| DHP, by likelihood | 0.608 | 0.486 | 0.420 | 0.397 | 0.328 |
| FSRS-6, default parameters | 0.625 | 0.483 | 0.410 | 0.397 | 0.323 |
| FSRS-6, refitted | 0.606 | 0.480 | 0.406 | 0.389 | 0.324 |
| Share of held-out reviews | 23.7% | 23.5% | 21.3% | 24.5% | 6.9% |

**Calibration (user split).** FSRS-6 refitted is within about 2 points of the observed recall in every bin; the shipped default predicts 23% where 58% was recalled and 56% where 82% was.

![Calibration on held-out users](dhp-validation/calibration-user.svg)

### The other two splits agree

| Model | Group split, log loss (95% CI) | Family split, log loss (6 units: CI not informative) |
|---|---|---|
| Training average | 0.512 (0.477 to 0.552) | 0.545 |
| Study Dungeon default, shipped | 0.659 (0.624 to 0.698) | 0.714 |
| DHP, authors' procedure | 0.477 (0.448 to 0.508) | 0.521 |
| DHP, by likelihood | 0.467 (0.438 to 0.497) | 0.500 |
| FSRS-6, default parameters | 0.471 (0.435 to 0.508) | 0.500 |
| FSRS-6, refitted | 0.462 (0.432 to 0.494) | 0.493 |
| DHP, published (in-sample) | 0.476 (0.446 to 0.507) | 0.521 |

## 5. What the results say

- **DHP generalises.** Refitted from scratch on training users with the authors' own procedure, its coefficients come back close to the published ones (recall 3.83, −0.54, −0.13, 0.98 against 3.81, −0.53, −0.13, 0.97) and its held-out score is the same (0.4778 against 0.4779). The published fit was not overfitted.
- **But DHP is not the best model.** FSRS-6 refitted beats every other model on all three splits, and the difference is statistically clear. FSRS-6 with its default parameters, which never saw this data, is as good as DHP fitted by likelihood on it.
- **The differences between the top models are small in practice** (0.007 to 0.017 log loss), compared with the gap to the shipped rules (about 0.2). Choosing among them should weigh calibration, generalisation and what the app can supply, not the last decimal.
- **FSRS-6 is the best calibrated**, and it does this without the population word difficulty that DHP is given: FSRS learns each item's difficulty from that learner's own answers.
- **Study Dungeon's shipped rules should be replaced.** Both are worse than predicting the average on every split, at every gap length. Refitting their shape helps but does not close the gap.

## 6. Recommended production model

**FSRS-6, with py-fsrs's published default parameters, as Study Dungeon's memory model.**

- **Accuracy:** in the top tier on held-out users (0.469 against 0.461 for FSRS refitted on this data and 0.468 for DHP by likelihood), and 0.195 better than the shipped default.
- **It fits what the app has.** DHP needs a word difficulty measured across thousands of learners; Study Dungeon's facts are written by each user, so that number does not exist. FSRS keeps a difficulty per fact, learned from the user's own answers.
- **Licensing is clean.** FSRS's default parameters and code are MIT-licensed and were not fitted on MaiMemo's CC BY-NC data. Parameters refitted on MaiMemo data would carry its non-commercial terms, so they are not recommended for shipping.
- **It generalises across sources.** The defaults were fitted on other learners' data and still beat DHP's own procedure on MaiMemo's learners.
- **Later:** FSRS supports fitting parameters to one user's own review history; that is a natural next step once a user has enough reviews.

## 7. Product implications

- **Where the change goes:** `apps/study-dungeon/src/policy-memory.ts` only. The engine is untouched, so `scripts/check-engine-unchanged.sh` stays green, and the policy stays pure and deterministic (FSRS needs no clock reads; replay and history work as now).
- **State per fact:** stability (days to 90% recall) and difficulty (1 to 10), replacing `halfLifeDays` and the hand-picked difficulty.
- **Answers:** right maps to Good, wrong to Again. Study Dungeon's "new / shaky / solid" starting choice can map to a first rating of Again, Hard or Good.
- **Keep predicted recall separate from creature health.** The health bar can show `100 × predicted recall`, but gameplay thresholds (when a fact is "weak" or "dead") are design choices: with FSRS, "weak" near 90% predicted recall would match FSRS's usual target, far higher than today's 60.
- **Difficulty in the UI:** FSRS's per-fact difficulty could appear on a fact card as "how hard this one is for you", which fits the monster theme.
- **Migration:** an existing fact's half-life maps to an FSRS stability with the same 90% point, `S = h × log2(1/0.9) ≈ 0.152 h`; difficulty starts at the memory model's value, or 5. Saved data keeps working under the default policy, which stays available.
- **Tests:** the memory-model tests change; the `checkPolicy` property tests (health in range, never rising, deterministic) apply unchanged.
- **Do not deploy** until it is reviewed, tested in the app, and the current user testing is finished.

## 8. Limitations and exclusions

- **One domain.** English vocabulary, Chinese-speaking learners, one app. Other kinds of facts, and Study Dungeon's own users, may behave differently. A replication on Anki review logs would test real flashcards; that dataset needs its access terms accepted first.
- **The app chose the gaps.** MaiMemo's scheduler decided when each word came back, so gaps are not random; models are compared on the gaps that occurred.
- **Aggregated curves.** Points with fewer than 100 reviews are not in the curves, on either side, so rare histories are underrepresented. Words without 100 training first-reviews (10.1 million reviews, 4.4%) were left out of the user split.
- **Words are shared between sides.** The user split separates learners, not words: the same word can appear in training and held-out data. Word difficulty was computed from training users only.
- **Binary answers.** MaiMemo records recalled or not; FSRS normally uses four ratings. FSRS's short-term (same-day) branch never applies, because every gap here is at least one day.
- **Fitting.** Likelihood fits used L-BFGS-B with numerical gradients and bounds; a few FSRS parameters ended on their bounds, so a better optimum may exist. The bootstrap resamples history groups (user and group splits), which does not capture correlation between groups that share learners or words.
- **The family split** held out only 6 families; its point estimates agree with the others but its intervals are not informative.
- **Licences.** MaiMemo and Duolingo data: CC BY-NC 4.0 (attribution to Ye, Su and Cao 2022; Settles and Meeder 2016); not permission for commercial use. SSP-MMC code and py-fsrs: MIT. The data files are not in this repository.
