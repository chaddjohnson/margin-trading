# Amendments — QQQ multi-hour feasibility (append-only)

Each entry: ID, UTC time (from `date -u`), the change, why, which results existed when it was made, and its effect.
Criteria are never loosened after results they govern exist. Operational changes are `O*`, protocol changes `A*`.

(no amendments)

## O1 — slice-level memory cap applied at runtime (operational; 2026-11-30T09:37:23Z)

- **Change:** `systemctl --user set-property --runtime qqqmh.slice MemoryHigh=44G MemoryMax=48G MemorySwapMax=0` was
  applied at 2026-11-30T09:37:10Z; from then on every launch goes through `tools/qqq-multi-hour-feasibility/launch.sh`,
  which re-applies it before `systemd-run`.
- **Why:** the first three units (journal times: `qqqmh-pilot` synthetic pilot 09:29:50Z → 09:30:39Z, `qqqmh-eng`
  engineering gates 09:36:36Z → 09:36:49Z, and `qqqmh-analysis` from 09:36:56Z) were started with the limits on the *unit* (`-p MemoryHigh=44G -p
  MemoryMax=48G -p MemorySwapMax=0`) and `--slice=qqqmh.slice`, but the slice itself had no limit (PROTOCOL.md §13
  requires the aggregate cap on the slice). Each of those units was the only process in the slice (peaks 843 MB and
  1,005 MB for the first two), so the containment was equivalent; the running analysis unit was covered by the slice cap
  from 09:37:10Z (about 14 s after its start, at ≈ 0.8 GB).
- **Results existing:** the synthetic pilot (no market data), E2–E4 (equality counts), the analysis stage in progress.
- **Effect:** none on any result; containment disclosure only.

## A1 — lossless re-encoding of the sealed CSVs (reporting format; 2026-11-30T09:40:52Z)

- **Defect:** the frozen engine's CSV writer (`analysis.ts` `csv`) does not quote fields. Labels containing a comma —
  the M1 trailing-return bins such as `M1.L60.[+0.25,+0.5)%` and two liquidity labels (`minute dollar volume ($, close ×
  volume)`, `forward-5-minute total (ex post, descriptive)`) — produced rows with exactly one extra field in the sealed
  `results/market/summary.csv` (12,833 rows), `barriers.csv` (4,284), `event-counts.csv` (32),
  `results/execution/liquidity-dollar-volume.csv` (31) and `liquidity-participation.csv` (17). No computed value is affected;
  only the file encoding is ambiguous for a generic CSV reader.
- **Found:** while reading the first results (2026-11-30, after the market stage completed), before any report was written.
- **Change:** `tools/qqq-multi-hour-feasibility/repair-csv.py` (stdlib Python) writes RFC 4180 quoted copies to
  `results/market/clean/` and `results/execution/clean/`, joining the first two fields only when the row has exactly one
  extra field AND the joined label is a known comma label (M1 regular expression or the two fixed liquidity labels);
  anything else is refused. Each clean file is re-read and verified field by field (`results/market/clean/repair-record.json`,
  with both files' sha256). The sealed originals stay untouched; the frozen engine is not changed (its digest is unchanged).
- **Results existing:** the sealed liquidity and market stage outputs (first and only run).
- **Effect:** none on any value; reports and tables read the clean copies.

## A2 — two report-only supplementary checks (additive; 2026-11-30T09:56:45Z)

- **Change:** (1) `tools/qqq-multi-hour-feasibility/capacity-vgt-style.ts` computes, on D24, the earlier VGT study's capacity
  DEFINITION ($100,000 ÷ the median minute dollar volume of the 30 minutes before the decision, flag > 10 %) at every
  anchor k ≥ 30 (`results/execution/capacity-vgt-style.json`), so that brief question 2 can be answered on a common
  definition; (2) `tools/qqq-multi-hour-feasibility/exdate-check.py` counts events on ex-dividend sessions and the average
  price-only shortfall of overnight observations (`results/data/exdate-check.json`), which PROTOCOL.md §3 promised to label
  but the frozen engine does not flag per observation.
- **Why:** both are descriptive context for the execution and economics discussion; neither existed in the frozen panel.
- **Results existing:** all sealed stage outputs. Neither check changes, filters or reweights any of them; no criterion,
  cell or rubric changes. They are report-only and select nothing.
