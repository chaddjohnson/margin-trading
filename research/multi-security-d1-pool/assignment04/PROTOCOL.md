# Protocol MSD1-A04 1.0.0 — the unconditional maximum hold: matched fixed-phenotype pilot over all 112 pools

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 (sealed and committed before the first
official A04 evaluation). Afterwards it is never edited; changes go to `AMENDMENTS.md` (append-only) and, for code, to a
sealed code amendment under `results/amendments/`. Research only: nothing here adopts a candidate, changes an official or
production configuration, deploys, sends an order or touches a broker. Reports are written analysis, Markdown tables and
machine-readable results only (standard §7.7; no visuals).

- **Study / sub-study:** `research/multi-security-d1-pool/assignment04/` (scope `continuation` of MSD1). Official code
  `src/multi-security-d1-pool-a04/` started through `src/gpu-backend/officialRunner.ts` (`RUN_COMMANDS.md`); non-official
  tools `tools/multi-security-d1-pool/a04/`; the stage chain `research/multi-security-d1-pool/chains/a04.sh`.
- **Brief:** `brief/BRIEF.md` (the owner's "Claude assignment MSD1-A04", 124 lines + a final line without newline, 31,456
  bytes, sha256 `880864827ef2b0eb7866e1b0adef83669b5b83e176d07c191d6d7e3991cdfac7`, read in full to "Stop conditions").
  It authorizes A04 only (not A04B, A04C, A05 or later).
- **Branch:** `research/multi-security-d1-pool`; the cap's generic engineering was integrated into `main` first
  (§2; `docs/integrations/2026-12-06-d1-hold-cap/`), then `main` was merged into this branch.
- **Unchanged and authoritative:** A01's protocol, freeze and `frozen_candidates.json` (`1ada4ff8…`); A02's records; A03's
  protocol, freeze, sealed job records, selection (`results/selection/selection.json`), chronology and shortlist. Nothing
  of A01–A03 is edited, re-hashed, re-sealed or rerun; A04 only READS A03's sealed records (identity checks) and A03's
  write-once pool-dataset exports.

## 0. Standard adoption, adaptations and departures

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` **5.0.0**, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` (current; the version A01–A03 pinned; no migration), read in full 2026-12-06 (868 lines, completed 2026-12-06T02:12:06Z, clock) |
| Adoption manifest | `STANDARD_ADOPTION.json` (this directory), scope `continuation`; `research-preflight --study research/multi-security-d1-pool/assignment04` only (never the all-studies preflight, which re-verifies A01/A03 canonical pins: §5); every official job calls `requireStandardAdoption` (jobs.ts) |
| Research date range | **R1** development 2016-01-04 → 2024-12-31; this study's validation window 2025-01-01 → **2026-10-23** (A01 AD7): **sealed**, never opened, parsed or plotted in A04 |
| Data pins (§1.3) | the seven **D24 door files** (`research/multi-security-d1-pool/cache/doors/<SYM>-D24.csv`, A01's verified physical byte prefixes through 2024-12-31; bytes and sha256 = `data/DOOR_PINS.json`): the only market data A04 reads (DP2) |
| Evaluation backend (§9) | the **GPU Phase 13** record (`research/gpu-phase13/`, `config/gpu-backend/acceptance.json` sha256 `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361` = the out-of-band pin `acceptance-gpu-phase13-50f66897.json`; binary `research/gpu-phase13/build/gb13` `376a4dc5…`; RTX 5090 `GPU-ae5f222c…`; ACCEPTED 2026-12-06T14:28:19Z, 80 gates; identity also in `results/protocol-freeze.json` `inputs.acceptance` and the adoption's `evaluationBackend`), the only record whose `poolCapability.holdCap` declares the unconditional maximum hold for D1-only pools of 1–5 books; `openOfficialGpuSession` → `GpuPool` → `EvalLab`, `openJob`, `node --no-maglev`, attestations, `d1PoolDomain(pd, { risk: true })` with `poolDomain: pd` (cap-reaching). **No CPU fallback.** |
| Reference method | none (no search) |

| ID | Standard § | Kind | What and why |
|---|---|---|---|
| **DP1** | §2.1 [M] | **departure** | A01's risk budget `re-40-25-25@1.0.0` (liquidation basis: marked DD ≤ $40,000, trade principal loss ≤ $25,000, banked-capital DD ≤ $25,000); $35,000 marked DD secondary only. **User agreement:** A03 brief §1 (A04 brief §1: "Keep … risk caps … unchanged"). |
| AD1 | §0.3, §1.3 | adaptation | Validation end 2026-10-23 (A01 AD7). Not opened. |
| **DP2** | §1.3 [M][S] | **departure** | `dataPins` are the D24 door files, not the canonical files through 2026-10-23: the preflight's `verifyBytePin` parses the timestamp of the row AFTER a pinned prefix (the mechanism of A03's disclosed held-out timestamp accesses, `assignment03/results/data-access-disclosures.jsonl`); a door file ends at its pin (no row after it). The canonical prefixes through 2026-10-23 stay pinned, unchanged and unopened, in A01's `data/DOOR_PINS.json` and A03's adoption. **User agreement:** brief §1 ("Use bounded readers and training-only fixtures even for acceptance, rebuild, tests and vintage checks … prevent recurrence, distinguish byte-prefix integrity hashing from parsing"). |
| AD3 | §4.1 | adaptation | **No search.** A fixed-grid matched experiment over frozen phenotypes: only the per-book cap varies (OFF, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180 days). Distinct candidate proposals = the 9,709 arms (§4). Brief §0, §4. |
| AD4 | §5.3 | adaptation | A03's instrument unchanged (A01 §8 applied jointly; 2 × 128 selection + 3 × 128 confirmation rows; Q1–Q6), with the arm's cap fixed on every draw (robustness conditional on the cap), on the OFF and common arms of every row and on the single-book arms chosen by the frozen two-stage rule (§6.3). Brief §4.3 ("owner-facing design decision in this brief"). |
| AD5 | §1.8 | adaptation | Chronology = A03's topology-level fold-primary chains of every pool under OFF and each fixed common cap (§9), plus the role-matched chains of A03's S5-RM set; governance and diagnostic comparison of fixed policies only (never fitness, rank, qualification or validation; no cap chosen on the slices). Brief §4.3. |
| AD6 | §5.1 [M] gates | adaptation | Engineering gates = the GPU Phase 13 acceptance (full checklist §2 cycle on development doors in a training-only sandbox; `research/gpu-phase13/`), the per-job official gate, and A04's pilot (§8): OFF = A03 sealed evidence, cap exit detail, determinism and interruption/resume identity. |
| AD7 | §6.3 | adaptation | No tuning benchmark: the accepted host path (8 host workers, batch 8,192, linger 30 ms). Every job records throughput, wall time, memory and archive bytes. |
| AD8 | §6.2 | adaptation | One official job at a time in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0). |

**DP1 and DP2 are the only departures.** No activity, trade-count, annual-return, concentration or evidence-sufficiency veto. Emergency
protection is **OFF** in every arm (no emergency policy, domain or mask is reachable).

## 1. Question, objective and outcomes

**Question.** Does an optional per-book unconditional maximum hold (exit at the first open whose age reaches N calendar
days) change the frozen A03 pools' pooled net, robustness, risk, capital occupancy and chronology — and where (which book,
which pools, which durations) does it release capital that other books redeploy?

**Objective.** A matched, fixed-phenotype comparison: for every starting configuration, the OFF baseline against the same
configuration with (a) one common cap N on every book and (b) one book capped at N, the others OFF, for each N on the
grid. Nothing is optimized and no configuration is selected for deployment; A04 results are provisional evidence for A05's
design, never final rankings. Outcomes are reported without preference for capped or uncapped variants.

**Outcomes (machine-readable for every row × arm; §7):** centre net and Δ vs OFF; the three risk metrics; robust and
confirmation statistics with Q1–Q6 for instrumented arms; cap firing (funded and virtual), exit ages, P&L; matched-lot
attribution; redeployment and reentry; occupancy and principal-days; chronology chains per fixed policy.

## 2. Prior engineering and provenance

- **The cap (brief §2.1, frozen contract):** `src/d1-hold-cap/` (CPU reference: `config.ts`, `book.ts`, `evaluate.ts`,
  `domain.ts`), the CUDA `d1Book` (`gb_d1.cuh`, protocol v7, feature bit 42 `F_D1_HOLD_CAP`, reason code 14), the pool
  candidate field `cap` (`src/d1-pools/config.ts`), the searchable per-book cap genes (`src/d1-pools/genome.ts`, for A05).
  Semantics: per book, OFF or N ∈ 1…3650 calendar days; the position's age counts from the virtual entry-fill session; at
  the first session open with age ≥ N the position exits at that session's opening trade (the ordinary close → onExit
  path), unless the open already dictates an exit by precedence — a gapped trailing / protective / emergency stop, a due
  conditional (legacy) maximum hold, or a buffered intraday loss signalled before the open — which keeps its own reason
  and price; the emergency window stays `holdAt(s)`; a cap exit is not necessarily a loss. OFF serializes nothing:
  every OFF identity, key and record is byte-identical to A03's.
- **Acceptance:** GPU Phase 13 (`research/gpu-phase13/`): full checklist §2 cycle on development doors inside a
  training-only sandbox; OFF identity for the 21 A01 candidates and the A03 centres; synthetic cap fixtures; CPU/CUDA
  campaign with caps; mini-optimization with cap genes; stop/kill/resume; sanitizer; reproducible build; performance;
  negative and tamper suites; a new record and out-of-band pin (three tool amendments, A1–A3, none of an engine). Integrated
  into `main` before this protocol was frozen: `--no-ff` merge `293be719` (fast-forward push from `09629c17`; `main` then
  `808c4690`), merged into this branch as `fb6ec410` and `ddb1261a` (no file of this study changed); on this branch
  `verify-acceptance.sh --rebuild --device` VERIFIED and the policy and enforcement tests 16/16
  (`assignment04/evidence/integration/`). Report: `docs/integrations/2026-12-06-d1-hold-cap/REPORT.md`.
- **A03 (sealed, read only):** the 112 pools, the 9,072 configurations' evidence (S3, S4, S3-REF), the selection (96 of
  112 pools hold a qualified configuration; shortlist of 12, all COPX), fold chains (S5-CH, S5-RM; 0/112 supported).

## 3. The cap arms (frozen before any outcome)

- **Grid:** OFF and N ∈ {5, 10, 15, 20, 30, 45, 60, 90, 120, 180} calendar days (`A04_CAP_GRID`).
- **Arms of a starting row with k books:** `OFF` (every book OFF: the matched baseline), `common:N` (every book N; 10
  arms), `single:<book>:N` (only that book N, the others OFF; 10k arms, k ≥ 2). One-book references: OFF and `common:N`.
  No other cap vector (no mixed-cap combinatorics: A05). No emergency policy. Every legacy D1 value, control, tie order,
  option and economics is the starting configuration's (options `{}`: 5 bps per side, 11 % simple interest, fractional
  shares, harmonized arming from 2016-01-04); only the cap varies.
- **Identities:** each arm's canonical candidate `withCap(candidate, cap)` and its `dp1-…` identity; the cap vector label
  (`capLabel`); the job's pool domain (every book's cap searchable over OFF and the grid) and its hash; backend in every
  record header.

## 4. Starting population and manifest (`results/arm-manifest.json`, sha256 in the freeze)

- **208 provenance-labelled starting rows:** each of the 112 pools' primary-only configuration (role `primary`) and each
  of the 96 A03-selected qualified configurations (role `selected`), verified against the sealed A03 selection (key and
  `dp1-` identity). **No primary row equals a selected row** (0 canonical duplicates; 208 unique configurations), so no
  execution is deduplicated. No shortlisting filter of any kind. Labels kept per row: category (neither / VGT only / GDX
  only / both), size, COPX, A03 qualification and failures, selection/confirmation robust, centre net, shortlist, category
  rank, the named references (COPX+DE+GDX+ITB, GDX+VGT) and the A03 NEXT §2 COPX-free references (DE+DIS+ITB, DE+ITB+IYT,
  DE+ITB, DE+DIS+ITB+VGT, DE+DIS+VGT, DE+ITB+IYT+VGT, DE+GDX+ITB, DE+GDX, DE+DIS+GDX+ITB, DE+GDX+ITB+VGT,
  DE+DIS+GDX+ITB+VGT, DE+DIS+GDX+VGT) — labels, never filters.
- **21 one-book references:** the A01 frozen candidates (7 symbols × P, A1, A2) as one-book pools, OFF + 10 common arms
  (predeclared within the budget; comparison only).
- **Counts:** Σ(1 + 10 + 10k) over the 208 rows = **9,478** labelled arms (the brief's bound 12,688 assumes k = 5) +
  231 reference arms = **9,709** unique arm identities (no duplicate).

## 5. Doors and data access

- Doors: A01's verified physical byte prefixes **D24** (through 2024-12-31; every S1 job), **D21 / D23 / D24** (fold
  jobs), opened by `src/multi-security-d1-pool-a04/doors.ts` (A03's construction exactly; size, sha256 and last row of the
  door file verified BEFORE parsing; ≤ 5 books admitted before any byte is read; logged in `results/doors.jsonl`). No FULL,
  validation or post-validation door exists in A04; nothing after 2024-12-31 is read, parsed, plotted or reported.
- The canonical files `data/<SYM>/data.csv` are **not read** by any A04 code path. The all-studies preflight (which
  verifies A01/A03 canonical pins and parses the row after each prefix) is **not run** in A04; only the A04 study preflight
  (pins = the D24 door files: integrity hashing to the file's end, no row after the pin).
- The GPU datasets are A03's write-once exports of the same pinned doors (`assignment03/cache/datasets/`, 343 doors),
  **read-only**: a job whose export is missing is refused (`assertExported`); A04 writes no dataset.
- The repository test suite is not part of A04's research stages (tests reading held-out data are isolated in the Phase 13
  sandbox and classified there; no full-suite pass is claimed).
- A03's disclosure (two held-out timestamp accesses during A03's S0 vintage verification) is preserved unchanged; A04
  prevents its mechanism by DP2 and the no-all-studies-preflight rule.

## 6. The instrument, the two-stage rule and qualification

### 6.1 Instrument (A03 §6 unchanged, the cap fixed within the arm)

- Families `('select', 1|2)` and `('confirm', 1|2|3)`, n = 128 rows each, seeds `deriveSeed('multi-security-d1-pool',
  'a03', 'nbhd', role, rep)` — **A03's rows: the matched random rows of every arm and of A03 itself** (units digest in
  the freeze). Per book A01's arm-D move of the legacy D1 and control genes; the cap is never perturbed (duration
  sensitivity is measured only through the grid). Draw normalization by canonical identity (equal to the centre or to an
  earlier row: dropped, counted).
- Items per instrumented arm (≤ 642): centre (options `{}`, risk envelope), the 10 bps per side stress, every remaining
  draw with the arm's cap. Statistics, Q1–Q6, the $35,000 secondary verdict and policy tails exactly as A03
  (`evidenceOf`): robust = ½ P50 + ½ P10 of the pooled selection draws (cents); confirmation decides Q3/Q4 only; selection
  and confirmation are reported apart; nothing ranks on confirmation.

### 6.2 Instrumented arms

Every row's OFF arm and ten common arms (11 per row; 2,288 for the 208 rows; 231 for the references), and per row and
capped book the single-book arm chosen by §6.3 (≤ k per row). Upper bound 3,007 + 231 instrumented arms.

### 6.3 The frozen two-stage rule (single-book arms; brief §4.3)

Stage 1: every arm's centre is evaluated (detail + risk). Stage 2, per starting row and capped book: among that book's ten
`single:<book>:N` arms, the **centre-risk-qualified** ones (no evaluation error and Q2 at the centre: marked DD ≤
$40,000, principal loss (liquidation) ≤ $25,000, banked-capital DD (liquidation) ≤ $25,000) are ranked by **centre net**
(descending), then **lower centre marked DD**, then **shorter duration**, then the canonical identity; the first is
instrumented. **None qualified: the shortfall is recorded; no backfill.** No other post-result choice of robustness
subjects exists. All single-book centre results are kept (descriptive, explicitly unqualified unless instrumented).

### 6.4 Identity checks (fail closed; nothing is sealed on failure)

- Every record carries its arm's identity; the instrument's centre equals the arm's detail centre (net, signature, DD,
  lots, envelope).
- **OFF = A03:** every row's OFF evidence equals A03's sealed evidence of that configuration field by field (store
  encoding byte-identical: centre, envelope, participation, 10 bps, selection/confirmation statistics and tails, draw
  counts, envelope p90s, unrounded p10, Q1–Q6, severity, reasons, the $35,000 verdict, policy tails).
- **Fold OFF = A03:** every fold job's OFF arm equals A03's sealed S5-CH / S5-RM record (slice row incl. every close and
  lot, whole run, slice lots, neighbourhood).

## 7. Per-arm figures and attribution (`src/multi-security-d1-pool-a04/metrics.ts`; frozen definitions)

From the arm's official detail record (no other source): centre net (realized + open mark; canonical basis), realized,
unrealized, Δ vs the row's OFF, interest, costs, wins/losses, loss sum, worst loss, largest win, the three risk metrics
(+ marked-basis envelope), centre risk-qualified, realized-equity DD (report-only: cumulative realized lot net by exit
date), annual marked (`years`) and annual realized (Σ closed lots by exit year), funded lots and signature, per book:
cap days, funded lots, booked P&L, principal-days, decisions, granted, refused, wins, losses, open, virtual trades and net,
funded cap exits, RC 2 counters; hold durations of closed lots (n, mean, median, p90, max, > 30 / 60 / 90 days) and open
(censored) lots apart; exit reasons; **cap exits** (count by book, realized age, age − N, net, wins/losses, repeated capped
episodes, redeployment: the next funded lot after each cap exit — same book or another, sessions after the exit: same
session, ≤ 1, ≤ 5, ≤ 10, later, none); MAE summary; the lot-rows digest and the bit-exact detail-record hash.
**Matched lots vs OFF** (same job): lots keyed by (book, entry session, raw entry price) = the same virtual trade funded in
both; identical / changed; OFF-only ("lost") and arm-only ("new") lots and nets; capped matched lots that lost P&L
(truncated winners, foregone) or gained; residual Δnet not explained (reported, never forced); Δ principal-days, granted,
refused, interest, costs, lots, occupancy. Matched-lot sums are never presented as causal portfolio profit; the complete
pooled replays are what is compared.

**Non-official diagnostic (CPU reference, purpose `diagnostic`, report-only; `tools/multi-security-d1-pool/a04/`):** every
centre arm replayed on the CPU reference and **reconciled bit-exactly** to its official detail-record hash (a mismatch is a
stop condition); from the replay: entry grants and refusals by occupant (funding records), virtual cap exits per book
(standalone trades: count, age, net; virtual trades truncated vs OFF), the next same-book virtual decision after a funded
cap exit and whether it was funded, per-trade exports (entry, exit, reason, hold, MAE, net, fills) and annual records for
the predeclared subset: every row of the named references, the A03 shortlist and the COPX-free references, each with OFF,
the instrumented capped arm with the highest selection robust among the Q1–Q6-qualified (if any) and the capped arm with
the highest centre net; and per category the instrumented capped arm with the largest and the smallest Δ selection robust
vs its OFF (representative winners and losers). COPX liquidity diagnostics for changed funded COPX entries use only the
pinned D24 training minutes (fill-minute dollar volume vs the $100k entry; A03's caveat preserved; no capacity claim).

## 8. Stages, jobs, pilot and budget (`results/job-map.json`, sealed in the freeze)

| Stage | Jobs | Content | Planned (upper bound) |
|---|---|---|---|
| S1 | 112 | one job per pool on D24: both starting rows, every arm's centre, the instrument (§6) | 1,939,972 |
| P0-DET | 3 | the GDX+VGT S1 job rerun under new names: graceful stop (stopAfterFresh 2,048), unit SIGKILL, GPU-server SIGKILL (gb13), each then resumed; batch 256 | 50,262 |
| S1-REF | 7 | one job per symbol: its three one-book references × 11 arms (all instrumented) | 148,533 |
| S2-CH | 336 | one job per pool and cutoff (C19 → D21, C21 → D23, C23 → D24): A01's then-selected fold primaries, OFF + 10 common arms, A03's fold structure each | 1,052,128 |
| S2-RM | 36 | A03's S5-RM set (shortlisted selections holding an alternate; role-matched fold roles; unavailable roles recorded, never substituted) × OFF + 10 common | 112,728 |
| gate | 494 | 28 parity subjects + 1 smoke per evaluating job | 14,326 |
| resume reserve | — | the gate of 3 pilot resumes + 1 per 20 jobs | 841 |
| **Total** | | | **3,318,790** ≤ ceiling **4,000,000** |

Upper bounds: each instrumented arm ≤ 642 items (exact item counts are 642 for every row), single-book arms at k per row
(the rule may instrument fewer), fold arms 2 + unique selection draws + close chunks. A job refuses to start when the
ledger's used + its planned would exceed the ceiling. Requested, fresh, archive hits, parity subjects, smoke, wall time,
evaluation time and peak RSS are recorded per job (`results/ledger.jsonl`). An interrupted job resumes under the same
identity (its archive read back); a sealed job is never rerun.

**Pilot (P0; brief §4.4):** the S1 jobs of GDX+VGT (2 books, COPX-free), COPX+DE+GDX (3, COPX), COPX+DE+GDX+ITB (4, COPX;
the strongest A03 configuration) and DE+DIS+GDX+ITB+VGT (5, COPX-free), the S2-CH jobs of GDX+VGT (C19, C21, C23) — these
ARE those stages' official records —, then P0-DET. **Pilot check** (`results/P0/pilot-check.json`, sealed; all must hold):
pilot records sealed; OFF = A03 for every pilot row and fold; cap exit detail present (≥ 1 arm with funded cap exits) and
consistent (each book's record counter = its cap-exit lot rows, every arm); determinism records sealed and identical to the
GDX+VGT S1 record's rows; each interruption visible in the job's event log (stop: a stopped release then a resume;
unitkill: no release before the resume; serverkill: a failed release before the resume); the acceptance record unchanged
since the freeze; budget within the ceiling. The pilot may refine storage estimates only (never rules, seeds or subjects).
No later stage starts without a passing, committed pilot check.

## 9. Chronology (governance and diagnostic comparison; brief §4.3)

- **S2-CH:** for each of the 112 pools and each cutoff, A01's then-selected **fold primaries** (A03 S5-CH's members), arms
  OFF and `common:N` (the same N at every cutoff; never chosen on a slice). A03's continuous-state convention: a run from
  2016-01-04 on the fold door, slice net = marked net at the slice end − marked net at the cutoff close, slice DD = the
  minute drawdown reset at the cutoff close, the selection draws over the slice (report-only neighbourhood). Chains:
  A03's `chainOf` (5 bps of $100,000 per open lot closed or adopted at a switch; the strict drawdown over every exactly
  observed mark). **Support rule (unchanged):** chained net > 0 and chained marked DD ≤ $40,000. Principal-loss and
  banked-capital risk are reported per slice with their limitations (slice lots' worst marked principal loss).
- **S2-RM:** the same arms on A03's role-matched configurations (P → robust-profit, A1 → actual-profit, A2 → balanced role
  holders at C19/C21/C23); unavailable cutoffs recorded, never backfilled.
- **Multiplicity:** 11 fixed policies × 112 pools; the count of supported chains per policy is reported, never a
  selection. D24-selected phenotypes are never presented as earlier out-of-sample results; nothing selected on these slices
  is called unseen. The chronology is never validation (validation stays sealed; A10).

## 10. Storage and recoverability (docs/research/STORAGE_POLICY.md)

- 100 GiB hard reserve, 120 GiB warning on `/`; measured before the pilot (`storage/`), re-planned from the pilot's
  archive bytes per evaluation, monitored between batches (`tools/storage/storage_preflight.py monitor`); each job refuses
  to start when its conservative peak (planned × 6,000 B × 1.5) would cross the reserve (exit 5) or the warning (exit 4).
- No dataset is written (A03's exports reused read-only; their 35.1 GB and A03's compressed archives retained; nothing of
  A03 deleted). Compress at close after each batch (`tools/multi-security-d1-pool/a04/jobzstd_a04.py`: A03's procedure —
  sealed record and `complete.json` first, no open handle, empty sidecars, quick_check, the project Store reader's digest,
  streaming sha256, `zstd -t`, streamed-decompression equality, atomic no-overwrite publication, one full restore test per
  batch; ledger `storage/JOB_ACTIONS.jsonl`). Originals are removed only after verification. Unrelated archives, November
  rollback bundles, canonical data and other branches are never touched.
- Recovery: `RESEARCH_RECOVERY.md` (top screen), the ledger, door log, seals, job event logs; `RUN_COMMANDS.md`.

## 11. Outputs and reporting (brief §5, §7)

Sealed: `results/protocol-freeze.json`, every job record `results/<stage>/<job>.json`, `results/P0/pilot-check.json`,
`results/chronology/chronology.json` (`results/seals.jsonl`); the ledger; the door log; attestations
(`research/multi-security-d1-pool/results/gpu-attestations/a04-*`). Report tables (machine-readable and Markdown): every
row × arm (§7), instrumented evidence, the two-stage rule's choices and shortfalls, cross-pool distributions (Δ net,
Δ robust, Δ risk; improved / degraded / unqualified counts; best / median / worst; duration response per grid value;
primary vs selected; common vs single-book; size; category; COPX vs COPX-free side by side), contribution concentration,
token participation, redeployment, chronology per policy, and the CPU diagnostic exports (§7). `SUMMARY.md`, `REPORT.md`,
`VERIFY.md`, `RUN_COMMANDS.md`, `NEXT.md`; the handoff ZIP `multi-security-d1-pool-assignment04-handoff.zip`. Every result
is formal historical research on development data (standard §1.16): nominal (centre), robust (instrument), chronological
(chains) and the unopened retrospective validation are kept apart; centre-only results are explicitly unqualified.

## 12. Stop conditions (fail closed; preserve evidence; report)

Any parity, identity (OFF ≠ A03, instrument centre ≠ detail centre, CPU diagnostic ≠ official hash), acceptance or
required-gate failure; unsafe or unmeasured storage; any unauthorized data access; a seal mismatch; a pool > 5 books or an
invalid domain; a budget breach; an unresolved protocol conflict; unverified main integration; an unavailable required
canonical feature. Stop after the A04 handoff: no A04B, A04C, A05 or later work; no deployment, broker access or
production configuration change.

## 13. No-go rules and amendments

No grid, arm, rule, threshold, seed, budget or subject change after a result exists except by an `AMENDMENTS.md` entry
stating the results in existence; criteria are never loosened. A code change to the closure after the freeze needs a
sealed code amendment (`results/amendments/`) before any official stage continues.
