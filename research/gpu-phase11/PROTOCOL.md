# GPU Phase 11 — acceptance of the per-D1-book emergency principal-loss protection (acceptance protocol)

- **Brief:** `brief/BRIEF.md`, the user's "Claude Code assignment — General D1 emergency protection: CPU/CUDA integration,
  official GPU acceptance, and merge to main", verbatim, 147 newline-terminated lines, sha256
  `0ad048a6bc5b9685f70cdac568b80a5af8b339da1e3a758ad08ef12ae8d21504`. Its §1, §7 and §8 authorize this official GPU
  re-acceptance, including the fixed-seed engineering mini-optimization, and the merge into `main` after every gate passes.
- **Standard:** 5.0.0 (`docs/research/OPTIMIZATION_STANDARD.md`, sha256
  `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, read in full 2026-12-03), scope **diagnostic**
  (engineering acceptance; `STANDARD_ADOPTION.json`), research date range R1 (`config/research/date-ranges.json`).
- **Checklist:** `docs/gpu/PARITY_CHECKLIST.md` **§2**, a full cycle: files of the CPU closure, the CUDA sources, the host
  path and the enforcement group changed.
- **Namespace:** `gpu-phase11`. `gpu-phase8` (staged stop, protocol v3, bits 36–37) and `gpu-phase10` (RC 3, protocol v4,
  bits 36–39, reasons 9–11, statuses 46–48) belong to unmerged branches; this study uses protocol **v5**, capability bit
  **40** (`F_D1_EMERGENCY`), exit reasons **12–13** and statuses **49–53**, so none collides with them.
- **What this is not.** It is not an optimization or research study: nothing is searched for selection, ranked for a
  decision, qualified or selected; no trading rule, phenotype, parameter, search space of an existing study, allocator
  behaviour or research date range changes; N/original and N/emergency are unchanged; nothing produced here is promoted
  or fed into a research selection; no new N/emergency parameter study runs.

## 1. Baseline (verified 2026-12-03T20:38–20:48Z)

| Item | Value |
|---|---|
| `main` | `9a73a4ec75891d73dcc61b55647b76cfc1f34d5d` (= `origin/main`; the N/emergency closing checkpoint after merge `08b86cca`) |
| Candidate branch | `feature/d1-emergency-gpu` from `main`; temporary worktree `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu` (the main checkout stays on the completed multi-security study and is never written) |
| Record in force | `config/gpu-backend/acceptance.json` (study gpu-phase9), sha256 `9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4`; out-of-band copy `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json`; `verify-acceptance.sh --device` VERIFIED in the worktree before any change. **STALE on the candidate** (§2) |
| Binary in force | `research/gpu-phase9/build/gb9` `36dcc25109a9ffada8951ba02d7745fe242e8bf781d268b68f4b57ddf7ab36aa` |
| Device / runtime | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, CUDA 13.2 user-space toolkit, Node v24.21.0, `--no-maglev`; the GPU idle at the start (no research running) |
| Data | canonical VGT 54,059,045 B `7a65befc…`, GDX 80,853,143 B `f5115089…` (through 2026-12-01; the R1 prefixes through 2026-10-30 = Phase 9's FULL); read in place through the read-only sandbox `tools/n-emergency/sandbox.sh`, never copied |
| Tests at the base | `npm test` 1,974 tests, 1,969 pass, 1 fail (`src/data-partition/tests/datasets.test.ts:501`, the vintage registry: repaired by this integration), 4 skipped |

## 2. The change and its classification

Against the record in force (Phase 9):

1. **CPU closure:** no file changes. New in the closure: `src/d1-emergency/config.ts` and `evaluate.ts` (the generic
   per-book configuration and CPU reference) and the sealed study's `src/d1-gdx-emergency-protection/book.ts`, `level.ts`,
   `policy.ts`, byte-identical to the sealed study commit `d6d4a7cc` (the semantic reference, reused, never copied).
2. **CUDA:** `gb.h` (protocol v5; `GbD1In` 152 bytes with the policy fields; `GbBookOut` 128 bytes with the emergency
   counters; `F_D1_EMERGENCY`; reasons 12–13; statuses 49–53) and `gb_d1.cuh` (the port of `EmergencyExitManager` and
   `EmergencyShadowBook`: the exact bit-pattern level, the active horizon, the effective level, the tie label, the
   entry-session trigger, the slippage stress on emergency fills, the restriction and its releases).
3. **Host group:** `batch.ts` (the record with `em` and the `em1-` identity; unknown reason codes fail closed), `client.ts`
   (the EPIPE race on a dead server's input pipe — GPU Phase 10's amendment AM2 on `research/d1-downside-protection`,
   ported as a two-line host fix because the negative suite triggers it), `compat.ts` (the CPU entry
   `src/d1-emergency/evaluate.ts`), `encode.ts` (`Task.emergency`, the policy fields, the capability bit, refusals before
   encoding), `layout.ts`, `pool.ts` (the emergency-output check), `toolchain.ts` (the default binary gb11).
4. **Enforcement group:** `official.ts` (precommitted emergency parity subjects for a domain that reaches the bit; the CPU
   reference dispatch; the planned-bytes formula from the layout), `domain.ts` (the emergency capability derived by
   encoding), `lab.ts` (the `|em1:` key, the emergency task field, the delivery check), `entrypoints.ts` and its registry
   (this study's non-official declaration), the generator `tools/gpu-phase11/accept.ts`.
5. **Classification: full cycle (§2).** All kernel, parity, optimizer, sanitizer and reliability evidence is fresh on
   gb11. **Carried**, each with its unchanged-file condition checked by the generator: Phase 5's atomic dataset export
   (A10, four entries; `dataset.ts` unchanged) and Phase 6's job-isolation campaign (E2; the job module unchanged).
   **Not carried:** Phase 5's V8 root-cause evidence (R1–R3) and the offline codec equivalence (A2): the codec files
   changed; A1's determinism across host-worker counts 0, 1, 3, 12 covers the codec of protocol v5.

## 3. Resource contract

- **Containment:** slice `gpup11.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0; `tools/gpu-phase11/launch-slice.sh`,
  which also runs every step inside the read-only data sandbox); every heavy step is its own transient unit.
- **Node:** `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev`.
- **GPU jobs:** batch 8,192, 8 host workers; at most two GPU jobs at once (the concurrency pair, the reliability run).
- **Shared machine:** the GPU is otherwise idle; the user's live Strategy Lab service (CPU only, its own release checkout)
  is never touched; nothing writes the main checkout.
- **Not done:** no endurance run, no reboot, no machine-wide change, no tuning benchmark (AD6; P2 is report-only).

## 4. Data access

- **Development doors:** D19, D21, D23 and D24, the regime windows and episodes of the parity campaign, and FULL (the
  verified R1 prefix through 2026-10-30) and the 2025 episode window inside the parity campaign's identity comparisons, as
  every earlier acceptance campaign (no money figure of FULL is reported).
- **The real-data anchors (gate EM1, brief §6):** the pinned N/emergency endpoints — DEV through 2024-12-31, VAL through
  2026-10-30, FINAL through 2026-12-01 (VGT `7a65befc…`, GDX `f5115089…`) — and 2026-11-20, opened through the production
  door code (`src/manual-eval/execute.ts`) under the engineering purpose `parity-test`. This is engineering replay of a
  fixed, adopted configuration against its sealed records: not validation, not search, not selection and not evidence
  of prospective profitability. The figures after 2026-10-30 are manual post-validation evaluation (standard §1.13).
- **Archives:** two compressed Assignment 3 search archives restored read-only into `cache/restore/` (git-ignored), as
  Phase 9, for the threshold-edge subjects and the sealed-archive reproduction check of R2.

## 5. The campaign (`chains/final.sh`, then `tools/gpu-phase11/accept.ts`; commands in `RUN_COMMANDS.md`)

| Step | Content | Gate |
|---|---|---|
| 1 | final binary gb11 (twice: reproducible), gb11-dev / -perturbed / -stale; gb9's device code recorded beside | B1 |
| 2–3 | parity campaign `chains/parity.sh`: Phase 9's 54 runs without policies (≥ 100,000 seeded genomes, every door, option set, fixture, determinism) **plus** the emergency runs (≈ 65,000 subjects with seeded per-D1-book policies of the whole supported domain: every real door and window, every option set except whole shares, Growth first, the 8 fixtures, the 8 one-ulp boundary doors, determinism with policies); the summary with its emergency coverage targets | A1 |
| 4 | the GPU input: every real-data run's dataset = Phase 9's (38 named runs) and every emergency real-data run's = its door's | D1 |
| 5 | Assignment 3's 48 sealed finalists on D24: CPU = GPU = sealed C24 figures | A2 |
| 6–11 | risk-delivery parity through the EvalLab: Phase 9's four runs; with emergency policies on D19 (random) and D24 (finalists) | R1–R3, R4 |
| 12–15 | sealed replays: Assignment 3 C19 broad1 plain and with the envelope requested, Assignment 2 C19 base | A3 |
| 16–25 | **the fixed-seed mini-optimization** without policies (Phase 9's schedule, nine comparisons) | A4 |
| 26–33 | **the fixed-seed emergency mini-optimization** (`tools/gpu-phase11/emmini.ts`: [base] ++ emergency genes; canonical genes, sampling, crossover by book, mutation, the re-40-25-25 ranking with stable identity ties, neighbourhoods; mixed domain and the fixed adopted policy): GPU (8 and 0 host workers), CPU, stopped + resumed, SIGKILLed + resumed, fixed GPU and CPU; five comparisons | A4-EM |
| 34–35 | qualification and ranking parity on the risk mini archives and on the emergency mini archives | Q1, Q2 |
| 36 | the real-data anchors (§4): production CPU = generic CPU = GPU; the generic run reproduces the sealed study details; the brief's figures, lots and events | EM1 |
| 37 | the one-ulp boundary census on the CPU reference (the GPU equality on the same doors is part of A1) | EM2 |
| 38 | compute-sanitizer (memcheck, racecheck, initcheck, synccheck), risk mode and emergency policies included | A5 |
| 39–40 | negative suite (emergency group included) and source-tamper suite (T1–T27; sandbox clone) | E3, E4 |
| 41 | bounded reliability run, Mode A: two processes × 32 min, emergency policies in the load | A6 |
| 42 | throughput of the OFF and ON paths (joint and multi-security D1 topologies; report-only) | P2 |
| 43 | `npm test`, root tsc, ESLint (GPU and emergency directories), Strategy Lab (typecheck, lint, Vitest, scratch build, Playwright; portfolio parity), integrity | E7–E10 |
| then | the generator (P1, P5 policy and emergency tests), commit; post-record: the record-in-force tests, the independent verifier with rebuild and device, the live official gate with an emergency domain | — |

The mini-optimizations are engineering verification only. Their archives are compared with each other by identity.
Their candidates are never reported as findings, ranked for a decision, promoted or used by any study.

## 6. Gates (all must pass; zero tolerance)

Every gate is the generator's (`tools/gpu-phase11/accept.ts`):

| Group | Gates |
|---|---|
| Record and change | S0 the superseded record's pin (Phase 9); S1 the declared change only (§2; the sealed study files byte-identical to `d6d4a7cc`); S2 the carried set (5 entries) |
| Binary and evidence runtime | A0 every evidence record under `--no-maglev`; B1 |
| Parity | D1; A1 (including the emergency coverage checks of the summary); A2; R1–R3 and R4 (six runs); A3 (three replays) |
| Mini-optimizations | A4 (nine comparisons); A4-EM (five comparisons); Q1; Q2 |
| Emergency specifics | EM1 (real-data anchors); EM2 (one-ulp boundary census) |
| Robustness | A5; A6 (two processes) |
| Enforcement | E3 (≥ 18 emergency cases); E4 (≥ 27 cases, T24–T27 included) |
| Report-only | P2 (measured, never a threshold) |
| Suites and integrity | E7; E8 (npm test: no failure except, before the record, the record-in-force tests; root tsc 0 errors); E9; E10 (against the base commit `9a73a4ec`: tracked research files, the 33 study preflights, sealed-file modes, the B4/B5 forward freeze's failure list and the declared evaluation change) |
| Policy | P1 (standard 5.0.0 current); P5 (the policy, enforcement, layout, host-pipeline, dataset, jobs, risk-envelope and emergency tests) |

A failed gate keeps the record in force unchanged: the generator writes only `results/acceptance-not-accepted.json`. The
failure is reported, diagnosed within the approved scope and followed by a rerun of the applicable procedure (an
amendment in `AMENDMENTS.md`). It blocks the integration into `main`.

## 7. Adaptations (`STANDARD_ADOPTION.json`)

- **AD1:** no roles, no primary, nothing selected.
- **AD2:** no search for selection. Sealed jobs are replayed with their own frozen code and seeds; the two mini schedules
  are parity devices.
- **AD3:** the data access of §4 (the anchors read the pinned endpoints through 2026-12-01 under the engineering purpose).
- **AD4:** the canonical CPU engine is the unmodified reference (no file of the CPU closure is edited; the generic module
  only assembles the sealed engine with the existing books and pool).
- **AD5:** §5.9 not applicable.
- **AD6:** no tuning benchmark; P2 reports timings only.
- **AD7:** no money figure of a searched configuration is a finding.
- **AD8:** bounded reliability (≈ 32 min, two processes).
- **AD9:** no research runs and nothing here is promoted; no N/emergency parameter study.
- **AD10:** the campaign runs in a linked worktree with the canonical data and the live checkout mounted read-only (the
  sandbox); node_modules are real copies; the 0444 modes of the main checkout's sealed files are mirrored after a content
  check (`docs/integrations/2026-12-03-d1-emergency-gpu/scripts/worktree-env.sh`). The worktree's baseline suite is the
  §1 baseline.
