# Protocol MSD1-A04D 1.0.0 — the optional post-cap reentry cooldown: matched fixed-phenotype pilot over the 56 COPX-free pools

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 (sealed and committed before the first
official A04D evaluation). Afterwards it is never edited; changes go to `AMENDMENTS.md` (append-only) and, for code, to a
sealed code amendment under `results/amendments/`. Research only: nothing here adopts a candidate, changes an official or
production configuration, deploys, sends an order or touches a broker. Reports are written analysis, Markdown tables and
machine-readable results only (standard §7.7; no visuals).

- **Study / sub-study:** `research/multi-security-d1-pool/assignment04d/` (scope `continuation` of MSD1). Official code
  `src/multi-security-d1-pool-a04d/` started through `src/gpu-backend/officialRunner.ts` (`RUN_COMMANDS.md`); non-official
  tools `tools/multi-security-d1-pool/a04d/`; the stage chain `research/multi-security-d1-pool/chains/a04d.sh`.
- **Brief:** `brief/BRIEF.md` (the owner's "Claude assignment MSD1-A04D", 92 lines + a final line without newline, 26,127
  bytes, sha256 `b82dc63e45ac6e04dc593f01577be1954af9de16bbbb92580a3f7d53f056bb89`, read in full to "**Stop after A04D
  handoff.**"). It authorizes A04D only (the feature, its acceptance and integration, this pilot); not A04E (cancelled),
  SD01–SD05, A05 or later.
- **Feature contract:** `FEATURE_CONTRACT.md` (sha256 `b07dbc5c…`, frozen and committed in `d59c8e34` before any
  implementation; full hash in the freeze).
- **Branch:** `research/multi-security-d1-pool`; the cooldown's generic engineering was accepted (GPU Phase 14) and
  integrated into `main` first (§2; `docs/integrations/2026-12-07-d1-cap-cooldown/`), then `main` was merged into this
  branch.
- **Unchanged and authoritative:** A01's protocol, freeze and `frozen_candidates.json` (`1ada4ff8…`); A02's records; A03's
  and A04's protocols, freezes, sealed job records, selection, chronology; A04B; A04C's records and plain-D1 bank. Nothing
  of A01–A04C is edited, re-hashed, re-sealed or rerun; A04D only READS their sealed records (identity anchors) and A03's
  write-once pool-dataset exports.
- **COPX is excluded** (owner decision; brief §2): no COPX pool, row, arm, door, dataset or record is opened, evaluated,
  ranked or replayed by A04D (admission refuses it before any byte is read). A04D's universe is DE, DIS, GDX, ITB, IYT
  (A04B liquidity caveat retained), VGT; no special treatment of VGT or GDX.

## 0. Standard adoption, adaptations and departures

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` **5.0.0**, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` (current; the version A01–A04C pinned; no migration), read in full 2026-12-07 (completed 16:45:25Z, clock; the A04D and GPU Phase 14 reading) |
| Adoption manifest | `STANDARD_ADOPTION.json` (this directory), scope `continuation`; `research-preflight --study research/multi-security-d1-pool/assignment04d` only (never the all-studies preflight: §5); every official job calls `requireStandardAdoption` (jobs.ts) |
| Research date range | **R1** development 2016-01-04 → 2024-12-31; this study's validation window 2025-01-01 → **2026-10-23** (A01 AD7): **sealed** until A10, never opened, parsed or plotted in A04D |
| Data pins (§1.3) | the six COPX-free **D24 door files** (`research/multi-security-d1-pool/cache/doors/<SYM>-D24.csv`, A01's verified physical byte prefixes through 2024-12-31; bytes and sha256 = `data/DOOR_PINS.json`); the D19/D21/D23 door files are verified against the same `DOOR_PINS.json` entries before any parse (§5) |
| Evaluation backend (§9) | the **GPU Phase 14** record (`research/gpu-phase14/`, `config/gpu-backend/acceptance.json` sha256 `76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87` = the out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json`; binary `research/gpu-phase14/build/gb14` sha256 `3bdfc8bdd709088770cf4bdac38699a1dea7a628781c1204d57da9934067cf4c`; RTX 5090 `GPU-ae5f222c…`; ACCEPTED 2026-12-08T02:39:11Z), the only record whose `poolCapability` declares `capCooldown` beside `holdCap`; `openOfficialGpuSession` → `GpuPool` → `EvalLab`, `openJob`, `node --no-maglev`, attestations, `d1PoolDomain(pd, { risk: true })` with `poolDomain: pd` (cap- and cooldown-reaching). **No CPU fallback.** |
| Reference method | none (no search) |

| ID | Standard § | Kind | What and why |
|---|---|---|---|
| **DP1** | §2.1 [M] | **departure** | A01's risk budget `re-40-25-25@1.0.0` (liquidation basis: marked DD ≤ $40,000, trade principal loss ≤ $25,000, banked-capital DD ≤ $25,000); $35,000 marked DD secondary only. **User agreement:** A03 brief §1; A04D brief §2 ("Preserve risk policy … Do not relax any threshold"). |
| AD1 | §0.3, §1.3 | adaptation | Validation end 2026-10-23 (A01 AD7). Not opened. |
| **DP2** | §1.3 [M][S] | **departure** | `dataPins` are the D24 door files, not the canonical files through 2026-10-23 (A04 DP2 unchanged): the preflight's byte-pin check parses the timestamp of the row AFTER a pinned prefix; a door file ends at its pin. The canonical prefixes stay pinned, unchanged and unopened, in A01's `data/DOOR_PINS.json`. **User agreement:** A04D brief §2 ("avoid known tests/preflights that parse the row after a canonical pin. Distinguish permissible integrity hashing of known byte prefixes from parsing"). |
| AD3 | §4.1 | adaptation | **No search.** A fixed-grid matched experiment over frozen phenotypes: only the per-book cap (OFF, 5, 15, 30, 60 days) and the per-book post-cap cooldown (OFF, 1, 2, 3, 5, 10 sessions on the capped books) vary. Distinct candidate proposals = the arms of §4. Brief §4.1. |
| AD4 | §5.3 | adaptation | A03's instrument unchanged (2 × 128 selection + 3 × 128 confirmation rows; Q1–Q6), the arm's cap and cooldown fixed on every draw (robustness conditional on the policy), on a predeclared deterministic stratified subset (§6.2) and a predeclared selection-only extension (§6.3, labelled). Brief §4.3. |
| AD5 | §1.8 | adaptation | Chronology = fixed-policy chains of every pool (A03's fold-primary bank and A04C's plain-D1 bank) under every A, B and C policy of the S1 matrix, legacy and flat-start conventions, with the pooled training gates evaluated on each cutoff's own training door (§9); governance and diagnostic comparison of fixed policies only (never fitness, rank, qualification or validation; no policy chosen on a slice). Brief §4.2. |
| AD6 | §5.1 [M] gates | adaptation | Engineering gates = the GPU Phase 14 acceptance (full checklist §2 cycle on development doors in a training-only sandbox; `research/gpu-phase14/`), the per-job official gate, and A04D's pilot (§8): A = A03 and B = A04 sealed records, cooldown detail, determinism and interruption/resume identity. |
| AD7 | §6.3 | adaptation | No tuning benchmark: the accepted host path (8 host workers, batch 8,192, linger 30 ms). Every job records throughput, wall time, memory and archive bytes. |
| AD8 | §6.2 | adaptation | One official job at a time in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0). |

**DP1 and DP2 are the only departures.** No activity, trade-count, annual-return, concentration or evidence-sufficiency
veto. Emergency protection is **OFF** in every arm (no emergency policy, domain or mask is reachable; emergency interaction
is covered by the acceptance, not by this matched research arm).

## 1. Question, objective and outcomes

**Question.** Beyond the cap-only matched arm, does an optional per-book post-cap reentry cooldown (after a FUNDED
unconditional-maximum-hold exit of a book, refuse that book's funding for N exchange sessions, the exit session counting
as the first) improve the 56 COPX-free pools' pooled net, risk, capital productivity and chronology — or does it leave
capital idle, prevent profitable reentries, or merely shift reentry (and losses) to another book?

**Objective.** A matched, fixed-phenotype comparison: for every starting configuration, A (no cap, no cooldown), B (the
cap only: common or single-book, 5 / 15 / 30 / 60 days) and C (each B with the cooldown 1 / 2 / 3 / 5 / 10 sessions on its
capped book(s)); every C is compared with its exact B. Nothing is optimized and nothing is selected for deployment; higher
turnover is never equated with higher productivity; long profitable holds are acceptable when their contribution justifies
the capital they occupy. Outcomes are reported without preference for cooled, capped or uncapped variants.

**Outcomes (machine-readable for every row × arm; §7):** centre net and Δ vs A and vs B; the three risk metrics and the
$35k flag; robust and confirmation statistics with Q1–Q6 for instrumented arms; cap exits, cooldown arming and refusals;
redeployment (same / other book, within 1 / 5 / 10 sessions), next funded book, idle sessions; matched-lot attribution C vs
B (avoided losing reentries, forgone winning trades, redeployments, residual); occupancy, principal-days, interest, costs;
annual realized and marked P&L; adverse excursions; chronology chains per fixed policy (legacy, flat start, stronger
criterion).

## 2. Prior engineering and provenance

- **The cooldown (brief §3.1, frozen contract):** `src/d1-cap-cooldown/` (`config.ts`, `evaluate.ts`, `domain.ts`), the
  allocator rule in `runPoolN` (`src/d1-pools/pool.ts`) and the shared CUDA `poolCore` (`gb_pool.cuh`; protocol v8, feature
  bit 43 `F_D1_CAP_COOLDOWN`, refusal code 5), the pool candidate field `cooldown` (`src/d1-pools/config.ts`), the
  conditional per-book cooldown genes (`src/d1-pools/genome.ts`, for SD03/A05). Semantics (contract §2): a funded exit fill
  of book b with reason `'unconditional maximum hold'` on session S arms `blockedUntil[b] = S + N`; a later decision of b
  with decision session < S + N is refused with reason `'post-cap cooldown'` (after blackout, before slot occupied), never
  queued; the virtual books are unchanged; virtual-only cap exits and every other exit reason never arm it; a cooldown
  requires the book's cap. OFF serializes nothing: every A and B identity, key and record is byte-identical to A03's and
  A04's.
- **Acceptance:** GPU Phase 14 (`research/gpu-phase14/`): ACCEPTED 2026-12-08T02:39:11Z in one campaign attempt (no
  amendment after the freeze `e8908830…`), 92 gates PASS, 87 evidence files; record sha256 `76ff80fd…` (supersedes Phase 13's
  `50f66897…`); among them CDA (110,995 cooled pool evaluations, 0 mismatches, 0 window violations on the GPU's own funding
  logs), CDB (16 planted classes CPU = GPU; CPU census 0 violations), CDM and Q5 (cooled mini-optimizations and their
  qualification parity), MO (the 18 COPX-free A01 candidates, both rows of the 56 COPX-free A03 pools and all 4,832 A04 S1
  arms of those pools reproduce their sealed hashes on gb14); every data-reading step inside the training-only sandbox
  (nothing after 2024-12-31 readable; COPX not bound). Integrated into
  `main` before this protocol was frozen: the `--no-ff` merge `9b97ae1b` (parents `808c4690` and the feature head `5d8fd7c0`),
  verified on that commit and pushed as a fast-forward, then the evidence commit `1081c4d4` (`main` head); merged into this
  branch as `d607926e` (clean; no file of this study changed; sealed modes restored and checked), the record VERIFIED here
  with `--rebuild --device`
  (`assignment04d/evidence/integration/`). Report: `docs/integrations/2026-12-07-d1-cap-cooldown/REPORT.md`.
- **A03 / A04 / A04C (sealed, read only):** A03's 112 pools and selection; A04's 208 starting rows, S1 records (detail
  hashes, instrumented evidence) and S2-CH fold records; A04C's plain-D1 bank (`holderOf(cut, sym, 'DA-robust-profit')`)
  and its findings (0/56 legacy-supported COPX-free S0 chains; no causal selector fixed 2020 and 2022 together).

## 3. The arms (frozen before any outcome; brief §4.1)

- **Grids:** caps N ∈ {5, 15, 30, 60} calendar days (a bounded subset of A04's grid, as the brief fixes it); cooldowns
  M ∈ {1, 2, 3, 5, 10} exchange sessions (`A04D_COOLDOWN_GRID`).
- **Arms of a starting row with k books:** `OFF` (class A: no cap, no cooldown: the matched baseline), class B:
  `common:N` (every book N; 4 arms) and `single:<book>:N` (only that book N, the others OFF; 4k arms), class C:
  `<B>+cd:M` (the B arm's cap and the cooldown M on exactly its capped book(s): common caps → every book cooled; single caps
  → only that book; 5 per B arm). Per row 1 + 6 × (4 + 4k) arms. No other cap or cooldown vector (no mixed Cartesian
  search: A05). No emergency policy. Every legacy D1 value, control, tie order, option and economics is the starting
  configuration's (options `{}`: 5 bps per side, 11 % simple interest, fractional shares, harmonized arming from
  2016-01-04); only the cap and the cooldown vary.
- **Identities:** each arm's canonical candidate `withPolicy(candidate, cap, cooldown)` and its `dp1-…` identity; the cap
  and cooldown labels; the job's pool domain (every book's cap searchable over OFF and the cap grid, its cooldown over OFF
  and the cooldown grid, conditional on the cap) and its hash; backend in every record header. Every B arm IS the A04 arm
  of the same label (identity verified in the tests and against A04's sealed records, §6.4).

## 4. Starting population and manifest (`results/arm-manifest.json`, sha256 in the freeze)

- **112 provenance-labelled starting rows:** each of the 56 COPX-free pools' primary-only configuration (role `primary`)
  and its A03-selected qualified configuration (role `selected`; all 56 COPX-free pools hold one: no no-pass pool), from
  A04's frozen starting-row manifest (verified against the sealed A03 selection). 112 unique configurations (no canonical
  duplicate; nothing deduplicated). No COPX row; no synthetic A03 winner. Labels kept per row (category, size, A03
  qualification, robust, centre net, references) — labels, never filters.
- **Counts:** pools 15 / 20 / 15 / 6 (2 / 3 / 4 / 5 books); Σ(1 + 6(4 + 4k)) over the 112 rows = **11,440** arms (112 A,
  1,888 B, 9,440 C), every identity unique (`results/arm-manifest.json`).

## 5. Doors and data access

- Doors: A01's verified physical byte prefixes **D24** (through 2024-12-31; S1 and the C23 slices), **D21 / D23** (the C19
  and C21 slices and the C21 / C23 training gates) and **D19** (the C19 training gates), opened by
  `src/multi-security-d1-pool-a04d/doors.ts` (A03's construction exactly; size, sha256 and last row of each door file
  verified BEFORE parsing; ≤ 5 books, no COPX, eligible symbols only, admitted before any byte is read; logged in
  `results/doors.jsonl`). No FULL, validation or post-validation door exists in A04D; nothing after 2024-12-31 is read,
  parsed, plotted or reported.
- The canonical files `data/<SYM>/data.csv` are **not read** by any A04D code path. The all-studies preflight is **not
  run**; only the A04D study preflight (pins = the D24 door files: integrity hashing to the file's end, no row after the
  pin).
- GPU datasets: A03's write-once exports of D21 / D23 / D24 (`assignment03/cache/datasets/`) are reused **read-only** (a
  job whose export is missing is refused); the D19 pool doors of the 56 pools are exported once into A04D's own write-once
  cache (`assignment04d/cache/datasets/`, git-ignored; bytes recorded in the storage ledger).
- The repository test suite and the acceptance ran in the Phase 14 training-only sandbox (no data after 2024-12-31 is
  readable there; COPX not bound); A04D's own targeted tests read no market data. Every unexpected access or attempted
  access is recorded (`results/data-access-disclosures.jsonl`); a substantive violation stops the study.

## 6. The instrument, the subset and qualification

### 6.1 Instrument (A03 §6 unchanged, the policy fixed within the arm)

- Families `('select', 1|2)` and `('confirm', 1|2|3)`, n = 128 rows each, seeds `deriveSeed('multi-security-d1-pool',
  'a03', 'nbhd', role, rep)` — **A03's rows: the matched random rows of every arm and of A03 and A04 themselves** (units
  digest in the freeze). Per book A01's arm-D move of the legacy D1 and control genes; the cap and the cooldown are never
  perturbed. Draw normalization by canonical identity (as A03).
- Items per instrumented arm: 642 for every row (centre with the risk envelope, the 10 bps stress, the remaining draws).
  Statistics, Q1–Q6, the $35,000 secondary verdict and policy tails exactly as A03 (`evidenceOf`): **robust = ½ P50 + ½
  P10 of the pooled selection draws (cents)** (A03 `evidence.ts`, verified in the freeze record's code digest);
  confirmation decides Q3/Q4 only; selection and confirmation are reported apart; **nothing ranks or chooses on
  confirmation.**

### 6.2 The predeclared stratified subset (deterministic, by construction, before any outcome)

Per row, by the pool's index i in its size stratum (A03's canonical order):

- **primary rows:** `OFF`; `common:Nc` with Nc = grid[i mod 4] and its five cooldown arms; `single:<b>:Ns` with b = the
  row's book (i mod k) and Ns = grid[(i + 1) mod 4], and its five cooldown arms (13 arms);
- **selected rows:** `OFF`; `common:Nc'` with Nc' = grid[(i + 2) mod 4] and its five cooldown arms (7 arms).

Every size stratum instruments every cap value as a common cap, both row types, common and single caps and every cooldown
duration, each C with its exact B: 56 × 13 + 56 × 7 = **1,120 instrumented arms** (642 items each). Every pool size and
composition category is spanned; the subset is the control set (every pool, not only improving or worsening rows).

### 6.3 The selection-only extension S1-SEL (frozen rule; a selection effect, labelled)

After every S1 record is sealed: per pool size (2–5), among the primary rows' cooldown arms **not** in §6.2, the arm with
the **largest** and the one with the **smallest** nominal Δnet versus its exact B arm (ties: the lower identity) — ≤ 8
arms — are instrumented together with their B arm when §6.2 did not instrument it (≤ 16 arms). The selection
(`results/S1-SEL/selection.json`) is sealed and committed before its job opens. Its evidence is reported apart, labelled
**selected by a nominal outcome**; it never enters the §6.2 distributions.

### 6.4 Identity checks (fail closed; nothing is sealed on failure)

- Every record carries its arm's identity; the instrument's centre equals the arm's detail centre (net, signature, DD,
  lots, envelope).
- **A = A03:** every row's OFF evidence equals A03's sealed evidence of that configuration field by field (A04's
  `offIdentity`, store encoding).
- **B = A04:** every A and B arm's detail-record hash (`detailHashOf`: the canonical hash of the official detail record
  without its envelope) equals A04's sealed S1 `figures.detailHash` of the same row and arm; every instrumented B arm that
  A04 instrumented equals A04's sealed evidence field by field (the centre aside).
- **Fold anchors:** every fold job's fold-primary legacy A slice equals A03's sealed S5-CH record and every common B slice
  equals A04's sealed S2-CH arm (slice row incl. every close and lot, whole run, slice lots).

## 7. Per-arm figures and attribution (`src/multi-security-d1-pool-a04d/metrics.ts`; frozen definitions)

From the arm's official detail record (no other source): **A04's figures unchanged** (A04 PROTOCOL §7: centre net and
components, the three risk metrics + marked envelope, centre risk-qualified, realized-equity DD, annual marked and
realized, per-book funded lots, booked P&L, principal-days, decisions, granted, refused, wins, losses, open, virtual
trades and net, funded cap exits, RC 2 counters; hold durations; exit reasons; cap exits with redeployment and repeated
capped episodes; MAE; lots digest; detail hash) **plus the cooldown figures:** per cooled book its sessions and refusals;
the windows (every funded cap exit of a cooled book: the exit session S, the next funded lot of any book — its book, gap in
sessions after S: same session, ≤ 1, ≤ 5, ≤ 10, later, none — and net; the next funded lot of the same book — its gap
(≥ N by the rule; any violation is a stop condition) and net; the idle sessions to the next funded entry).
**Matched C vs B** (same row, same job): A04's matched comparison with B as baseline (identical / changed matched lots,
B-only and C-only lots and nets, capped matched changes, residual Δnet not explained, Δ principal-days, granted, refused,
interest, costs, lots, occupancy) plus, split by cooled books and other books: **B-only lots** (displaced or blocked;
losing = "avoided losing", winning = "forgone winning", with sums) and **C-only lots** (redeployments), Δ of the three
risk metrics and the B-only / C-only lot lists (book, entry, exit, reason, net) for the 2020 and 2022 episode analyses.
B arms vs A: A04's matched comparison. Matched-lot sums are never presented as causal portfolio profit, and standalone
rejected-trade profits are never summed as an opportunity cost; the complete pooled replays are compared. Events
(refusals), decisions (book decisions), independent episodes (cap-exit windows) and repeated observations across arms and
pools are counted apart; pools share books, lots and one market path (no independence is assumed).

**Non-official CPU diagnostic** (CPU reference, purpose `diagnostic`, report-only; ≤ **5,000** replays; every replay
reconciled bit-exactly to its official detail-record hash — a mismatch is a stop condition; scope predeclared here):
(a) **stronger-criterion slice risks:** for every fold-primary legacy chain and plain-D1 chain whose GPU-observable
components all pass (complete; every training gate passed; chained net > 0; chained marked DD ≤ $40,000), its three outer
slices are replayed (A04C `outer`): slice principal loss (liquidation), reset banked DD (liquidation), continuous banked DD
across the boundaries; in the canonical order (pool, bank, arm) until 3,500 replays; any further chain is labelled
"not established (diagnostic budget)"; (b) **funding logs and traces** of the representative arms of every primary row —
`OFF`, `common:5`, `common:5+cd:1`, `common:5+cd:3`, `common:5+cd:10`, `common:30`, `common:30+cd:3` (392 replays) — and
of the S1-SEL arms with their B arms (≤ 24): grants and refusals by occupant, the refused same-book decisions inside each
window with the virtual outcome of the refused trade (descriptive, never a summed opportunity cost), and per-trade exports
of representative profitable and unprofitable cooled trades; (c) the remaining replays are a reserve for reconciliation
retries. The A arm's slice risks are A04C's sealed B0-S0 replays (S0), reused.

## 8. Stages, jobs, pilot and budget (`results/job-map.json`, sealed in the freeze)

| Stage | Jobs | Content | Planned (upper bound) |
|---|---|---|---|
| S1 | 56 | one job per pool on D24: both starting rows, every arm's centre (detail + risk; 11,440), the instrument on the §6.2 subset (1,120 × 642) | 730,480 |
| P0-DET | 3 | the GDX+VGT S1 job rerun under new names: graceful stop (stopAfterFresh 2,048), unit SIGKILL, GPU-server SIGKILL (gb14), each then resumed; batch 256 | 38,958 |
| F19 | 56 | C19's training gates on D19: every fold-primary arm and plain-D1 common arm | 7,120 |
| F21 | 56 | C21's training gates on D21; the C19 slice on D21 (fold primaries: every arm legacy + the A and common arms flat start; plain-D1: A and common arms legacy) | 296,800 |
| F23 | 56 | C23's training gates on D23; the C21 slice on D23 (as F21) | 296,800 |
| F24 | 56 | the C23 slice on D24 (as F21) | 153,360 |
| S1-SEL | ≤ 8 | the §6.3 extension (reserved: 16 × 642 + 8 gates + 8 × 145 centres) | 11,664 |
| gate | 283 | 28 parity subjects + 1 smoke per evaluating job | 8,207 |
| resume reserve | — | the gate of 3 pilot resumes + 1 per 20 jobs | 551 |
| **Total** | | | **1,543,940** ≤ ceiling **2,000,000** (headroom 456,060) |

Upper bounds: each instrumented arm 642 items; a training gate 1 item per arm; a slice 2 + ⌈slice sessions / 16⌉ items
per arm and convention (the close series in 16-boundary chunks; no slice neighbourhood). A job refuses to start when the
ledger's used + its planned would exceed the ceiling. Requested, fresh, archive hits, parity subjects, smoke, wall time,
evaluation time and peak RSS are recorded per job (`results/ledger.jsonl`). An interrupted job resumes under the same
identity (its archive read back); a sealed job is never rerun. Every count is the ceiling's (no reset); retries count.
The engineering acceptance (GPU Phase 14) is metered separately (`research/gpu-phase14/`).

**Pilot (P0; brief §4.1):** the S1 and fold jobs (F19, F21, F23, F24) of GDX+VGT (2 books), DE+DIS+ITB (3),
DE+DIS+ITB+VGT (4) and DE+DIS+GDX+ITB+VGT (5) — these ARE those stages' official records —, then P0-DET. Every distinct
stage and every identity check (A = A03, B = A04 S1, fold anchors A03 S5-CH / A04 S2-CH, training gates, flat start,
plain-D1) runs in the pilot; there is no role-matched stage (A04's S2-RM set is entirely COPX). **Pilot check**
(`results/P0/pilot-check.json`, sealed; all must hold): pilot records sealed; centre anchors and evidence anchors on every
row; fold jobs sealed with their anchors; training gates present; cooldown detail present (≥ 1 C arm with refusals) and
the rule holds on every C arm's lots (no same-book funded entry inside a window); determinism records sealed and identical
to the GDX+VGT S1 record's rows; each interruption visible in the job's event log; the acceptance record unchanged since
the freeze; budget within the ceiling. The pilot may refine storage estimates only (never rules, seeds or subjects). No
later stage starts without a passing, committed pilot check.

## 9. Chronology (governance and diagnostic comparison; brief §4.2)

- **Banks:** (i) A01's then-selected **fold primaries** of every member (A03 S5-CH's members; A04C's S0 legacy baseline is
  this bank's A arm), (ii) the protected **plain-D1** reference (each member's A01 D-A primary: A04C `holderOf(cut, sym,
  'DA-robust-profit')`; a pool with a missing holder at a cutoff has no plain-D1 configuration there: recorded, never
  substituted). No D24 phenotype is substituted for an earlier cutoff.
- **Policies:** fold primaries: every A, B and C arm of §3 (the S1 matrix: the same fixed policy at every cutoff, never
  chosen on a slice); plain-D1: A and the common B and C arms.
- **Slices:** A03's continuous-state convention (**legacy**: a run from 2016-01-04 on the outer door, slice net = marked
  net at the slice end − marked net at the cutoff close, slice DD = the minute drawdown reset at the cutoff close); and the
  **flat start** (funding from the slice's first session: the canonical `fundFrom` option; no lot is carried in; the books'
  virtual state still runs from 2016-01-04) for the fold primaries' A and common arms, side by side. C19 → 2020–21 (D21),
  C21 → 2022–23 (D23), C23 → 2024 (D24).
- **Chains:** A03's `chainOf` (5 bps of $100,000 per open lot closed or adopted at a switch; the strict drawdown over every
  exactly observed mark). **Legacy support (unchanged):** chained net > 0 and chained marked DD ≤ $40,000; $35,000 flag.
- **Stronger criterion (A04C, carried forward; report-only):** complete chain; every fold's configuration passed the pooled
  training gate G_T on its own training door (training net > 0, marked DD ≤ $40,000, principal loss (liq.) ≤ $25,000,
  banked DD (liq.) ≤ $25,000, every member book funded; nominal); chained net > 0; chained marked DD ≤ $40,000; every
  slice principal loss (liq.) and reset banked DD (liq.) ≤ $25,000 (from the CPU diagnostic §7(a)); a missing gate or slice
  risk = **not established**, never passed. Continuous banked DD across boundaries reported where replayed.
- **Multiplicity and interpretation:** 1 + 6(4 + 4k) fixed fold-primary policies per pool (21,360 fold-primary and plain-D1
  policy × cutoff configurations in all: `results/arm-manifest.json` `fold`) × 56 pools × 2 banks; pools share books, lots and one market
  path; counts of supported chains per policy are reported with denominators, never a selection or a significance claim.
  Fixed-policy chronology is not a causally selected procedure; no retrospectively chosen policy is presented as selectable
  in advance. Repeated development folds and the C24 full-development outcomes are descriptive, never validation
  (validation stays sealed; A10). Crash stress (2020–21) and the long-hold regime (2022–23) are reported descriptively.

## 10. Storage and recoverability (docs/research/STORAGE_POLICY.md)

- 100 GiB hard reserve, 120 GiB warning on `/`; measured before the pilot (`storage/`), re-planned from the pilot's
  archive bytes per evaluation, monitored between batches (`tools/storage/storage_preflight.py monitor`); each job refuses
  to start when its conservative peak (planned × 6,000 B × 1.5 + 0.5 GiB) would cross the reserve (exit 5) or the warning
  (exit 4).
- A03's exports reused read-only (retained); A04D writes only the D19 pool exports of the 56 pools. Compress at close
  after each batch (`tools/multi-security-d1-pool/a04d/jobzstd_a04d.py`: A04's procedure — sealed record and
  `complete.json` first, no open handle, empty sidecars, quick_check, the project Store reader's digest, streaming sha256,
  `zstd -t`, streamed-decompression equality, atomic no-overwrite publication, one full restore test per batch; ledger
  `storage/JOB_ACTIONS.jsonl`). Originals are removed only after verification. Earlier unique evidence, unrelated archives,
  canonical data and other branches are never touched.
- Recovery: `RESEARCH_RECOVERY.md` (top screen), the ledger, door log, seals, job event logs; `RUN_COMMANDS.md`.

## 11. Outputs and reporting (brief §4.2, §5, §7)

Sealed: `results/protocol-freeze.json`, every job record `results/<stage>/<job>.json`, `results/P0/pilot-check.json`,
`results/S1-SEL/selection.json`, `results/chronology/chronology.json` (`results/seals.jsonl`); the ledger; the door log;
attestations. Report tables (machine-readable and Markdown): every row × arm (§7); paired C vs B and B vs A; instrumented
evidence (§6.2 and §6.3 apart); cross-pool distributions (Δ net, Δ robust, Δ risk vs B; improved / degraded / unchanged
counts; best / median / worst; response per cooldown duration and per cap; common vs single-book; by book, size,
category, primary vs selected); cooldown windows, refusals, idle capital, redeployment within 1 / 5 / 10 sessions;
avoided-losing vs forgone-winning attribution; 2020 and 2022 episodes; chronology per policy (legacy, flat, stronger);
the CPU diagnostic exports (§7). `SUMMARY.md`, `REPORT.md`, `VERIFY.md`, `RUN_COMMANDS.md`, `NEXT.md`, the owner decision
table and the active study `ROADMAP.md` update (brief §6; never a frozen NEXT); the handoff ZIP
`multi-security-d1-pool-assignment04d-handoff.zip` (SHA-256 manifest, EXCLUSIONS). Every result is formal historical
research on repeatedly inspected development data (standard §1.16): nominal (centre), robust (instrument), chronological
(chains) and the unopened retrospective validation are kept apart; uninstrumented arms are never called robust.

## 12. Stop conditions (fail closed; preserve evidence; report)

Any parity, identity (A ≠ A03, B ≠ A04, fold anchor, instrument centre ≠ detail centre, CPU diagnostic ≠ official hash),
acceptance or required-gate failure; a cooldown rule violation on any lot; unsafe or unmeasured storage; any unauthorized
data access or COPX opening; a seal mismatch; a pool > 5 books or an invalid domain; a budget breach (2,000,000 official,
5,000 CPU diagnostic); an unresolved protocol conflict; unverified main integration. Stop after the A04D handoff: no A04E,
SD01–SD05, A05 or later work; no deployment, broker access or production configuration change.

## 13. No-go rules and amendments

No grid, arm, rule, threshold, seed, budget, subset or scope change after a result exists except by an `AMENDMENTS.md`
entry stating the results in existence; criteria are never loosened. A code change to the closure after the freeze needs a
sealed code amendment (`results/amendments/`) before any official stage continues.
