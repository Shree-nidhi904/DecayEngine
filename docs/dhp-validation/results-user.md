# Full output: user split

Produced by `scripts/validate-dhp.py` on Dec 2, 2026. See [DHP_VALIDATION.md](../DHP_VALIDATION.md).

## split by user (separate files)
train: 55,552 histories, 153,421,735 reviews; held-out: 18,018 histories, 28,961,724 reviews, 18,018 bootstrap units

| Model | Train log loss | Held-out log loss (95% CI) | vs average (95% CI) | RMSE (95% CI) | MAE (95% CI) |
|---|---|---|---|---|---|
| Always the training average | 0.5480 | 0.5067 (0.4870 to 0.5285) | +0.0000 (+0.0000 to +0.0000) | 0.1351 (0.1240 to 0.1459) | 0.1131 (0.1038 to 0.1227) |
| Study Dungeon default (shipped) | 0.6657 | 0.6639 (0.6444 to 0.6843) | +0.1571 (+0.1434 to +0.1706) | 0.3009 (0.2913 to 0.3100) | 0.2683 (0.2585 to 0.2774) |
| Study Dungeon memory model (shipped) | 0.7660 | 0.7836 (0.7685 to 0.7978) | +0.2768 (+0.2581 to +0.2950) | 0.3821 (0.3724 to 0.3917) | 0.3639 (0.3538 to 0.3737) |
| Study Dungeon shape, refitted, exponential | 0.5444 | 0.5000 (0.4849 to 0.5149) | -0.0068 (-0.0167 to +0.0032) | 0.1066 (0.0990 to 0.1143) | 0.0848 (0.0780 to 0.0917) |
| Study Dungeon shape, refitted, power-law | 0.5347 | 0.4900 (0.4747 to 0.5051) | -0.0167 (-0.0257 to -0.0078) | 0.0982 (0.0927 to 0.1038) | 0.0818 (0.0765 to 0.0871) |
| DHP, refitted with the authors' procedure (train only) | 0.5095 | 0.4778 (0.4614 to 0.4947) | -0.0290 (-0.0369 to -0.0215) | 0.0768 (0.0725 to 0.0816) | 0.0475 (0.0431 to 0.0526) |
| DHP, fitted by likelihood (train only) | 0.5007 | 0.4677 (0.4514 to 0.4841) | -0.0390 (-0.0464 to -0.0315) | 0.0630 (0.0606 to 0.0655) | 0.0482 (0.0458 to 0.0508) |
| FSRS-6, default parameters (first sight = Again) | 0.5183 | 0.4690 (0.4498 to 0.4889) | -0.0378 (-0.0428 to -0.0322) | 0.0712 (0.0606 to 0.0826) | 0.0520 (0.0453 to 0.0599) |
| FSRS-6, refitted (train only) | 0.5004 | 0.4611 (0.4443 to 0.4780) | -0.0457 (-0.0525 to -0.0390) | 0.0465 (0.0427 to 0.0505) | 0.0356 (0.0324 to 0.0390) |
| DHP, published parameters (in-sample reference) | 0.5096 | 0.4779 (0.4615 to 0.4948) | -0.0289 (-0.0368 to -0.0214) | 0.0770 (0.0726 to 0.0817) | 0.0476 (0.0432 to 0.0527) |

Best held-out model (excluding the in-sample reference): FSRS-6, refitted (train only)
- Always the training average minus best: +0.0456 (95% CI +0.0390 to +0.0525)
- Study Dungeon default (shipped) minus best: +0.2027 (95% CI +0.1898 to +0.2152)
- Study Dungeon memory model (shipped) minus best: +0.3225 (95% CI +0.3061 to +0.3389)
- Study Dungeon shape, refitted, exponential minus best: +0.0390 (95% CI +0.0346 to +0.0435)
- Study Dungeon shape, refitted, power-law minus best: +0.0290 (95% CI +0.0257 to +0.0323)
- DHP, refitted with the authors' procedure (train only) minus best: +0.0168 (95% CI +0.0140 to +0.0196)
- DHP, fitted by likelihood (train only) minus best: +0.0067 (95% CI +0.0051 to +0.0081)
- FSRS-6, default parameters (first sight = Again) minus best: +0.0079 (95% CI +0.0050 to +0.0114)

Held-out log loss by days since the last review:
| Model | 1 day | 2-3 days | 4-7 days | 8-30 days | 31+ days |
|---|---|---|---|---|---|
| Always the training average | 0.6823 | 0.4972 | 0.4468 | 0.4307 | 0.3919 |
| Study Dungeon default (shipped) | 0.9179 | 0.6420 | 0.5417 | 0.5991 | 0.4733 |
| Study Dungeon memory model (shipped) | 0.9516 | 0.7214 | 0.6725 | 0.7772 | 0.7833 |
| Study Dungeon shape, refitted, exponential | 0.6095 | 0.5110 | 0.4522 | 0.4637 | 0.3634 |
| Study Dungeon shape, refitted, power-law | 0.6115 | 0.5013 | 0.4389 | 0.4421 | 0.3627 |
| DHP, refitted with the authors' procedure (train only) | 0.6130 | 0.4915 | 0.4382 | 0.4103 | 0.3295 |
| DHP, fitted by likelihood (train only) | 0.6077 | 0.4858 | 0.4195 | 0.3965 | 0.3276 |
| FSRS-6, default parameters (first sight = Again) | 0.6250 | 0.4833 | 0.4102 | 0.3966 | 0.3231 |
| FSRS-6, refitted (train only) | 0.6062 | 0.4798 | 0.4063 | 0.3891 | 0.3235 |
| DHP, published parameters (in-sample reference) | 0.6131 | 0.4915 | 0.4383 | 0.4104 | 0.3295 |
| Share of held-out reviews | 23.7% | 23.5% | 21.3% | 24.5% | 6.9% |

Fitted parameters (train only):
- DHP, authors' procedure: start c0=0.927 c1=0.0506; recall 3.827, -0.539, -0.125, 0.978; forget -0.024, -0.045, 0.383, -0.212 (450 recall rows, 2001 forget rows)
- DHP, likelihood: 0.931, 0.050, 4.627, -0.930, -0.024, 1.492, 0.191, -0.093, 0.526, 0.030
- DHP, published:  0.925, 0.050, 3.810, -0.534, -0.127, 0.970, -0.041, -0.041, 0.377, -0.227
- Shape, exponential: 1.172, -0.154, 0.821, -0.006, -0.233, 2.004
- FSRS-6, refitted: 0.054, 1.293, 2.307, 8.296, 1.101, 0.011, 2.781, 0.005, 1.771, 0.284, 0.384, 2.075, 0.001, 0.183, 1.294, 0.601, 1.873, 0.557, 0.176, 0.066, 0.176

Calibration chart: docs/dhp-validation/calibration-user.svg
Calibration, Study Dungeon default (shipped):
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 10-20% | 0.163 | 0.898 | 0.1% |
| 20-30% | 0.226 | 0.575 | 16.7% |
| 30-40% | 0.344 | 0.773 | 9.2% |
| 40-50% | 0.442 | 0.846 | 11.0% |
| 50-60% | 0.557 | 0.821 | 28.9% |
| 60-70% | 0.649 | 0.875 | 9.0% |
| 70-80% | 0.728 | 0.876 | 16.5% |
| 80-90% | 0.855 | 0.868 | 4.5% |
| 90-100% | 0.952 | 0.916 | 4.0% |
Calibration, Study Dungeon shape, refitted, exponential:
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 0-10% | 0.048 | 0.365 | 0.2% |
| 10-20% | 0.163 | 0.407 | 0.2% |
| 20-30% | 0.261 | 0.446 | 0.4% |
| 30-40% | 0.362 | 0.478 | 1.1% |
| 40-50% | 0.464 | 0.530 | 3.7% |
| 50-60% | 0.556 | 0.630 | 8.5% |
| 60-70% | 0.656 | 0.743 | 17.1% |
| 70-80% | 0.751 | 0.827 | 23.6% |
| 80-90% | 0.850 | 0.865 | 25.3% |
| 90-100% | 0.954 | 0.880 | 19.9% |
Calibration, FSRS-6, refitted (train only):
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 30-40% | 0.379 | 0.357 | 0.1% |
| 40-50% | 0.474 | 0.461 | 2.3% |
| 50-60% | 0.555 | 0.552 | 11.7% |
| 60-70% | 0.662 | 0.672 | 3.6% |
| 70-80% | 0.759 | 0.770 | 16.0% |
| 80-90% | 0.850 | 0.847 | 47.2% |
| 90-100% | 0.918 | 0.918 | 19.1% |
