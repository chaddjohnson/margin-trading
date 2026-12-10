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

## After C21 (2026-12-10T16:00:58Z)

- **Used so far (ledger, pilot included):** 5.5956 GPU-job hours and 42,765,093 requested evaluations over 48 jobs. Every
  outcome is complete, and none is unpaired. `verify` 234/234 seals.
- **C21 symbol jobs:** 2.8693 h and 20,916,251 requested. The one-round projection was 11 × 0.6227 h = 6.85 h and
  22.41 M, so observed/projected is 0.42 for hours and 0.93 for requested.
- **Replicate rounds:** GDX fired round 1, and its round 2 was not fired. The other 10 symbols had no round
  (`results/rounds/C21/*.json`).
- **Remaining, worst case (2 rounds, unscaled):** 11 × (D23 0.8090 + D24 0.8790) h = 18.57 h, and
  11 × (2.217 + 2.226) M = 48.87 M. The remaining slice is ≈ 0.03 h.
- **Projected campaign total, worst case:** ≈ 24.2 GPU-job hours (ceiling 40) and ≈ 91.7 M requested (ceiling 220 M).
  This fits.
- **Throughput-scaled:** ≈ 5.60 + 0.42 × 18.57 ≈ 13.4 h.
- **Disk:** 245 GiB free.
- **Decision:** continue with `fold C23`.
