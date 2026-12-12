# MSD1-SD04 — Amendments

Amendment log of PROTOCOL.md 1.0.0. The protocol is frozen by `results/protocol-freeze.json`; it is never edited after
the freeze. A change after the freeze is recorded here (id, date from the clock, reason, scope, effect on budgets and
records) before it takes effect; a code change after the freeze also needs a sealed code amendment
(`results/amendments/A<n>.json`, chained from the frozen code digest). Disclosures of as-run events (incidents, retries,
storage actions) are recorded here too.

**Head: AM2** (PROTOCOL.md 1.0.0 unchanged).

## AM1 — 2026-12-12 — incident I1 (the interruption test did not interrupt) and code amendment A1

- **What happened.** The pilot chain (unit `sd04-pilot`, started 2026-12-12T16:05:29Z) sealed pilot-negative,
  pilot-D19, pilot-D24, pilot-D19-rerun and pilot-D24-rerun (both reruns identical to their references). The
  interruption test `pilot-D19-stop` requested a stop after 150 fresh evaluations, but its 281 items were one call that
  fit one GPU batch: the pool lets the batch in flight finish, the call returned complete, and the test failed closed
  ("the interruption test did not stop"; job `sd04-pilot-D19-stop` ended `complete`, 281 requested + 29 gate charge,
  12.8 s, ledger-counted). No record was sealed for the step; the chain stopped.
- **Code amendment A1** (`results/amendments/A1.json`): the interruption test's items run in sequential calls of 64
  (a requested stop then takes effect at the next call, `GpuPool.run`), under the new job name
  `sd04-pilot-D19-stop-r2` (the first job's name is taken; a job is never overwritten). Test-only: no scientific rule,
  stage, record schema, count or budget rule changes; the other pilot records stand.
- **Budget effect:** the failed test's 310 requested and 12.8 s are counted; the rerun adds ≤ 281 + 2 × 29 requested.

## AM2 — 2026-12-12 — sizing STOP and as-run disclosures (no protocol change)

- **Sizing decision STOP** (`results/plan/sizing.json`, sealed 2026-12-12T16:10:18Z; PROTOCOL.md §11.3 as frozen): no
  ladder plan fits ≤ 36 M requested AND ≤ 21.6 GPU-job hours (Plan A 32.81 M / 114.8 h; B 31.19 M / 113.3 h; C 31.17 M /
  113.2 h). Per brief §6 and G4 the study stops before the campaign with quantified options (`NEXT.md`); no round was
  launched, no frozen rule, ceiling, plan bound or coverage was changed, and no reserve was spent.
- **Post-STOP diagnostics (purpose `diagnostic`, no evaluation, not official):** `tools/multi-security-d1-pool/sd04/
  door_timing.ts` (opened the D19 and D24 symbol doors eight times to time the 5-symbol door parse; logged in
  `results/doors.jsonl` with purpose "door timing (diagnostic)"; training doors only, ≤ 2024-12-31),
  `options.ts` (counts and projections from the sealed pilot and sizing records; `analysis/options.json`) and
  `listings.ts` (POOL_BANKS, RANKINGS enumeration, `analysis/subsets.csv`, `analysis/pool-banks.json` from SD03's
  sealed banks). They are outside the code digest (the import closure of `main.ts`, still `c75e7e0d…`) and use no SD04
  score; the options use throughput and counts only (PROTOCOL.md §11.1).
- **Disclosure D-a (sizing record field):** `sizing.json` lists `sessions` D21 = D23 = 0 (doors not opened by the
  pilot); its interpolation used the code fallback 1,510 / 2,011 sessions, the actual counts are 1,511 / 2,012 (SD03's
  door log). Effect on any projection < 0.1 %; the decision is unaffected (`options.ts` reproduces Plan A as 114.78 h
  with the actual counts against the sealed 114.77 h).
- **Disclosure D-b (frozen rule conservatism):** the frozen rule charges (i) the census at the worst observed shape — a
  latency-bound call of 25 two-book items (0.045–0.057 s per evaluation) — while every round submits a door's census in
  one batched call (`stages.ts`; measured 0.0010–0.0016 s per evaluation at 2,000 five-book items), and (ii) per-job
  overheads measured in fresh processes (door parse + gate), while `round` runs all doors of a round in one process
  (`stages.ts runRound`; symbol doors memoized), so a campaign job pays the gate only (a second in-process session at
  D19: 6.31 s against 11.46 s fresh). Even with both corrected the frozen design needs ≈ 36.9 GPU-job hours (> 24 h
  ceiling), so the STOP does not depend on this conservatism. A resumed plan needs an owner-approved amended rule.
- **Disclosure D-c (tooling not built):** the campaign chain script, the CPU detail-identity replay tool and the
  analysis/export tools (PROTOCOL.md §9.2, §9.4, §12) were not written, because the study stopped before they were needed;
  a resumption must build and test them on pilot-schema fixtures before its first round.
- **Disclosure D-d (storage):** the six pilot job archives were compressed with zstd at close
  (`tools/multi-security-d1-pool/sd04/jobzstd_sd04.py`, a copy of SD03's helper with the SD04 root; restore-tested;
  actions in `storage/JOB_ACTIONS.jsonl`). The two superset datasets (`cache/datasets/D19`, `D24`; 286 MB,
  reproducible from SD03's pinned prefix files) are kept for a possible resumption (PROTOCOL.md §12 removes a door's
  datasets after their last use, D19 after C19 round C and D24 at the end; neither stage ran).

