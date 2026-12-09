# Protocol — MSD1-SD03: comparable standalone D1 optimization of the non-technology universe

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 (written and committed before any
official evaluation). Afterwards it is never edited; changes go to `AMENDMENTS.md` (append-only).

Protocol id `MSD1-SD03`, version **1.0.0**. Study namespace `research/multi-security-d1-pool/security-discovery03/`; code
`src/multi-security-d1-pool-sd03/` (official runner) and `tools/multi-security-d1-pool/sd03/` (data and diagnostic tools).

## 0. Standard adoption (optimization standard read and adopted)

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` version `5.0.0`, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` |
| Read / adopted (UTC, from `date -u`) | read in full 2026-12-09T14:29:40Z; adopted at the time recorded in `STANDARD_ADOPTION.json` (`adoptedAt`) |
| Adoption manifest | `research/multi-security-d1-pool/security-discovery03/STANDARD_ADOPTION.json` (`npm run research-preflight -- --study research/multi-security-d1-pool/security-discovery03`) |
| Scope | `continuation` (of the MSD1 initiative: a new search under a new protocol; A01–A04D and SD01–SD02 are frozen and untouched) |
| Brief | `security-discovery03/brief/BRIEF.md`, sha256 `60291f6bdd50d41f20574afbcdf36db14118c68f79ef632fc32f621e818a7a25` (76 lines, read in full) |
| Branch / base commit | `research/multi-security-d1-pool` from `96af554b29d8d794f9e077b9b10253949798586b` (SD02 complete; `main` `256b8d3f` already merged) |
| Evaluation backend (§9) | official optimization: the attested GPU evaluator through `openOfficialGpuSession` → `GpuPool` → `EvalLab`; acceptance `config/gpu-backend/acceptance.json` (sha256 `76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87`, ACCEPTED 2026-12-08 by `research/gpu-phase14`), binary gb14 sha256 `3bdfc8bdd709088770cf4bdac38699a1dea7a628781c1204d57da9934067cf4c`, compatibility digest `21bd42724585f39b0f251f2029b5d8e503df350fa3b37347b443072cd2faab86`, device `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4` (RTX 5090); verified `tools/gpu-backend/verify-acceptance.sh` → VERIFIED (`evidence/readiness/`). No CPU fallback. |
| Reference method | NL0 1.0.0 (`docs/research/methods/NEW_L0_METHOD.md`) as adapted by MSD1-A01 (`research/multi-security-d1-pool/PROTOCOL.md` §7, sha256 `a2554e6d…`): reused unchanged apart from AD2–AD5 below; not pinned as `referenceMethod` (no budget-equivalence claim). |

### Adaptations and departures

| ID | Standard § | Kind | What and why | User agreement (departures only) |
|---|---|---|---|---|
| DP1 | §2.1 | departure | Risk budget = policy `re-40-25-25@1.0.0` (liquidation basis): marked DD ≤ $40,000, every funded trade's principal loss ≤ $25,000, banked-capital DD ≤ $25,000, on one fixed $100,000 principal budget, in qualification (Q2, Q3, Q5) and the strict chronological criteria; the $35,000 marked-DD rule is a secondary, report-only flag. | brief §2 ("Retain `re-40-25-25@1.0.0` … Report $35k marked-DD secondary flag.") |
| DP2 | §1.3 [M][S] | departure | `dataPins` are the eleven D24 door files (verified byte prefixes of the canonical files through 2024-12-31; `data/DOOR_PINS.json`), the furthest data SD03 reads, instead of pins through the validation end: SD03 never reads, parses or hashes a row after 2024-12-31 (brief §2: "Use only 2016-01-04 through 2024-12-31 for strategy evaluations"). | brief §2 |
| DP3 | §1.8 [M] | departure | No validation stage: the brief authorizes SD03 only up to Gate D2; the validation window (R1, 2025-01-01 → 2026-10-23 as in A01 AD7) stays sealed and is never opened by SD03. Earlier cutoffs C19/C21/C23 and the final C24 search are run; the C24 bank is the frozen output. | brief §1, §5 ("Stop at Gate D2") |
| DP4 | §2.3 [M] | departure | Roles: the brief's 3–5 bank roles (§10) replace the four default roles; the actual-profit, balanced and lower-drawdown holders and the Pareto set are still computed and reported (report-only). | brief §3 ("bank of 3–5 roles per symbol and cutoff") |
| AD1 | §0.3, §1.3 | adaptation | Research date range R1; development 2016-01-04 → 2024-12-31; the validation end 2026-10-23 (A01 AD7) is declared but never opened. 2025–2026 are labelled *discovery-informed* (SD02 used them for universe discovery). | brief §2 |
| AD2 | §4.1, §4.5 | adaptation | The search is A01's NL0 adaptation per symbol and cutoff (§7) with 9 lane cells (A01's 8 D cells + the protected plain cell `P.A0`), the cap and emergency genes added, **≤ 2 replicate rounds** (A01: 4) and a refinement of the plain cell + ≤ 5 full cells × L lanes, L ∈ {8, 6, 4, 3} fixed by the pilot sizing rule (§8.3). | brief §4 (budget ceilings) |
| AD3 | §2.5 | adaptation | Primary (the *robust leader*): the brief's band rule (§10.1). | brief §3 |
| AD4 | §5.3 | adaptation | A01's instrument unchanged (§9), the cap and emergency **fixed** within every neighbourhood (categorical inputs fixed). | standard default for categorical inputs |
| AD5 | §1.8 | adaptation | Chronology per symbol: the chained fold leaders (legacy and flat start) and the chained plain-D1 members; strict three-cap support (§11). | brief §3 |
| AD6 | §5.1, §6.3 | adaptation | Engineering gates = the Phase 14 acceptance (VERIFIED), the per-job official gate (incl. its pool parity subjects on the job's own door), the study's tests and the pilot (§8.2, timing/overhead/storage only — no tuning benchmark: the accepted host path batch 8,192, 8 host workers, linger 30 ms). | brief §2 ("No engine changes"), A04D AD6 |
| AD7 | §6.2 | adaptation | One official job at a time, each in its own transient unit inside `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0). | one GPU |

## 1. Question, objective and outcomes

- **Question:** under one common, equal-effort GPU optimization, what is each approved non-technology security's best
  robust standalone D1 configuration (one book, $100,000 non-compounding), and do its prior-only fold choices hold up
  chronologically?
- **Universe (brief §1; no substitutions):** DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB — each a one-book D1-only
  configuration. Excluded as technology: NVDA, AMD, SMH, SOXX, EWT, QQQ, VGT, IGV. VIG deferred. COPX permanently excluded.
  A name that fails a preflight (data, liquidity) is skipped with its reason; all eleven passed (§3, §4).
- **Objective:** net profit (realized + marked unrealized, after 5 bps per side and 11 % simple margin interest) under DP1.
- **Primary-selection rule:** the robust leader (§10.1). Ranking uses the selection families only; confirmation decides
  qualification only.
- **Valid outcomes:** a bank per symbol and cutoff; an abstention (no qualified member) at a cutoff; an unsupported or
  incomplete chronology. A negative result is a result. Nothing is selected for deployment (the brief stops at Gate D2).

## 2. Prior knowledge and provenance

- **Already examined:** 2016–2024 by the whole MSD1 initiative and many earlier studies (VGT/GDX/Growth research, the
  D1-protection campaign, A01–A04D on COPX/DE/DIS/GDX/ITB/IYT/VGT); 2025–2026 by SD01/SD02 (the universe discovery read
  full histories through 2026-12-08). Every SD03 result is therefore labelled **"conditional, discovery-informed
  chronological tests"**: the universe itself was chosen with 2016–2026 in view; the folds are prior-only *within* that
  conditional universe.
- **Incumbents and references (report-only comparators, §4):** N/original and N/emergency (marked net $388,031.02;
  N/emergency marked DD ≈ $19,460; `docs/integrations/` records), A01's C24 GDX/DE/ITB selections. They are never members,
  seeds or ranking inputs: every SD03 lane is **independent**.

## 3. Data, doors and windows

- **Research date range:** R1 of `config/research/date-ranges.json`; development 2016-01-04 → 2024-12-31. No SD03 door
  reaches a row at or after 2025-01-01T05:00:00Z (the New York midnight after 2024-12-31).
- **Canonical files:** `data/<SYM>/data.csv` (git-ignored, read-only). EWA was imported this branch by the normal
  `npm run datasets` import (Alpaca SIP 1Min, 2016-01-04 → 2024-12-31 only): 790,334 rows, 41,938,272 bytes, sha256
  `f3a339f04723bb84d17b3e4199455b2db0ab3eea9784561bb1bb8270da2c52aa` (`evidence/data/`).
- **Doors** (`data/DOOR_PINS.json`, sha256 recorded in the freeze; written by `tools/multi-security-d1-pool/sd03/data.ts
  pins`): per symbol the byte prefixes D19 (last session 2019-12-31), D21 (2021-12-31), D23 (2023-12-29), D24 (2024-12-31)
  — every row before the New York midnight after the door's last session; bytes, sha256, rows, last row, sessions
  1,006 / 1,511 / 2,012 / 2,264 (= the NYSE calendar, 0 missing, 0 extra for every symbol), the split-ledger events inside
  each window (`config/market-events/splits.json`: IBB 3:1 on 2017-12-01). Opened only through
  `src/d1-pools/door.ts openPinnedPoolDoor` (size, sha256, last row before the cap, splits, session count; fail closed);
  every opening logged in `results/doors.jsonl`. 88/88 pin checks passed.
- **Folds:** C19 (door D19; slice 2020-01-02 → 2021-12-31 on D21), C21 (D21; slice 2022-01-03 → 2023-12-29 on D23), C23
  (D23; slice 2024-01-02 → 2024-12-31 on D24), C24 (D24; the final search; no slice). Each fold's search is prior-only
  and its selection is sealed and **committed before its slice opens**; a cutoff's symbol jobs need the previous fold's
  aggregated slice record sealed and committed.

## 4. Eligibility, controls and comparators

- **Liquidity eligibility per cutoff, prior data only** (`results/data/liquidity.json`, `data.ts audit`): SD02 §8.1–§8.3
  on the cohorts that end on or before the cutoff (F1 2016–19 for C19; + F2 2020–21 for C21; + F3 2022–23 for C23; + F4 2024
  for C24): CLEAR FAIL if an evaluated cohort's median daily regular-session turnover < $10M; CLEAR PASS (eligible) if every
  cohort is covered (≥ 90 % of NYSE sessions), every cohort median ≥ $30M and P10 ≥ $5M, and no MINFLAG (ratio60 =
  $100,000 ÷ the first-hour regular turnover > 10 % on > 25 % of those cohorts' sessions; SD03 uses **every** prior session
  as a window — SD02's event windows would read the strategy's own events); REVIEW otherwise (not eligible without an owner
  decision). A symbol not eligible at a cutoff abstains there. **Result (sealed before any evaluation): all eleven CLEAR
  PASS at C19, C21, C23 and C24** (lowest: EWA, cohort medians $36.4M–$62.1M, P10 ≥ $22.4M; first-hour ratio never > 10 %).
- **Matched references (report-only, §10.4)** and **per-feature diagnostics** (cap exits, emergency triggers, their P&L).
- **Comparators (report-only):** N/original and N/emergency (figures from their sealed records; no replay), A01's C24
  selections of DE, GDX and ITB (sealed records; no replay). Different engines/conventions are stated in the report.

## 5. Engine and conventions (unchanged; no engine change)

The canonical one-book D1-only pool (`src/d1-pools/`, GPU Phase 12–14): $100,000 fixed principal per lot, one funded
position, 11 % simple annual margin interest, 5 bps per side, A01's arm-D options (canonical fills, D1 arming, whole shares,
no blackouts), regular-session minute data, split-adjusted. The **optional unconditional maximum hold** (Phase 13, per book:
OFF or 5, 10, 15, 20, 30, 45, 60, 90, 120, 180 calendar days) and the **optional emergency principal-loss protection**
(Phase 11: OFF or the fixed policy `{family: 'AND', tBps: 975, n: 1, rBps: 100}`) are existing accepted capabilities. The
post-cap reentry cooldown is **absent** from every domain. The adapter (`adapter.ts`) maps A01's legacy items one to one
onto one-book pool candidates (A02 established the identity with A01's legacy evaluation for cap and emergency OFF) and the
records back to A01's legacy shape (tests §12).

## 6. Space (`space.ts`)

- **Genome:** A01's 75 genes (11 categorical, 64 ordinal; Growth pinned and disabled) + gene 75 the cap (11 levels:
  5, 10, 15, 20, 30, 45, 60, 90, 120, 180 days, OFF) + gene 76 the emergency (OFF, ON). Boxes: A01 §6 (D1: X 8.0–30.0 %,
  Y 0.1–5.0 %, stop 3.0–15.0 %, hold 3–30 calendar days, L 20–250, buffer 0.0–6.0 %, P 3.0–20.0 %, W 10–200; controls:
  d 3.0–25.0 %, hx 6–60 days, g 1.0–15.0 %, K 1–4, r 10–100 %, c 5–250 sessions). Every canonical D1 parameter is searched.
- **Lane cells (9):** `D.A0 D.A1 D.B0 D.B1 D.C0 D.C1 D.D0 D.D1` (families A–D × the decline gate OFF/ON) with the cap and
  emergency free — **the full family**; and **`P.A0` — the protected plain-D1 lane**: family A, no gate, cap OFF, emergency
  OFF (all three pinned; its moves never switch them). Predeclared share: **1 of 9 broad cells (11.1 %) and 1 of the ≤ 6
  refined cells (≥ 16.7 %)**, every replicate.
- **Screens:** A01's quasi-random genomes; the cap × emergency pair of each screen genome is a balanced assignment of the 22
  combinations (⌊512/22⌋ = 23 full cycles + 6 distinct random ones; shuffled by the lane's seed labels).
- **Identity:** A01's id + `.h<days>` + `.e1`; behavioural equivalence = the funded-lot ledger signature. Moves: A01's +
  the cap ±1 level and the emergency switch (not in `P.A0`). Neighbourhoods keep the centre's cap and emergency (AD4).
- **Equal opportunity:** every symbol gets the identical lanes, seeds (the symbol never enters a seed), schedules, caps and
  rules.

## 7. Search, budget and stopping (one official job per symbol and cutoff, `stages.ts runSymbol`)

1. **Broad:** 9 cells × 8 replicates (R101–R108) = 72 lanes of A01's broad schedule (screen 512 → promote 64 → rung 1 16 →
   2 base islands × 256, NSGA-II, extension to NL0's cap 6 / 16 → rung 2 12 × 64 → rung 3 6 × 128 → refinement → shortlist 3);
   lane bound 90,000 requested. Seed key `<cutoff>/D/broad/<cell>/R<r>` (namespace `msd1-sd03`).
2. **Replicate rounds:** A01's tier-2 rule (one more replicate of every cell iff the last replicate raised the union
   hypervolume / best robust / best centre net of feasible fits by > 2 % or gave a cell its first feasible fit), **≤ 2
   rounds**; each decision sealed before its lanes.
3. **Broad qualification** of every shortlisted member (§9).
4. **Refinement plan** (`select.ts refineCells`, broad evidence only): the plain cell **always**, seeded by ≤ 24 of its broad
   members in A01's ordering (qualified first, then fewest failed gates); + ≤ 5 full cells by A01's rule (profit, robust,
   lower drawdown, balanced, coverage; quota 5), each seeded by ≤ 24 of its qualified broad members.
5. **Refinement:** L lanes per planned cell of A01's informed schedule (fine grid; lane bound 174,000; shortlist 6), L fixed
   by the sizing record (§8.3).
6. **Refinement qualification** (a configuration already qualified at the cutoff keeps its broad evidence).
7. **Bank** (§10) and **8. matched references** (§10.4).

Every part is sealed as it completes; an interrupted job resumes (`--resume`) by skipping sealed parts and replaying the
interrupted part from the job's archive. Stopping reasons per lane are A01's (triggers not met / class-only beyond cap /
extension cap reached = **budget-bound, not converged** / resource guard). A symbol-cutoff with > 10 % of lanes *extension
cap reached* or whose second round fired is labelled **"budget-limited (not converged)"**.

**Budget (§4.2, two units):**
- Hard ceilings (brief §4): **40 cumulative GPU-job hours AND 220,000,000 requested official evaluations, pilot included**
  (requested = fresh + archive hits; the job ledger `results/ledger.jsonl` records wall time open → release per job). A job
  launches only if ledger usage + its frozen bound (`maxFresh`) + 29 gate evaluations ≤ 220 M, ledger hours + its expected
  hours ≤ 40, and the disk keeps the 100 GiB reserve after its archive estimate (4,800 bytes per evaluation); a 120 GiB
  free-space warning is logged. A refused job stops the study at that checkpoint with a proposal; nothing is selected from
  partial results.
- Per-job bounds: symbol job = lanes × lane caps + 650 per shortlisted member + 15 × 650 matched (11.48 M at L = 3 … 16.81 M
  at L = 8); slice job = 2 + 256 per subject; pilot job = 9 × 90,000 + 27 × 650.
- Distinct proposals and evaluations are reported per symbol, cutoff, stage (centres, rungs, refinement, qualification,
  archive hits, retries).

## 8. Pilot and sizing (frozen before any official evaluation)

1. **Freeze first:** this protocol, the code digest, the door pins, the liquidity record and the plan are sealed in
   `results/protocol-freeze.json` and committed **before the pilot**.
2. **Pilot (balanced, official, counted against the ceilings):** DE and ITB (two eligible names, both in A01) × doors D19
   (shortest) and D24 (longest): one broad lane per cell (9 lanes, replicate **R901** — never a study replicate) + the
   qualification of their shortlists, under the study's own job path. Purpose: throughput, job overhead and storage only;
   its results are never a study lane, seed, selection, ranking or tuning input.
3. **Sizing rule (`runSize`, sealed `results/plan/sizing.json`):** from the pilot: requested/s per door (seconds per
   evaluation interpolated linearly in sessions between D19 and D24), mean broad requested per lane, job overhead (ledger
   wall − work); refinement lane = 3.05 × a broad lane (A01's sealed search records: 43,318 ÷ 14,214). Projection per
   L ∈ {8, 6, 4, 3}: ledger usage + 44 symbol jobs (one replicate round, qualification at 90 % of its bound, 10 matched
   references) + 33 slice jobs (≈ 6 subjects × 259). **L = the largest value whose projection is ≤ 165,000,000 requested AND
   ≤ 30 GPU-job hours** (75 % of the ceilings). **None fits → the study STOPS with a proposal** (brief §4); no silent
   shrinking.

## 9. Robustness instrument and qualification (A01 §8–§9 unchanged; `qualify.ts`)

- Instrument: one Latin hypercube per family, common random numbers across a cutoff's centres and across symbols; A01's
  radii; clipping counted; categorical inputs (cell, cap, emergency) fixed. Families: rung 1 / refinement 16, rung 2 64,
  rung 3 128, **selection 2 × 128** (ranking), **confirmation 3 × 128** (qualification only).
- **Q1** centre net > 0; **Q2** the centre envelope passes DP1 (marked DD ≤ $40,000, PL ≤ $25,000, BD ≤ $25,000,
  liquidation basis); **Q3** the confirmation p90 of each gated metric ≤ its limit; **Q4** confirmation p10 net > 0; **Q5** at
  10 bps per side net > 0 and the envelope passes; **Q6** the book funded at the centre. No activity, concentration or tail
  gate. 650 requested per member (detailed centre, centre, 8 stresses, 2 × 128, 3 × 128). The $35,000 verdict, the policy
  tail, the stresses and the detailed training centre are reported.

## 10. Selection (no evaluation; `select.ts`)

1. **Robust leader:** among the Q1–Q6 qualified members, R = ½ P50 + ½ P10 of the selection draws. The near-equivalence band =
   R ≥ R\* − 2 % · |R\*|. **Inside the band the predeclared lower-tail criterion decides: the highest selection P10 net**;
   outside, R descending. Deterministic ties: lower selection p90 marked DD, lower centre banked DD (liq.), lower centre
   marked DD, lower centre PL (liq.), fewer active inputs, canonical id, label. Confirmation never ranks.
2. **Bank (3–5 distinct representatives, none invented),** in order, each the first member of its role's ordering whose id
   and centre ledger signature differ from every earlier pick: robust-leader; frequent-recovery (R ≥ 50 % of the leader's,
   average hold ≤ ⅔ of the leader's); extended-recovery (R ≥ 50 %, average hold ≥ 1.5 ×); lower-risk (R ≥ 50 %, selection p90
   DD below the leader's, lowest first); plain-d1 (the best qualified plain phenotype). Average hold = centre sessions held ÷
   funded lots. A missing role is a reported shortfall (a bank of fewer than 3 is reported as such, never padded).
3. **Diagnostic seed bank:** the first 3 non-qualified members of A01's ordering (fewest failed gates) with distinct
   ledgers, labelled *non-qualified, diagnostic*. **Abstention:** no qualified member → no leader, no bank.
4. **Matched references (report-only):** each bank pick with the cap and/or emergency ON is re-qualified (Q1–Q6, the same
   draws) with each active feature OFF and with both OFF; an identical configuration already qualified at the cutoff is
   reused. Never a selection, ranking or bank input.
5. Each symbol's bank (`results/selection/<C>/<S>.json`) is sealed in its job; the cutoff selection
   (`results/selection/<C>.json`, every symbol) is sealed and **committed before the next door opens**. The training-only
   Pareto set, the actual-profit/balanced/lower-drawdown holders and the per-feature counts are reported.

## 11. Chronology and the consequence

- **Slices (C19, C21, C23):** after the committed cutoff selection, one official job per symbol on the next door: each bank
  member and diagnostic seed as (a) one continuous run from 2016-01-04 with the cutoff close as boundary (the legacy chain
  row: state, open lots and marks preserved; detail + risk), (b) the flat start (`fundFrom` = the slice's first session),
  (c) the 2 × 128 selection draws on the slice (breach share at $40,000 with Wilson 95 %, $35,000 count). The canonical detail
  hashes of (a) and (b) are recorded.
- **CPU replay (diagnostic purpose, `tools/…/sd03/replay.ts`):** every slice row replayed on the authoritative TypeScript
  engine (A04C `outer`): slice-window banked DD and principal loss (canonical `vg-l0-risk-metrics`, reset at the boundary),
  exposure items; **the CPU detail hashes must equal the GPU's** (a mismatch blocks the chain and is reported). Sealed
  `results/replay/<C>/<S>.json`; the aggregated slice record needs them.
- **Chains per symbol** (after the C23 slices; `results/chronology/chains.json`): the fold leaders C19 → C21 → C23 (legacy
  chain and flat start) and the plain-D1 members (legacy), A04C `chainOfRows` (A03's `chain`: 5 bps of $100,000 per open lot
  closed or adopted at a switch). **Legacy support:** every fold has a leader, chained net > 0, chained marked DD ≤ $40,000.
  **Strict three-cap support** additionally: principal loss (liq.) ≤ $25,000 and banked DD (liq., reset) ≤ $25,000 in every
  slice (the fold choices are qualified on their own doors by construction). An abstained fold = **chronologically
  incomplete: no support** (never "supported by abstention"). Reported separately: the $35,000 flag, the continuous banked
  DD across boundaries (A04D's rule), per-fold net/risk, the 2020–21 and 2022–23 failure mechanisms.
- **Consequence:** a symbol without strict three-cap support has a C24 bank that is **not deployment-qualified without an
  explicit user decision**; in SD03 nothing is deployment-qualified regardless (Gate D2). Local stability is not
  chronological reliability. The C24 bank's training results are distinct from the fold procedure's chain; the chain is
  never attributed to a C24 phenotype.

## 12. Engineering gates and tests

| Gate | What |
|---|---|
| G1 | Phase 14 acceptance VERIFIED (`verify-acceptance.sh`), entrypoint audit clean, `seal-protect --check` clean |
| G2 | door pins 88/88; liquidity sealed; no door past 2024-12-31 |
| G3 | `src/multi-security-d1-pool-sd03/tests/sd03.test.ts` (targeted): genome extension, plain lane, balanced screen, adapter on the CPU engine (DE D19; cap binds; legacy shape), domain, band rule, bank, abstention, doors, prior-only liquidity — pass/fail/skip totals reported; no full-suite claim unless run |
| G4 | every official job's gate: purpose, acceptance, server/binary/device, capability coverage of the job's reachable pool domain (cap search, emergency search), smoke kernel, memory, attested host path, the pool parity subjects on the job's own door; attestation per job |
| G5 | the CPU replay identity of every slice row (§11) |

## 13. Resources, recoverability and commands

- `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0); one official job at a time; each stage command in its own
  `systemd-run --user` unit (absolute node path, KillMode=mixed, no restart). Archives bound to study, job, door pin, code
  digest and backend; `--resume` replays from the archive. Completed job archives are compressed at close (zstd, test,
  restore-and-compare, then removal; `storage/`). Storage: 100 GiB hard reserve, 120 GiB warning.
- Runner: `GPU_POLICY_PURPOSE=official-optimization node --no-maglev --expose-gc --experimental-transform-types
  --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts
  research/multi-security-d1-pool/security-discovery03 src/multi-security-d1-pool-sd03/main.ts <command>`; commands
  `plan | status | verify | freeze | code-amendment | pilot | size | symbol | select | slice | slices` (exact lines:
  `RUN_COMMANDS.md`). Order: freeze → commit → pilot ×4 → size → commit → C19 symbols ×11 → select → commit → C19 slices ×11 →
  replays → slices → commit → C21 … → C23 … → chains → C24 symbols ×11 → select → commit → reports.

## 14. Integrity

Sealed records are write-once (0444, `results/seals.jsonl`); the freeze guard refuses any official stage when PROTOCOL.md,
the code closure (without a sealed, committed code amendment), the acceptance record or the door pins differ, or when the
code or protocol has uncommitted changes. No sealed record of A01–A04D or SD01–SD02 is modified. No canonical file is
written except the EWA import already recorded. No row after 2024-12-31 is read.

## 15. Reporting commitments (no visuals)

SUMMARY, REPORT, RANKINGS (the complete ranked table of the eleven names: training, chronological, risk-qualified ranks and
uncertainty separately; nominal/robust net, selection and confirmation statistics, interest/costs, marked DD, PL, banked and
realized-equity DD, MAE, trades, hold average/median/max, occupied days, net per occupied day, annual net (realized and
marked, labelled), winning/losing years, concentration, cap/emergency policy, plain/full, three-cap chronology and fold
metrics; SD02 rank correspondence without retuning), VERIFY, NEXT (the Gate D2 plan: Σ_{k=1..5} C(11, k) = 1,023 pools of ≤ 5 of the 11 names;
Σ C(11, k)·3^k = 143,979 with three phenotypes per name; recomputed for the actual C24 bank sizes and eligible names),
DATA_BOUNDARY_AUDIT, per-trade and
yearly exports, phenotype listings and IDs, every fold selection, the N/original and N/emergency comparison; ROADMAP and the
owner decision record; a handoff ZIP with a SHA-256 manifest verified on a fresh extraction. Every figure names its evidence
category (formal historical research, development window) and the "conditional, discovery-informed" label.
