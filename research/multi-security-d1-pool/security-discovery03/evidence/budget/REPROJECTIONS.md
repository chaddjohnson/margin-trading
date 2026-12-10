# SD03 continuation (AM1): budget reprojections at fold boundaries

These are not sealed. They are written at each fold boundary (brief §5) from the ledger `results/ledger.jsonl` and the
per-symbol expectation of the sizing record in force, `results/plan/sizing-AM1.json` (`symbolExpected`, L = 3).
The worst case assumes 2 replicate rounds for every remaining symbol-cutoff and the unscaled sizing expectation.
The throughput-scaled figure applies the ratio of observed to projected hours in the completed folds.

## After C19 (2026-12-10T12:43:29Z)

- **Used so far (ledger, pilot included):** 2.6954 GPU-job hours and 21,828,976 requested evaluations, over 26 jobs (4
  pilot, 11 C19 symbol, 11 C19 slice). Every outcome is complete and every job is paired.
- **C19 against the projection:** the 11 symbol jobs took 2.4566 h and 21,159,531 requested. The sizing projected
  0.4963 h and 2,018,903 requested per symbol at one round (5.46 h and 22.21 M). Observed/projected is 0.45 for hours and
  0.95 for requested. No replicate round fired: all 11 `results/rounds/C19/<SYM>-1.json` records have `fired: false`.
- **Remaining, worst case (2 rounds, unscaled):** 11 × (D21 0.6715 + D23 0.8090 + D24 0.8790) h = 25.95 h, and
  11 × (2.197 + 2.217 + 2.226) M = 73.04 M. Remaining slices are ≈ 0.1 h and ≈ 0.05 M.
- **Projected campaign total, worst case:** ≈ 28.7 GPU-job hours (ceiling 40) and ≈ 94.9 M requested (ceiling 220 M).
  This fits.
- **Throughput-scaled:** ≈ 2.70 + 0.45 × 25.95 ≈ 14.4 h.
- **Disk:** 249 GiB free (reserve 100 GiB, warning 120 GiB).
- **Decision:** continue with `fold C21`.
