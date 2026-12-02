# Full output: group split

Produced by `scripts/validate-dhp.py` on Dec 2, 2026. See [DHP_VALIDATION.md](../DHP_VALIDATION.md).

## group split
train: 53,314 histories, 155,330,886 reviews; held-out: 13,327 histories, 38,075,162 reviews, 13,327 bootstrap units

| Model | Train log loss | Held-out log loss (95% CI) | vs average (95% CI) | RMSE (95% CI) | MAE (95% CI) |
|---|---|---|---|---|---|
| Always the training average | 0.5564 | 0.5123 (0.4772 to 0.5515) | +0.0000 (+0.0000 to +0.0000) | 0.1428 (0.1214 to 0.1661) | 0.1197 (0.1031 to 0.1400) |
| Study Dungeon default (shipped) | 0.6671 | 0.6586 (0.6236 to 0.6983) | +0.1463 (+0.1181 to +0.1767) | 0.2959 (0.2789 to 0.3151) | 0.2652 (0.2482 to 0.2835) |
| Study Dungeon memory model (shipped) | 0.7659 | 0.7677 (0.7422 to 0.7979) | +0.2554 (+0.2206 to +0.2907) | 0.3718 (0.3547 to 0.3896) | 0.3542 (0.3364 to 0.3724) |
| Study Dungeon shape, refitted, exponential | 0.5542 | 0.5119 (0.4834 to 0.5418) | -0.0004 (-0.0230 to +0.0201) | 0.1210 (0.1024 to 0.1408) | 0.0957 (0.0801 to 0.1112) |
| Study Dungeon shape, refitted, power-law | 0.5446 | 0.4999 (0.4716 to 0.5290) | -0.0124 (-0.0328 to +0.0052) | 0.1105 (0.0978 to 0.1242) | 0.0923 (0.0809 to 0.1040) |
| DHP, refitted with the authors' procedure (train only) | 0.5191 | 0.4768 (0.4476 to 0.5080) | -0.0355 (-0.0528 to -0.0204) | 0.0745 (0.0661 to 0.0840) | 0.0466 (0.0383 to 0.0565) |
| DHP, fitted by likelihood (train only) | 0.5088 | 0.4669 (0.4381 to 0.4971) | -0.0454 (-0.0628 to -0.0313) | 0.0610 (0.0563 to 0.0655) | 0.0460 (0.0400 to 0.0515) |
| FSRS-6, default parameters (first sight = Again) | 0.5297 | 0.4706 (0.4350 to 0.5083) | -0.0417 (-0.0525 to -0.0314) | 0.0766 (0.0527 to 0.1019) | 0.0524 (0.0382 to 0.0694) |
| FSRS-6, refitted (train only) | 0.5094 | 0.4623 (0.4317 to 0.4943) | -0.0499 (-0.0654 to -0.0371) | 0.0525 (0.0434 to 0.0618) | 0.0400 (0.0325 to 0.0484) |
| DHP, published parameters (in-sample reference) | 0.5179 | 0.4755 (0.4463 to 0.5067) | -0.0368 (-0.0540 to -0.0218) | 0.0729 (0.0646 to 0.0823) | 0.0452 (0.0371 to 0.0547) |

Best held-out model (excluding the in-sample reference): FSRS-6, refitted (train only)
- Always the training average minus best: +0.0497 (95% CI +0.0371 to +0.0654)
- Study Dungeon default (shipped) minus best: +0.1969 (95% CI +0.1744 to +0.2217)
- Study Dungeon memory model (shipped) minus best: +0.3060 (95% CI +0.2767 to +0.3365)
- Study Dungeon shape, refitted, exponential minus best: +0.0498 (95% CI +0.0389 to +0.0617)
- Study Dungeon shape, refitted, power-law minus best: +0.0377 (95% CI +0.0297 to +0.0460)
- DHP, refitted with the authors' procedure (train only) minus best: +0.0145 (95% CI +0.0091 to +0.0210)
- DHP, fitted by likelihood (train only) minus best: +0.0045 (95% CI +0.0013 to +0.0076)
- FSRS-6, default parameters (first sight = Again) minus best: +0.0081 (95% CI +0.0020 to +0.0162)

Held-out log loss by days since the last review:
| Model | 1 day | 2-3 days | 4-7 days | 8-30 days | 31+ days |
|---|---|---|---|---|---|
| Always the training average | 0.7003 | 0.4916 | 0.4420 | 0.4350 | 0.4001 |
| Study Dungeon default (shipped) | 0.9252 | 0.6281 | 0.5315 | 0.5914 | 0.4677 |
| Study Dungeon memory model (shipped) | 0.9494 | 0.7067 | 0.6540 | 0.7641 | 0.7943 |
| Study Dungeon shape, refitted, exponential | 0.6172 | 0.5201 | 0.4476 | 0.4909 | 0.3804 |
| Study Dungeon shape, refitted, power-law | 0.6191 | 0.5055 | 0.4349 | 0.4638 | 0.3820 |
| DHP, refitted with the authors' procedure (train only) | 0.6184 | 0.4818 | 0.4202 | 0.4111 | 0.3376 |
| DHP, fitted by likelihood (train only) | 0.6132 | 0.4802 | 0.4017 | 0.3943 | 0.3333 |
| FSRS-6, default parameters (first sight = Again) | 0.6398 | 0.4771 | 0.3945 | 0.3956 | 0.3282 |
| FSRS-6, refitted (train only) | 0.6188 | 0.4738 | 0.3911 | 0.3877 | 0.3287 |
| DHP, published parameters (in-sample reference) | 0.6177 | 0.4814 | 0.4183 | 0.4089 | 0.3365 |
| Share of held-out reviews | 23.7% | 25.8% | 24.6% | 20.7% | 5.3% |

Fitted parameters (train only):
- DHP, authors' procedure: start c0=0.928 c1=0.0506; recall 3.695, -0.504, -0.141, 0.903; forget -0.042, -0.040, 0.368, -0.241 (309 recall rows, 1545 forget rows)
- DHP, likelihood: 0.930, 0.050, 4.616, -0.933, -0.010, 1.515, 0.166, -0.069, 0.537, 0.049
- DHP, published:  0.925, 0.050, 3.810, -0.534, -0.127, 0.970, -0.041, -0.041, 0.377, -0.227
- Shape, exponential: 1.089, -0.164, 0.833, -0.007, -0.215, 2.089
- FSRS-6, refitted: 0.055, 1.293, 2.307, 8.296, 1.200, 0.976, 2.767, 0.002, 1.720, 0.280, 0.403, 1.893, 0.001, 0.191, 1.474, 0.601, 1.873, 0.558, 0.182, 0.066, 0.180

Calibration chart: docs/dhp-validation/calibration-group.svg
Calibration, Study Dungeon default (shipped):
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 10-20% | 0.141 | 0.863 | 0.0% |
| 20-30% | 0.226 | 0.572 | 18.6% |
| 30-40% | 0.353 | 0.768 | 6.6% |
| 40-50% | 0.439 | 0.833 | 11.1% |
| 50-60% | 0.559 | 0.826 | 31.4% |
| 60-70% | 0.649 | 0.868 | 7.1% |
| 70-80% | 0.733 | 0.891 | 16.0% |
| 80-90% | 0.857 | 0.861 | 4.7% |
| 90-100% | 0.955 | 0.910 | 4.5% |
Calibration, Study Dungeon shape, refitted, exponential:
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 0-10% | 0.037 | 0.361 | 0.1% |
| 10-20% | 0.176 | 0.406 | 0.3% |
| 20-30% | 0.241 | 0.433 | 0.3% |
| 30-40% | 0.369 | 0.510 | 3.8% |
| 40-50% | 0.465 | 0.568 | 7.5% |
| 50-60% | 0.562 | 0.723 | 4.1% |
| 60-70% | 0.671 | 0.767 | 21.4% |
| 70-80% | 0.755 | 0.833 | 23.0% |
| 80-90% | 0.861 | 0.866 | 19.9% |
| 90-100% | 0.959 | 0.879 | 19.6% |
Calibration, FSRS-6, refitted (train only):
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 30-40% | 0.380 | 0.325 | 0.0% |
| 40-50% | 0.480 | 0.454 | 2.9% |
| 50-60% | 0.555 | 0.556 | 12.7% |
| 60-70% | 0.661 | 0.655 | 2.7% |
| 70-80% | 0.760 | 0.772 | 16.3% |
| 80-90% | 0.846 | 0.844 | 45.5% |
| 90-100% | 0.922 | 0.921 | 19.9% |
