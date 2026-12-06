# GPU Phase 13 — acceptance of the optional unconditional maximum hold per D1-pool book (acceptance protocol)

- **Brief:** `brief/BRIEF.md`, the owner's "Claude assignment MSD1-A04" (124 lines + a final line without newline, 31,456
  bytes, read in full including "Stop conditions"), sha256 `880864827ef2b0eb7866e1b0adef83669b5b83e176d07c191d6d7e3991cdfac7`.
  Its §2–§3.1 authorize the implementation, a fresh official GPU acceptance (a full checklist §2 cycle) and the merge of the
  generic accepted infrastructure into `main`; its §1 keeps 2025-01-01 → 2026-10-23 sealed and asks for bounded readers and
  training-only fixtures even for acceptance, tests and rebuilds.
- **Standard:** 5.0.0 (`docs/research/OPTIMIZATION_STANDARD.md`, sha256
  `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, read in full 2026-12-06), scope
  **diagnostic** (engineering acceptance; `STANDARD_ADOPTION.json`), research date range R1.
- **Checklist:** `docs/gpu/PARITY_CHECKLIST.md` **§2**, a full cycle: files of the CPU closure, the CUDA sources, the host
  path and the enforcement group changed.
- **Namespace:** `gpu-phase13`. Protocol **v7**, capability bit **42** (`F_D1_HOLD_CAP`), exit reason code **14**
  (`RS_CAP` = `'unconditional maximum hold'`), no new candidate status (an invalid cap is `C_INVALID`, info 1002), dataset
  v3 unchanged. The cap's days travel in `GbD1In`'s former padding int (`capDays`): **every struct size is unchanged**
  (GbD1In 152 B, GbCandIn 1,064 B, GbPoolIn 896 B, GbCandOut 752 B, GbPoolOut 896 B).
- **What this is not.** Not an optimization or research study: nothing is searched for selection, ranked for a decision,
  qualified or selected; no trading rule, phenotype, parameter, search space of an existing study, allocator behaviour or
  research date range changes. The multi-security study (MSD1) is read (its sealed records, through Git at commit
  `b779bb5b`) but neither modified nor continued here; its A04 pilot runs only after this record is ACCEPTED and merged.

## 1. Baseline (verified 2026-12-06)

| Item | Value |
|---|---|
| `main` | `09629c172b9b926c1302818b883831890d150c39` (= `origin/main`; GPU Phase 12 merged; MSD1 A03's storage policy and vintages) |
| Candidate branch | `feature/d1-unconditional-max-hold` from `main`; TEMPORARY worktree `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (the main checkout stays on `research/multi-security-d1-pool` and is never written by this campaign) |
| Record in force | `config/gpu-backend/acceptance.json` (study gpu-phase12), sha256 `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d`; VERIFIED 19/19 in MSD1 A03; **STALE on the candidate** (§2) |
| Binary in force | `research/gpu-phase12/build/gb12` `0b5828e784aa68423c4c297e9255db8ecdbf66c62f7d4ae9adf73f157c766f43` |
| Device / runtime | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2 user-space toolkit (nvcc 13.2.86), Node v24.21.0, `--no-maglev` |
| Disk | 265 GiB available at the start (`df -B1 /`: 284,188,127,232 B) |

## 2. The change and its classification

1. **CPU closure.** New: `src/d1-hold-cap/config.ts` (the versioned per-book configuration `{ version: 1, books: { 'D1:<SYM>':
   { mode: 'on', days } } }`, fail-closed validation: integer calendar days 1 … 3,650; OFF is `{ mode: 'off' }` or absent and
   never serialized), `book.ts` (the cap layer and its runner), `evaluate.ts` (the record's cap counters), `domain.ts` (per-book
   off / fixed / search domains and genes for later studies). Changed: `src/d1-pools/config.ts` (the candidate's optional
   `cap`; the identity entry of a book gets `cap: N` only when ON), `src/d1-pools/evaluate.ts` (a capped book is run by the cap
   runner; the record's `cap` only for a capped candidate), `src/d1-pools/genome.ts` (the optional cap domain; cap genes after
   the emergency genes; a domain without a cap hashes and decodes exactly as before). **Unchanged:** every RC 1 / RC 2 file,
   `src/d1-emergency/`, the sealed emergency study files (byte-identical to `d6d4a7cc`), the legacy `runPool`.
2. **CUDA.** `gb.h` (v7: `F_D1_HOLD_CAP`, `RS_CAP`, `GB_CAP_MAX_DAYS`, `GbD1In.capDays`), `gb_d1.cuh` (the cap step in the one
   `d1Book`, after the session-start decision; the `capDays` validation), `gb_server.cu` (admission: the legacy topology never
   carries a cap; a pool book's cap in 0 … 3,650, only with the capability bit, only on an enabled book, never on an empty slot).
3. **Host group.** `encode.ts` (`encodeD1Book`'s cap argument; the pool encoder passes each book's cap), `layout.ts` (v7, the
   bit, the reason, the renamed field), `toolchain.ts` (gb13).
4. **Enforcement group.** `acceptance.ts` (the record's explicit `poolCapability.holdCap`; `poolCapabilityProblem` refuses a
   cap-reaching domain under a record without it), `official.ts` (the check), `domain.ts` (`d1PoolDomain` derives the cap's
   capability by encoding), `entrypoints.ts` and its registry (`gpu-phase13` non-official), the generator
   `tools/gpu-phase13/accept.ts`.
5. **Classification: full cycle (§2).** Every kernel, parity, optimizer, sanitizer and reliability gate is fresh on gb13 for
   every path (legacy, D1 pool, capped pool). **Carried:** Phase 6's job-isolation campaign (E2; the job module unchanged).

## 3. The semantics (frozen; the brief §2.1, A02 `HOLD_AND_EMERGENCY_DESIGN.md` §3)

1. **Age** = (session date − the VIRTUAL lot's entry-fill session date) in calendar days, the existing maximum hold's own
   calculation (`(sTime[s] − holdTimestamp) / 86,400`): weekends and holidays count; the entry session has age 0.
2. **When.** At the first regular session whose age ≥ N, the lot exits at that session's **opening trade** (bar 0's opening
   print, `priceAt(s, 0)` at `timeAt(s, 0)`; every session holds at least one regular minute, so no closing-print fallback
   arises) with the per-side cost and no stop slippage, regardless of P&L; reason `'unconditional maximum hold'`. No intraday
   cap exit; an early-close day is an ordinary session. The fill uses no information after the open (the decision depends
   only on the date).
3. **Precedence at that open.** The existing rules decide first, unchanged (RC 1/RC 2's `RiskExitManager`, or the sealed
   `EmergencyExitManager` on an emergency book). A decision they dictate AT THE OPEN keeps its label and fill: (a) a resting
   stop gapped through at the open — `trailing stop gap`, `protective stop gap`, `emergency stop gap` (E4's tie rule and every
   stress unchanged); a sale already carried from an earlier session (`buffered intraday loss` with a signal before the
   session) fills at the same opening trade and keeps its label; (b) a due conditional maximum hold below break-even
   (`maximum hold`, its own fill just after the open); (c) otherwise the cap. Every other decision of the session acts later
   than the opening trade and is pre-empted (a carried sale the rules would schedule is void). Limitation: a conditional hold
   that is due but cannot execute in the session (no later trade, no closing print) yields no decision; the cap then exits.
4. **After the exit:** the ordinary `close` → `onExit` path (a profitable cap exit opens the continuation window where the
   book has one; a losing or zero-net one is a failed attempt of the decline gate). No cooldown, no suppression of re-entry.
5. **Emergency:** the stop's active window stays H(s) = `holdAt(s)` (∞ for a hold-disabled book), not truncated to the cap;
   a cap exit never arms or clears a restriction; the emergency counters (incl. `competing`) observe the session before the
   cap's precedence, identically on both engines.
6. **Pool:** a book rule; funded lots inherit the virtual exit at the same instant; decisions precede same-instant exits (a
   decision at another book's cap-exit instant is refused); no funding feedback.
7. **OFF:** the cap runner is never used for an OFF book (absent, `null`, `{ books: {} }` and every-book `off` canonicalize
   to no `cap` key): identities, archive keys and records are byte-identical (gates MO, P5).
8. **The compact record** carries, for a capped candidate only, `cap: { 'D1:<SYM>': { days, funded } }` (funded lots closed
   by the cap: a reduction of the lots, which both engines deliver in every mode). Virtual cap exits are not in it (the
   official search path decodes no virtual fills; a book's virtual trades do not depend on the pool): they are recovered
   from detail exports or a replay of the book.

## 4. Data access (MSD1 A04: nothing after 2024-12-31 is read)

- Every data-reading step runs inside the **training-only sandbox** `tools/d1-hold-cap/sandbox.sh`: the live checkout is
  read-only with its `data/` and `.cache/` hidden; the worktree's `data/<SYM>/data.csv` of COPX, DE, DIS, GDX, ITB, IYT, VGT are
  the verified D24 byte-prefix cut files of MSD1 A01 (`DOOR_PINS.json` D24 bytes and sha256, last row 2024-12-31; checked
  before every launch); Priority 3's D19–D24 cut files of GDX and VGT are bound at `.cache/vg-d1-growth-joint/doors`. No other
  market data exist inside.
- Legacy doors: D19, D21, D23, D24 and the regime windows / episodes inside 2016-2024 (W-QUIET, W-CRASH, W-BEAR, W-TREND,
  E-2020, E-2022). **Not run (AD3):** the FULL door, the E-2025 episode, the anchors' VAL / FINAL / 2026-11-20 endpoints.
- Pool doors: D19, D21, D23, D24 of the seven pinned symbols (`data/POOL_DOOR_PINS.json`, = Phase 12's); synthetic pool doors,
  one-ulp boundary doors and the planted cap scenarios are generated.
- MSD1's sealed records (frozen candidates, A03 selection and S3/S4 centres) are read through `git show` at `b779bb5b`, never
  from a working tree. Two compressed Assignment 3 search archives (training doors D21, D24) are restored read-only from the
  main checkout's `.cache` (outside the sandbox, the only step that reads it) into `cache/restore/` for the edge subjects.
- The study's adoption declares no `dataPins` (a diagnostic may omit them): a preflight verifying a pin reads the row after
  it, which for a development pin would be a 2025 row.

## 5. The campaign (`chains/final.sh`, then `tools/gpu-phase13/accept.ts`; commands in `RUN_COMMANDS.md`)

Phase 12's steps, adapted (§4), plus the cap's. In order: B1 build · the parity chain (A1 legacy without FULL/E-2025; PA the
pool runs; **CA** the capped pool runs, ≥ 100,000 seeded capped candidates) · the summaries · D1 · PD · PO D19/D24 · A2 ·
R1–R4 · A3 · A4 · A4-EM · PM · **CM** (the capped pool mini-optimization: GPU w8, CPU, GPU w0, stopped + resumed, killed +
resumed; the fixed-cap domain GPU and CPU) · Q1–Q3 · **Q4** · EM1 (DEV only) · EM2 · PB · **CB** (the cap census) · **MO**
(the multi-security OFF identity) · A5 (with capped pool subjects) · E3 (with the `cap` group) · E4 · A6 (p1 with capped rounds)
· P2 (legacy, pool, **pool with caps**, sensitivity) · E7–E10 (`chains/tests.sh`).

The mini-optimizations are engineering verification only; their candidates are never reported, ranked for a decision,
promoted or used.

## 6. Gates (all must pass; zero tolerance)

Every gate is the generator's. Changed or new against Phase 12 (the rest unchanged):

| Gate | Criterion |
|---|---|
| S0 | the superseded record is Phase 12's `16ca0f29…` |
| S1 | the declared change exactly (§2): CUDA gb.h, gb_d1.cuh, gb_server.cu; CPU src/d1-pools config/evaluate/genome changed, the four src/d1-hold-cap modules added; host encode, layout, toolchain; the sealed emergency files and the legacy runPool unchanged |
| A0 | every evidence record under `--no-maglev` (≥ 420 records) |
| B1 | reproducible gb13; device code differs from gb12 by design; no kernel with local memory |
| D1 | 31 legacy real-data runs and 29 emergency real-data runs deliver Phase 9's accepted datasets; no FULL |
| A1 | Phase 12's checks without FULL / E-2025 (≥ 100,000 random genomes, ≥ 40,000 emergency subjects, zero mismatches) |
| PA | Phase 12's pool checks (over every pool run, capped ones included) |
| **CA** | `CAP-SUMMARY.json`: ≥ 100,000 capped evaluations and unique capped candidates; zero mismatches and zero cap invariant violations on the GPU outputs (no capped lot open after its due session; at the due session only the at-open classes, gaps and carried sales at bar 0); determinism; cap exits at every size and every five-book slot funded and virtual; day N and a weekend/holiday shift; every at-open class kept at a due session; profitable and losing cap exits; legacy, disabled and adaptive holds; emergency books; re-entries within one session and later; decisions at a cap-exit instant all refused; every A04 grid value; every cap mode; every pool option set; synthetic, sparse, boundary and real D19–D24 doors at sizes 1–5; book and tie orders |
| **CB** | ≥ 25 planted scenarios, each CPU = GPU (record, books, pooled replay, envelope) with its expected exit (every at-open class and E4 tie, the pre-empted classes, day N vs N − 1, weekend, holiday, early close, missing opening minute, adaptive hold, the emergency window at H(s), continuation, decline gate, zero net, the same-instant refusal, a refused book capped); the CPU census ≥ 2,000 cap exits with zero violations |
| **MO** | the 21 A01 frozen candidates (one-book pools: centre net, drawdown, lots exactly; envelope within A03 P0-EQ's relative 1e-9) and ≥ 60 A03 configurations (the 12 shortlisted and 12 COPX-free pools, selected and primary-only, and one pool per size and category: identity, every sealed centre field, the envelope bit for bit) on gb13 AND the CPU; omitted = explicit OFF |
| **CM** | five comparisons identical (GPU = CPU, w0 = w8, stopped/killed + resumed = reference; ≥ 300 archived evaluations), the fixed-cap arm GPU = CPU (≥ 40) |
| **Q4** | qualification and ranking parity on the capped mini archives (≥ 300 assessments) |
| EM1 | the DEV endpoint only (2024-12-31): production = generic = GPU; the sealed details 2/2 |
| A5 | ≥ 32 pool subjects, ≥ 16 of them capped, identical, 0 sanitizer errors |
| E3 | Phase 12's groups and ≥ 20 `cap` cases |
| P2 | legacy, pool (caps OFF), **pool with a cap on every book**, sensitivity runs: measured, report-only |
| E7 | **adapted (AD6):** Strategy Lab's import closure contains none of the changed source files (the portfolio parity replays 2026 and is not run) |
| E8 | **adapted (AD6):** the suite (`npm test`'s command + `--test-timeout=180000`) inside the training-only sandbox: every test file of the changed code passes; the only failures are the record-in-force tests (before the record) and the predeclared data-bounded test files (`DATA_BOUNDED` in `tools/gpu-phase13/tests-record.ts`, each with its reason); root tsc 0 errors; not claimed as a full-suite pass |
| E9 | Strategy Lab typecheck, lint, Vitest, build (e2e not run: the live data range) |
| E10 | against `09629c17`: tracked research files, the 35 study preflights (PASS, or only the stale-record block and/or data pins past the training cut files), sealed-file modes, the B4/B5 freeze's failure list, the declared change |
| P5 | Phase 12's test files plus `src/d1-hold-cap/tests/*` |

**The record** (only if every gate passes) carries `poolCapability` with protocol 7 and the explicit `holdCap = { kind:
'unconditional maximum hold', version: 1, minDays: 1, maxDays: 3650, modes: ['off', 'fixed', 'search'], topologies: 'd1-only
pools' }` and names the superseded Phase 12 record. A failed gate keeps the record in force; the generator writes only
`results/acceptance-not-accepted.json`; the failure is reported, diagnosed and, where within scope, followed by an amendment
and a rerun of the applicable steps. It blocks the integration into `main` and every official cap evaluation.

## 7. Adaptations (`STANDARD_ADOPTION.json`)

- **AD1:** no roles, no primary, nothing selected. **AD2:** no search for selection; sealed jobs replayed with their own frozen
  code and seeds; the four mini schedules are parity devices.
- **AD3:** the data access of §4 (training only; no FULL, no 2025 episode, the anchors at DEV only).
- **AD4:** the canonical CPU engine is the reference; the cap is a layer over the existing books (the sealed files untouched).
- **AD5:** §5.9 not applicable. **AD6:** E7–E9 adapted to the training-only sandbox (§6). **AD7:** no money figure of a
  searched configuration is a finding. **AD8:** bounded reliability (≈ 32 min, two processes). **AD9:** nothing promoted; the
  multi-security study is only read. **AD10:** the campaign runs in a linked worktree inside the training-only sandbox; real
  `node_modules` copies; the 0444 modes of the main checkout's sealed files mirrored after a content check.

## 8. Resource contract

Slice `gpup13.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0; `tools/gpu-phase13/launch-slice.sh`). Node
`/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev`. Batch 8,192, 8 host workers; at most
two GPU jobs at once (the declared pairs). Storage (`docs/research/STORAGE_POLICY.md`): ≥ 160 GiB available to start, every
step refused under 110 GiB; the campaign's caches stay in the worktree (removed with it after the evidence is preserved).
