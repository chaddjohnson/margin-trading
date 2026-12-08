# GPU Phase 14 — acceptance of the optional post-cap reentry cooldown per D1-pool book (acceptance protocol)

- **Brief:** `brief/BRIEF.md`, the owner's "Claude assignment MSD1-A04D" (92 lines + a final line without newline, 26,127
  bytes, read in full to "**Stop after A04D handoff.**"), sha256 `b82dc63e45ac6e04dc593f01577be1954af9de16bbbb92580a3f7d53f056bb89`.
  Its §3 authorizes the implementation, a fresh official GPU acceptance (a full checklist §2 cycle) and the merge of the
  generic accepted infrastructure into `main`; its §2 keeps 2025-01-01 → 2026-10-23 sealed (bounded readers and
  training-only fixtures even for acceptance, tests, vintage checks and preflights) and excludes COPX from every new run.
- **Feature contract:** `FEATURE_CONTRACT.md` (= `research/multi-security-d1-pool/assignment04d/FEATURE_CONTRACT.md` on the
  study branch), sha256 `b07dbc5ce9d9a0c6744a34db9263aabd134668edfd67a4eaf9277a38c60212b7`, frozen and pushed (`d59c8e34`)
  before any implementation.
- **Standard:** 5.0.0 (`docs/research/OPTIMIZATION_STANDARD.md`, sha256
  `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, read in full 2026-12-07 16:4xZ), scope **diagnostic**
  (engineering acceptance; `STANDARD_ADOPTION.json`), research date range R1.
- **Checklist:** `docs/gpu/PARITY_CHECKLIST.md` **§2**, a full cycle: files of the CPU closure, the CUDA sources, the host
  path and the enforcement group changed.
- **Namespace:** `gpu-phase14`. Protocol **v8**, capability bit **43** (`F_D1_CAP_COOLDOWN`), funding refusal code **5**
  (`R_COOLDOWN` = `'post-cap cooldown'`), no new candidate status, dataset v3 unchanged. `GbPoolIn` and `GbPoolOut` grow from
  896 to **928** bytes (the per-book `cooldown` and `cdRefused` arrays and padding appended); every legacy (kind 0) struct is
  unchanged (GbD1In 152 B, GbCandIn 1,064 B, GbCandOut 752 B).
- **What this is not.** Not an optimization or research study: nothing is searched for selection, ranked for a decision,
  qualified or selected; no trading rule, phenotype, search space of an existing study, existing allocator behaviour or
  research date range changes. The multi-security study (MSD1) is read (its sealed records through Git at commit
  `d59c8e34`) but neither modified nor continued here; its A04D pilot runs only after this record is ACCEPTED and merged.

## 1. Baseline (verified 2026-12-07)

| Item | Value |
|---|---|
| `main` | `808c469099cc4207acdb242258c4b47d387ec345` (= `origin/main`; GPU Phase 13 merged) |
| Candidate branch | `feature/d1-post-cap-cooldown` from `main`; TEMPORARY worktree `/home/chad/.local/share/margin-trading-worktrees/d1-cap-cooldown` (the main checkout stays on `research/multi-security-d1-pool` and is never written by this campaign) |
| Record in force | `config/gpu-backend/acceptance.json` (study gpu-phase13), sha256 `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361`; VERIFIED with the device on the study branch at the start of A04D; **STALE on the candidate** (§2) |
| Binary in force | `research/gpu-phase13/build/gb13` `376a4dc559b86f922d11bff3fe26d83a554eba2cd6ad019c3c4dbaf48dcca7ce` |
| Device / runtime | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2 user-space toolkit (nvcc 13.2.86), Node v24.21.0, `--no-maglev` |
| Disk | 261.6 GiB available at the start of A04D (`df -B1 /`: 280,903,897,088 B) |

## 2. The change and its classification

1. **CPU closure.** New: `src/d1-cap-cooldown/config.ts` (the versioned per-book configuration `{ version: 1, books:
   { 'D1:<SYM>': { mode: 'on', sessions } } }`, fail-closed validation: integer exchange trading sessions 1 … 252; OFF is
   `{ mode: 'off' }` or absent and never serialized; a cooldown needs its book's cap), `evaluate.ts` (the record's cooldown
   counters), `domain.ts` (per-book off / fixed / search domains and genes, conditional on the book's cap). Changed:
   `src/d1-pools/pool.ts` (runPoolN's `cooldown` option: the rule), `config.ts` (the candidate's optional `cooldown`; the
   identity entry of a book gets `cooldown: N` only when ON), `evaluate.ts` (the allocator option; the record's `cooldown`
   only for a cooled candidate), `genome.ts` (the optional cooldown domain; cooldown genes after the cap genes; a domain
   without a cooldown hashes, decodes and counts exactly as before). **Unchanged:** every RC 1 / RC 2 file,
   `src/d1-emergency/`, `src/d1-hold-cap/`, the sealed emergency study files (byte-identical to `d6d4a7cc`), the legacy
   `runPool`.
2. **CUDA.** `gb.h` (v8: `F_D1_CAP_COOLDOWN`, `R_COOLDOWN`, `GB_COOLDOWN_MAX_SESSIONS`, the pool structs), `gb_pool.cuh`
   (the rule in the one `poolCore`; the legacy instantiation passes no cooldown), `gb_server.cu` (admission: the legacy
   topology never carries the bit; a pool book's cooldown in 0 … 252, only with the bit, only on a present book whose cap is
   ON, never on an empty slot; zero padding). **Unchanged:** `gb_d1.cuh` (the books).
3. **Host group.** `encode.ts` (each enabled book's cooldown and `poolCooldownFeature`), `batch.ts` (the per-book counters
   and the refusal reason decoded into the pooled result), `layout.ts` (v8, the bit, the reason, the struct fields),
   `toolchain.ts` (gb14).
4. **Enforcement group.** `acceptance.ts` (the record's explicit `poolCapability.capCooldown`; `poolCapabilityProblem`
   refuses a cooldown-reaching domain under a record without it, or without `holdCap`), `official.ts` (the check),
   `domain.ts` (`d1PoolDomain` derives the cooldown's capability by the encoder's function), `entrypoints.ts` and its
   registry (`gpu-phase14` non-official), the generator `tools/gpu-phase14/accept.ts`.
5. **Classification: full cycle (§2).** Every kernel, parity, optimizer, sanitizer and reliability gate is fresh on gb14 for
   every path (legacy — its allocator is the same poolCore —, D1 pool, capped pool, cooled pool). **Carried:** Phase 6's
   job-isolation campaign (E2; the job module unchanged).

## 3. The semantics (frozen in `FEATURE_CONTRACT.md` before implementation)

The contract's §1–§5 are this study's semantics: an allocator rule; the trigger is a FUNDED exit fill whose canonical reason
is `'unconditional maximum hold'`; a cap exit on session index S with N sessions refuses every later decision of that book
with decision session < S + N (S counts as session 1; eligibility at the open of S + N; the door's common calendar: weekends
and holidays are not sessions); refused (`'post-cap cooldown'`, after the blackout, before the occupied slot), never queued;
the virtual books untouched; other books unaffected; decisions precede same-instant exits (unchanged); virtual-only cap exits
and every non-cap reason never arm; the emergency restriction (a book rule) and the cooldown (an allocator rule) are
independent; a cooldown needs its book's cap; OFF is never serialized (identities, keys and records byte-identical).

## 4. Data access (MSD1 A04D: nothing after 2024-12-31 is read; COPX is never read)

- Every data-reading step runs inside the **training-only sandbox** `tools/d1-cap-cooldown/sandbox.sh`: the live checkout is
  read-only with its `data/` and `.cache/` hidden; the worktree's `data/<SYM>/data.csv` of DE, DIS, GDX, ITB, IYT, VGT are
  the verified D24 byte-prefix cut files of MSD1 A01 (`DOOR_PINS.json` D24 bytes and sha256, last row 2024-12-31; checked
  before every launch); **COPX is not bound** (excluded by the owner); Priority 3's D19–D24 cut files of GDX and VGT are bound
  at `.cache/vg-d1-growth-joint/doors`. No other market data exist inside.
- Legacy doors: D19, D21, D23, D24 and the regime windows / episodes inside 2016–2024. **Not run (AD3):** the FULL door,
  the E-2025 episode, the anchors' VAL / FINAL / 2026-11-20 endpoints.
- Pool doors: D19, D21, D23, D24 of the six eligible pinned symbols (`data/POOL_DOOR_PINS.json`: 33/33 checks, each pin =
  Phase 13's = MSD1's sealed pin); synthetic pool doors, one-ulp boundary doors and the planted scenarios are generated.
- MSD1's sealed records (frozen candidates, A03 selection and S3/S4 centres, A04 S1 arm records) are read through `git show`
  at `d59c8e34`, never from a working tree; COPX-free configurations only.
- The before-change throughput baseline (`results/baseline/bench-gb13-*.json`) was measured BEFORE the freeze with gb13 and
  Phase 13's own host path and tools from a temporary sparse checkout of the base commit `808c4690` (the v8 host path cannot
  speak to the v7 server), inside the same sandbox, on the same COPX-free symbols; report-only.
- The study's adoption declares no `dataPins` (a diagnostic may omit them): a preflight verifying a pin reads the row after
  it, which for a development pin would be a 2025 row.

## 5. The campaign (`chains/final.sh`, then `tools/gpu-phase14/accept.ts`; commands in `RUN_COMMANDS.md`)

Phase 13's steps, adapted (§4: COPX-free real pool doors), plus the cooldown's. In order: B1 build · the parity chain (A1
legacy without FULL/E-2025; PA the pool runs; CA the capped pool runs; **CDA** the cooled pool runs, ≥ 100,000 seeded
cooled candidates) · the summaries · D1 · PD · PO D19/D24 · A2 · R1–R4 · A3 · A4 · A4-EM · PM · CM · **CDM** (the cooled
pool mini-optimization: GPU w8, CPU, GPU w0, stopped + resumed, killed + resumed; the fixed-cooldown domain GPU and CPU) ·
Q1–Q4 · **Q5** · EM1 (DEV only) · EM2 · PB · CB · **CDB** (the cooldown census) · **MO** (the multi-security OFF identity,
COPX-free, with every A04 arm) · A5 (with cooled pool subjects) · E3 (with the `cooldown` group) · E4 (T34–T36) · A6 (p1 with
cooled rounds) · P2 (legacy, pool, pool with caps, **pool with caps and cooldowns**, sensitivity) · E7–E10
(`chains/tests.sh`).

The mini-optimizations are engineering verification only; their candidates are never reported, ranked for a decision,
promoted or used.

## 6. Gates (all must pass; zero tolerance)

Every gate is the generator's. Changed or new against Phase 13 (the rest unchanged):

| Gate | Criterion |
|---|---|
| S0 | the superseded record is Phase 13's `50f66897…` |
| S1 | the declared change exactly (§2): CUDA gb.h, gb_pool.cuh, gb_server.cu; CPU src/d1-pools config/evaluate/genome/pool changed, the three src/d1-cap-cooldown modules added; host batch, encode, layout, toolchain; the cap modules, `gb_d1.cuh`, the sealed emergency files and the legacy runPool unchanged |
| A0 | every evidence record under `--no-maglev` (≥ 560 records) |
| B1 | reproducible gb14; device code differs from gb13 by design; no kernel with local memory |
| D1 | 31 legacy real-data runs and 29 emergency real-data runs deliver Phase 9's accepted datasets; no FULL |
| A1, PA, CA | Phase 13's checks (CA over every capped run, cooled ones included) |
| **CDA** | `COOLDOWN-SUMMARY.json`: ≥ 100,000 cooled evaluations and unique cooled candidates; zero mismatches, zero window violations (GPU funding logs) and zero cap violations; record counters = funding logs; determinism; refusals at every size and every five-book slot armed and refusing; binding and occupied refusals; several refusals in one window; the expiry open granted; a blackout inside a window; windows past the door end; emergency books; other books granted inside a window; virtual cap exits of cooled books; every A04D grid value and longer cooldowns; every cooldown mode, pool option set, door kind, real door, size, book and tie order |
| CB | Phase 13's cap census on gb14 |
| **CDB** | the 16 required planted classes (contract §2 behaviours) each CPU = GPU with the class and the window rule on the GPU outputs and the books unchanged; the expiry twin (N + 1) refused on both engines; the CPU census ≥ 2,000 windows and ≥ 1,000 refusals with zero window violations, counter mismatches, book changes and removal-oracle differences |
| **MO** | the 18 COPX-free A01 candidates (centre net, drawdown, lots exactly; envelope within A03 P0-EQ's relative 1e-9); both rows of all 56 COPX-free A03 pools (identity, every sealed centre field, the envelope bit for bit, GPU = CPU); every A04 S1 arm of those pools (≥ 3,000: A04's sealed bit-exact detail hash and envelope; the CPU for the 224 A04D-grid common arms of the primary rows); omitted = explicit OFF for the cap and the cooldown |
| **CDM** | five comparisons identical (GPU = CPU, w0 = w8, stopped/killed + resumed = reference; ≥ 300 archived evaluations), the fixed-cooldown arm GPU = CPU (≥ 40) |
| **Q5** | qualification and ranking parity on the cooled pool mini archives (≥ 300 assessments) |
| EM1, EM2, PB, PD, PO, A2, A3, R1–R4, A4, A4-EM, PM, CM, Q1–Q4 | Phase 13's criteria (fresh on gb14) |
| A5 | ≥ 32 pool subjects, ≥ 16 capped and ≥ 12 cooled, identical, 0 sanitizer errors |
| E3 | Phase 13's groups and ≥ 25 `cooldown` cases |
| E4 | T1–T36 (T34 the gate's cooldown check removed, T35 the CUDA cooldown refusal removed, T36 the CPU allocator's) |
| A6 | p1 with cooled rounds (caps and cooldowns, caps only, neither) |
| P2 | legacy, pool (caps OFF), pool with a cap on every book, **pool with a cap and a cooldown on every book**, sensitivity runs, and the before-change gb13 baseline: measured, report-only |
| E7–E10 | Phase 13's adapted criteria (AD6); E10 against `808c4690` |
| P5 | Phase 13's test files plus `src/d1-cap-cooldown/tests/*` |

**The record** (only if every gate passes) carries `poolCapability` with protocol 8, Phase 13's `holdCap` and the explicit
`capCooldown = { kind: 'post-cap reentry cooldown', version: 1, minSessions: 1, maxSessions: 252, unit: 'exchange trading
sessions', trigger: 'funded unconditional maximum hold exit', modes: ['off', 'fixed', 'search'], requires: 'holdCap',
topologies: 'd1-only pools' }`, and names the superseded Phase 13 record. A failed gate keeps the record in force; the
generator writes only `results/acceptance-not-accepted.json`; the failure is reported, diagnosed and, where within scope,
followed by an amendment and a rerun of the applicable steps. It blocks the integration into `main` and every official
cooldown evaluation.

## 7. Adaptations (`STANDARD_ADOPTION.json`)

- **AD1:** no roles, no primary, nothing selected. **AD2:** no search for selection; sealed jobs replayed with their own frozen
  code and seeds; the five mini schedules are parity devices.
- **AD3:** the data access of §4 (training only; no FULL, no 2025 episode, the anchors at DEV only; COPX not bound).
- **AD4:** the canonical CPU engine is the reference; the cooldown is an allocator option (the sealed files untouched).
- **AD5:** §5.9 not applicable. **AD6:** E7–E9 adapted to the training-only sandbox (Phase 13's). **AD7:** no money figure of
  a searched configuration is a finding. **AD8:** bounded reliability (≈ 32 min, two processes). **AD9:** nothing promoted;
  the multi-security study is only read. **AD10:** the campaign runs in a linked worktree inside the training-only sandbox;
  real `node_modules` copies; the 0444 modes of the main checkout's sealed files mirrored after a content check.

## 8. Resource contract

Slice `gpup14.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0; `tools/gpu-phase14/launch-slice.sh`). Node
`/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev`. Batch 8,192, 8 host workers; at most
two GPU jobs at once (the declared pairs). Storage (`docs/research/STORAGE_POLICY.md`): ≥ 160 GiB available to start, every
step refused under 110 GiB; the campaign's caches stay in the worktree (removed with it after the evidence is preserved).
