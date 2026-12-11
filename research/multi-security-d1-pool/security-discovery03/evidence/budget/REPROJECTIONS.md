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

## After C23 (2026-12-11T15:17:14Z)

- **Used so far (ledger, pilot included):** 9.4666 GPU-job hours and 64,896,045 requested evaluations over 70 jobs. Every
  outcome is complete, and none is unpaired. `verify` 357/357 seals.
- **C23 symbol jobs:** 3.8386 h and 22,110,054 requested. The one-round projection was 11 × 0.7502 h = 8.25 h and
  22.61 M, so observed/projected is 0.47 for hours and 0.98 for requested.
- **Replicate rounds:** round 1 fired for DE, ITB, KBE, XBI and XLV. Round 2 fired for XBI only (`results/rounds/C23/*.json`).
- **Remaining, worst case (2 rounds, unscaled):** C24 11 × 0.8790 h = 9.67 h and 11 × 2.226 M = 24.49 M. The
  `chains` stage is a CPU replay of sealed choices and books no GPU-job hours.
- **Projected campaign total, worst case:** ≈ 19.1 GPU-job hours (ceiling 40) and ≈ 89.4 M requested (ceiling 220 M).
  This fits.
- **Disk:** 241 GiB free.
- **Decision:** continue with `chains`, then `fold C24`.
- **Gap:** the C23 chain ended 2026-12-10T20:17:48Z. The session watcher was lost when the previous session ended, so the next
  stage was launched only after a recovery at 2026-12-11T15:17:14Z. No work was lost or rerun.

## Final (after chains and C24; 2026-12-11T22:47:33Z)

- **Unit:** `msd1sd03-chain-chains-C24` ran 2026-12-11T15:17:37Z → 19:53:40Z. `chains` ran 15:17:37Z → 15:20:46Z (CPU replay
  of sealed choices). C24 then ran its 11 symbol jobs and `select-C24`. The log ends "chain fold C24 complete".
- **C24:** 11 jobs, 4.1476 h and 22,494,301 requested. Round 1 fired for ITB, KBE, SLV, XBI and XLB. Round 2 fired for KBE only.
- **Campaign total (ledger, pilot included):** 81 jobs, all complete and paired. **13.6142 GPU-job hours** (ceiling 40,
  planning 32.1) and **87,390,346 requested evaluations** (85,231,926 fresh + 2,158,420 hits; ceiling 220 M, planning
  165 M). `verify` 458/458 seals.
- **Disk:** 236 GiB free. It never fell below the 120 GiB warning.
