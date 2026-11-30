# ENGINEERING_VERIFICATION — RC 3 implementation, regression, parity and GPU acceptance status

Engineering facts only; no research result is reported here (those are in SCREENING_RESULTS.md).

## 1. What changed

| Path | Kind | In the GPU evaluation manifest? |
|---|---|---|
| `src/d1-risk-controls-rc3/config.ts`, `book.ts`, `run.ts` | **new** files: RC 3 configuration (validation, canonical form, identity, key), the RC 3 book and runner | no (not imported by the canonical evaluation path) |
| `src/d1-risk-controls-rc3/tests/*.test.ts` | new tests (35) | no |
| `src/d1-downside-protection/*.ts` | the study's code (subjects, baseline, provenance, paths, analysis, grid, screening runner and worker, freeze library) | no |
| `tools/d1-downside-protection/*` | report, freeze, finalize, inventory, launch and benchmark tools | no |
| `research/d1-downside-protection/**` | records and reports | — |
| `.gitignore` | the study's cache and build directories | — |

**Stages S1–S6 edited no existing file** (RC 1, RC 2, the frozen D1 engine, Priority 3's books/pool/record, the GPU
backend, Strategy Lab, every study): through commit `cd13786c` the compatibility manifest was unchanged and the Phase 9
acceptance record re-verified on this branch (`tools/gpu-backend/verify-acceptance.sh` VERIFIED). **Stage S7 (the CUDA
port, §5) then edited five files of the evaluation manifest** (`src/gpu-backend/cuda/gb.h`, `gb_d1.cuh`,
`src/gpu-backend/layout.ts`, `encode.ts`, `batch.ts`), the enforcement group's `tools/gpu-backend/layout-dump.cpp`, and
`docs/gpu/FEATURE_MATRIX.md` (three rows, marked development-binary only, not accepted). From that commit on the acceptance
record is **STALE on this branch by design** until a new acceptance; `main` is untouched.

## 2. Disabled-feature and incumbent parity (the brief's first acceptance requirement)

| Check | Scope | Result |
|---|---|---|
| RC 3 book with no RC 3 control = RC 2's book (trades, standalone figures, keys, logs, summaries) | 3 scenarios × 4 control sets; 200 random synthetic paths × grids × random RC 1/RC 2 controls, both stop fills, slippage stress | identical (`book.test.ts` E1) |
| RC 3 runner = RC 2 runner (books with logs, funding, lots, marks, drawdowns, record, identity, key) | synthetic two-symbol door, legacy / RC 1 / RC 2 configurations | identical (`pool.test.ts`) |
| N/original and New L0 through the RC 3 runner on D24 | sealed D24 targets; RC 2's complete pooled result | equal to the cent; byte-identical (`real.test.ts`) |
| 24 random existing-space configurations on D24 (Study 8 box, families A–D, gate, activation) | pooled result; forced RC 3 book vs RC 2 book on the real D1 books | identical |
| Registered identities | `riskId3` = `riskId2` for every RC 2-expressible configuration (incl. explicit OFF RC 3 controls); N/original `rc1-f1a8b57cb02455c3`, New L0 `a2e385640ca61012` | identical (`config.test.ts`, `real.test.ts`) |
| Screening: every run's identity recomputed (`riskId3`) and asserted equal to the frozen design's canonical id; every run's ledger rebuilt from raw bars and reconciled to the engine's minute marks (risk-metrics `reconcile`) | 7,125 configurations | see §4 |

## 3. Behavioural tests of the new mechanisms (synthetic, no market data)

`src/d1-risk-controls-rc3/tests/` — 35 tests, all pass (`node --no-maglev --experimental-transform-types --test
src/d1-risk-controls-rc3/tests/*.test.ts`): rapid vs slow loss of equal magnitude; pre-entry vs post-entry references
(market / clamp / full); entry-day vs next-session activation, never a same-minute buy and sell; gap-downs (A1 fills at the
next trade, A3 at the opening print — not a loss cap); missing minutes; a last-minute signal carried to the next opening
trade (also the early-close case: no eligible closing print after the decision); coincident triggers (stop in the signal
minute, through the next opening print, by a later low; maximum-hold and buffered-loss ties); a position above its entry
never triggers; A3 window boundaries, tighter-than-protective precedence and entry-day activation; the restriction's
severity threshold, financing-only losses, each release method (cooldown expiry exactly, rebound, deeper, upCloses, SMA,
expiry), repeat losses, "release is not a buy signal"; an unfunded virtual loss arming a security-specific restriction
while the other D1 book and Growth stay unchanged; RC 3 exits through the unchanged pool (funded fills = virtual fills, one
slot, Σ lots = net, an entry-session exit in a later minute); causality (80 random paths × random RC 3 controls: a
truncated history reproduces the full run's decisions, fills and restriction events); determinism; configuration
validation, canonicalization and identities. Corporate actions: no split occurs in the development door; every RC 3 rule
is a price ratio on the engine's adjusted series (scale-invariant).

## 4. Full test suite and screening integrity

- **`npm test` before the GPU port** (branch at `07a12f60` + the RC 3 evaluate module; unit `d1dp-npm-test` in the study
  slice, 2026-11-30T22:26Z): **1,970 tests, 1,966 pass, 0 fail, 4 skipped** = main's baseline (`ef0014bc`: 1,934 tests,
  1,930 pass, 0 fail, 4 skipped) + the 36 RC 3 tests; the 4 skips are main's data-pinned legacy suites. The suite's inherited
  regression tests reproduce other studies' sealed results on their own doors (including sealed validation windows); only
  pass/fail counts were read, and nothing from them enters any choice of this study.
- **S6 integrity:** 7,125 of 7,125 configurations ran, 0 failures; each one's identity recomputed and equal to the frozen
  design's canonical id; each ledger rebuilt from raw bars and reconciled to the engine's minute marks; the outputs' hashes
  match the completion record and the frozen design/code digests (`tools/d1-downside-protection/s6_finalize.ts`).
- **Acceptance record on this branch before the port:** `tools/gpu-backend/verify-acceptance.sh` VERIFIED (no file of the
  evaluation manifest or the enforcement group changed).
- **`npm test` after the GPU port** (unit `d1dp-npm-test2`, 2026-11-30): **1,970 tests, 1,963 pass, 3 fail, 4 skipped**. The
  three failures are exactly the stale-acceptance tests that fail **by design** while the record no longer matches the
  tree (the same three every engineering branch shows between a change and its new acceptance): "MERGE GATE: a recorded
  GPU acceptance still matches the working tree", "the recorded acceptance re-verifies independently …", and "every study
  that declares an adoption passes the preflight" (official GPU studies are BLOCKED). Everything else, including
  `layout.test.ts` with the new structs and every RC 3 test, passes. They clear only with a new ACCEPTED record (§5).

## 5. CPU/GPU parity and acceptance status for RC 3

**The port (stage S7, commit after `cd13786c`).** `tools/d1-downside-protection/port_rc3_cuda.py` applied exact, anchored
edits to five files of the evaluation manifest and the layout dump of the enforcement group:

| File | Change |
|---|---|
| `src/gpu-backend/cuda/gb.h` | protocol v3; `GbD1In` 128 → 208 bytes (RC 3 parameters), `GbBookOut` 96 → 112 (RC 3 counters), `GbCandIn` 1,176, `GbCandOut` 688; reasons `RS_DECLINE`, `RS_EARLY`, `RS_EARLY_GAP`; capability bits `F_D1_DECLINE_EXIT` (36), `F_D1_EARLY_STOP` (37), `F_D1_REENTRY` (38), `GB_SUPPORTED` = bits 0–38; statuses 46 (a profitable early-stop exit), 47 (setup while the restriction blocks) |
| `src/gpu-backend/cuda/gb_d1.cuh` | `declineTrigger`, `firstReachKind`, `riskEvaluate3` (the early level folded into the protective level, the A1 precedence and carry), `rc3EntrySession`, the restriction in `d1ProcessBar` / `d1Close` / `plrAfterClose`; **every RC 2 book takes the unchanged RC 2 code** (`p.rc3` is false unless the book carries an RC 3 control) |
| `src/gpu-backend/layout.ts`, `tools/gpu-backend/layout-dump.cpp` | the struct mirrors, features, reasons, statuses; `layout.test.ts` passes (every TypeScript offset = the C++ `offsetof`) |
| `src/gpu-backend/encode.ts` | RC 3 canonical controls → `GbD1In` (canonicalConfig3, validateAgainstGrids3), the feature bits |
| `src/gpu-backend/batch.ts` | RC 3 counters in the record's control summary (only on a book with an RC 3 control), `riskId3` (= `riskId2` for every RC 2 configuration) |
| `src/d1-risk-controls-rc3/evaluate.ts` (new) | the canonical RC 3 record (`evaluate3`, `evaluateDetail3`), byte-identical to `src/vg-l0-risk-families/evaluate.ts` for RC 2 configurations |

**Development binary** `research/d1-downside-protection/build/gb-rc3` (git-ignored), sha256
`e515a8656546a8797c8a5542979909dc182546021ab50fb7accdf2991ab5e374`, compatibility digest
`3bd4aaad5acfffa268407b882f82b739503c01f9458f9749d0d7f951050dbb95`, the accepted flags (`--fmad=false`, IEEE div/sqrt,
`-ffp-contract=off`); **reproducible** (an independent rebuild has the identical sha256).

**Parity (non-official, purpose `parity-test`, zero tolerance; `tools/d1-downside-protection/gpu-parity.ts`; records in
`results/parity/`, summary `results/parity/summary.json`).** CPU = the authoritative engine (`runWithControls3` +
`evaluate3`, 12 worker threads); GPU = the development binary through the parallel host path (8 workers, batch 8,192);
compared per candidate: every book trade by trade (`bookView`), the complete pooled result incl. every funded lot, fill,
mark series and drawdown (`poolView`), the canonical record (`canonHash`), and in the risk set the four risk-envelope inputs.

| Set | Door | Candidates | Mismatches | RC 3 activity on the GPU |
|---|---|---:|---:|---|
| The frozen screening design | D24 | 7,125 | **0** | 21,760 decline exits, 2,020 early exits (336 gaps), 10,954 armings, 2,800 entry-session exits |
| Random RC 3 genomes (20% at engineering limits) | D24 | 3,000 | **0** (1 trade-capacity overflow re-evaluated on the GPU with doubled capacities, as GpuPool does; first run kept as `random-D24-run1-before-capacity-retry.json`) | 10,695 / 21,705 / 19,112 |
| Random RC 3 genomes | D19 | 3,000 | **0** | 2,378 / 4,962 / 4,558 |
| Random RC 3, detailed records (funding log, lot marks, risk inputs) | D24 | 1,000 | **0** | — |
| Random RC 3 with the risk-envelope inputs | D24 | 1,000 | **0** (records and envelopes) | — |
| Adversarial fixture doors S1–S6 (Phase 2's generator: 0.25 price grid → exact threshold ties, ±12% gaps, missing minutes, early closes, sessions without a closing print, single-bar sessions, holidays) | S1…S6 | 6 × 500 | **0** | 4,147 decline / 15,857 early / 8,568 armings |
| Existing RC 1/RC 2 space only (unchanged features through the new binary) | D24 | 2,000 | **0** | — |
| **Total** | | **20,125** | **0** | 47,634 decline exits, 59,228 early exits, 56,552 armings, 23,086 entry-session exits |
| Negative: the deliberately perturbed kernel (`-DGB_TEST_PERTURB`, entry price × (1 + 1e-12)) | D19 | 200 | 388 (detected) | — |

**Enforcement (negative cases).** With the port applied, `tools/gpu-backend/verify-acceptance.sh` reports **NOT
VERIFIED** (the five changed files), and an official study's preflight is **BLOCKED** ("official GPU optimization is
BLOCKED (§9.9) … changed since acceptance: gb.h, gb_d1.cuh, batch.ts, encode.ts, layout.ts"); the accepted Phase 9 binary
speaks protocol v2 and refuses v3 batches; RC 3 capability bits are outside its supported set. There is no CPU fallback
anywhere in the official path. **No acceptance record was regenerated** in this assignment.

**What remains for a new ACCEPTED record (checklist §2, the next assignment's G2):** the full parity campaign through the
current acceptance study's chain with RC 3 strata added to the subject sets (`src/gpu-phase2/subjects.ts` strata,
fixtures), determinism across batch sizes / input order / host-worker counts, the compute-sanitizer suite (memcheck,
racecheck, initcheck, synccheck), the negative and source-tamper suites, **the fixed-seed mini-optimization on both
backends with an interrupted/resumed arm (its authorization should be stated in the next brief)**, replays of sealed
optimizer jobs, `domain.ts` coverage of every RC 3 structure an optimizer can reach, then the acceptance generator on a
committed tree and the merge decision. Until then this branch's acceptance record is STALE by design (§4: the merge-gate
tests fail), and `main` keeps Phase 9's ACCEPTED record unchanged.

## 6. Strategy Lab, production and incumbents

Strategy Lab's code, catalog, service (release checkout `~/.local/share/strategy-lab/releases/15a7b64638df`) and state are
untouched; no production configuration, registered phenotype or sealed artifact of another study changed; nothing is
merged into `main`. Note for any future application integration: Strategy Lab's tests deliberately guard against D1
post-loss restriction controls (`apps/strategy-lab/tests/trading.test.ts`, `e2e/trading.spec.ts` word guards); exposing
RC 3 there would need a scoped, reviewed change and the user's decision.
