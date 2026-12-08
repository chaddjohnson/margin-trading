# Report — the optional post-cap reentry cooldown per D1-pool book on the official GPU path (GPU Phase 14)

Brief: `research/gpu-phase14/brief/BRIEF.md` (= `research/multi-security-d1-pool/assignment04d/brief/BRIEF.md` on the study
branch, the owner's "Claude assignment MSD1-A04D", sha256 `b82dc63e45ac6e04dc593f01577be1954af9de16bbbb92580a3f7d53f056bb89`),
§2 and §3. Contract: `research/gpu-phase14/FEATURE_CONTRACT.md` (= the study branch's `FEATURE_CONTRACT.md`, sha256
`b07dbc5c…`, frozen and pushed at `d59c8e34` before any implementation). Study: `research/gpu-phase14/` (PROTOCOL.md frozen,
AMENDMENTS.md, RUN_COMMANDS.md, results/). Engineering only: no strategy was optimized, selected or tuned, no research
protocol changed, no market data downloaded or appended, no official optimization started. **Every data-reading step ran
inside a training-only sandbox: nothing after 2024-12-31 was readable, and COPX was not bound** (the brief keeps
2025-01-01 → 2026-10-23 sealed and excludes COPX from new empirical work).

**Outcome: ACCEPTED.** The official GPU evaluator runs the optional post-cap reentry cooldown on any capped book of a
D1-only pool of 1–5 distinct securities, per book OFF, fixed or searchable (1–252 exchange trading sessions), beside each
book's phenotype, emergency policy and unconditional maximum hold. The record carries it as an explicit capability that
requires the cap; an OFF book or candidate is byte-identical to before (no key, identity or record changes); the legacy
topology is unchanged in behaviour; the caps-OFF pool path and the legacy path are within run-to-run variance of gb13. One
CUDA allocator (`poolCore`) carries the rule; the D1 books (`d1Book`) are untouched.

Acceptance record `config/gpu-backend/acceptance.json` sha256 `76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87`
(ACCEPTED 2026-12-08T02:39:11Z by `research/gpu-phase14`, source commit `7f2e5649`, record commit `e3f2cdfc`; 92 gates PASS,
87 evidence files hashed; `poolCapability.capCooldown = { kind: 'post-cap reentry cooldown', version: 1, minSessions: 1,
maxSessions: 252, unit: 'exchange trading sessions', trigger: 'funded unconditional maximum hold exit', modes: [off, fixed,
search], requires: 'holdCap', topologies: 'd1-only pools' }` beside Phase 13's `holdCap`, protocol v8, dataset v3;
supersedes Phase 13's `50f66897…`). Out-of-band pin:
`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json` (0444, `pins.jsonl` entry
2026-12-08T02:40:28Z).

## 1. Starting and final state

| Item | Value |
|---|---|
| Base | `origin/main` `808c4690…` (GPU Phase 13 merged and later main commits; record `50f66897…` in force) |
| Branch | `feature/d1-post-cap-cooldown`, temporary worktree `/home/chad/.local/share/margin-trading-worktrees/d1-cap-cooldown` (removed at the end) |
| Main checkout | `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool`: not switched or written by the campaign; the A04D study files were prepared and committed there separately |
| Identifiers chosen | GPU Phase 14; protocol v8; capability bit 43 `F_D1_CAP_COOLDOWN`; funding refusal code `R_COOLDOWN` 5 (`'post-cap cooldown'`); `GbPoolIn`/`GbPoolOut` 896 → 928 bytes (`cooldown[5]`, `cdRefused[5]` and padding appended); every legacy struct and `GbD1In` unchanged; dataset v3 unchanged |
| Device / toolchain | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, CUDA 13.2 user-space toolkit (`--fmad=false`), Node v24.21.0 with `--no-maglev` |
| Final binary | `research/gpu-phase14/build/gb14` sha256 `3bdfc8bdd709088770cf4bdac38699a1dea7a628781c1204d57da9934067cf4c` (git-ignored; reproducible: gate B1; device code differs from gb13 by design) |
| Final record | `config/gpu-backend/acceptance.json` sha256 `76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87` (record commit `e3f2cdfc`; 92 gates, 87 evidence files) |
| Final `main` | merge `9b97ae1ba0ab4491605b6664195064521b7a0a6f` (`--no-ff`, parents `808c4690` and the feature head `5d8fd7c0`; its tree = the verified feature tree), pushed as a fast-forward `808c4690..9b97ae1b`; later commits on `main` are evidence and documentation only (no pinned file) |

Commits on the branch (oldest first): `358cb5ae` CPU reference · `6a778b3c` CUDA, host path, enforcement (protocol v8) ·
`7c094e83` checkpoint, worktree environment, training-only sandbox · `266aeda8`, `d8bfcc1d`, `d4a0ea4a` campaign tooling ·
`5bc0d8be` protocol, adoption, generator gates, chain steps · `3b856408` the before-change gb13 baseline · `b3958639`
formatter fixes and D1_POOLS §9 draft · `13311eea` integrity count (pre-freeze note) · `05330f03` protocol freeze
(`e8908830…`) · `a22ce843` checkpoint · `7f2e5649` feature-matrix rows and post-record scripts · `e3f2cdfc` the record ·
`68c7c6e5` post-record tooling (the live gate's `--cooldown`) · then the post-record checks and documentation (§5).

## 2. What was built

### 2.1 The rule (frozen in the contract before implementation and in PROTOCOL.md before any real-data result)

- **An allocator rule, not a book rule.** The virtual D1 books, their entries, exits, high-water marks, continuation and
  re-entry conditions and cache keys are unchanged; only funding eligibility changes.
- **Trigger:** a FUNDED exit fill of book b whose canonical reason is `'unconditional maximum hold'` (Phase 13's cap exit),
  profitable or losing. A virtual-only cap exit, every other reason (trailing, protective, emergency, gap variants, buffered
  loss, the conditional `maximum hold`) and an at-open decision that takes precedence over a due cap never arm it.
- **Window:** a cap exit on session index S with N sessions refuses every later funding decision of b with decision
  session < S + N (S counts as session 1; eligibility resumes at the open of S + N). Sessions are the pool door's common
  exchange calendar (weekends and holidays are not sessions; an early close is one).
- **Refusal:** reason `'post-cap cooldown'`, tested after the blackout and before the occupied slot; never queued or
  resurrected; the slot is free for other books at once; decisions still precede same-instant exits. The emergency
  restriction (a book rule) and the cooldown (an allocator rule) are independent and neither resets the other.
- **Requires the cap:** a cooldown on a book whose cap is OFF is refused (candidate validator, domain, encoder, server).
- **Configuration and identity:** `cooldown: { version: 1, books: { 'D1:<SYM>': { mode: 'on', sessions: N } } }`, N an
  integer in 1 … 252. OFF is never serialized: no `cooldown` key without an ON book, and a book's identity entry gains
  `cooldown: N` only when ON, so OFF never changes an identity, key or record (gates MO, P5).
- **Record:** a cooled candidate's compact record adds `cooldown: { 'D1:<SYM>': { sessions, refused } }`; the pooled
  per-reason `refusals` gains `'post-cap cooldown'`; the detail funding log carries the reason with its occupant (binding and
  occupied refusals are distinguishable).
- **Domain:** per book OFF / fixed / searchable (`src/d1-cap-cooldown/domain.ts`), appended after the cap genes, CONDITIONAL
  on the book's decoded cap (inactive while the cap is OFF); `A04D_COOLDOWN_GRID` = 1, 2, 3, 5, 10.

### 2.2 Where it lives (one implementation per engine)

| Layer | Change |
|---|---|
| CPU reference | new `src/d1-cap-cooldown/` (`config.ts` validation and canonical form, `evaluate.ts` record counters, `domain.ts` off / fixed / search domains and conditional genes); `src/d1-pools/pool.ts` (`runPoolN`'s `cooldown` option: the rule), `config.ts`, `evaluate.ts`, `genome.ts` carry the optional cooldown. The cap modules, RC 1 / RC 2, `src/d1-emergency/`, the sealed emergency study files and the legacy `runPool` unchanged (gate S1) |
| CUDA | `gb.h` (v8, the bit, `R_COOLDOWN`, `GB_COOLDOWN_MAX_SESSIONS`, the grown pool structs), `gb_pool.cuh` (the cooldown test in the one `poolCore` allocator), `gb_server.cu` (admission: no cooldown on the legacy topology; a pool book's cooldown only with the bit and its cap); `gb_d1.cuh` unchanged |
| Host path | `batch.ts`, `encode.ts` (the book's cooldown, the counters), `layout.ts` (v8, 928-byte structs), `toolchain.ts` (gb14) |
| Enforcement | `acceptance.ts` (the record's explicit `poolCapability.capCooldown`, requiring `holdCap`; a cooldown-reaching domain under a record without it is refused), `official.ts`, `domain.ts` (the cooldown's reach derived by encoding), `entrypoints.ts` |

Source-level map and adoption: `docs/gpu/D1_POOLS.md` §9; feature row: `docs/gpu/FEATURE_MATRIX.md`.

## 3. Benchmarks (report-only; P2 on the final binary)

From the raw JSON records by `scripts/bench-tables.py` (reads only). The before-change baseline was measured on gb13 with
Phase 13's tools and host path from a temporary sparse checkout of the base commit `808c4690`, before the freeze, inside the
same sandbox and on the same COPX-free symbols (`research/gpu-phase14/results/baseline/bench-gb13-*.json`). Each study's
subject generator derives its seeds from its own namespace, so gb13 and gb14 rows are different draws of the same
distributions; the run-to-run variance of earlier phases was about ±2–3 %.

### 3.1 Legacy path: gb13 vs gb14 (D24, 8,192 candidates × 3 after warm-up, 8 host workers; medians)

| Topology / emergency | Eval/s gb13 | Eval/s gb14 | Change | Kernel ms gb13 | gb14 | Change |
|---|---|---|---|---|---|---|
| joint/off | 1,431 | 1,385 | −3.2 % | 4,825 | 4,911 | +1.8 % |
| joint/both | 1,387 | 1,367 | −1.4 % | 4,896 | 4,960 | +1.3 % |
| joint/gdx | 1,410 | 1,383 | −1.9 % | 4,871 | 4,934 | +1.3 % |
| d1-2book/off | 2,246 | 2,222 | −1.1 % | 2,860 | 2,929 | +2.4 % |
| d1-2book/both | 2,018 | 1,994 | −1.2 % | 3,240 | 3,295 | +1.7 % |
| d1-2book/gdx | 2,029 | 1,999 | −1.5 % | 3,227 | 3,274 | +1.4 % |
| d1-1book/off | 2,526 | 2,455 | −2.8 % | 2,527 | 2,576 | +2.0 % |
| d1-1book/gdx | 2,267 | 2,228 | −1.7 % | 2,874 | 2,919 | +1.5 % |

### 3.2 D1-only pool by size: caps OFF, a cap on every book, a cap and a cooldown on every book (D24: the first N of GDX, VGT, DE, ITB, IYT; 8,192 candidates × 3; 8 host workers; medians)

Capped: a cap per book (half from the A04 grid, half 1–400 days). Cooled: the same capped subjects (same phenotypes,
policies and caps) with a cooldown on every capped book as well (half from the A04D grid, 40 % 1–40, 10 % 41–252 sessions;
gb14 only). Retries = GPU re-evaluations at the next capacity over the 3 repetitions (as `GpuPool` does), inside the timed
window: gb13 capped / gb14 capped / gb14 cooled. Compare capped rows across binaries only where the retry counts are equal.

| Size / emergency | OFF gb13 | OFF gb14 | Change | Capped gb13 | Capped gb14 | Change | Cooled gb14 | Cooled vs capped | Kernel ms capped / cooled | Peak VRAM MiB OFF / cooled | Retries |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1/off | 2,377 | 2,401 | +1.0 % | 2,191 | 2,239 | +2.2 % | 2,254 | +0.7 % | 3,074 / 2,978 | 6,824 / 6,826 | 0 / 0 / 0 |
| 1/all | 2,164 | 2,147 | −0.8 % | 1,515 | 1,455 | −4.0 % | 1,629 | +12.0 % | 3,413 / 3,350 | 6,824 / 6,826 | 3 / 3 / 3 |
| 1/mixed | 2,117 | 2,123 | +0.3 % | 1,541 | 1,530 | −0.7 % | 1,671 | +9.2 % | 3,516 / 3,396 | 6,824 / 6,826 | 3 / 3 / 3 |
| 2/off | 2,115 | 2,115 | +0.0 % | 1,377 | 1,936 | (+40.6 %) | 1,962 | +1.3 % | 3,500 / 3,443 | 6,988 / 6,998 | 3 / 0 / 0 |
| 2/all | 1,969 | 1,923 | −2.3 % | 1,285 | 1,716 | (+33.5 %) | 1,730 | +0.8 % | 4,036 / 4,001 | 6,988 / 6,998 | 3 / 0 / 0 |
| 2/mixed | 1,923 | 1,895 | −1.5 % | 1,781 | 1,746 | −2.0 % | 1,793 | +2.7 % | 3,996 / 3,860 | 6,988 / 6,998 | 0 / 0 / 0 |
| 3/off | 1,749 | 1,759 | +0.6 % | 1,560 | 1,602 | +2.7 % | 1,622 | +1.2 % | 4,260 / 4,166 | 7,218 / 7,238 | 0 / 0 / 0 |
| 3/all | 1,605 | 1,593 | −0.7 % | 945 | 945 | +0.0 % | 1,051 | +11.2 % | 4,736 / 4,591 | 7,218 / 7,238 | 6 / 6 / 6 |
| 3/mixed | 1,608 | 1,552 | −3.5 % | 1,422 | 1,079 | (−24.1 %) | 1,205 | +11.7 % | 4,720 / 4,635 | 7,218 / 7,238 | 0 / 3 / 3 |
| 4/off | 1,482 | 1,520 | +2.6 % | 995 | 968 | −2.7 % | 1,051 | +8.6 % | 5,110 / 4,981 | 7,438 / 7,464 | 3 / 3 / 3 |
| 4/all | 1,380 | 1,384 | +0.3 % | 1,282 | 1,284 | +0.2 % | 1,302 | +1.4 % | 5,407 / 5,325 | 7,438 / 7,464 | 0 / 0 / 0 |
| 4/mixed | 1,379 | 1,381 | +0.1 % | 1,304 | 822 | (−37.0 %) | 877 | +6.7 % | 5,527 / 5,402 | 7,438 / 7,464 | 0 / 6 / 6 |
| 5/off | 1,381 | 1,392 | +0.8 % | 1,268 | 901 | (−28.9 %) | 918 | +1.9 % | 5,533 / 5,412 | 7,540 / 7,568 | 0 / 3 / 3 |
| 5/all | 1,274 | 1,262 | −0.9 % | 1,177 | 1,162 | −1.3 % | 1,182 | +1.7 % | 6,023 / 5,899 | 7,540 / 7,568 | 0 / 0 / 0 |
| 5/mixed | 1,249 | 1,251 | +0.2 % | 1,160 | 1,137 | −2.0 % | 1,153 | +1.4 % | 6,237 / 6,105 | 7,540 / 7,568 | 0 / 0 / 0 |

Parenthesised changes compare rows whose capacity retries differ (different random draws); they measure the retry cost,
not the binaries.

### 3.3 CPU reference beside the GPU (caps OFF, mode mixed; 12 child processes; gb14 run)

| Size | CPU eval/s, one process | CPU eval/s, 12 processes | GPU eval/s (mixed) | GPU / CPU 12 |
|---|---|---|---|---|
| 1 | 30.55 | 66.17 | 2,123 | 32× |
| 2 | 25.25 | 44.75 | 1,895 | 42× |
| 3 | 16.31 | 32.72 | 1,552 | 47× |
| 4 | 11.95 | 25.33 | 1,381 | 55× |
| 5 | 9.78 | 21.75 | 1,251 | 58× |

### 3.4 Sensitivity (five books, D24, mode mixed, caps OFF; gb14; medians of 3)

| Run | Eval/s gb14 | Peak VRAM MiB |
|---|---|---|
| pool-batch-2048 | 378 | 3,576 |
| pool-batch-32768 | 2,255 | 23,330 |
| pool-hw-1 | 955 | 7,528 |
| pool-hw-4 | 1,218 | 7,528 |
| pool-hw-12 | 1,254 | 7,528 |
| pool-conc-a | 622 | 14,294 |
| pool-conc-b | 625 | 14,294 |

Reading: the legacy path is 1–3 % slower in evaluations per second (kernel time +1.3 … +2.4 %), at the edge of the earlier
run-to-run variance and measured on different subject draws; `gb_d1.cuh` is unchanged, so the likely source is the shared
allocator's extra cooldown test (the legacy topology's allocator is the same `poolCore`). Not investigated further: below
the brief's "substantial regression" threshold for a redesign, and reported here as measured. The caps-OFF pool path is
within −3.5 % … +2.6 % of gb13 (median +0.1 %). Capped rows with equal retry counts are within −4.0 % … +2.7 %. A cooldown
on every capped book adds no cost: cooled runs are 0.7–12 % FASTER than the same subjects capped only (fewer funded trades;
kernel time −0.9 … −3.4 %). Memory: + 2–28 MiB of peak VRAM for caps and cooldowns against OFF (the grown pool structs and
the capped books). Capacity: the cooldown adds no capacity status; the retries of the cooled subjects equal those of the
same subjects capped only in every row (virtual trades, which set the capacity, are unchanged by an allocator rule).

### 3.5 Sustained (A6, Mode A: the two processes concurrently, 32 minutes)

| Process | Evaluations | Failures | CPU parity samples (mismatches) | Repeatability checks (mismatches) | Cap / cooldown rounds |
|---|---|---|---|---|---|
| p0 legacy (joint topology, emergency policies) | 1,966,080 | 0 | 2,880 (0) | 6 checks, 12,288 tasks (0) | — |
| p1 five-book pool (real COPX-free D19–D24 doors, every mix) | 999,424 | 0 | 2,928 (0) | 12 checks, 6,144 tasks (0) | 41 capped (21 with cooldowns: 341,436 cooled tasks), 20 OFF; 669,209 capped tasks |

## 4. Acceptance (GPU Phase 14, `research/gpu-phase14/`)

All 92 gates of the generator (`tools/gpu-phase14/accept.ts`) PASS in ONE campaign attempt (no amendment after the freeze;
the chain ran 2026-12-07T18:17:32Z → 2026-12-08T02:36:56Z, 84 steps, the parity step 5.3 h); the record lists the 87
evidence files with their sha256. Every data-reading step ran inside the training-only sandbox
(`tools/d1-cap-cooldown/sandbox.sh`: only the six eligible symbols' verified D24 byte-prefix cut files and Priority 3's
D19–D24 GDX/VGT cut files are visible; no COPX); the FULL door, the 2025 episode and the anchors' VAL / FINAL / 2026-11-20
endpoints were not run (PROTOCOL.md §4, AD3).

| Gate | Result |
|---|---|
| S0, S1, S2 | the superseded record is Phase 13's; the evaluation change is exactly the declared one (S1); Phase 6's job-isolation evidence carried (the job module unchanged) |
| B1 | gb14 `3bdfc8bd…` reproducible (two builds identical), built from this tree, no kernel with local memory; device code differs from gb13 by design |
| A0 | every evidence record ran under `--no-maglev` |
| D1 | 31/31 legacy real-data runs and 29/29 emergency runs deliver GPU Phase 9's accepted datasets (development doors only) |
| A1 | 100 legacy runs, 180,401 subjects (176,396 random genomes), 26 doors and windows, 0 mismatches |
| PA | 475 pool runs, 334,351 evaluations (333,775 unique), 0 mismatches, determinism 39,712/39,712 |
| CA | 336 capped runs, 216,017 capped evaluations (215,633 unique; 208,249 capped subjects, 550,730 capped books), 0 mismatches, 0 cap invariant violations, determinism 25,408/25,408 |
| **CDA** | 168 cooled runs, **110,995 cooled evaluations (110,803 unique; 102,776 cooled subjects, 216,147 cooled books), 0 mismatches, 0 window violations on the GPU's own funding logs, 0 cap violations, 0 counter mismatches**, determinism 12,704/12,704; 327,842 armed windows, 196,828 cooldown refusals (157,294 binding, 39,534 while another lot or order held the slot; every one in the detail logs), 30,507 windows with several refusals, 38,667 decisions at the expiry open S + N (32,590 granted), 3,133 windows past the door end, 59,777 refusals of books with an emergency policy, 109,144 other-book grants inside a window, 340,871 virtual cap exits of cooled books (none armed); every size 1–5, every five-book slot armed and refusing, every grid value and 1–252 sessions, modes mixed/all/first/common/single, every pool option set, synthetic, sparse, boundary and real COPX-free D19–D24 doors |
| CB | Phase 13's 27 planted cap scenarios CPU = GPU on gb14; CPU census 7,868 cap exits, 0 violations |
| **CDB** | the 16 required planted classes (profitable and losing funded cap exits arming; several refusals in one window; the expiry open granted with its N + 1 twin refused; the last window session; a holiday, an early close and a one-minute session inside a window; a window past the door end; another book granted inside a window; a refusal while the slot is occupied; virtual-only and non-cap exits never arming; a cooled emergency book; a blackout inside a window; a decision at a funded cap-exit instant) each CPU = GPU with the class and the window rule on the GPU outputs and the books unchanged; CPU census 1,362 subjects, 3,907 windows, 1,773 refusals (1,326 binding), 0 violations, 0 counter mismatches, 0 book changes, 0 removal-oracle mismatches |
| **MO** | the 18 COPX-free A01 frozen candidates, both rows of all 56 COPX-free A03 pools (112: every sealed centre field and the envelope bit for bit, GPU = CPU) and **all 4,832 A04 S1 arms of those pools** (OFF, every common and single cap: A04's sealed bit-exact detail-record hash and envelope; 224 CPU-checked) on gb14; explicit cooldown OFF = omitted |
| PB, PD, PO | pool one-ulp census; pool dataset identity on D19–D24; the overlap of the legacy and pool paths on D19 and D24 |
| A2, R1–R4, A3 | Assignment 3's sealed finalists; risk-delivery parity (6 runs); sealed search replays of Assignments 2 and 3 identical |
| A4, A4-EM, PM, CM, **CDM** | the five mini-optimizations: CPU = GPU, serial = 8 workers, stopped/killed + resumed = reference, concurrent jobs = isolated references; CDM 414 archived cooled evaluations each, the fixed-cooldown arm 143 |
| Q1–Q4, **Q5** | qualification and ranking parity on the mini archives (Q5: 414 cooled evaluations, 828 assessments, 0 differing) |
| EM1, EM2 | N/original and N/emergency at the DEV endpoint 2024-12-31 = the sealed figures; the emergency one-ulp census |
| A5 | compute-sanitizer memcheck (leak check), racecheck, initcheck, synccheck: 0 errors; 97 legacy and 32 pool subjects (24 capped, 16 cooled) identical |
| A6 | 32 minutes, two processes: 0 failures, 0 parity mismatches (§3.5) |
| E3 | negative suite 197/197 (cooldown cases: invalid sessions and a cooldown without its cap refused before evaluation; raw pool and legacy batches with cooldowns refused by the server; the v7 and v6 servers refuse v8; records without, with a malformed or with a cap-less `capCooldown`; cooled positive controls) |
| E4 | tamper suite 36/36 (T34 the gate's cooldown check removed, T35 the CUDA cooldown refusal removed, T36 the CPU allocator's: all caught) |
| E7–E10, P1, P5 | §5.1; Strategy Lab unreachable by the change; policy text; P5 test files pass (only the record-in-force tests before the record) |
| P2 | §3 (report-only) |

**Same-session refusals.** The contract refuses a same-book decision in the cap-exit session itself (S counts as session
1). No run produced one: in 110,995 cooled evaluations and the CPU census, the D1 rules never generated a same-book funding
decision later in the session of an at-open cap exit (the book enters its post-exit path). The class was predeclared
OPTIONAL in the planted search (`src/gpu-phase14/cooldownScenarios.ts`, `refusal-in-cap-exit-session`) and is reported as
not found; the rule (decision session < S + N) covers it by construction on both engines.

### 4.1 Amendments

None after the freeze. Two pre-freeze notes (`research/gpu-phase14/AMENDMENTS.md`): a tamper pre-check against an older
scratch build was STALE (rebuilt, no code change), and the integrity tool's copied study count was corrected from Phase 13's
35 to the base's 36. Every pre-check output stayed outside `results/`.

## 5. Tests, post-record checks, merge

### 5.1 Test suites (inside the training-only sandbox)

| Suite | Before the record (E8, E9; campaign step 84) | After the record (post-record) |
|---|---|---|
| Repository suite (`npm test`'s command + `--test-timeout=180000`) | 2,063 tests: 1,971 pass, 18 fail, 28 cancelled, 46 skipped; 0 unexpected, 0 changed-code failures | 2,063 tests: 1,973 pass, 16 fail, 28 cancelled, 46 skipped; 0 unexpected, 0 changed-code failures |
| What fails, and why | the 16 predeclared data-bounded files (`DATA_BOUNDED` in `tools/gpu-phase14/tests-record.ts`: market data absent from the sandbox or past its 2024-12-31 cut, or suites that wait for such data); the pre-existing environment test (`analysis-doors.test.ts`); before the record also the record-in-force tests, which pass after it; the every-study preflight test fails in the sandbox only on data pins past the cut | |
| Root TypeScript check | 0 errors | — |
| Strategy Lab typecheck, lint, Vitest, build (e2e and portfolio parity not run: they read 2025–2026) | pass (Vitest failures only in predeclared data-bounded files) | — |
| Record-in-force tests (policy / merge gate, enforcement, emergency, pools, cap, cooldown) | — | 122/122 |

**Not a full-suite pass:** the suite never ran outside the training-only sandbox in this task (the brief's data rule); the
last full-suite pass on real data is GPU Phase 12's post-record run on `main` (2,018 tests, 0 failures).

### 5.2 Post-record checks (feature branch, record in force)

`VERIFICATION.md` §2 (2026-12-08T02:40Z–02:53Z): `verify-acceptance.sh --rebuild --device` VERIFIED; thirteen live official
gates OPEN on eligible symbols only — the legacy pilot domain 18/18, an emergency search domain 33/33, four caps-OFF pool
domains (the four-book DE, DIS, GDX, VGT domain with Phase 12's and Phase 13's exact hash `d9faf382…`: OFF unchanged), two
cap domains, and five COOLDOWN domains (five books with caps and cooldowns searchable over the A04 and A04D grids, five
books with a fixed cap and cooldown on every book, a fixed cap and cooldown on one book of three, two books searchable, one
book fixed), each 28/28 parity subjects; the purpose and Maglev refusals (exit 3); the sandboxed suite classified (§5.1).

### 5.3 Merge into `main`

Before the merge: `git ls-remote origin main` = `808c4690` (= local `main`, unchanged since the base; checked again
immediately before the push); the worktrees were the user's checkout (`research/multi-security-d1-pool` `20493fc5`,
untouched by the campaign), the two locked Strategy Lab release worktrees and this task's; no unit of this task was running.
The feature branch was pushed first (`feature/d1-post-cap-cooldown` = `5d8fd7c0`, ls-remote equal), then the `--no-ff` merge
`9b97ae1ba0ab4491605b6664195064521b7a0a6f` (parents `808c4690` and `5d8fd7c0`; tree `d54f3f2a…` identical to the verified
feature tree) was verified on that commit and pushed as a fast-forward (`808c4690..9b97ae1b`, ls-remote equal). No force
push.

On the merged commit (`research/gpu-phase14/results/final-main/`, inside the training-only sandbox): `verify-acceptance.sh
--rebuild --device` VERIFIED; record-in-force tests 122/122; the live official gate open for the legacy pilot domain
(18/18), five books with caps and cooldowns searchable (28/28) and five books with N/emergency's policy fixed (28/28);
`research-preflight` of `research/gpu-phase14` PASS. Trial merge into the research branch (`git merge-tree`): clean,
0 conflicts, no file of `research/multi-security-d1-pool/` changed; the actual merge back is recorded on that branch.

## 6. Supported and unsupported

- Supported: a per-book post-cap reentry cooldown (OFF, fixed N, or searchable over a declared grid of exchange sessions in
  1 … 252) on any capped book of a D1-only pool of 1–5 distinct securities, beside each book's phenotype, emergency policy
  (OFF / fixed / searchable) and cap (OFF / fixed / searchable).
- Refused before any evaluation: a cooldown on a book whose cap is OFF (candidate) or whose cap domain is OFF (domain); a
  cooldown on the legacy topology (D1·GDX + D1·VGT + Growth) or in a legacy batch; a cooldown on a disabled book or an empty
  slot; sessions outside 1 … 252 or non-integer; a cooldown-reaching official domain under a record without
  `capCooldown` (every earlier record); more than five books.
- Not built (outside the contract): a global pool cooldown, a crash switch, queued or resurrected signals, a cooldown
  triggered by virtual-only or non-cap exits, any change to the loss-triggered re-entry rules.

## 7. Future research adoption

A study that fixes or searches cooldowns declares the cooldown per book in its candidate or domain
(`src/d1-cap-cooldown/{config,domain}.ts`), with the book's cap, passes the domain through `d1PoolDomain`, and runs only
under a record whose `poolCapability.capCooldown` is present (this one). MSD1 A04D is the first user (its matched
fixed-phenotype pilot on the study branch); the conditional genes are ready for a later joint search (SD03/A05) under its
own protocol and authorization.

## 8. Storage and cleanup

| Item | Value |
|---|---|
| Free space at the start | 261.6 GiB (`df -B1 /`: 280,903,897,088 B; A04D PROTOCOL.md §0) |
| Peak footprint of this task | about 70 GiB: the worktree 68 GiB (the campaign cache 58 GiB — job archives 25 GiB, pool doors 12 GiB, restored copies of A03's two sealed search archives 10 GiB, MO and pool datasets 9.5 GiB —, the raw JSONL 2 GiB, `node_modules` copies) plus the preserved bundles 1.9 GiB; the chain refused every step under 110 GiB free; lowest free space observed 191.6 GiB (2026-12-08T02:57Z, after the bundles were written), far above the 120 GiB warning and the 100 GiB reserve (`docs/research/STORAGE_POLICY.md`) |
| Preserved (lossless, outside every checkout) | `~/.local/share/margin-trading-gpu/evidence/gpu-phase14/`: `gpu-phase14-jobs.tar.zst` (the campaign's `cache/jobs`, sha256 `e308624b7f9df6ed…`) and `gpu-phase14-raw-large.tar.zst` (`a25652507609c56a…`): 539 files, 27,970,986,787 bytes → 1,866,122,810 bytes (zstd -9); every member streamed back out of the bundles and hashed equal to the source (`RESTORE-CHECK.txt`, `FILES.sha256`); the binary `gb14` (`3bdfc8bd…`, 0555); README; all read-only. Procedure: `scripts/preserve-archives.sh` |
| In git | every evidence file the record hashes (87), the gate outputs, logs (force-added), the post-record and final-main checks |
| Removed with the temporary worktree (created by this task, regenerable) | the restored copies of A03's sealed archives (the originals stay compressed in the user's checkout, untouched), the pool doors, datasets and every `.gb2ds` / `.gb3ds` export (write-once exports of pinned training cut files), the working directories of the sustained, overlap, anchors and bench runs, the `node_modules` copies, the test binaries (rebuilt by the tools that use them) |
| Untouched | the user's checkout and its untracked folders, the canonical data, A01–A04C's datasets and compressed archives, the Strategy Lab release worktrees and live state, every earlier job cache, acceptance pin and handoff |
| Final | no extra checkout folder once the worktree is removed; the free space after the removal is recorded in the A04D checkpoint |

Rebuild: `RUN_COMMANDS.md` (`verify-acceptance.sh --rebuild --device` VERIFIED on the merged `main` commit,
`results/final-main/verify-acceptance.txt`). No Strategy Lab deployment was needed or made: no file of the application or
its evaluator changed behaviour (E7, E9).
