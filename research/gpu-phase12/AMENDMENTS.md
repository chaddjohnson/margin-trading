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
- **A2 (2026-12-04T21:14Z, gate A6 p1, during the campaign; a gap in the pool reliability tool's stress stream, not a defect of the
  CPU engine, the CUDA port, the GpuPool, the host path or the enforcement).**
  - **What happened:** attempt 2 (`START=2`, 15:01:08Z) passed steps 2–56. Step 57 (A6, Mode A, two concurrent
    processes) failed at 21:05:29Z: p0, the legacy process, PASSED (72 rounds, 2,359,296 evaluations, parity 3,456/0,
    repeat 14,336/0, 32.6 min); p1, the five-book pool process, stopped at round 26 (D23, mix `all-options`) after 26
    rounds and 425,984 evaluations (parity 1,248/0, repeat 1,536/0): "evaluation POOL-STRESS-26:mixed:5:5577 failed on
    the GPU: a profitable protective exit (1134) — the canonical engine refuses this configuration too; the job stops".
  - **Cause:** the `all-options` mix carries the stop-slippage stress (25 bps, next-open stop fills). Under it the
    canonical engine refuses a candidate whose protective exit is profitable (`src/d1-risk-controls/book.ts` "a
    profitable protective exit"; likewise "a profitable emergency exit" in the sealed emergency book; layout statuses 13
    and 51), and the CUDA port refuses it identically. The GpuPool stops a job on any refused candidate — the official
    fail-closed behaviour, correct. The parity campaign already counts such candidates as "refused by both" (153 in PA,
    all under the `all` option set or on the synthetic one-ulp boundary doors); the legacy reliability process (Phase
    11's tool, GDX/VGT) met none in 72 rounds; the pool tool, adapted from it, had no rule for them, and five-book random
    subjects on real doors met one in 425,984 evaluations.
  - **The change:** `tools/gpu-phase12/pool-sustained.ts` (sha256 `e2efdaff52aa98d6…` → `86abc94ba551f30d…`): a round whose options
    carry a non-zero stop slippage is first screened on the GPU through the host pipeline (per-candidate status, the
    GpuPool's level-0 capacities); a candidate is set aside only if its GPU status is one of those two refusals AND the
    CPU reference worker refuses the same candidate (same options and detail) with the same reason. Each is recorded in
    the summary's `engineRefusals` (round, door, mix, key, GPU status, CPU error); any disagreement is a failure. Every
    other candidate — any other status included — goes through the GpuPool round exactly as before, and every gate
    criterion (no failure, CPU parity samples, repeatability, 30–75 min, four doors, the binary) is unchanged; rounds
    without the slippage stress are not screened. A development-only `--from-round` option (accepted only with
    `--smoke`) replays a given round. Nothing else changed: no seed, door, mix, round size, chain script, generator or
    file of the evaluation manifest.
  - **Development check (outside `results/`, not evidence):** `--smoke --minutes 3 --from-round 26` set aside exactly
    `POOL-STRESS-26:mixed:5:5577` (GPU "a profitable protective exit (1134)", CPU "a profitable protective exit"),
    evaluated the other 16,383 of the round and passed (7 rounds, 114,687 evaluations, parity 336/0, repeat 1,024/0).
  - **Results that existed:** steps 1–56 (attempt 1 step 1; attempt 2 steps 2–56), all passed and kept: A1 112 runs /
    209,773 subjects / 0 mismatches; PA 139 runs / 118,336 evaluations / 0 mismatches; D1; PD; PO; A2; R1–R4; A3 replays
    identical to the sealed archives; A4, A4-EM and PM comparisons identical; Q1–Q3; EM1; EM2; PB; A5; E3 140/140; E4 31/31.
  - **The failed attempt's evidence is preserved** in `results/superseded/sustained-attempt-1/`: both processes'
    outputs (`p0/summary.json` sha256 `10e12a08…`, `p1/summary.json` `7982adeb…`, rounds, ledgers, telemetry), their
    logs and the chain log through step 57.
  - **Effect:** the chain resumes with `START=57`, which reruns A6 in full (both processes, concurrently) and continues
    with steps 58–61. Steps 1–56 are not rerun.
- **A3 (2026-12-04T22:21Z, gate P5 of the record generator, after the chain completed; a timing-sensitive control test
  under parallel load, not a defect of the engine, the CUDA port, the host path, the enforcement or any test's
  criterion).**
  - **What happened:** the campaign chain completed at 22:14:10Z (attempt 3, steps 57–61 PASS; committed in
    `8655390f`). The first generator run (`tools/gpu-phase12/accept.ts`, not a dry run) reported NOT_ACCEPTED with
    exactly one blocker, P5. Every other gate passed (A0–A6, B1, D1, PA, PB, PD, PO, PM, Q1–Q3, R1–R4, EM1, EM2, E3,
    E4, E7–E10, P1, P2). P5 runs 16 policy, enforcement, layout, host-pipeline, dataset, jobs, risk-envelope, emergency
    and D1-pool test files and may fail only the two record-in-force tests (55 "the recorded acceptance re-verifies
    independently", 77 "MERGE GATE"), which can pass only once this record exists. It also failed test 58 "engine
    runtime (controls): the probe detects Maglev; without the guard an explicitly forked child runs it", at its first
    assertion: "the probe detects Maglev code in an unprotected process" (false). The protection assertions after it
    were not reached.
  - **Cause:** test 58 is a positive control. It starts an unprotected Node process that runs a hot function for up
    to 4 s and samples `%ActiveTierIsMaglev` every 500 iterations; it proves that the detector can see Maglev at all,
    so that the "no Maglev under `--no-maglev`" assertions after it are not vacuous. `node --test` runs the 16 files
    concurrently (16 CPUs). With the other files (dataset writers and readers, host-pipeline workers, job locks)
    competing for the CPU, V8's tier-up timing changes and the sampled control can miss the Maglev tier. No file of
    `src/gpu-backend/runtime.ts`, the test or the guard changed on this branch. The same test passed in the chain's
    full `npm test` (step 61). **Diagnosis (outside `results/`, not evidence; `cache/precheck/record-p5/`):** the
    test alone, 8 runs: 8 pass; the generator's exact 16-file command, 3 runs: 1 failed test 58, 2 passed it (only
    tests 55 and 77 failing). The same command with `--test-concurrency=1`, 3 runs: all three failed only tests 55 and
    77 (101 tests, 41 s each; `serial-1..3.txt`). The three parallel-run TAP files were overwritten by the serial check
    (a scratch-script naming slip); their counts are as printed at the time.
  - **The change:** `tools/gpu-phase12/accept.ts` (sha256 `50ade85bce4b0309…` → `91bd2a630560d82e…`): P5 passes
    `--test-concurrency=1`, so that the 16 files run one at a time. Nothing else changed: the same files, the same
    criterion (at least one pass; only tests 55 and 77 may fail; at most two failures) and every other gate. No test,
    expectation, tolerance or evaluation code changed.
  - **Consequence for E3 and E4:** the generator is itself in the policy pin set
    (`policySources([...ENFORCEMENT_EXTRAS, generator])`). E3 (negative, 140/140) and E4 (tamper, 31/31) passed, but
    on the pins before A3, and gates E3/E4 require the final pinned files (as in Phase 11's A4). The chain resumes
    only from a step to its end, so steps 55–61 run again: E3, E4, A6 (both processes), P2 and E7–E10.
  - **The failed record attempt's evidence is preserved** in `results/superseded/record-attempt-1/`
    (`acceptance-not-accepted.json` sha256 `a0084b26c5b33abe…`, `policy/policy-tests.txt` `9f2bdb7301f37918…`,
    `logs/accept.log.txt` `b78b7a1a1f86a929…`). The outputs of steps 55–61 from attempt 3, each of which passed, are
    preserved in `results/superseded/steps-55-61-before-a3-pins/` before the resume.
  - **Effect:** the chain resumes with `START=55` (attempt 4). Steps 1–54 are not rerun.
