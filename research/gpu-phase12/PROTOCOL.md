# GPU Phase 12 — acceptance of the D1-only shared-capital pools of up to five books (acceptance protocol)

- **Brief:** `brief/BRIEF.md`, the user's "Claude Code assignment — GPU D1 multi-security pools of up to five books"
  (the attached Markdown verbatim, 161 lines, read in full including its final section), sha256
  `70438ffad737a208e2adbae1b5679926ab3c1c5723e744fdbe39916cdc2ad756`. Its §5–§9 authorize the implementation, the official
  GPU re-acceptance (a full cycle), the fixed-seed engineering mini-optimizations, the merge into `main` after every gate
  passes and the push.
- **Standard:** 5.0.0 (`docs/research/OPTIMIZATION_STANDARD.md`, sha256
  `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, read in full 2026-12-04), scope **diagnostic**
  (engineering acceptance; `STANDARD_ADOPTION.json`), research date range R1 (`config/research/date-ranges.json`).
- **Checklist:** `docs/gpu/PARITY_CHECKLIST.md` **§2**, a full cycle: files of the CPU closure, the CUDA sources, the host
  path and the enforcement group changed.
- **Design and capacity decision (committed before this protocol):** `DESIGN.md` (5882fb9d, the engineering protocol and
  the predeclared capacity rule) and `CAPACITY_DECISION.md` (00656f6d): **five books** is the accepted capacity target,
  served by ONE bounded pool kernel (`poolKernelD1N<5,5>`); the compile-time-specialized variant gained at most 8.3 %
  end to end (< the predeclared 10 % rule) and was removed from the source.
- **Namespace:** `gpu-phase12`. Protocol **v6** (batch kinds 0 legacy / 1 D1 pool), capability bit **41** (`F_D1_POOL`),
  statuses **54–55**, dataset **v3** (`GB3DSET1`). `gpu-phase8` (v3, bits 36–37) and `gpu-phase10` (v4, bits 36–39,
  statuses 46–48) belong to unmerged branches; Phase 11 (on `main`) used v5, bit 40, statuses 49–53. Nothing collides.
- **What this is not.** It is not an optimization or research study: nothing is searched for selection, ranked for a
  decision, qualified or selected; no trading rule, phenotype, parameter, search space of an existing study, allocator
  behaviour or research date range changes; N/original and N/emergency are unchanged; nothing here is promoted or fed into
  a research selection; the multi-security study (`research/multi-security-d1-pool`) is neither modified nor continued.

## 1. Baseline (verified 2026-12-04, stage 1 of `docs/integrations/2026-12-04-gpu-d1-pools/WORK_RECOVERY.md`)

| Item | Value |
|---|---|
| `main` | `53568e1e3d61a0a12e59629427c7459dfb958c31` (= `origin/main`; GPU Phase 11 merged) |
| Candidate branch | `feature/gpu-d1-pools-5` from `main`; temporary worktree `/home/chad/.local/share/margin-trading-worktrees/gpu-d1-pools-5` (the main checkout stays on `research/multi-security-d1-pool` `e96ec5ca` and is never written) |
| Record in force | `config/gpu-backend/acceptance.json` (study gpu-phase11), sha256 `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3`; `verify-acceptance.sh --rebuild --device` VERIFIED before any change (evidence/baseline/verify-acceptance-phase11.log.txt). **STALE on the candidate** (§2) |
| Binary in force | `research/gpu-phase11/build/gb11` `2607f2bfa27d8abbf439d00c598341728a372fabc264712bec5822171c9c689c` (rebuilt reproducibly) |
| Device / runtime | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2 user-space toolkit (nvcc 13.2.86), Node v24.21.0, `--no-maglev`; the GPU otherwise idle |
| Data | canonical VGT 54,059,045 B and GDX 80,853,143 B (through 2026-12-01; the R1 prefixes through 2026-10-30 = Phase 11's FULL); COPX, ITB, IYT, DE, DIS read only as the byte prefixes of `data/POOL_DOOR_PINS.json` (through the development doors' ends, ≤ 2024-12-31; equal to MSD1's sealed pins and Priority 3's), all read in place through the read-only sandbox `tools/n-emergency/sandbox.sh`, never copied |
| Tests at the base | `npm test` 2,003 tests, 1,999 pass, 0 fail, 4 skipped (Phase 11's record in force) |
| Legacy throughput before any edit | `evidence/baseline/bench-legacy-before.json` (gb11, Phase 11 host path, D24, 8,192 × 3, 8 host workers) |

## 2. The change and its classification

Against the record in force (Phase 11):

1. **CPU closure:** `src/d1-emergency/config.ts` changed (an optional explicit book list; legacy outputs unchanged, tested).
   New in the closure: `src/d1-emergency/domain.ts` (generalized the same way) and the generic N-book pool layer
   `src/d1-pools/{topology,config,door,pool,evaluate,genome}.ts`. The legacy allocator `src/vg-d1-growth-joint/pool.ts`
   (Strategy Lab's portfolio closure) is byte-identical; `runPoolN` with the legacy spec equals `runPool` bit for bit (a
   test). The sealed emergency study files stay byte-identical to `d6d4a7cc`.
2. **CUDA:** `gb.h` (protocol v6: batch kinds, `GbPoolIn`/`GbPoolOut` 896 B, `GbDatasetHeader3`, `F_D1_POOL`, statuses
   54–55; the legacy `GbCandIn` 1,064 B / `GbCandOut` 752 B unchanged), `gb_common.cuh` (`DevDataN`), `gb_d1.cuh` (every D1
   rule in ONE device function `d1Book`; `d1Kernel` and `d1PoolKernel` are thin wrappers), `gb_pool.cuh` (the allocator
   `poolCore<NB,NS,…>`; the legacy instantiation and the bounded `poolKernelD1N<5,5>`), `gb_server.cu` (v2/v3 datasets,
   the pool admission, kind dispatch, INFO `maxPoolBooks`).
3. **Host group:** `batch.ts`, `client.ts`, `compat.ts` (CPU entries `src/d1-pools/`), `dataset.ts` (the v3 export),
   `encode.ts`, `hostDoor.ts`, `hostPipeline.ts`, `hostWorker.ts`, `layout.ts`, `pool.ts`, `toolchain.ts` (gb12).
4. **Enforcement group:** `acceptance.ts` (the record's explicit `poolCapability`; absent = no pool accepted),
   `official.ts` (pool doors and domains: topology, server slots, record capability, v3 dataset, precommitted pool parity
   subjects), `domain.ts` (`d1PoolDomain`, the capability derived by encoding), `lab.ts` (pool items, keys and
   delivered-record checks), `entrypoints.ts` and its registry, the generator `tools/gpu-phase12/accept.ts`.
5. **Classification: full cycle (§2).** Every kernel, parity, optimizer, sanitizer and reliability gate is fresh on gb12
   for BOTH paths (legacy and pool). **Carried**, with its unchanged-file condition checked by the generator: Phase 6's
   job-isolation campaign (E2; the job module unchanged). **Not carried:** Phase 5's atomic dataset export (A10;
   `dataset.ts` changed) — fresh in P5 (the v2 tests and the new v3 tests: golden bytes, write-once, conflicts, invalid
   caches, killed writers, concurrent writers/readers in child processes).

## 3. Resource contract

- **Containment:** slice `gpup12.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0;
  `tools/gpu-phase12/launch-slice.sh`, which also runs every step inside the read-only data sandbox); every heavy step is
  its own transient unit. At least 40 GiB of disk stay free (checked before the campaign; 138 GiB free at the freeze).
- **Node:** `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev`.
- **GPU jobs:** batch 8,192, 8 host workers; at most two GPU jobs at once (the concurrency pairs, the reliability run,
  the concurrent benchmark pair).
- **Shared machine:** the user's live Strategy Lab service (CPU only, its own release checkout) is never touched;
  nothing writes the main checkout.
- **Not done:** no endurance run, no reboot, no machine-wide change, no tuning (P2 is report-only; batch size and host
  workers stay Phase 4 decisions).

## 4. Data access

- **Legacy development doors:** D19, D21, D23, D24, the regime windows and episodes of Phase 11's parity campaign, and
  FULL (the verified R1 prefix through 2026-10-30) and the 2025 episode window inside the parity campaign's identity
  comparisons, as every earlier acceptance campaign (no money figure of FULL is reported).
- **Pool development doors:** D19, D21, D23, D24 of the seven pinned symbols (GDX, VGT, COPX, ITB, IYT, DE, DIS), opened
  only through `src/gpu-phase12/poolDoors.ts` from `data/POOL_DOOR_PINS.json` (verified byte prefixes; splits from the
  ledger, filtered to the door window). Nothing after 2024-12-31 is read for a pool door. Synthetic pool doors
  (`src/gpu-phase12/fixtures.ts`) and the one-ulp boundary pool doors (`src/gpu-phase12/poolBoundary.ts`) are generated.
- **The real-data anchors (gate EM1, brief §8.1):** the pinned N/emergency endpoints DEV 2024-12-31, VAL 2026-10-30,
  FINAL 2026-12-01 and 2026-11-20, through the production door code under the engineering purpose `parity-test`: the
  engineering replay of a fixed adopted configuration against its sealed records, never validation, search or selection;
  after 2026-10-30 manual post-validation evaluation (standard §1.13).
- **Archives:** two compressed Assignment 3 search archives restored read-only into `cache/restore/` (git-ignored;
  `results/restore/restore-record.json`), for the threshold-edge subjects and the sealed-archive reproduction check of R2.

## 5. The campaign (`chains/final.sh`, then `tools/gpu-phase12/accept.ts`; commands in `RUN_COMMANDS.md`)

| Step | Content | Gate |
|---|---|---|
| 1 | final binary gb12 (twice: reproducible), gb12-dev / -perturbed / -stale; gb11's device code and every kernel's resources recorded beside | B1 |
| 2–3 | parity campaign `chains/parity.sh`, LEGACY part: Phase 11's runs unchanged (≥ 100,000 seeded genomes without policies; ≥ 40,000 with per-D1-book emergency policies; every door, window, option set, fixture, the one-ulp boundary doors, determinism); its summary | A1 |
| 2, 4 | the same chain, POOL part (`tools/gpu-phase12/pool-parity.ts`, ≈ 122,000 seeded pool evaluations, each option set with its own subjects): synthetic doors of sizes 1–5 (dense seeds 0–5, sparse 6–7; emergency mixed / all / OFF / first book / fixed adopted; every pool option set; book orders door / reverse / rotate; tie orders default / reverse / rotate; determinism), the one-ulp boundary pool doors (sizes 3–5 × 4 seeds; the planted subjects; determinism), real pinned doors D19, D21, D23, D24 with sizes 3–5 and different symbol sets; its summary with the predeclared coverage checks (§6, PA) | PA |
| 5 | the GPU input: every legacy real-data run's dataset = Phase 9's (= Phase 11's) | D1 |
| 6 | the pool dataset identity: the pool door of GDX and VGT on D19–D24 holds Priority 3's arrays, bars, calendar and data pins; its v3 export carries the v2 payload byte for byte | PD |
| 7–8 | the overlap of the two execution paths on D19 and D24 (one book GDX, one book VGT, two books; emergency OFF / mixed / both; base and next-open + 25 bps slippage): pool GPU = legacy GPU = CPU (books, pooled replay, records) | PO |
| 9 | Assignment 3's 48 sealed finalists on D24: CPU = GPU = sealed C24 figures | A2 |
| 10–15 | risk-delivery parity through the EvalLab: Phase 11's six runs (four without, two with emergency policies) | R1–R3, R4 |
| 16–19 | sealed replays: Assignment 3 C19 broad1 plain and with the envelope requested, Assignment 2 C19 base | A3 |
| 20–29 | the fixed-seed mini-optimization without policies (Phase 11's schedule, nine comparisons) | A4 |
| 30–37 | the fixed-seed emergency mini-optimization (Phase 11's schedule, five comparisons) | A4-EM |
| 38–47 | **the fixed-seed D1-pool mini-optimization** (`tools/gpu-phase12/poolmini.ts`; five books on D19 GDX, VGT, COPX, ITB, IYT; the heterogeneous per-book domain: searchable, narrowed and fixed phenotypes; emergency searchable over the whole domain with OFF, narrowed, fixed adopted, OFF, searchable without OFF; population 48, 8 generations, elite 6, the re-40-25-25 ranking with stable identity ties, top-3 neighbourhoods): GPU 8 workers, CPU, GPU serial (0 workers), stopped + resumed, SIGKILLed + resumed; a four-book job on D21 (VGT, DE, GDX, DIS) alone and both jobs at once; the fixed domain (fixed phenotypes, the adopted policy fixed on two books, OFF elsewhere) on GPU and CPU; seven comparisons | PM |
| 48–50 | qualification and ranking parity on the risk, emergency and pool mini archives | Q1, Q2, Q3 |
| 51 | the real-data anchors (§4) | EM1 |
| 52 | the one-ulp boundary census (legacy) on the CPU reference | EM2 |
| 53 | the one-ulp boundary census of the pool doors (sizes 3–5, seeds 0–3, every book slot) on the CPU reference (the GPU equality on the same doors is part of PA) | PB |
| 54 | compute-sanitizer (memcheck with leak check, racecheck, initcheck, synccheck): the legacy batch (risk mode, emergency policies) and a five-book pool batch in one server process | A5 |
| 55–56 | negative suite (emergency and pool groups included) and source-tamper suite (T1–T31; sandbox clone; a five-book pool gate probe) | E3, E4 |
| 57 | bounded reliability run, Mode A: two concurrent processes × 32 min — p0 the legacy load (Phase 11's tool), p1 the five-book pool load (`tools/gpu-phase12/pool-sustained.ts`: real D19–D24 doors, every mix) | A6 |
| 58–60 | throughput (report-only): the legacy path (the before-change tool and seeds; joint, two-book, one-book; OFF / both / one book), the pool path by size 1–5 (D24; OFF / all ON / mixed; the CPU reference beside it), and the sensitivity runs (five books: batch 2,048 and 32,768; host workers 1, 4, 12; two concurrent processes) | P2 |
| 61 | `npm test`, root tsc, ESLint (GPU, emergency and pool directories), Strategy Lab (typecheck, lint, Vitest, scratch build, Playwright; portfolio parity), integrity | E7–E10 |
| then | the generator (P1, P5), commit; post-record: the record-in-force tests, the independent verifier with rebuild and device, the live official gate for pool domains of three, four and five books (fixed and searchable policies) | — |

The mini-optimizations are engineering verification only. Their archives are compared with each other by identity.
Their candidates are never reported as findings, ranked for a decision, promoted or used by any study.

## 6. Gates (all must pass; zero tolerance)

Every gate is the generator's (`tools/gpu-phase12/accept.ts`):

| Group | Gates |
|---|---|
| Record and change | S0 the superseded record's pin (Phase 11 `475b224d…`); S1 the declared change only (§2; the sealed study files byte-identical to `d6d4a7cc`; the legacy `runPool` unchanged); S2 the carried set (1 entry, E2) |
| Binary and evidence runtime | A0 every evidence record under `--no-maglev` (≥ 190 records); B1 (reproducible; no kernel with local memory) |
| Legacy parity | D1; A1 (Phase 11's checks, including the emergency coverage); A2; R1–R3 and R4 (six runs); A3 (three replays) |
| Pool parity | PA (below); PB (one-ulp census: 0 bad, 0 triggers one ulp above, ≥ 100 exact-level fills, ≥ 50 above-level holds, sizes 3–5, all 12 book slots); PD (4 doors); PO (D19 and D24, ≥ 540 subjects each, 0 mismatches) |
| Mini-optimizations | A4 (nine); A4-EM (five); PM (seven: ≥ 300 archived evaluations each, the fixed arm ≥ 40); Q1; Q2; Q3 (≥ 300 assessments) |
| Emergency specifics | EM1; EM2 |
| Robustness | A5 (both batches, the pool batch ≥ 32 subjects, identical); A6 (p0 legacy and p1 pool, 30–75 min each, the pool process on all four real doors) |
| Enforcement | E3 (≥ 18 emergency and ≥ 40 pool cases); E4 (≥ 31 cases, T24–T31 included) |
| Report-only | P2 (measured, never a threshold) |
| Suites and integrity | E7; E8 (npm test grows beyond 2,003 tests with no failure except, before the record, the record-in-force tests; root tsc 0 errors); E9; E10 (against the base commit `53568e1e`: tracked research files, the 34 study preflights, sealed-file modes, the B4/B5 forward freeze's failure list and the declared evaluation change) |
| Policy | P1 (standard 5.0.0 current); P5 (the policy, enforcement, layout, host-pipeline, dataset v2 and v3, jobs, risk-envelope, emergency and D1-pool tests) |

**PA, the pool parity coverage checks (predeclared, `tools/gpu-phase12/pool-parity-summary.ts`):** evaluations ≥ 100,000
and unique seeded candidates ≥ 100,000; zero mismatches; determinism runs present and identical (batch sizes, reversed
order, host-worker counts, a restarted server); every size 1–5; every slot of the five-book pools funded with funded AND
virtual emergency exits; every family with exits; every restricting family with activations, releases and refused
sessions; NONE never restricts; gap exits, entry-session exits, incumbent-stop ties and competing sessions; three or more
books deciding at one instant; several virtual emergencies in one session; restrictions open at the door end; a
restricted book while another is funded; slot, blackout and funding-start refusals; book orders door / reverse / rotate
and tie orders default / reverse / rotate; every pool option set (base, cost0, cost10, cost20, rate14, slip25, nextopen,
native, fund, blackout, periods, enabled, whole, all); synthetic dense, sparse, boundary and real doors; real D19, D21,
D23, D24 with sizes 3–5; every exit reason class (trailing, protective, emergency — each with its gap variant —, maximum
hold, buffered intraday loss); one binary; every run under `--no-maglev`.

**The record** (only if every gate passes) carries the explicit capability `poolCapability = {kind: 'd1-only
shared-capital pool', maxBooks: 5, sizes: [1, 2, 3, 4, 5], emergency: ['off', 'fixed', 'search'], topologyVersion 1,
candidateVersion 1, protocolVersion 6, datasetVersion 3}` beside the preserved legacy capability, and names the
superseded Phase 11 record. A failed gate keeps the record in force unchanged: the generator writes only
`results/acceptance-not-accepted.json`. The failure is reported, diagnosed within the approved scope and followed by a
rerun of the applicable procedure (an amendment in `AMENDMENTS.md`). It blocks the integration into `main`.

## 7. Adaptations (`STANDARD_ADOPTION.json`)

- **AD1:** no roles, no primary, nothing selected.
- **AD2:** no search for selection. Sealed jobs are replayed with their own frozen code and seeds; the three mini
  schedules are parity devices.
- **AD3:** the data access of §4.
- **AD4:** the canonical CPU engine is the reference. The only CPU-closure change (the optional book list of
  `src/d1-emergency/config.ts`) leaves every legacy output unchanged; the N-book layer only assembles the sealed D1 books,
  the existing emergency books and a generalization of the allocator that equals `runPool` bit for bit on the legacy
  topology.
- **AD5:** §5.9 not applicable.
- **AD6:** no tuning benchmark; P2 reports timings only.
- **AD7:** no money figure of a searched configuration is a finding.
- **AD8:** bounded reliability (≈ 32 min, two processes: legacy and pool).
- **AD9:** no research runs; nothing here is promoted; no N/emergency parameter study; the multi-security study is
  untouched.
- **AD10:** the campaign runs in a linked worktree with the canonical data and the live checkout mounted read-only (the
  sandbox); node_modules are real copies; the 0444 modes of the main checkout's sealed files are mirrored after a content
  check (`docs/integrations/2026-12-04-gpu-d1-pools/scripts/worktree-env.sh`).
