# MSD1-SD04 — Amendments

Amendment log of PROTOCOL.md 1.0.0. The protocol is frozen by `results/protocol-freeze.json`; it is never edited after
the freeze. A change after the freeze is recorded here (id, date from the clock, reason, scope, effect on budgets and
records) before it takes effect; a code change after the freeze also needs a sealed code amendment
(`results/amendments/A<n>.json`, chained from the frozen code digest). Disclosures of as-run events (incidents, retries,
storage actions) are recorded here too.

**Head: AM1** (PROTOCOL.md 1.0.0 unchanged).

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
