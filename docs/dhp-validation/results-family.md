# Full output: family split

Produced by `scripts/validate-dhp.py` on Dec 2, 2026. See [DHP_VALIDATION.md](../DHP_VALIDATION.md).

## family split
train: 59,527 histories, 178,203,254 reviews; held-out: 7,114 histories, 15,202,794 reviews, 6 bootstrap units

| Model | Train log loss | Held-out log loss (95% CI) | vs average (95% CI) | RMSE (95% CI) | MAE (95% CI) |
|---|---|---|---|---|---|
| Always the training average | 0.5478 | 0.5453 (0.3413 to 0.5955) | +0.0000 (+0.0000 to +0.0000) | 0.1461 (0.1368 to 0.1791) | 0.1215 (0.1080 to 0.1769) |
| Study Dungeon default (shipped) | 0.6613 | 0.7139 (0.5648 to 1.3660) | +0.1685 (+0.1531 to +0.9865) | 0.3142 (0.2988 to 0.6697) | 0.2808 (0.2662 to 0.6592) |
| Study Dungeon memory model (shipped) | 0.7608 | 0.8296 (0.7647 to 1.1671) | +0.2843 (+0.2491 to +0.7875) | 0.3890 (0.3639 to 0.6095) | 0.3698 (0.3469 to 0.6004) |
| Study Dungeon shape, refitted, exponential | 0.5465 | 0.5313 (0.2603 to 0.5974) | -0.0141 (-0.0810 to +0.1155) | 0.0870 (0.0811 to 0.2733) | 0.0670 (0.0665 to 0.2539) |
| Study Dungeon shape, refitted, power-law | 0.5366 | 0.5196 (0.2551 to 0.5844) | -0.0257 (-0.0861 to +0.0453) | 0.0867 (0.0726 to 0.2047) | 0.0712 (0.0634 to 0.1932) |
| DHP, refitted with the authors' procedure (train only) | 0.5081 | 0.5205 (0.2284 to 0.5922) | -0.0248 (-0.1129 to -0.0033) | 0.0961 (0.0259 to 0.1065) | 0.0667 (0.0145 to 0.0795) |
| DHP, fitted by likelihood (train only) | 0.5006 | 0.5003 (0.2265 to 0.5675) | -0.0451 (-0.1148 to -0.0280) | 0.0700 (0.0233 to 0.0773) | 0.0479 (0.0152 to 0.0559) |
| FSRS-6, default parameters (first sight = Again) | 0.5196 | 0.4999 (0.2328 to 0.5655) | -0.0454 (-0.1085 to -0.0300) | 0.0747 (0.0434 to 0.0805) | 0.0609 (0.0376 to 0.0667) |
| FSRS-6, refitted (train only) | 0.5007 | 0.4932 (0.2482 to 0.5532) | -0.0522 (-0.0930 to -0.0422) | 0.0479 (0.0392 to 0.1049) | 0.0357 (0.0284 to 0.0941) |
| DHP, published parameters (in-sample reference) | 0.5086 | 0.5213 (0.2273 to 0.5934) | -0.0241 (-0.1140 to -0.0021) | 0.0970 (0.0244 to 0.1075) | 0.0671 (0.0130 to 0.0804) |

Best held-out model (excluding the in-sample reference): FSRS-6, refitted (train only)
- Always the training average minus best: +0.0602 (95% CI +0.0422 to +0.0930)
- Study Dungeon default (shipped) minus best: +0.2971 (95% CI +0.1954 to +1.0294)
- Study Dungeon memory model (shipped) minus best: +0.4046 (95% CI +0.2914 to +0.8304)
- Study Dungeon shape, refitted, exponential minus best: +0.0414 (95% CI +0.0121 to +0.1584)
- Study Dungeon shape, refitted, power-law minus best: +0.0268 (95% CI +0.0069 to +0.0878)
- DHP, refitted with the authors' procedure (train only) minus best: +0.0132 (95% CI -0.0336 to +0.0390)
- DHP, fitted by likelihood (train only) minus best: -0.0019 (95% CI -0.0345 to +0.0143)
- FSRS-6, default parameters (first sight = Again) minus best: +0.0011 (95% CI -0.0231 to +0.0123)

Held-out log loss by days since the last review:
| Model | 1 day | 2-3 days | 4-7 days | 8-30 days | 31+ days |
|---|---|---|---|---|---|
| Always the training average | 0.7006 | 0.5056 | 0.4708 | 0.4462 | 0.4025 |
| Study Dungeon default (shipped) | 0.9183 | 0.6738 | 0.5787 | 0.6120 | 0.5226 |
| Study Dungeon memory model (shipped) | 0.9431 | 0.7520 | 0.7297 | 0.8094 | 0.8843 |
| Study Dungeon shape, refitted, exponential | 0.6256 | 0.5097 | 0.4875 | 0.4836 | 0.3881 |
| Study Dungeon shape, refitted, power-law | 0.6299 | 0.4976 | 0.4644 | 0.4562 | 0.3828 |
| DHP, refitted with the authors' procedure (train only) | 0.6334 | 0.4980 | 0.4840 | 0.4438 | 0.3454 |
| DHP, fitted by likelihood (train only) | 0.6285 | 0.4793 | 0.4505 | 0.4090 | 0.3298 |
| FSRS-6, default parameters (first sight = Again) | 0.6380 | 0.4746 | 0.4374 | 0.4097 | 0.3315 |
| FSRS-6, refitted (train only) | 0.6200 | 0.4793 | 0.4338 | 0.4029 | 0.3375 |
| DHP, published parameters (in-sample reference) | 0.6337 | 0.4989 | 0.4854 | 0.4447 | 0.3452 |
| Share of held-out reviews | 33.2% | 20.2% | 21.3% | 19.4% | 5.9% |

Fitted parameters (train only):
- DHP, authors' procedure: start c0=0.928 c1=0.0506; recall 3.968, -0.604, -0.115, 1.007; forget -0.013, -0.054, 0.377, -0.222 (460 recall rows, 2168 forget rows)
- DHP, likelihood: 0.931, 0.051, 4.644, -0.914, -0.021, 1.505, 0.224, -0.105, 0.525, 0.038
- DHP, published:  0.925, 0.050, 3.810, -0.534, -0.127, 0.970, -0.041, -0.041, 0.377, -0.227
- Shape, exponential: 1.139, -0.148, 0.832, -0.006, -0.235, 2.033
- FSRS-6, refitted: 0.055, 1.293, 2.307, 8.296, 1.104, 0.569, 2.696, 0.004, 1.761, 0.281, 0.373, 1.990, 0.001, 0.185, 1.383, 0.601, 1.873, 0.552, 0.146, 0.066, 0.178

Calibration chart: docs/dhp-validation/calibration-family.svg
Calibration, Study Dungeon default (shipped):
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 10-20% | 0.162 | 0.880 | 0.1% |
| 20-30% | 0.227 | 0.584 | 26.4% |
| 30-40% | 0.347 | 0.749 | 9.8% |
| 40-50% | 0.434 | 0.837 | 10.0% |
| 50-60% | 0.541 | 0.813 | 25.2% |
| 60-70% | 0.649 | 0.862 | 7.1% |
| 70-80% | 0.727 | 0.867 | 11.8% |
| 80-90% | 0.861 | 0.849 | 4.6% |
| 90-100% | 0.952 | 0.908 | 5.0% |
Calibration, Study Dungeon shape, refitted, exponential:
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 0-10% | 0.044 | 0.349 | 0.2% |
| 10-20% | 0.161 | 0.396 | 0.3% |
| 20-30% | 0.263 | 0.438 | 0.4% |
| 30-40% | 0.345 | 0.461 | 0.7% |
| 40-50% | 0.460 | 0.500 | 3.3% |
| 50-60% | 0.549 | 0.565 | 6.4% |
| 60-70% | 0.627 | 0.634 | 21.0% |
| 70-80% | 0.748 | 0.785 | 17.4% |
| 80-90% | 0.853 | 0.858 | 27.5% |
| 90-100% | 0.964 | 0.876 | 22.7% |
Calibration, FSRS-6, refitted (train only):
| Predicted | Average predicted | Average recalled | Share |
|---|---|---|---|
| 30-40% | 0.380 | 0.341 | 0.2% |
| 40-50% | 0.475 | 0.469 | 3.6% |
| 50-60% | 0.554 | 0.558 | 18.6% |
| 60-70% | 0.663 | 0.676 | 6.3% |
| 70-80% | 0.756 | 0.770 | 25.9% |
| 80-90% | 0.847 | 0.867 | 36.1% |
| 90-100% | 0.917 | 0.951 | 9.4% |
