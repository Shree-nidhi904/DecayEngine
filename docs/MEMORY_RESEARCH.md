# How Study Dungeon's memory model was chosen

A complete account of the research behind Study Dungeon's memory model: why it was needed, which data was tried and why, what went wrong, how the final test was made fair, what it found, and what changed in the app.

![The research in five steps](memory-research/journey.svg)

**In one paragraph.** Study Dungeon guesses how much of each fact you still remember. Its two rules were hand-picked and had never been checked. We tested them on real review data from two apps. On Duolingo's data the test could not tell good rules from bad ones, so we moved to MaiMemo's research dataset, which records real forgetting with full review histories. After auditing our own first attempt and fixing two problems, we ran a fair test on 165,020 learners whose data was never used to fit anything. Both of Study Dungeon's rules did worse than simply guessing the average. The open-source model **FSRS-6** did best, and with its published default numbers it now runs Study Dungeon's memory model.

**Contents**

1. [Why this was needed](#1-why-this-was-needed)
2. [The question](#2-the-question)
3. [First try: Duolingo](#3-first-try-duolingo)
4. [Choosing a better dataset](#4-choosing-a-better-dataset)
5. [MaiMemo: what the data is](#5-maimemo-what-the-data-is)
6. [First benchmark on MaiMemo](#6-first-benchmark-on-maimemo)
7. [Auditing our own experiment](#7-auditing-our-own-experiment)
8. [The fair test](#8-the-fair-test)
9. [Results](#9-results)
10. [The decision](#10-the-decision)
11. [What changed in Study Dungeon](#11-what-changed-in-study-dungeon)
12. [Limitations](#12-limitations)
13. [What could come next](#13-what-could-come-next)
14. [Reproduce it](#14-reproduce-it)
15. [Credits and licences](#15-credits-and-licences)

---

## 1. Why this was needed

Study Dungeon turns facts into monsters that weaken as you forget them. Under the hood, each fact has a health from 0 to 100 that falls over time. The rule that decides how fast it falls is a guess about human memory, and Study Dungeon had two:

- **The standard rule:** health halves every "half-life". A right answer doubles the half-life; a wrong one halves it and drops health to 45. The first half-life is 2, 5 or 10 days, depending on whether you said you knew the fact.
- **The memory model** (an optional switch in Settings): a right answer helps more when the fact was nearly forgotten (the "spacing effect"), and every fact has a difficulty.

Every number in both rules was chosen by hand, and the app said so honestly. But Study Dungeon makes claims that depend on them, such as "if you do nothing, in the next 7 days 1 fact weakens and 1 dies". If the rule is wrong, those claims are wrong. So the rules had to be tested against how people actually forget.

## 2. The question

> Which memory model best predicts whether a learner will remember something after a given gap, given what happened in their earlier reviews, for learners it has never seen?

"Never seen" matters: a model can always be tuned to fit the data it was tuned on. The only honest test is on data kept aside.

## 3. First try: Duolingo

### Why Duolingo first

| Reason | Detail |
|---|---|
| Free and instant | One public file, no sign-up |
| Famous | Behind Duolingo's own scheduling research (Settles and Meeder, ACL 2016) |
| Same maths as Study Dungeon | Duolingo's "half-life regression" predicts recall as `2^(−days ÷ half-life)`, exactly Study Dungeon's curve, so the rule could be tested directly |
| Big | 13 million learning traces |

### What the data is

Each row is one word practised in one Duolingo session: how long since the learner last saw the word, how many times they had seen it and got it right before, and **the share of that session's exercises on the word they got right**. 3,000,000 rows were used, with a stable 20% of learners held out.

### What happened

The standard rule did worse than always guessing the average (89.6%):

| Prediction | Error (RMSE) | Error (MAE) |
|---|---|---|
| Always guess the average | 0.275 | 0.176 |
| Study Dungeon standard rule | 0.355 | 0.187 |
| Same formula, numbers refitted | 0.292 | 0.122 |

And this picture explains why the data could not settle the question:

![Duolingo recall barely changes with the prediction](memory-research/duolingo-flat.svg)

Whatever the rule predicted, from 6% to 98%, learners got 85 to 90% right. Even the best-fitted version of the formula could not beat "always 90%" on squared error. Duolingo's exercises are short and guided (they often show choices), Duolingo itself picks when words come back, and a session score is not the same as recalling an answer cold. **Recall in this data barely depends on time**, so it cannot separate a good memory model from a bad one.

| Duolingo: pros | Duolingo: cons |
|---|---|
| Free, instant, famous, big | Session accuracy, not single recall |
| Same formula as Study Dungeon | Guided exercises inflate recall |
| Real learners | Recall barely falls with time: cannot rank models |
| | Only counts of past answers, not their order |

**What we kept from it:** the standard rule is far too pessimistic (it predicts 6% where 85% is recalled). Full details stay in [CALIBRATION.md](CALIBRATION.md).

## 4. Choosing a better dataset

We needed data where people actually forget, with each learner's full review history and the result of every review. The candidates:

| Dataset | What it is | Verdict |
|---|---|---|
| **MaiMemo memory logs** | 220 million vocabulary reviews from a spaced-repetition app, released for research, with each learner's full history and the authors' own model and code | **Chosen.** Open download, built for exactly this question |
| Anki review logs (10,000 collections) | Real flashcard reviews, the closest match to Study Dungeon | Not used yet: access requires accepting terms, and redistribution is not allowed. Best for a later replication |
| Duolingo traces | Practice sessions | Already tried: too flat to judge |
| EdNet, Junyi Academy | Answers to school exercises | Not recall of learned facts: solving problems also involves learning new skills |
| "Memory from nonsense syllables to novels" (2024 survey of 916 studies) | Average retention curves from lab studies | Useful to challenge the shape of the curve, but no per-review histories |

## 5. MaiMemo: what the data is

MaiMemo is a Chinese app for learning English vocabulary. Its team published the data with a research paper on review scheduling (Ye, Su and Cao, KDD 2022).

**The raw log** (11 GB, 226 million rows) has one row per review:

| Column | Meaning |
|---|---|
| `u` | Anonymous learner id |
| `w` | The English word |
| `i` | Which review of this word this is |
| `t_history` | Days between each earlier review. The first is always 0, the first time the word was shown |
| `r_history` | Whether each earlier review was recalled (1) or not (0). The first is always 0, the first showing |
| `delta_t` | Days since the last review |
| `r` | Whether this review was recalled |

**The curves file** groups those reviews: for each word difficulty and each exact review history, the share recalled after each gap, and how many reviews that share is based on. It has 71,699 points from 193 million reviews.

**Word difficulty** (1 to 10) is not a dictionary rating. It is measured: the share of learners who recalled the word one day after first seeing it. 85% or more is difficulty 1, then one step per 5 points, down to 10 below 45%.

In this data people really do forget, and how fast depends strongly on the word:

![Recall falls with time, faster for harder words](memory-research/maimemo-forgetting.svg)

There is one trap. Pooled together, recall seems to *rise* with the gap:

![Pooled recall rises with the gap](memory-research/maimemo-selection.svg)

That is because MaiMemo schedules words it thinks are strong for long gaps, so long gaps are full of easy cases. A fair comparison has to look within each exact review history, never at the pooled curve.

| MaiMemo: pros | MaiMemo: cons |
|---|---|
| Real forgetting, varying with time and difficulty | One domain: English vocabulary, Chinese-speaking learners |
| Every learner's full, ordered history | The app chose the gaps, so they are not random |
| 220 million reviews, about 828,000 learners | Recalled-or-not only, no "hard" or "easy" ratings |
| Authors' model and code published (MIT) | Data licence is non-commercial (CC BY-NC 4.0) |
| Open download | Curves file keeps only points with 100+ reviews |

## 6. First benchmark on MaiMemo

The first benchmark (script `scripts/memory-benchmark.py`) replayed every history through each rule and compared predictions with the real recall, holding out 20% of histories. Results:

| Rule | Log loss (lower is better) |
|---|---|
| Always guess the average | 0.540 |
| Study Dungeon standard rule | 0.646 |
| Study Dungeon memory model | 0.758 |
| MaiMemo's own model, DHP | 0.507 |

Both of Study Dungeon's rules were worse than guessing the average, and the memory model was worse than the standard rule. MaiMemo's own model, **DHP**, looked best. But its published numbers had been fitted on this whole dataset, including the part we held out, so its score was flattering. Before trusting anything, we audited our own experiment.

## 7. Auditing our own experiment

Every step was checked against the data, and two problems turned up:

| Check | Result |
|---|---|
| Is each history counted once? | Yes: no duplicates, and the review count always matches the history length |
| Are all points of a history kept together in the split? | Yes |
| Does the first answer of a history mean "did not know it"? | **No.** It is always 0, in all 71,699 rows: it marks the first showing. Our "known at first sight" setting never applied. Scores were unaffected; the description was wrong |
| Can related histories end up on both sides? | **Yes.** 76% of held-out histories had their one-review-shorter version in the training data. They come from the same learners and words, so held-out scores were optimistic |
| Are fitted numbers and the baseline from training data only? | Yes |
| Are scores weighted by the number of reviews? | Yes |

## 8. The fair test

### Three ways to hold data back

![Three ways to split the data](memory-research/splits.svg)

The primary test splits **by learner**, built from the raw 11 GB log: a stable 20% of learner ids (165,020 learners) is held out, and none of their reviews is used to fit anything. Even word difficulty was recomputed from the training learners only. Reviews of words without enough training data, and histories longer than 24 reviews, were left out (10.1 million reviews, 4.4%).

### The nine models

| Model | In plain words | Pros | Cons |
|---|---|---|---|
| Always the average | Predict the same number for everything | The bar any model must beat | Knows nothing |
| Study Dungeon standard rule | Halve every half-life, ×2 on right, ×½ on wrong | Simple | Hand-picked numbers |
| Study Dungeon memory model (old) | Spacing effect and difficulty, hand-picked | Right ideas | Hand-picked numbers |
| Old rule's shape, refitted | Same kind of rule, numbers learned from data | Simple, fitted | Too simple: ignores how forgotten a fact was |
| Same, power-law curve | As above, with a long-tailed curve | Better curve | Still ignores how forgotten it was |
| DHP, authors' procedure | MaiMemo's model, refitted on training learners exactly as its authors did | Faithful reproduction | Needs word difficulty measured across many learners |
| DHP, fitted by likelihood | DHP's formula, all numbers fitted to the data directly | DHP at its best | Same need for word difficulty |
| FSRS-6, default numbers | The open-source FSRS-6 model, with its published defaults, never fitted to this data | Learns each fact's difficulty from your own answers; MIT licence | 21 numbers; more complex |
| FSRS-6, refitted | FSRS-6 with its numbers fitted to MaiMemo | FSRS at its best here | Numbers carry MaiMemo's non-commercial licence |

DHP's published numbers are also shown, as a reference that has seen all the data.

### How models were scored

- **Log loss** (the main score) measures how surprised a model is by what actually happened. Saying "95% sure" and being wrong costs a lot; honest uncertainty costs little. Lower is better.
- **RMSE and MAE** measure the average gap between predicted and actual recall.
- **Calibration** asks whether "70%" really means 70%: predictions are grouped, and each group's average prediction is compared with what really happened.
- **Confidence intervals** come from a bootstrap: the held-out histories are resampled 2,000 times and every score is recomputed, which shows how much a result could move by chance. Models are compared on the same resamples, so their differences get intervals too.

## 9. Results

### On 165,020 learners never used for fitting

![Model comparison on held-out learners](memory-research/models.svg)

| Model | Log loss (95% interval) | Error (RMSE) | Error (MAE) |
|---|---|---|---|
| Study Dungeon memory model (old) | 0.784 (0.769 to 0.798) | 0.382 | 0.364 |
| Study Dungeon standard rule | 0.664 (0.644 to 0.684) | 0.301 | 0.268 |
| Always the average | 0.507 (0.487 to 0.529) | 0.135 | 0.113 |
| Old rule's shape, refitted | 0.500 (0.485 to 0.515) | 0.107 | 0.085 |
| Same, power-law curve | 0.490 (0.475 to 0.505) | 0.098 | 0.082 |
| DHP, authors' procedure | 0.478 (0.461 to 0.495) | 0.077 | 0.048 |
| DHP, fitted by likelihood | 0.468 (0.451 to 0.484) | 0.063 | 0.048 |
| **FSRS-6, default numbers** | **0.469 (0.450 to 0.489)** | **0.071** | **0.052** |
| FSRS-6, refitted | 0.461 (0.444 to 0.478) | 0.047 | 0.036 |
| *DHP, published numbers (has seen all data)* | *0.478* | *0.077* | *0.048* |

### Does "70%" mean 70%?

![Calibration on held-out learners](memory-research/calibration-user.svg)

FSRS-6 sits on the diagonal: in every group its average prediction is within about 2 points of what really happened. The standard rule is far off: where it said 23%, learners recalled 58%; where it said 56%, they recalled 82%.

### By length of the gap (log loss)

| Model | 1 day | 2–3 days | 4–7 days | 8–30 days | 31+ days |
|---|---|---|---|---|---|
| Always the average | 0.682 | 0.497 | 0.447 | 0.431 | 0.392 |
| Study Dungeon standard rule | 0.918 | 0.642 | 0.542 | 0.599 | 0.473 |
| DHP, authors' procedure | 0.613 | 0.492 | 0.438 | 0.410 | 0.330 |
| FSRS-6, default numbers | 0.625 | 0.483 | 0.410 | 0.397 | 0.323 |
| FSRS-6, refitted | 0.606 | 0.480 | 0.406 | 0.389 | 0.324 |

The ranking holds at every gap length.

### The other two splits agree

| Model | By history group | By history family (6 families: wide intervals) |
|---|---|---|
| Always the average | 0.512 | 0.545 |
| Study Dungeon standard rule | 0.659 | 0.714 |
| DHP, authors' procedure | 0.477 | 0.521 |
| FSRS-6, default numbers | 0.471 | 0.500 |
| FSRS-6, refitted | 0.462 | 0.493 |

### What the results say

1. **Study Dungeon's rules were wrong.** Both are worse than guessing the average, on every split and at every gap.
2. **The idea they missed:** how much a review strengthens a memory depends on how much had been forgotten. Refitting the simple rule without that idea barely beats the average.
3. **DHP genuinely generalises.** Refitted from scratch on training learners, its numbers come back close to the published ones (3.83, −0.54, −0.13, 0.98 against 3.81, −0.53, −0.13, 0.97) and it scores the same on new learners (0.4778 against 0.4779).
4. **FSRS-6 beats DHP**, and with its default numbers, never fitted to this data, it matches DHP fitted directly on it.
5. **The top models are close** (within 0.017 log loss), while the gap to Study Dungeon's old rules is about 0.2. So the choice among them rests on practical grounds.

The full numbers are in [DHP_VALIDATION.md](DHP_VALIDATION.md) and [dhp-validation/](dhp-validation).

## 10. The decision

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| Keep the old rules | No work | Worse than guessing the average | No |
| Refit the old rule's numbers | Small change | Still barely beats the average | No |
| DHP | Generalises well; published research | Needs word difficulty measured across thousands of learners, which Study Dungeon's user-written facts cannot have | No |
| FSRS-6 refitted on MaiMemo | Best score | Tuned to vocabulary; numbers carry a non-commercial licence | No |
| **FSRS-6 with its published defaults** | Top-tier score; best-calibrated family; learns each fact's difficulty from your own answers; MIT licence; fitted on other data and still generalises | More complex than the old rule | **Chosen** |

## 11. What changed in Study Dungeon

**Code.** `apps/study-dungeon/src/policy-memory.ts` now implements FSRS-6, ported from the official py-fsrs library. The engine is untouched (`scripts/check-engine-unchanged.sh` still passes), the standard rule is unchanged, and the saved data keeps the same shape, so switching between the two never loses a fact.

**Health.** FSRS-6's forgetting curve has a long tail: real people rarely fall to 10% recall, so with the old thresholds facts would almost never die. Health now shows predicted recall on a review-target scale, so the creatures, the thresholds and the wording stay the same:

![Health shows predicted recall](memory-research/health-scale.svg)

90% recall is FSRS's usual review target, so a creature turning "weak" now means "time to review". A wrong answer still drops health to 45: that is gameplay, not part of FSRS.

**What it looks like.** A fact you were shaky on, left alone:

![Old rule against FSRS-6](memory-research/old-vs-new.svg)

FSRS-6 asks for the first review much sooner, as the MaiMemo data does.

**A bug caught on the way.** The engine stores a fact's health and re-bases it every time it settles the fact (about once a minute). The first FSRS version restarted the forgetting curve at each re-base, so decay would have depended on how often the app ticked. It was fixed by finding where on its curve a fact is from its stored health and continuing from there, and a property test now checks that settling more or less often never changes the curve.

**Tests.**

- Golden values from the official py-fsrs library: predicted recall, next stability after right and wrong answers, next difficulty, and starting values.
- The engine's own policy check (health between 0 and 100, never rising, the same answer twice).
- Properties: decay does not depend on how often the engine settles; a later right answer always helps more; difficulty stays in 1 to 10.
- The Settings text now says what the model is, and its worked example (10 days becomes 74 when nearly forgotten, 12 straight away) is checked by a test.
- All 917 Study Dungeon tests pass.

**Unchanged:** the engine, the standard rule (still the default), saved data, every other app.

## 12. Limitations

- **One domain.** English vocabulary, Chinese-speaking learners, one app. Study Dungeon's own users and their facts may behave differently.
- **The app chose the gaps.** MaiMemo decided when each word came back, so gaps are not random.
- **Aggregated curves.** Points with fewer than 100 reviews are not in the curves, so rare histories are underrepresented. 4.4% of raw reviews were left out of the learner split.
- **Words are shared.** The split separates learners, not words: the same word appears on both sides (its difficulty was computed from training learners only).
- **Recalled or not.** MaiMemo has no "hard" or "easy" ratings, which FSRS normally uses.
- **Fitting.** Numerical fits can stop short of the best possible numbers; a few FSRS numbers ended on their limits.
- **The family split** held out only 6 families, so its intervals are too wide to use.
- **Health is a design choice.** The 90% and 70% marks for "weak" and "dead" are game design, not research.

## 13. What could come next

1. **Replicate on Anki review logs** (after accepting their terms), to test real flashcards.
2. **Fit FSRS to each learner** once they have enough reviews of their own; FSRS supports this.
3. **Use the standard rule's lessons:** it is still the default, and it is still too pessimistic. Making FSRS-6 the default is a product decision for later.

## 14. Reproduce it

The data is not in this repository; download it from the links below.

```bash
# Duolingo (first try)
python3 scripts/calibrate-memory.py learning_traces.13m.csv

# MaiMemo, first benchmark (forgetting-curve file)
python3 scripts/memory-benchmark.py opensource_dataset_forgetting_curve.tsv

# MaiMemo, fair test: group and family splits (needs numpy and scipy)
python3 scripts/validate-dhp.py opensource_dataset_forgetting_curve.tsv --split group

# MaiMemo, fair test by learner: build the split from the raw log, then validate
python3 scripts/aggregate-maimemo-raw.py opensource_dataset.tsv split/
python3 scripts/validate-dhp.py --train split/train_users.tsv --test split/test_users.tsv

# The figures on this page
python3 docs/memory-research/make-figures.py opensource_dataset_forgetting_curve.tsv
```

## 15. Credits and licences

- **MaiMemo data:** Junyao Ye, Jingyong Su and Yilong Cao, "A Stochastic Shortest Path Algorithm for Optimizing Spaced Repetition Scheduling", KDD 2022. [doi:10.7910/DVN/VAGUL0](https://doi.org/10.7910/DVN/VAGUL0), CC BY-NC 4.0. Code: [maimemo/SSP-MMC](https://github.com/maimemo/SSP-MMC), MIT.
- **Duolingo data:** Burr Settles and Brendan Meeder, "A Trainable Spaced Repetition Model for Language Learning", ACL 2016. [doi:10.7910/DVN/N8XJME](https://doi.org/10.7910/DVN/N8XJME), CC BY-NC 4.0.
- **FSRS-6:** the open-spaced-repetition project, [py-fsrs](https://github.com/open-spaced-repetition/py-fsrs), MIT. Study Dungeon uses its published default parameters, which were not fitted on MaiMemo's data.
- The research data licences are non-commercial; they are not permission for commercial use.
