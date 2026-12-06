# Report — the optional unconditional maximum hold per D1-pool book on the official GPU path (GPU Phase 13)

Brief: `BRIEF.md` (= `research/multi-security-d1-pool/assignment04/brief/BRIEF.md` on the study branch, the owner's
"Claude assignment MSD1-A04", sha256 `880864827ef2b0eb7866e1b0adef83669b5b83e176d07c191d6d7e3991cdfac7`), §2, §3 and §3.1.
Study: `research/gpu-phase13/` (PROTOCOL.md frozen, AMENDMENTS.md, RUN_COMMANDS.md, results/). Engineering only: no
strategy was optimized, selected or tuned, no research protocol changed, no market data downloaded or appended, no
official optimization started. **Every data-reading step ran inside a training-only sandbox: nothing after 2024-12-31 was
readable** (the brief keeps 2025-01-01 → 2026-10-23 sealed).

**Outcome: ACCEPTED.** The official GPU evaluator runs the optional unconditional maximum hold on any book of a D1-only
pool of 1–5 distinct securities, per book OFF, fixed or searchable (1–3,650 calendar days), beside each book's phenotype
and emergency policy. The record carries it as an explicit capability; an OFF book or candidate is byte-identical to
before; the legacy topology is unchanged in behaviour and throughput; with caps OFF the pool path is within ±2.5 % of
GPU Phase 12's throughput. One CUDA implementation of the D1 rules (`d1Book`) carries the cap step.

Acceptance record `config/gpu-backend/acceptance.json` sha256 `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361`
(ACCEPTED 2026-12-06T14:28:19Z by `research/gpu-phase13`, source commit `351def41`, record commit `8530a48b`; 80 gates
PASS, 75 evidence files hashed; `poolCapability.holdCap = { kind: 'unconditional maximum hold', version: 1, minDays: 1,
maxDays: 3650, modes: [off, fixed, search], topologies: 'd1-only pools' }`, protocol v7, dataset v3; supersedes Phase 12's
`16ca0f29…`). Out-of-band pin: `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase13-50f66897.json`
(0444, `pins.jsonl` entry).

## 1. Starting and final state

| Item | Value |
|---|---|
| Base | `origin/main` `09629c172b9b926c1302818b883831890d150c39` (GPU Phase 12 merged; record `16ca0f29…` VERIFIED 19/19 in MSD1 A03) |
| Branch | `feature/d1-unconditional-max-hold`, temporary worktree `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end) |
| Main checkout | `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool`: not switched or written by the campaign; the A04 study files were prepared there, uncommitted, until the integration |
| Identifiers chosen | GPU Phase 13; protocol v7; capability bit 42 `F_D1_HOLD_CAP`; exit reason code 14 `RS_CAP` (`'unconditional maximum hold'`); no new status (an invalid cap is `C_INVALID`, info 1002); dataset v3 unchanged; every struct size unchanged (the days travel in `GbD1In`'s former padding int `capDays`) |
| Device / toolchain | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2 user-space toolkit (nvcc 13.2.86, `--fmad=false`), Node v24.21.0 with `--no-maglev` |
| Final binary | `research/gpu-phase13/build/gb13` sha256 `376a4dc559b86f922d11bff3fe26d83a554eba2cd6ad019c3c4dbaf48dcca7ce` (git-ignored; reproducible: gate B1, sealed `results/final-binary.json` `64dcdaf1…`) |
| Final record | `config/gpu-backend/acceptance.json` sha256 `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361` (record commit `8530a48b`; 80 gates, 75 evidence files) |
| Final `main` | merge `293be719961ff30c7e4749c06f6128fa3fb71e8d` (`--no-ff`, parents `09629c17` and the feature head `5ff3358f`; its tree = the verified feature tree), pushed as a fast-forward `09629c17..293be719`; later commits on `main` are evidence and documentation only (no pinned file) |

Commits on the branch (oldest first): `41e43192` CPU reference · `1018c7bf` CUDA port, host path, enforcement ·
`76d628a4` campaign tooling · `a260c529` protocol, adoption, pre-freeze records · `169b7520` tamper cases · `45f54d4e`
E8/E9 classification · `baa1a56d` protocol freeze (`34428b15…`) · `ba1234c0` amendment A1 · `593e4d82` amendment A2 ·
`20d095de`, `351def41` amendment A3 · `8530a48b` the record · `99aae0f6` post-record tooling · `5ff3358f` post-record
checks and docs · merge `293be719` on `main`.

## 2. What was built

### 2.1 The rule (frozen in PROTOCOL.md §3 before any real-data result)

- **Configuration:** per book, `{ version: 1, books: { 'D1:<SYM>': { mode: 'on', days: N } } }`, N an integer number of
  calendar days in 1 … 3,650; OFF is `{ mode: 'off' }` or absent. OFF is never serialized: absent, `null`, `{ books: {} }`
  and every-book `off` canonicalize to no `cap` key, so identities, archive keys and records of OFF candidates are
  byte-identical to before (gates MO and P5).
- **Age:** the session date minus the VIRTUAL lot's entry-fill session date, in calendar days (the existing maximum hold's
  own calculation); weekends and holidays count; the entry session has age 0.
- **Exit:** at the first regular session with age ≥ N, at that session's opening trade (bar 0), with the per-side cost and
  no stop slippage, regardless of profit or loss. No intraday cap exit; an early close is an ordinary session.
- **Precedence at that open:** the existing rules decide first. A decision they take AT the open keeps its label and fill
  (a gapped trailing, protective or emergency stop, E4's tie rule included; a carried `buffered intraday loss` sale; a due
  conditional `maximum hold` below break-even). Otherwise the cap exits, and every later decision of that session is
  pre-empted.
- **After the exit:** the ordinary exit path (continuation window after a profitable cap exit, decline gate after a losing
  or zero one); no cooldown and no suppression of re-entry.
- **Emergency books:** the stop's active window stays H(s); a cap exit never arms or clears a restriction.
- **Pool:** the cap is a book rule; funded lots inherit the virtual exit at the same instant; a decision taken at the
  instant the slot-holding (funded) lot exits is refused (decisions precede same-instant exits). A virtual cap exit holds
  no slot, so a decision at its instant is granted or refused by whoever holds the slot (amendment A1, §4.1).
- **Compact record:** for a capped candidate only, `cap: { 'D1:<SYM>': { days, funded } }` (funded lots closed by the cap).
  Virtual cap exits are recovered from detail exports or a book replay.

### 2.2 Where it lives (one implementation per engine)

| Layer | Change |
|---|---|
| CPU reference | new `src/d1-hold-cap/` (`config.ts` validation and canonical form, `book.ts` the cap layer over RC 2 and the sealed emergency book, `evaluate.ts` record counters, `domain.ts` off / fixed / search domains and genes); `src/d1-pools/config.ts`, `evaluate.ts`, `genome.ts` carry the optional cap. RC 1 / RC 2 files, `src/d1-emergency/`, the sealed emergency study files and the legacy `runPool` unchanged |
| CUDA | `gb.h` (v7, the bit, the reason, `GB_CAP_MAX_DAYS`, `capDays`), `gb_d1.cuh` (the cap step in the one `d1Book`, after the session-start decision), `gb_server.cu` (admission: no cap on the legacy topology; a pool book's cap only with the bit, only on an enabled book, never on an empty slot) |
| Host path | `encode.ts` (the book's cap), `layout.ts` (v7), `toolchain.ts` (gb13) |
| Enforcement | `acceptance.ts` (the record's explicit `poolCapability.holdCap`; a cap-reaching domain under a record without it is refused), `official.ts`, `domain.ts` (the cap's reach derived by encoding), `entrypoints.ts` |

Source-level map and adoption: `docs/gpu/D1_POOLS.md` §8; feature row: `docs/gpu/FEATURE_MATRIX.md`.

## 3. Benchmarks (report-only; P2 on the final binary)

From the raw JSON records by `scripts/bench-tables.py` (reads only). Phase 12's figures were measured on 2026-12-04 on
the same machine; the run-to-run variance of earlier phases was about ±2 %.

### 3.1 Legacy path: Phase 12's final binary vs gb13 (D24, 8,192 candidates × 3 after warm-up, 8 host workers; medians)

gb12 `0b5828e784aa…` (Phase 12's P2) vs gb13 `376a4dc559b8…` (this campaign's P2); the same tool and seeds.

| Topology / emergency | Eval/s gb12 | Eval/s gb13 | Change | Kernel ms gb12 | gb13 | Change |
|---|---|---|---|---|---|---|
| joint/off | 1,407 | 1,399 | −0.6 % | 4,837 | 4,835 | −0.0 % |
| joint/both | 1,380 | 1,381 | +0.1 % | 4,906 | 4,907 | +0.0 % |
| joint/gdx | 1,400 | 1,403 | +0.2 % | 4,878 | 4,872 | −0.1 % |
| d1-2book/off | 2,200 | 2,226 | +1.2 % | 2,969 | 2,862 | −3.6 % |
| d1-2book/both | 1,986 | 2,008 | +1.1 % | 3,346 | 3,240 | −3.2 % |
| d1-2book/gdx | 2,004 | 2,041 | +1.8 % | 3,347 | 3,227 | −3.6 % |
| d1-1book/off | 2,430 | 2,490 | +2.5 % | 2,611 | 2,529 | −3.1 % |
| d1-1book/gdx | 2,195 | 2,249 | +2.5 % | 2,978 | 2,875 | −3.4 % |

### 3.2 D1-only pool by size, caps OFF and a cap on every book (D24: the first N of GDX, VGT, COPX, ITB, IYT; 8,192 candidates × 3; 8 host workers; medians)

Caps OFF: gb12 (Phase 12) vs gb13, the same subjects. Cap on every book: gb13, the same phenotypes and policies with a cap per book (half from the A04 grid, half 1–400 days); capacity retries = GPU re-evaluations at the next capacity over the 3 repetitions (amendment A3), inside the timed window.

| Size / emergency | Eval/s gb12 OFF | Eval/s gb13 OFF | Change | Eval/s gb13 capped | Capped vs OFF | Kernel ms OFF / capped | Peak VRAM MiB OFF / capped | Capacity retries |
|---|---|---|---|---|---|---|---|---|
| 1/off | 2,393 | 2,408 | +0.6 % | 2,196 | −8.8 % | 2,812 / 3,074 | 6,818 / 6,836 | 0 |
| 1/all | 2,176 | 2,186 | +0.5 % | 1,516 | −30.6 % | 3,164 / 3,446 | 6,818 / 6,836 | 3 |
| 1/mixed | 2,104 | 2,143 | +1.9 % | 1,556 | −27.4 % | 3,266 / 3,464 | 6,818 / 6,836 | 3 |
| 2/off | 2,156 | 2,123 | −1.5 % | 1,384 | −34.8 % | 3,152 / 3,528 | 6,980 / 7,008 | 3 |
| 2/all | 1,951 | 1,970 | +1.0 % | 1,290 | −34.5 % | 3,489 / 3,967 | 6,980 / 7,008 | 3 |
| 2/mixed | 1,914 | 1,932 | +0.9 % | 1,776 | −8.1 % | 3,604 / 3,912 | 6,980 / 7,008 | 0 |
| 3/off | 1,775 | 1,792 | +1.0 % | 1,211 | −32.4 % | 3,763 / 4,177 | 7,130 / 7,172 | 3 |
| 3/all | 1,623 | 1,626 | +0.2 % | 1,499 | −7.8 % | 4,229 / 4,545 | 7,130 / 7,172 | 0 |
| 3/mixed | 1,584 | 1,589 | +0.3 % | 1,472 | −7.4 % | 4,264 / 4,630 | 7,130 / 7,172 | 0 |
| 4/off | 1,505 | 1,512 | +0.5 % | 1,363 | −9.9 % | 4,583 / 5,014 | 7,342 / 7,392 | 0 |
| 4/all | 1,366 | 1,397 | +2.3 % | 927 | −33.6 % | 4,942 / 5,365 | 7,342 / 7,392 | 3 |
| 4/mixed | 1,379 | 1,412 | +2.4 % | 1,246 | −11.8 % | 4,982 / 5,505 | 7,342 / 7,392 | 0 |
| 5/off | 1,391 | 1,381 | −0.7 % | 817 | −40.8 % | 5,076 / 5,720 | 7,444 / 7,498 | 6 |
| 5/all | 1,278 | 1,261 | −1.3 % | 732 | −42.0 % | 5,530 / 6,051 | 7,444 / 7,498 | 6 |
| 5/mixed | 1,269 | 1,262 | −0.6 % | 1,168 | −7.4 % | 5,569 / 5,974 | 7,444 / 7,498 | 0 |

### 3.3 CPU reference beside the GPU (caps OFF, mode mixed; 12 child processes)

| Size | CPU eval/s, one process | CPU eval/s, 12 processes | GPU eval/s (mixed) | GPU / CPU 12 |
|---|---|---|---|---|
| 1 | 34.95 | 67.22 | 2,143 | 32× |
| 2 | 23.44 | 45.61 | 1,932 | 42× |
| 3 | 18.86 | 36.77 | 1,589 | 43× |
| 4 | 12.75 | 27.25 | 1,412 | 52× |
| 5 | 10.73 | 23.49 | 1,262 | 54× |

### 3.4 Sensitivity (five books, D24, mode mixed, caps OFF; medians of 3)

| Run | Eval/s gb12 | Eval/s gb13 | Change | Peak VRAM MiB gb13 |
|---|---|---|---|---|
| pool-batch-2048 | 375 | 374 | −0.3 % | 3,466 |
| pool-batch-32768 | 2,311 | 2,326 | +0.6 % | 23,280 |
| pool-hw-1 | 970 | 961 | −0.9 % | 7,430 |
| pool-hw-4 | 1,234 | 1,227 | −0.6 % | 7,430 |
| pool-hw-12 | 1,274 | 1,268 | −0.5 % | 7,430 |
| pool-conc-a | 634 | 630 | −0.6 % | 14,098 |
| pool-conc-b | 636 | 629 | −1.1 % | 14,098 |

Reading: the caps-OFF paths (legacy and pool) are unchanged within run-to-run variance (−1.5 % … +2.5 %; the D1
kernel of the legacy one- and two-book topologies about 3 % faster). A cap on every book costs 7–12 % where no
candidate overflowed the first capacity (more, shorter trades per book: the D1 kernel and the pool phase both grow).
The rows with capacity retries lose 27–42 % in this benchmark because each overflowing candidate is re-evaluated in a
separate, almost empty device dispatch inside the timed window (the benchmark re-evaluates synchronously); `GpuPool`
groups the retries of a job into shared batches. Memory: + 18–54 MiB of peak VRAM with caps.

### 3.6 Sustained (A6, Mode A: the two processes concurrently, 32 minutes)

| Process | Evaluations | Failures | CPU parity samples (mismatches) | Repeatability checks (mismatches) | Cap rounds |
|---|---|---|---|---|---|
| p0 legacy (joint topology, emergency policies) | 1,966,080 | 0 | 2,880 (0) | 6 checks, 12,288 tasks (0) | — |
| p1 five-book pool (real D19–D24 doors, every mix) | 1,048,572 | 0 | 3,072 (0) | 12 checks, 6,144 tasks (0) | 32 capped, 32 OFF; 520,286 capped tasks |

## 4. Acceptance (GPU Phase 13, `research/gpu-phase13/`)

All 80 gates of the generator (`tools/gpu-phase13/accept.ts`) PASS; the record lists the 75 evidence files with their
sha256. Every data-reading step ran inside the training-only sandbox (`tools/d1-hold-cap/sandbox.sh`); the FULL door,
the 2025 episode and the anchors' VAL / FINAL / 2026-11-20 endpoints were not run (PROTOCOL.md §4, AD3).

| Gate | Result |
|---|---|
| S0, S1, S2 | the superseded record is Phase 12's; the evaluation change is exactly the declared one; Phase 6's job-isolation evidence carried (the job module unchanged) |
| B1 | gb13 `376a4dc5…` reproducible (two builds identical), built from this tree, no kernel with local memory; device code differs from gb12 by design |
| A0 | every evidence record ran under `--no-maglev` |
| D1 | 31/31 legacy real-data runs and 29/29 emergency runs deliver GPU Phase 9's accepted datasets (development doors, windows and episodes inside 2016–2024) |
| A1 | 100 legacy runs, 180,401 subjects (176,396 random genomes; 57,653 with emergency policies), 0 mismatches |
| PA | 308 pool runs, 223,974 evaluations (223,590 unique), 0 mismatches, determinism 27,008/27,008 |
| **CA** | 105,612 capped evaluations (105,420 unique; 100,041 capped subjects, 229,375 capped books), 0 mismatches, 0 cap invariant violations, determinism 12,704/12,704; funded and virtual cap exits at every five-book slot, every A04 grid value, every cap mode, at-open classes, emergency books, re-entries; decisions at a funded cap-exit instant 3/3 refused (7 at virtual cap exits, 4 granted: amendment A1) |
| **CB** | 27/27 planted scenarios CPU = GPU with the expected exit; CPU census 8,830 cap exits, 0 violations |
| **MO** | the 21 frozen A01 candidates and 62 A03 configurations (34 pools; shortlisted, COPX-free, per size and category) reproduce their sealed figures on gb13 AND the CPU; omitted = explicit OFF |
| PB, PD, PO | pool one-ulp census (3,323 targets, 0 bad); pool dataset identity on D19–D24; overlap of the legacy and pool paths 1,800/1,800 on D19 and on D24 |
| A2, R1–R4, A3 | Assignment 3's 48 sealed finalists (96/96 identical, 48/48 sealed figures); risk-delivery parity (6 runs); sealed search replays of Assignments 2 and 3 identical (fresh 1,242,714 and 2,196,920 evaluations) |
| A4, A4-EM, PM, **CM** | the four mini-optimizations: CPU = GPU, serial = 8 workers, stopped/killed + resumed = reference, concurrent jobs = isolated references; CM 414 archived evaluations each, the fixed-cap arm 145 |
| Q1–Q3, **Q4** | qualification and ranking parity on the mini archives (Q4: 414 capped evaluations, 0 differing) |
| EM1, EM2 | N/original and N/emergency at the DEV endpoint 2024-12-31 = the sealed figures; the emergency one-ulp census |
| A5 | compute-sanitizer memcheck (leak check), racecheck, initcheck, synccheck: 0 errors; 97 legacy and 32 pool subjects (16 capped) identical |
| A6 | 32 minutes, two processes: 0 failures, 0 parity mismatches (§3.6) |
| E3 | negative suite 164/164 (cap cases: invalid days refused before evaluation; legacy and raw pool batches with caps refused by the server; the v6 server refuses v7; records without or with a malformed `holdCap`; the perturbed kernel) |
| E4 | tamper suite 33/33 (T32 the gate's cap check removed, T33 the CUDA cap step removed: both caught) |
| E7–E10, P1, P5 | §5.1; policy text; P5 test files pass (only the record-in-force tests before the record) |
| P2 | §3 (report-only) |

### 4.1 Amendments (every failed attempt preserved under `results/superseded/`)

- **A1 (gate CA, campaign attempt 1, step 4).** Every one of the 408 parity runs had passed with zero mismatches; one
  coverage check of the capped census failed (10 decisions at a cap-exit instant, 6 refused). The census counted another
  book's decision at the instant of every cap exit, funded or virtual, as "must be refused". The rule covers the funded
  case only: a virtual cap exit holds no slot. A CPU-only replay of the run found the same 8 decisions as the GPU: the 2
  at funded cap exits refused by the capped book itself, the 6 at virtual cap exits 4 granted and 2 refused with COPX in the
  slot. The census now counts funded cap exits for the check and virtual ones apart; the whole parity step was rerun so
  every parity run shares one commit. Evidence: `results/superseded/parity-attempt-1/`.
- **A2 (gate D1, attempt 2, step 5).** Steps 2–4 passed (parity 408 runs, 0 mismatches; every A1, PA and CA check true).
  The dataset identity tool, copied from Phase 12, still required Phase 12's 38 named runs; this study's protocol and its
  generator require 31 legacy and 29 emergency real-data runs and no FULL door (FULL and E-2025 are not run). 31/31 and
  29/29 were identical. The tool's count was corrected; the chain resumed at step 5. Evidence:
  `results/superseded/dataset-identity-attempt-1/`.
- **A3 (gate P2, after attempt 3; the generator passed 79 of 80 gates).** The capped throughput run counted 10 GPU
  "trade capacity" statuses (a short cap re-enters often; > 512 virtual trades per book) as failures. A capacity status is
  not a refusal: the official path (`GpuPool`) re-evaluates such a candidate on the GPU at the next capacity. None of the
  campaign's runs had hit one, so a diagnostic replayed the 10: the CPU reference evaluates all 10, and through `GpuPool`
  every one was re-evaluated once on the GPU with all 280 records and risk envelopes (the 10 and their companions) equal
  to the CPU reference. The benchmark now escalates capacity as `GpuPool` does; steps 70–73 reran; the generator then
  accepted. Evidence: `results/superseded/p2-attempt-1/`.

All three were defects of copied or new campaign tooling; no engine, kernel, host-path or enforcement file changed after
the freeze, and no criterion was relaxed.

## 5. Tests, post-record checks, merge

### 5.1 Test suites (inside the training-only sandbox)

| Suite | Before the record (E8, E9; campaign step 73) | After the record (post-record) |
|---|---|---|
| Repository suite (`npm test`'s command + `--test-timeout=180000`) | 2,037 tests: 1,945 pass, 18 fail, 28 cancelled, 46 skipped; 0 unexpected, 0 changed-code failures | 2,037 tests: 1,947 pass, 16 fail, 28 cancelled, 46 skipped; 0 unexpected |
| What fails, and why | the 16 predeclared data-bounded files (`DATA_BOUNDED` in `tools/gpu-phase13/tests-record.ts`: market data absent from the sandbox or past its 2024-12-31 cut, or suites that wait for such data); the pre-existing environment test (`analysis-doors.test.ts`, a sealed validation authorization); before the record also the 2 record-in-force tests, which pass after it; the every-study preflight test fails in the sandbox only on data pins past the cut | |
| Root TypeScript check | 0 errors | — |
| Strategy Lab typecheck, lint, Vitest, build (e2e and portfolio parity not run: they read 2025–2026) | pass (Vitest failures only in predeclared data-bounded files) | — |
| Record-in-force tests (policy / merge gate, enforcement, emergency, pools, cap) | — | 96/96 |

**Not a full-suite pass:** the suite never ran outside the training-only sandbox in this task (the brief's data rule); the
last full-suite pass on real data is GPU Phase 12's post-record run on `main` (2,018 tests, 0 failures).

### 5.2 Post-record checks (feature branch, record in force)

`VERIFICATION.md` §2: `verify-acceptance.sh --rebuild --device` VERIFIED; ten live official gates OPEN (the legacy pilot
domain 18/18, an emergency search domain 33/33, four caps-OFF pool domains with Phase 12's exact domain hashes, and four
CAP domains — five books with every cap searchable over the A04 grid, five books with a fixed cap, a single-book cap,
a one-book pool — each 28/28 parity subjects); the purpose and Maglev refusals (exit 3).

### 5.3 Merge into `main`

Before the merge: `git ls-remote origin main` = `09629c17` (= local `main`, unchanged since the base); the worktrees were
the user's checkout (`research/multi-security-d1-pool` `8a852470`, untouched by the campaign), the two locked Strategy Lab
release worktrees and this task's; no unit of this task was running. The feature branch was pushed first
(`feature/d1-unconditional-max-hold` = `5ff3358f`, ls-remote equal), then the `--no-ff` merge `293be719` (tree identical to
the verified feature tree) was verified on that commit and pushed as a fast-forward (`09629c17..293be719`, ls-remote
equal). No force push.

On the merged commit (`research/gpu-phase13/results/final-main/`, inside the training-only sandbox): `verify-acceptance.sh
--rebuild --device` VERIFIED; record-in-force tests 96/96; the live official gate open for the legacy pilot domain
(18/18), five books with every cap searchable (28/28) and five books with N/emergency's policy fixed (28/28);
`research-preflight` of `research/gpu-phase13` PASS. Trial merge into the research branch (`git merge-tree`): clean,
0 conflicts, no file of `research/multi-security-d1-pool/` changed; the actual merge back is recorded on that branch.

## 6. Supported and unsupported

- Supported: a per-book cap (OFF, fixed N, or searchable over a declared grid) on any book of a D1-only pool of 1–5
  distinct securities, beside each book's phenotype and emergency policy (OFF / fixed / searchable).
- Refused before any evaluation: a cap on the legacy topology (D1·GDX + D1·VGT + Growth) or in a legacy batch; a cap on a
  disabled book or an empty slot; days outside 1 … 3,650 or non-integer; a cap-reaching official domain under a record
  without `holdCap` (every earlier record); more than five books.

## 7. Future research adoption

A study that searches or fixes caps declares the cap domain per book (`src/d1-hold-cap/domain.ts`), passes it through
`d1PoolDomain`, and runs only under a record whose `poolCapability.holdCap` is present (this one). MSD1 A04 is the first
user (its matched fixed-phenotype pilot on the study branch).

## 8. Storage and cleanup

| Item | Value |
|---|---|
| Free space at the start | 265 GiB (`df -B1 /`: 284,188,127,232 B; PROTOCOL.md §1) |
| Peak footprint of this task | about 63 GiB: the worktree 61 GiB (the campaign cache 51 GiB — job archives 24 GiB, restored copies of A03's two sealed search archives 10 GiB, pool doors 8 GiB, MO and pool datasets 7 GiB —, the raw JSONL 2 GiB, `node_modules` copies 0.3 GiB) plus the preserved bundles 1.7 GiB; lowest free space observed 203 GiB, far above the 120 GiB warning and the 100 GiB reserve (`docs/research/STORAGE_POLICY.md`) |
| Preserved (lossless, outside every checkout) | `~/.local/share/margin-trading-gpu/evidence/gpu-phase13/`: `gpu-phase13-jobs.tar.zst` (the campaign's `cache/jobs`, sha256 `0b4f075b1245a82d…`) and `gpu-phase13-raw-large.tar.zst` (`ddd9e2f02c9d80fe…`): 455 files, 27,287,400,941 bytes → 1,750,663,813 bytes (zstd -9); every member streamed back out of the bundles and hashed equal to the source (`RESTORE-CHECK.txt`, `FILES.sha256`); the binary `gb13` (`376a4dc5…`, 0555); all read-only. Procedure: `scripts/preserve-archives.sh` |
| In git | every evidence file the record hashes (75), the gate outputs, logs (force-added), the superseded attempts, the post-record and final-main checks |
| Removed with the temporary worktree (created by this task, regenerable) | the restored copies of A03's sealed archives (the originals stay compressed in the user's checkout, untouched), the pool doors, datasets and every `.gb2ds` / `.gb3ds` export (write-once exports of pinned training cut files), the working directories of the sustained, overlap, anchors, pre-check and bench runs, the `node_modules` copies, the test binaries (rebuilt by the tools that use them) |
| Untouched | the user's checkout and its untracked folders, the canonical data, A01–A03's datasets and compressed archives, the Strategy Lab release worktrees and live state, every earlier job cache, acceptance pin and handoff |
| Final | no extra checkout folder once the worktree is removed; the free space after the removal is recorded in `WORK_RECOVERY.md` and the A04 checkpoint |

Rebuild: `RUN_COMMANDS.md` (`verify-acceptance.sh --rebuild --device` VERIFIED on the merged `main` commit,
`results/final-main/verify-acceptance.txt`). No Strategy Lab deployment was needed: no file of the application or its
evaluator changed behaviour (E7, E9).
