# GPU Phase 13 — amendment log (append-only)

Each amendment records: ID, UTC time, the change, why, which results existed, and its effect (standard §0.2 [A]). A failed
attempt's outputs are preserved under `results/superseded/`.

## Post-freeze amendments (after `results/protocol-freeze.json` `34428b15…`)

- **A1 (2026-12-06T06:35:52Z, gate CA, during the campaign; a defect of the capped pool parity tool's coverage census, not of the CPU
  engine, the CUDA port, the host path, the enforcement or the data).**
  - **What happened:** steps 1–3 passed (B1: gb13 `376a4dc5…`, reproducible, sealed `final-binary.json` `64dcdaf1…`;
    step 2, the parity campaign 01:50:20Z → 06:08:52Z, every one of its 408 runs passed with zero mismatches; step 3, the
    A1 summary, passed: 100 legacy runs, 180,401 subjects, 0 mismatches). Step 4 (`pool-parity-summary.ts`) failed at
    2026-12-06T06:08:52Z: every predeclared PA check was true (308 pool runs, 223,974 evaluations, 223,590 unique,
    0 mismatches, determinism 27,008/27,008), and every CA check but one was true (169 capped runs, 105,612 capped
    evaluations, 105,420 unique, 0 mismatches, 0 cap invariant violations, determinism 12,704/12,704). The failing CA
    check: "decisions at a cap exit instant, refused (decisions precede same-instant exits)": 10 decisions, 6 refused
    (D21-c4-all 1/1, D24-c5-mixed 1/1, D24-c5-common 8 decisions, 4 refused).
  - **Cause:** the census (`tools/gpu-phase13/pool-parity.ts`, `capCensus`) counted another book's decision at the
    instant of EVERY cap exit, funded or virtual. The rule the check states, "decisions precede same-instant exits"
    (`docs/gpu/D1_POOLS.md`, the D1 pool allocator), refuses a decision taken at the instant the slot-holding lot exits
    because the slot is still occupied then. A VIRTUAL cap exit (the capped book was not funded) holds no slot, so another
    book deciding at that instant is granted when the slot is free and refused when some other book holds it; both are
    correct. The CPU reference shows it: `tools/gpu-phase13/cap-same-instant.ts` (this amendment; CPU only, purpose
    parity-test, inside the training-only sandbox) replays the 2,000 subjects of D24-c5-common and finds the same 8
    decisions (GPU = CPU, as the run's 2,000/2,000 identical records already said): the 2 at FUNDED cap exits are both
    refused, "slot occupied" by the capped book itself (DE 2022-12-13 90 days; DIS 2023-10-30 15 days); the 6 at
    VIRTUAL cap exits are 4 granted (no lot held the slot at the decision) and 2 refused with COPX as the occupant.
    Output: `results/superseded/parity-attempt-1/same-instant-diagnostic.json`.
  - **The change:** the census counts the check's decisions at FUNDED cap exits only (`sameInstantDecisions`,
    `sameInstantRefused`) and the decisions at VIRTUAL cap exits apart, as information (`sameInstantVirtualDecisions`,
    `sameInstantVirtualGranted`); `pool-parity-summary.ts` sums the new counters into CAP-SUMMARY and names the check
    "decisions at a funded cap exit instant, all refused (decisions precede same-instant exits)". PROTOCOL.md's CA line
    ("decisions at a cap-exit instant all refused") is read as the funded case, which is the only case the rule covers;
    the CB planted "same-instant refusal" scenario is a funded exit and is unchanged. sha256: `pool-parity.ts`
    `eba8dcd3c696f49b…` → `f7e5424cbdb75222…`; `pool-parity-summary.ts` `dc56acdc2faa95d5…` → `ef0436fd6cf5c213…`; the new
    diagnostic `cap-same-instant.ts` `cf64659f37ee2dd3…`. Nothing else changed: no other criterion or count, no seed, subject, door, option
    set, chain script, tolerance or file of the evaluation manifest (CPU closure, CUDA, host path, enforcement group). The
    parity tools are study tooling outside the manifest.
  - **Results that existed:** the steps 1–4 outputs above. Step 1 (B1) is kept. The attempt-1 parity evidence is
    preserved in `results/superseded/parity-attempt-1/`: `parity-final/` (the 408 run outputs and the three summaries;
    `D24-c5-common.json` sha256 `62db13332544b7b2…`), `logs/` (the per-run logs, the parity chain log `0b750099…`, the
    two summary logs; `pool-parity-summary.txt` `87a38a10…`; the chain log through step 4, `7b2054ac…`).
  - **Pre-check (outside `results/`, not evidence):** the fixed `pool-parity.ts` rerun of D24-c5-common (2026-12-06T06:17Z → 06:35Z, the same command, `cache/precheck/parity-a1/`): 2,000/2,000 identical, 0 mismatches, 0 cap violations, determinism 4 × 1,000 identical; the corrected census: 2 decisions at funded cap exits, 2 refused; 6 at virtual cap exits, 4 granted — equal to the CPU diagnostic. `pool-parity-summary.ts` on a copy of attempt 1's runs with that run replaced: every PA and CA check true (4/4 refused: the pre-check's 2 funded-exit decisions plus the single attempt-1 decision of D21-c4-all and of D24-c5-mixed, both refused).
  - **Effect:** the chain resumes with `START=2` on the amended, committed tree, rerunning the whole parity campaign
    (legacy, pool and capped runs) so every A1/PA/CA run shares one commit (GPU Phase 12's A1 precedent); the frozen chain
    scripts are not edited. Every subject is seeded, so the rerun evaluates the same candidates.
- **A2 (2026-12-06T10:58:24Z, gate D1, during the campaign, attempt 2; a defect of the adapted dataset identity tool's run count, not of
  the data, the exports, the evaluator or the enforcement).**
  - **What happened:** attempt 2 (`START=2` on `ba1234c0`) passed steps 2–4: the parity campaign 06:36:19Z → 10:54:41Z
    (408 runs, each passed); step 3, the A1 summary (100 legacy runs, 180,401 subjects, 0 mismatches, every check true);
    step 4, the PA and CA summaries (308 pool runs, 223,974 evaluations, 0 mismatches, determinism 27,008/27,008; CAP-SUMMARY
    pass: 105,612 capped evaluations, 105,420 unique, 0 mismatches, 0 cap invariant violations, determinism 12,704/12,704, 3
    decisions at funded cap exit instants, 3 refused; 7 at virtual cap exits, 4 granted). Step 5
    (`tools/gpu-phase13/dataset-identity.ts`) failed at 2026-12-06T10:54:42Z: "31/31 named real-data runs and 29/29
    emergency runs: dataset identical to GPU Phase 9 — FAIL".
  - **Cause:** the tool, copied from Phase 12, still required Phase 12's count of named runs (`named.length === 38`).
    PROTOCOL.md §6 gate D1 is "31 legacy real-data runs and 29 emergency real-data runs deliver Phase 9's accepted
    datasets; no FULL", and the generator's D1 gate (`tools/gpu-phase13/accept.ts`) checks exactly 31, 29 and no FULL door.
    Phase 12's 38 and 34 runs included `FULL-all`, `FULL-bulk`, `FULL-core`, `FULL-detail`, `FULL-nextopen`, `FULL-periods`,
    `E-2025` and `FULL-em`, `FULL-em-allem`, `FULL-em-nextopen`, `FULL-em-periods`, `E-2025-em`, which this study does not run
    (AD3, §4). Those 7 + 5 runs are the whole difference from Phase 12's lists; no other run is missing or added.
  - **What did not fail:** every term of the verdict but the count: 31/31 named real-data runs identical to Phase 9
    (dataset, per-symbol data hashes, sessions, first and last session), 29/29 emergency real-data runs deliver their door's
    accepted dataset, one binary (gb13 `376a4dc5…`, the boundary doors included), Maglev disabled; doors D19, D21, D23, D24,
    E-2020, E-2022, W-BEAR, W-CRASH, W-QUIET, W-TREND (no FULL).
  - **The change:** the verdict requires `named.length === 31`, `extra.length === 29` (was `> 0`) and no FULL door, the
    protocol's and the generator's D1 criterion. Nothing else changed: no other criterion, run, seed, door, chain script,
    tolerance or file of the evaluation manifest or enforcement group (the tool is study tooling outside them). sha256
    `tools/gpu-phase13/dataset-identity.ts` `48de2e58287a154d…` → `62343324139a1566…`. Before the resume the remaining
    copied tools were searched again for Phase 12's counts and for FULL / E-2025 / VAL / FINAL lists (`grep` over
    `tools/gpu-phase13`, `src/gpu-phase13`, `chains/`); none other was found (the generator's gates already use this
    study's counts).
  - **Independent re-computation (outside `results/`, not evidence):** a separate script over the same run files and the
    sealed failing record: 31 named rows and 29 emergency rows, all identical, one binary, no FULL door; the run sets equal
    Phase 12's sealed `dataset-identity.json` lists minus exactly the 7 + 5 FULL / E-2025 runs.
  - **The failed attempt's evidence is preserved** in `results/superseded/dataset-identity-attempt-1/`: its sealed record
    `dataset-identity.json` (sha256 `b854b4b1bd2d96a0…`, 0444, also in `results/seals.jsonl`, which stays append-only), the
    step log `logs/dataset-identity.txt` (`3e18c5a0…`) and the chain log through step 5 `logs/chain-through-step-5.txt`
    (`043a88ca…`).
  - **Effect:** the chain resumes with `START=5` on the amended, committed tree (GPU Phase 11's A1 precedent for the same
    gate), which reruns D1 and continues. Steps 1–4 (B1 and attempt 2's parity campaign and summaries) are kept, not rerun.
- **A3 (2026-12-06T13:58:54Z, gate P2 "pool throughput WITH a cap on every book", after the campaign; a defect of the benchmark tool's
  failure count, not of the CPU engine, the CUDA port, the host path, the enforcement or the data).**
  - **What happened:** attempt 3 (`START=5` on `593e4d82`) passed every step 5–73 ("chain final complete" at
    2026-12-06T13:38:06Z; E3 164/164, E4 33/33, A6, the tests). The generator (`tools/gpu-phase13/accept.ts`, 13:39:54Z)
    passed 79 of 80 gates and wrote `results/acceptance-not-accepted.json` with one blocker: P2's capped throughput run
    (`throughput/pool-cap.json`, `bench-pool.ts --cap all`, report-only) requires every row's `failed` to be 0, and 24 of
    its 45 rows counted 1 or 2 "failed" candidates of 8,192 (30 in all: one subject set per size/mode, repeated 3 times).
    The uncapped run (`throughput/pool.json`) had none.
  - **Cause:** `bench-pool.ts` (copied from Phase 12) submits each batch straight to the server at the default
    capacities and counts every non-zero candidate status as a failure. All 10 statuses are 1, "trade capacity": a
    capped book with a short cap re-enters often and some candidates exceed 512 virtual trades on the 2016–2024 door. A
    capacity status is not a refusal: the official path (`GpuPool`, `src/gpu-backend/pool.ts`) re-evaluates such a
    candidate ON THE GPU at capacity 512 · 2^level (at most four escalations), and the negative suite's positive control
    checks that the retry gives the normal records (E3). None of the campaign's parity runs or jobs hit a capacity status
    (0 capacity retries recorded anywhere), so the retry of CAPPED candidates had no direct evidence.
  - **Diagnosis** (`tools/gpu-phase13/cap-bench-status.ts`, purpose parity-test, inside the training-only sandbox, run from
    the committed tree `20d095de` at 13:58Z; output `results/superseded/p2-attempt-1/capacity-diagnostic.json` sha256
    `c061bfd95c1d8419…`): the benchmark's subjects rebuilt (D24, the first N of GDX, VGT, COPX, ITB, IYT, label BENCH-POOL,
    cap mode all) give exactly the 10 "trade capacity" statuses (sizes 1: 2; 2: 2; 3: 1; 4: 1; 5: 4); the CPU reference
    evaluates all 10 (it has no capacity limit; no refusal); evaluated through `GpuPool` with the risk envelope, beside 18
    ordinary subjects of each mode, every overflowing candidate is re-evaluated once on the GPU (10 capacity retries) and
    all 280 records and risk envelopes equal the CPU reference's (`poolReference`, the parity campaign's worker function).
  - **The change:** `bench-pool.ts` re-evaluates a candidate with a capacity status on the GPU at the next level, as
    `GpuPool` does, inside the timed window (the wall time and the decode time include the retry), records
    `capacityRetries` per row, and counts as `failed` only a status still non-zero afterwards. sha256 `35a48422…` →
    `f24fb3aa…`. The gate, its criterion and every other tool, seed, subject and chain script are unchanged; the tool is
    study tooling outside the evaluation manifest and the pinned groups (E3/E4 are unaffected).
  - **Pre-check (outside `results/`):** the amended tool at five books, modes off and all, cap all, one repetition:
    failed 0, capacity retries 2 and 2; wall 9.97 s and 11.17 s (attempt 3's medians without the retry: 6.72 s and 7.13
    s). Each escalation is an extra device dispatch at the larger capacity; `GpuPool` batches its retries, so a long job
    amortizes it. Output `results/superseded/p2-attempt-1/precheck-bench-5-amended.json` (`a10f2862…`).
  - **Results that existed:** steps 1–69 are kept (B1; attempt 2's steps 2–4; attempt 3's steps 5–69). Preserved in
    `results/superseded/p2-attempt-1/`: the nine `bench-pool.ts` outputs of steps 70–72 (`pool-cap.json` `df77c3a7…`),
    step 73's `tests/` and `integrity/integrity.json`, their logs, the chain log through step 73 (`86a942de…`), the
    generator's `acceptance-not-accepted.json` (`855ef8cf…`), its log (`63c495bc…`) and P5's `policy-tests.txt`.
  - **Effect:** the chain resumes with `START=70` (every `bench-pool.ts` output, the capped one included, from the
    amended tool; then step 73, the tests) on the amended, committed tree; then the generator runs again. Step 69
    (`bench-legacy.ts`, unchanged) is kept.
