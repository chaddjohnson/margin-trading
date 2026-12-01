# GPU Phase 10 — acceptance report (D1 downside-protection campaign evaluator: RC 3 + T1V + per-book D1 risk, protocol v4)

**Status: COMPLETE — ACCEPTED 2026-12-01T16:09:36Z; post-record checks PASS.** Study `research/gpu-phase10/`. It is not an
optimization study: no door after 2024-12-31 was read, and nothing was selected. Protocol `PROTOCOL.md`; amendments
`AMENDMENTS.md` AM1–AM6; checkpoint `RESEARCH_RECOVERY.md`. The program report is
`research/d1-downside-protection/ASSIGNMENT_02_REPORT.md` §4.

## Record, binary and gates

**ACCEPTED 2026-12-01T16:09:36Z.** Record `config/gpu-backend/acceptance.json` sha256
`9dbf0962b6219368888a63bced6f6d8676c1c1ab77731fd5788787f61915c86f` (study `research/gpu-phase10`, source commit `7090da28`,
record commit `8bb674a0`). It supersedes Phase 9's `9ebb33ce…` **on this branch only**; `main` keeps Phase 9 and refuses RC 3.
Binary `research/gpu-phase10/build/gb10` sha256 `1d517e6e89f79a86ee7bfe9a133dd1fe146adb380bce55dcf3ae938a4e874c26`
(git-ignored; the verifier rebuilt it reproducibly). Compatibility digest `441fa398ec8f7e92…`, protocol v4, RTX 5090
`GPU-ae5f222c…`, Node v24.21.0 `--no-maglev`. Out-of-band pin
`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase10-9dbf0962.json` (0444) plus a `pins.jsonl` line.
The checklist is `docs/gpu/PARITY_CHECKLIST.md` §2, a full cycle; the protocol is `research/gpu-phase10/PROTOCOL.md`, with
amendments AM1–AM6. The generator passed all 44 evidence gates.

| Gate | Evidence (attempt 2, gb10 `1d517e6e…`) |
|---|---|
| S0–S2 | superseded record = Phase 9 (out-of-band sha256); the change set is exactly the declared one (3 CUDA files; RC 3's 5 CPU files added; 7 host files incl. AM2's `client.ts`); 5 carried entries with their unchanged-file conditions |
| A0, B1, D1 | every run under `--no-maglev`; the final binary is reproducible and built from this tree's digest; dataset identity 41/41 real-data runs = Phase 7's datasets (development doors and windows only; no FULL, no 2025 window) |
| A1 parity | 57 runs, **217,021 subjects, 0 mismatches** (148,600 seeded random genomes; ≥ 40,000 campaign genomes over all 45 strata; ≥ 8,000 RC 3 / T1V limit genomes; ≥ 10,000 per-book d1Risk outputs; fixtures; determinism; 18 doors/windows, none after 2024) |
| A2, R1–R3 | Assignment 3's sealed finalists on D24: CPU = GPU = sealed; risk-delivery parity on 4 subject sets (values GPU = CPU; records unchanged by the request; decisions and rankings identical) |
| A3 | sealed search replays identical: Assignment 3 C19 broad1 (64 lanes, 1,242,714 fresh evaluations; speed-up ×10.0), the same with the envelope requested (×8.6), Assignment 2 C19 base (128 lanes, 2,196,920; ×6.5) |
| A4 | fixed-seed mini-optimization (16 lanes, 30,749 archived): CPU = GPU; host workers 1 = 0 = 8; stopped (exit 75) + resumed = uninterrupted; SIGKILLed + resumed = uninterrupted; risk requested CPU = GPU and = without; two concurrent jobs each = its isolated reference |
| A4c | **campaign** mini-optimization (T0–T7 strata, D1 objective; 8 lanes, 14,049 archived; every record, envelope and d1Risk): CPU = GPU; serial = 8 workers; graceful stop, unit SIGKILL, **GPU-server SIGKILL** and **host-worker exit**, each resumed = uninterrupted |
| Q1, Q2 | qualification and ranking parity on the risk mini archives (30,749 evaluations, 0 differing; both policies) and the campaign's decision inputs on the campaign mini (14,049, 0 differing: P0 plausibility and violations, the worst funded-D1 principal loss, the constrained order) |
| A5 | compute-sanitizer memcheck, racecheck, initcheck, synccheck: 0 errors (risk mode included) |
| A6 | two concurrent 32-minute reliability processes: no failure; CPU parity samples incl. envelopes 0 mismatches; repeatability |
| E3, E4 | negative suite **82/82** (job, runtime, risk-delivery and d1Risk-delivery cases); source-tamper suite **23/23** in a sandbox clone; both at the record's HEAD (rerun after AM6) |
| E7–E10 | Strategy Lab portfolio parity (every catalog candidate = its sealed records); `npm test` (2,068 tests: before the record only the 3 record-in-force tests failed, by design); root tsc 0 errors; ESLint 0 errors; Strategy Lab typecheck, lint, Vitest 334, build, Playwright 83 (one known flaky test, `candles.spec.ts:439`, failed in the first run and passed in the automatic rerun); historical research files, study preflights, sealed-file modes and the CPU/CUDA groups unchanged |
| P1, P5 | policy text unchanged (standard 5.0.0 registered); policy, enforcement, layout, host-pipeline, dataset, job and risk-envelope tests |

**Post-record checks** (`research/gpu-phase10/results/post-record/`, all PASS):
- `verify-acceptance.sh --rebuild --device --expect-record-sha256 9dbf0962…`: VERIFIED.
- The record-in-force tests pass.
- The live official gate is OPEN on D24.
- The gate refuses a non-official purpose and a process without `--no-maglev` (exit 3 each).
- All 35 study preflights PASS.
- `npm test` after the record: 2,068 tests, 2,064 pass, **0 fail**, 4 skipped.

`docs/gpu/FEATURE_MATRIX.md` now lists RC 3 A1/A3/re-entry, T1V and the per-book d1Risk delivery as accepted on this branch.

## Amendments and attempts (detail in `AMENDMENTS.md`)

| # | What | Consequence |
|---|---|---|
| AM1 | the copied parity summary required the FULL and 2025 doors, which Phase 10 must never read | corrected to protocol §4 plus a no-door-after-2024 check; resumed at step 3 (parity untouched) |
| AM2 | a pre-existing host-path race: `GpuServer.close()` wrote QUIT to a server the pool had just SIGKILLed → unhandled EPIPE; two stale expected messages | `client.ts` fixed (host path ⇒ full §2 rerun); attempt 1 (752 files, 26.8 GB) preserved under `results/attempt-1/` |
| AM3 | integrity's base-study count; E9's "imports-only" live-state rule | corrected in the copied tools |
| AM4 | tamper case T22 targeted a line rewritten by protocol v4 | retargeted |
| AM5 | the Lab's refusal wording broke a Phase 7 test | Phase 7's wording restored |
| AM6 | the generator's S1 declared host list predated AM2 (lacked `client.ts`) | declaration corrected; the generator is policy-pinned, so steps 35–38 (negative, tamper, reliability, tests) were rerun at the final HEAD; attempt 2's earlier outputs preserved under `results/attempt-2-pre-am6/` |

- **Attempt 1:** 06:34–10:13Z, gb10 `95dc8c7c…`, superseded.
- **Attempt 2:** 10:43–15:10Z, gb10 `1d517e6e…`, all 38 steps PASS; resumed at step 35 after AM6 (15:13–16:09Z).
- **Generator:** ACCEPTED at 16:09:36Z.
- **Valid on `research/d1-downside-protection` only.** `main` keeps the Phase 9 record `9ebb33ce…`. Integration into
  `main` needs the user's separate authorization, and then `CLAUDE.md`'s status line names this record.
