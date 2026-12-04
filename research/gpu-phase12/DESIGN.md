# GPU Phase 12 — D1-only shared-capital pools of up to five books: design and engineering protocol

Brief: `brief/BRIEF.md` (sha256 `70438ffad737a208e2adbae1b5679926ab3c1c5723e744fdbe39916cdc2ad756`, 161 lines, read in
full through §10). Engineering assignment, not a research campaign: no strategy is optimized, selected or tuned; the only
optimizations are the fixed-seed acceptance mini-optimizations. This document is committed BEFORE the invasive edits
(brief §5.1) and is the change map the implementation follows. Amendments go to `AMENDMENTS.md`, never silently here.

## 1. Baseline (verified 2026-12-04, before any change)

| Item | Value |
|---|---|
| `main` = `origin/main` | `53568e1e3d61a0a12e59629427c7459dfb958c31` (Phase 11 closing checkpoint) |
| Record in force | GPU Phase 11 `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3`, `verify-acceptance.sh --rebuild --device` VERIFIED (19 PASS) |
| gb11 | rebuilt reproducibly in the worktree: `2607f2bfa27d8abbf439d00c598341728a372fabc264712bec5822171c9c689c` |
| Device | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2, nvcc 13.2.86, Node v24.21.0 |
| Identifiers in use on every branch | protocol v2–v5; bits 0–35, 36–39 (unmerged v3/v4), 40 (`F_D1_EMERGENCY`); statuses ≤ 53; reasons ≤ 13; phases 1–11 (8 and 10 unmerged) |
| This work | **GPU Phase 12**, protocol **v6**, **bit 41 `F_D1_POOL`**, statuses **54–56**, dataset format **v3** (v2 kept) |
| Legacy throughput before (gb11, D24, 8,192 × 3, 8 host workers) | `docs/integrations/2026-12-04-gpu-d1-pools/evidence/baseline/bench-legacy-before.json`: joint OFF 1,423 eval/s, ON 1,385; two-book D1 OFF 2,223, ON 2,000; one-book D1 OFF 2,425, ON 2,196 |

## 2. What exists (audit, actual sources)

- **CPU reference.** A D1 book is a VIRTUAL book run standalone on its symbol's Dataset (`src/d1-risk-controls-rc2/book.ts`
  `runD1BookRc2`, and for a book with an emergency policy the sealed `src/d1-gdx-emergency-protection/book.ts`
  `runD1BookEmergency`); the symbol is only a label inside the D1 engine (`paramsOf` label, `ShadowBook.symbol`). The pool
  (`src/vg-d1-growth-joint/pool.ts` `runPool`) replays the books' virtual trades on one chronological minute timeline with
  ONE funded slot: decide at dT (tie order at equal instants), reserve until the fill, exits/partials from the virtual
  trade, marks at the held symbol's prints and every close. It is typed to four fixed books (`D1:GDX`, `D1:VGT`, `G:GDX`,
  `G:VGT`) and two symbols. The record (`recordOf`, `riskInputsOf`) and the emergency layer (`src/d1-emergency/`) are
  typed to the two D1 books.
- **CUDA.** `gb_d1.cuh` `d1Kernel`: one thread per (candidate, D1 book) over `GbCandIn.d1[2]` and `DevData.sym[2]`;
  `gb_growth.cuh` likewise for Growth; `gb_pool.cuh` `poolKernel`: one thread per candidate, the port of `runPool` over
  four books and two symbols. `GbCandIn` 1,064 B, `GbCandOut` 752 B, dataset v2 with exactly two symbols.
- **Host.** `encode.ts` / `batch.ts` / `hostPipeline.ts` / `hostWorker.ts` / `pool.ts` / `lab.ts` / `official.ts` /
  `domain.ts` are typed to the Priority 3 `Door` (GDX, VGT) and the legacy `Task` (quad, RC 2 controls, options,
  emergency).
- **Measured.** The pool kernel is about as expensive as the D1 kernel on the D1-only topologies (receipt: one-book D1 OFF
  ≈ 1.28 s D1 + ≈ 1.31 s pool per 8,192 candidates on D24): the allocator matters for N-book throughput.
- **MSD1 branch** (`research/multi-security-d1-pool`, read-only): standalone per-symbol D1 studies on two engine slots per
  door; its doors are per-symbol byte prefixes of the canonical files with a pinned split ledger (`DOOR_PINS.json`; all
  seven symbols have 2,264 D24 sessions). No N-book allocator exists there; nothing of it is merged.

## 3. Architecture (the user's third approach: one shared CUDA D1 implementation, topology-specific orchestration)

### 3.1 One D1 implementation, one allocator implementation

| Layer | Shared (one implementation) | Topology-specific |
|---|---|---|
| CPU D1 strategy | `runD1BookRc2` / sealed `runD1BookEmergency` (unchanged; the symbol is a label) | none |
| CPU allocator | legacy `runPool` stays byte-identical (Strategy Lab's portfolio runner fingerprints its import closure); the generic `runPoolN` (`src/d1-pools/pool.ts`) is its statement-for-statement generalization to N books and symbols, with an automated equivalence proof (`runPoolN` on the legacy topology = `runPool`, canonical hash, every option set) | the legacy wrapper constants (book list, `tieOrderOf`, exit order) |
| CUDA D1 | `d1Book(...)` device function = the former `d1Kernel` body, unchanged statement for statement, taking its `DevSym`, `GbD1In`, trade slots and `GbBookOut` by reference | `d1Kernel` (legacy: `data.sym[b]`, `cand.d1[b]`, b < 2) and `d1PoolKernel` (pool: `data.sym[pool.sym[b]]`, `pool.d1[b]`, b < 5) — thin launch wrappers |
| CUDA allocator | `poolCore<NB, NS, Out>(...)` template = the former `poolKernel` body with the books/symbols as template-sized arrays and the per-topology constants (book → symbol, exit order, reference fallback, risk cost) as arguments | `poolKernel` (legacy NB = 4, NS = 2, exit order {VGT, GDX}) and `poolKernelD1N` (NB = NS = 5, exit order = timeline order) |
| Growth | unchanged (`growthKernel`; legacy topology only) | — |

A future change to a D1 rule therefore changes the CPU rule (one place) and `d1Book` (one place); a change to the allocator
changes `runPoolN` + legacy `runPool` (equivalence test enforces agreement) and `poolCore` (one place).

### 3.2 Protocol v6 (explicitly versioned; old servers and clients refuse each other)

- `GB_PROTOCOL_VERSION` 6. Legacy batches keep `GbCandIn` / `GbCandOut` byte-identical in layout; the batch header's
  reserved word becomes `kind` (0 legacy quad, 1 D1 pool). A v5 server refuses a v6 batch (version check); a v6 server
  refuses v5.
- **Dataset v3** (`GB3DSET1`, 128-byte header, `nSym` 1–5, `bars[5]`, `full[5]`; per-symbol payload identical to v2).
  Legacy doors keep exporting **v2** byte-identical files (the dataset-identity gate stays meaningful); pool doors export
  v3. A legacy batch needs a v2 dataset, a pool batch a v3 dataset (`GB_E_UNSUPPORTED` otherwise).
- `GbPoolIn` (D1-only candidate): `id, nBooks, features, sym[5], tie[5], present[5], fundFrom, wholeShares, detail, risk,
  blackout/period ranges, budget, poolRate, riskCostBps, GbD1In d1[5]`. `GbPoolOut`: `GbCandOut`'s fields with
  `book[5]` and `decisions[5][3]`. Trades `GbTrade`, lots `GbLot` (book = topology index), funding, periods, daily and
  series records are the legacy structures.
- `F_D1_POOL` = bit 41 on every pool candidate; `GB_SUPPORTED` adds it. Statuses: 54 `C_POOL_TOPOLOGY` (a malformed
  candidate topology: nBooks, sym, tie or present inconsistent — never expected: the host validates first), 55
  `C_POOL_DATASET` (a book's symbol slot outside the loaded dataset). The server also refuses whole batches with a bad
  topology (`GB_E_BAD_FRAME`).
- **Capability**: `GB_MAX_POOL_BOOKS` (5) is reported by INFO (`maxPoolBooks`). The accepted maximum is a separate,
  explicit field of the acceptance record (`capabilities.d1Pool = { maxBooks, sizes, emergency }`); the official gate
  refuses a pool topology larger than BOTH the record's and the server's capability, and refuses every pool run under a
  record without the capability (Phase 11's record cannot bless a pool).

### 3.3 The N-book CPU reference (`src/d1-pools/`, generic: no ticker, study or universe is hard-coded)

- `topology.ts` — `PoolTopology { version: 1, books: [{ id: 'D1:<SYM>', symbol }], tieOrder }`: 1 ≤ N ≤ 5
  (`POOL_MAX_BOOKS`), distinct symbols (`/^[A-Z][A-Z0-9.]{0,9}$/`), `id === 'D1:' + symbol`, `tieOrder` a permutation
  of the ids (canonical form always explicit; default = book order). Identity `tp1-` + sha256(canonical JSON).
- `config.ts` — `PoolCandidate { topology, d1: {id → D1Grid}, controls: {id → RC 2 controls} | null, emergency:
  EmergencyConfig | null }`; fail-closed validation (RC 2's `controlErrors2` per book and the adaptive-hold margin; D1 grid
  integers with 1 ≤ L ≤ 300; Phase 11's policy domain per book; books must be topology books); canonical form (RC 2's
  `canonicalControls2`, the sealed `canonicalPolicy`; under a disabled hold the inert D1 hold and buffer take the box
  minimum, exactly Assignment 3's convention); identity `dp1-` + sha256(canonical JSON); `PoolEvalOptions` (friction,
  D1 arming, funding start, enabled per book, whole shares, blackouts, boundaries) with its key.
- `door.ts` — `PoolDoor` = N `SymDoor`s on one common session calendar (checked date by date and time by time, as
  `doorOf`), `kind: 'd1-pool'`, ordered `symbols`; builders from verified byte-prefix pins with the central split ledger
  (the MSD1 door method generalized) and fixtures.
- `pool.ts` — `runPoolN` (§3.1).
- `evaluate.ts` — books (the sealed runners; OFF policy → RC 2's runner, ON → the emergency runner), the pooled run, the
  search record `PoolRec` (Priority 3's compact record generalized to N books + RC 2 counters per book + emergency
  counters per ON book) and the detailed record (`riskInputsOf` generalized), the risk envelope via the unchanged
  `vg-l0-risk-metrics` functions on an adapter view, and the support refusals (whole shares with a policy, a policy on a
  disabled book, an unknown book, N > capability).
- `genome.ts` / `domain.ts` — the per-book search interface: each book `fixed` (a frozen D1 phenotype + controls) or
  `search` (Assignment 3's per-book D1 structure genes — family A–D × gate × activation — and its D1 and control boxes,
  imported, never copied), plus Phase 11's emergency domain per book (`src/d1-emergency/domain.ts`, generalized to an
  explicit book list: legacy calls keep the two-book defaults and byte-identical identities). Conditional genes;
  canonicalization of inactive genes; sampling, mutation, crossover, neighbours, counts, hashing.
- `src/d1-emergency/config.ts` and `domain.ts` gain an optional explicit book list (default `D1_BOOKS`): every legacy
  call, canonical JSON, identity and hash is unchanged (tests).

### 3.4 Host and official path (one backend, one gate)

- `Door | PoolDoor` everywhere a door travels (encode, batch codec, host workers, pool, Lab, gate); the DOOR decides the
  batch kind; a legacy task on a pool door or a pool task on a legacy door is refused before encoding.
- `encode.ts` `encodePoolTask`; `batch.ts` pool shard encode / assemble / verify / layout / decode (VBooks, `runPoolN`'s
  result shape, `PoolRec` by the same CPU reduction the CPU reference uses); `dataset.ts` `exportPoolDataset` (v3);
  `hostDoor.ts` digests the pool door's symbol order; `pool.ts` (`GpuPool`) checks per-book emergency outputs of pool
  tasks; `lab.ts` `evalMany` accepts pool items (`{ pool, options, detail?, risk? }`, key
  `D1POOL|<door>|<options key>|<dp1 id>` + `|detail` / `|risk`; the delivered-record check covers the per-book emergency
  counters); `official.ts` accepts a pool door + pool domain (capability check against the record and INFO; precommitted
  seeded pool parity subjects through the run's host path; attestation records the topology); `domain.ts`
  `d1PoolDomain(spec)` derives the reachable features by ENCODING every per-book structure × policy × option set.
- `compat.ts`: `src/d1-pools/evaluate.ts` joins the CPU entries; `toolchain.ts`: binary `research/gpu-phase12/build/gb12`.
- `acceptance.ts`: the record's `capabilities` field (validated; absent = no pool capability).

## 4. Fail-closed rules (exercised through the official gate, not only validators)

Refused before any evaluation: N = 0 or N > 5 (6, 7, …), N above the accepted capability, duplicate or malformed
symbols, an id that is not `D1:<symbol>`, a tie order that is not a permutation, a book symbol missing from the door, an
emergency policy on an unknown/disabled book or off-domain values, inactive-field inconsistencies (non-canonical inputs
are canonicalized; malformed ones refused), whole shares with any policy, a pool task on a legacy door and vice versa, a
legacy dataset for a pool batch, an unknown capability bit / status / reason code, a domain whose reachable features or
topology size exceed the record. No CPU fallback anywhere.

## 5. Capacity and architecture decision rule (predeclared)

- **Bounded vs specialized.** Engineering comparison on identical inputs (D24, seeded mixed candidates, OFF/ON/mixed):
  (a) one `NB = 5` instantiation for every pool size (bounded), (b) instantiations `NB = N` for N = 3, 4, 5 (specialized,
  the same template). Choose (b) only if it is ≥ 10 % faster end to end for at least one size AND the D1/allocator
  logic stays one template; otherwise (a). Both are the same source; only the launch differs.
- **Maximum size.** Five is accepted unless one of: (1) a correctness defect that cannot be resolved without a second
  implementation; (2) a device resource failure at five (spills that make the kernel fail, VRAM over budget at the planned
  batch of 8,192 with 1 GiB headroom); (3) normalized throughput at five (book-evaluations/s) below 50 % of four's
  measured on the same workload, with no remedy found within the shared template; (4) maintenance duplication required.
  Four is the fallback only with that evidence recorded; three or fewer stops the assignment without merging.
- The legacy path: before/after on identical workloads (the baseline above); a regression > 5 % on any legacy topology is
  investigated and explained before acceptance (not an invented gate).

## 6. Test plan (development gates before the frozen acceptance)

1. CPU: unit tests of topology / config / door / genome / domain; `runPoolN` ≡ `runPool` on the legacy topology (random
   quads × every option set, D1 + Growth, partial fills); pool records reconcile (every lot, decision, refusal); the
   emergency layer's generalization keeps every legacy identity and hash (Phase 11's tests unchanged + new).
2. Early GPU gate: the refactored kernels reproduce gb11 on Phase 11's subjects (legacy, emergency) bit for bit, and the
   pool path at N = 1, 2 equals the CPU reference and (for the D1-only legacy-equivalent inputs) the legacy GPU path's
   records (identities differ by design: `dp1-` vs `rc2-`/`em1-`).
3. N = 3, 4, then 5: synthetic adversarial fixtures (same-minute competitors, freed-slot entries, refusals, virtual
   emergencies, restriction competition, one-ulp boundaries, gaps, sparse bars, early closes, splits), real pinned data
   (MSD1's seven symbols' D19/D24 byte prefixes, read-only), ≥ 100,000 seeded random pool genomes across sizes, every
   slot and family, OFF / fixed / searchable / heterogeneous, every option set; determinism across batch sizes, order,
   host workers.
4. Fixed-seed pool mini-optimizations (CPU = GPU, w0 = w8, stop/resume, SIGKILL/resume, concurrent), qualification and
   ranking parity, pool sustained run, sanitizers, negative and tamper suites with the pool cases.
5. Then freeze `PROTOCOL.md` (the acceptance campaign: every Phase 11 gate re-run on the final binary + the pool gates),
   run it once, generate the record.

## 7. Out of scope (unchanged and refused)

Growth on pool topologies or larger Growth pools; more than one funded position; allocator optimization, preemption,
ranking; shadow eligibility (`F_SHADOW_ELIGIBILITY`), lifecycles L1/L2, D1 swing/breakeven, staged stops, RC 3, record
marks; whole shares with an emergency policy; any change to N/original, N/emergency, sealed studies, the MSD1 study or
Strategy Lab's evaluator.
