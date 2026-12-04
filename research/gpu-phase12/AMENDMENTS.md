# GPU Phase 12 — amendments

Every change to DESIGN.md (before the freeze) or PROTOCOL.md (after it) is recorded here with its reason; a failed
attempt's outputs are preserved under results/superseded/.

## Pre-freeze engineering notes (before `results/protocol-freeze.json`; no acceptance evidence existed)

- **N1 (capacity, 2026-12-04, `CAPACITY_DECISION.md`, commit 00656f6d).** DESIGN.md's predeclared rule chose between
  the bounded pool kernel and a compile-time-specialized variant (`GB_POOL_SPECIALIZED`): specialization is kept only if
  it gains ≥ 10 % end to end at some size. Measured maximum gain 8.3 % (N = 1) → the bounded kernel; the specialized
  variant was removed from the source; the bounded binary is byte-identical to the gated engineering build.
- **N2 (the `heldAtClose` index convention; found by the PO overlap pre-check).** A pooled replay names the book held
  at each close by its INDEX: on the legacy path in Priority 3's four-book order (D1:GDX 0, D1:VGT 1, G:GDX 2, G:VGT 3),
  on the pool path in the topology's book order. Both are correct for their own record layout; the overlap gate (PO)
  maps the legacy index through the book ids before comparing. Not a defect; documented in `docs/gpu/D1_POOLS.md`.
- **N3 (the official gate's pool parity replay; found by the negative-suite pre-check, fixed in aaefe19c).** The gate
  replayed a detailed pool parity subject on the CPU without its detail flag, so the GPU detail result was compared
  with a non-detail CPU record. `runPoolCandidate` now takes the task's `detail`. An enforcement-code fix before the
  freeze; every gate of the campaign runs on the fixed code.
- **N4 (a Phase 11 test, found by the generator's dry run).** `src/d1-emergency/tests/gpu-interface.test.ts` asserted
  protocol v5; protocol v6 is this study's declared change (§2), so the assertion is now v6 (the legacy layout sizes it
  also checks are unchanged). A test file only; no evaluation or enforcement file.
- **N5 (tamper pre-check, a load-induced flake).** In the tamper pre-check (run while the PM pre-check used every CPU
  core) T14's merge-gate probe failed one pre-existing Phase 6 control test ("the probe detects Maglev"), which passed
  3/3 on the idle machine. No change; the campaign runs E4 with nothing else on the machine.
- **N6 (environment, found by the npm test pre-check).** Three `src/trailing-buy/tests/goldenMaster.test.ts` tests
  write into `data/trailing-buy-entry/` (read-only inside the sandbox: EROFS). As in Phase 11, the worktree holds a real,
  writable 4.9 MB copy of that entry with the marker `.nem-local-copy` (the sandbox then does not bind it); the tests
  pass 5/5. The canonical directory is never written. The pre-check otherwise failed only the three record-in-force
  tests (2,018 tests, by design before the record).

## Post-freeze amendments (after `results/protocol-freeze.json` `d6e5cbac…`; append-only)

Each entry: ID, UTC time, the change, why, which results existed, and its effect (standard 5.0.0 §0.2 [A]).

- **A1 (2026-12-04T14:06Z, gates A1/PA, during the campaign; a defect of the pool parity tool's CPU reference worker, not of the CPU
  engine, the CUDA port, the host path, the enforcement or the data).**
  - **What happened:** step 2 (`chains/parity.sh`) failed at 2026-12-04T14:02:23Z on its 115th run, the third pool run
    `PF0-n1-off` (synthetic fixture 0, one book, every emergency policy OFF, `--tie reverse`, options base / whole /
    enabled / fund, **without `--detail`**): 0/400 identical, 400 mismatches. Every first difference is in the pooled
    replay's lots: `pool.lots[i].worst`, `worstT`, `best` — CPU finite values, GPU the initial `+Inf` / `NaN` /
    `-Inf`. Books and records were identical.
  - **Cause:** `src/gpu-phase12/poolRefWorker.ts` replayed the pool with `runPoolCandidate(…, detail = true, …)`
    for every task, while the GPU evaluates the task's own `detail` flag. Both engines take a lot's excursion marks
    (`lotMark`: `src/d1-pools/pool.ts` and `gb_pool.cuh`, each `if (detail)`) and the funding log only in a detailed
    replay, so a non-detailed task compared a detailed CPU replay with a non-detailed GPU replay. The legacy reference
    (`src/gpu-phase12/cpuRefWorker.ts`) passes `t.detail`; the pool worker did not. The pre-freeze pool parity
    pre-checks all used `--detail`, so they did not reach this path; the pool reliability process (A6 p1) compares
    records only (the record path already took the task's flag) and is unaffected; the pool benchmark's CPU timing (P2)
    used the same worker and would have timed a detailed CPU replay.
  - **The change:** `poolRefWorker.ts` passes `t.detail` (one argument and a comment; sha256 `50760c5d21cb3cc0…` →
    `b7a2de7d850435e0…`). Nothing else changed: no criterion, count, seed, subject, door, option set, chain script, tolerance or
    file of the evaluation manifest (CPU closure, CUDA, host path, enforcement group); `poolRefWorker.ts` is study
    tooling outside the manifest. The failed run, repeated outside `results/` with the fix: 400/400 identical.
  - **Results that existed:** step 1 (B1: gb12 `0b5828e7…`, reproducible; sealed `final-binary.json`), kept. Step 2
    attempt 1: the 112 legacy runs (209,773 subjects identical, 0 mismatches, 0 determinism mismatches) and two pool runs
    (`PF0-n1-mixed` 1,615 and `PF0-n1-all` 400 identical) passed before the failure.
  - **The failed attempt's evidence is preserved** in `results/superseded/parity-attempt-1/`: the 115 run outputs
    (`parity-final/`; `PF0-n1-off.json` sha256 `f85edf22…`), the per-run logs, the parity chain log
    (`93ea3d17…`) and the chain log through step 2.
  - **Effect:** the chain resumes with `START=2`, which reruns the whole parity campaign (legacy and pool runs) on the
    fixed tree, so every A1/PA run shares one commit; the frozen chain scripts are not edited. Before the resume, the
    complete pool section of `parity.sh` was pre-checked outside `results/` (`cache/precheck/parity-a1/`) with the
    fix; its result is recorded below.
  - **Pre-check result (outside `results/`, not evidence; 2026-12-04T14:05:51Z → 15:00:49Z, fix committed in 625db75b):**
    all 139 pool runs of `parity.sh` passed; `tools/gpu-phase12/pool-parity-summary.ts` on them: pass, 118,336
    evaluations (118,144 unique), 0 mismatches, 153 refused by both, determinism 14,304/14,304, every predeclared PA
    coverage check true. The campaign evidence is the rerun of step 2.
