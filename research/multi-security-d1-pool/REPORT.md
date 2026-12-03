# MSD1-A01 — Multi-security D1, assignment 01: comparable standalone optimization and frozen training baseline

**Status: COMPLETE** (assignment 01 only). Research only: nothing adopted, deployed, merged into `main` or traded.
Training data only (2016-01-04 → 2024-12-31). The common validation window (2025-01-01 → 2026-10-23) was **not opened**:
the study has no data door after 2024-12-31. Reporting is written analysis, Markdown tables and machine-readable files only,
with no visuals. Authority: `PROTOCOL.md` (frozen 2026-12-02T18:11:06Z, `results/protocol-freeze.json` sha256 `57e134d6…`;
no amendment), `frozen_candidates.json` (sealed 2026-12-03T02:12:46Z, sha256 `1ada4ff8…`).

## 0. Executive summary

- **All seven symbols got the same fresh GPU search.** COPX, ITB, DE, DIS, IYT, VGT and GDX were classed
  `NEW_GPU_SEARCH`, because no archived search of any of them matches this protocol (§2).
  - Each ran the identical arm-D NL0 schedule: 8 D1 cells × 8 replicates, plus convergence-driven replicate rounds and an
    8-cell refinement.
  - Seeds were symbol-free, so all symbols drew the same random numbers. Budgets and stopping rules were identical, and
    there was no warm start and no VGT/GDX preference.
  - The 28 symbol-cutoff searches (C19, C21, C23, C24) all **converged by the frozen rules**. No lane reached the 16-island
    cap, and every cell of every symbol found a feasible fit at every cutoff.
  - Cost: **103,891,940 requested official GPU evaluations** in the searches; 113,447,538 including qualification
    and fold slices, against a 250 M ceiling.
- **Every symbol has a qualified primary and two distinct alternates** (`QUALIFIED_PRIMARY`).
  - All 21 frozen candidates pass the brief's three caps at their centre and in the qualification neighbourhood (Q1–Q6):
    marked DD ≤ $40k, trade principal loss ≤ $25k, banked-capital DD ≤ $25k.
  - All seven primaries also pass the secondary $35k marked-DD check.
  - Ranked by robust net (selection neighbourhood ½ median + ½ P10, 2016–2024, after 5 bps per side and 11 % interest):
    **COPX $234k, DE $180k, GDX $180k, ITB $139k, VGT $125k, DIS $88k, IYT $83k.**
  - Nominal centre nets: COPX $261k, GDX $234k, ITB $192k, DE $192k, VGT $135k, DIS $91k, IYT $86k.
- **No symbol's search-and-selection procedure is chronologically supported (hypothesis H2 fails for all seven).** The test
  freezes the primary chosen at C19, C21 and C23 and trades it on the next development slice, which that fold's selection never saw (2020–21,
  2022–23, 2024).
  - Four symbols lose money over the chained path: ITB −$41k, DIS −$50k, IYT −$56k, GDX −$4k.
  - Three make money but breach $40k sequential drawdown: COPX +$86k / $43.5k, DE +$61k / $47.8k, VGT +$41k / $65.5k.
  - Fold primaries earned $41k–$241k in training but mostly small or negative amounts on the next slice.
  - Under the protocol's default consequence (standard §1.8, AD6), every frozen candidate is a **research baseline that is
    not deployment-qualified without an explicit user decision**. The neighbourhood robustness is real but local: it is not
    chronological reliability.
- **The profits are concentrated, and that should temper how the ranking is read:**
  - DE has 9 lots in 9 years; one lot (2020-06 → 2021-05) made $126.8k, 66 % of its net. It had no entry in 2016–2019
    or 2024.
  - 2020 alone is 58 % of GDX's net, 59 % of IYT's, 53 % of DE's and 46 % of VGT's.
  - VGT's primary (cell C0, no maximum hold) makes 8 lots with a mean hold of 150 days.
  - COPX is the broadest earner: 86 lots, 8 years with entries, no losing year. It is also the thinnest market (median
    30 % of regular minutes traded), so the 5 bps cost may understate its real cost. Its primary still nets $240k at
    20 bps per side.
- **Ready for assignment 02:** frozen phenotypes (full parameter JSON), exact-reconciled training ledgers, annual tables,
  decision/fill/exit event traces, and per-symbol metrics.
  - **Blocker for assignment 03:** the accepted GPU pool engine has only two symbol slots, so 99 of the 120 subsets
    (3–7 symbols) cannot be screened officially without approved engineering (`NEXT.md` §2).

## 1. Scope and status

| Item | Status |
|---|---|
| Lightweight preflight, reuse-first matrix, data acquisition (COPX, ITB, DE, DIS) | done (§2, §3) |
| Comparable standalone GPU searches, 7 symbols × 4 cutoffs (C19, C21, C23 folds; C24 final) | done: 28/28 converged by the frozen rules |
| Qualification (Q1–Q6 under 40/25/25), selection, roles, alternates | done: every symbol `QUALIFIED_PRIMARY` with A1 and A2 |
| Chronological fold slices and sequential verdicts | done: 0 of 7 supported (§8) |
| Frozen candidates | `frozen_candidates.json` (sealed), plus the reproduction companion `frozen_candidates_reproduce.json` |
| Training reports: trades, annual, risk, MAE, signals | done: 21 candidates + 2 references, exact engine reconciliation for all |
| Tests, parity, outcome identity, determinism | done (`VERIFY.md`) |
| Shared-pool work, validation, assignment 02+ | **not done, by design** (brief §1: assignment 01 only) |

**Timeline (UTC):**
- Brief read in full on 2026-12-02 before 17:09Z (178 lines, through §9; sha256 `687d84fc…`).
- Data acquired, imported and audited before the freeze (`DATA_AUDIT.json`).
- Engineering gates sealed at 18:11:00Z; protocol frozen at 18:11:06Z.
- Official chain from 2026-12-02T18:11:12Z to 2026-12-03T02:12:46Z (8 h 02 min, two symbol jobs at once).
- Report-only exports and diagnostics from 02:14Z.

## 2. Preflight: baseline, infrastructure reused, engineering

- **Base:** branch `research/multi-security-d1-pool` from `main` `ef0014bc`.
  - Optimization standard **5.0.0** is the registry's current version; no other branch carries a newer one.
  - Research date range R1. GPU Phase 9 acceptance is ACCEPTED: record `9ebb33ce…`, binary `gb9` `36dcc251…`,
    RTX 5090 `GPU-ae5f222c…`.
  - The outcome-identity join module (`src/research-outcome/identityJoin.ts`) is present.
  - P9-MSFT's sealed-form lesson (its amendment A1) is **not** a standard requirement on `main`. This study applies it on
    its own: the "SEALED FORM" unit test runs every selection function on sealed-form records with non-finite values.
- **Infrastructure reused, not rebuilt.** No engine, allocator, optimizer, GPU kernel, strategy rule or evaluation-manifest
  file was changed.
  - Engine: Priority 3's pooled engine through RC 2 (`src/vg-l0-risk-families/evaluate.ts` → `src/d1-risk-controls-rc2/` →
    `src/vg-d1-growth-joint/`), with its CUDA port as the official evaluator through `openOfficialGpuSession` → `GpuPool` →
    `EvalLab`.
  - Each symbol trades alone in the engine's VGT-named slot. The GDX-named slot's books and Growth are disabled; gate E6
    proves them inert.
  - Study code `src/multi-security-d1-pool/` is P9-MSFT's study code restricted to arm D, with the symbol as a job
    dimension. Its search lane is re-derived mechanically from the frozen pilot lane, and a test checks byte equality.
- **Canonical variant and identity:** a phenotype is (symbol, `riskId2`), where `riskId2` is the canonical id of the
  engine quad and its controls. Behavioural equivalence means the same funded-lot ledger signature. Code digest
  `6a72f7ac…` was pinned by the freeze.
- **Reuse-first matrix (frozen before any search; `PROTOCOL.md` §7.6):**
  - **COPX, ITB, DE, DIS:** never downloaded or searched before → `NEW_GPU_SEARCH`.
  - **IYT:** only pre-standard 61-ETF CPU studies with other engines, splits and risk rules → `NEW_GPU_SEARCH`.
  - **VGT:** searched jointly with GDX/Growth under a $35k ceiling with informed lanes → `NEW_GPU_SEARCH`.
  - **GDX:** P8-GDX arm D is the closest, but it used the $35k policy, the actual-profit selector, another seed namespace
    and budget, and a selection with FULL later opened. The policy changes the search trajectory, so no replay can make it
    equivalent → `NEW_GPU_SEARCH`.
  - No archive was reused or replayed.
- **Engineering gates (sealed before the freeze; `VERIFY.md` §2):** all passed.
  - E1: acceptance record verified.
  - E2: every symbol's doors are the canonical development path.
  - E4: CPU/GPU parity, 4,284 evaluations of 1,008 configurations, every symbol on D19 and D24, 0 differing.
  - E5: determinism and recovery identical.
  - E6: inert slots, causal access and accounting, 0 violations.
  - E7: tests pass; see the environmental known failure in `VERIFY.md`.
  - E9: pilot measured 1.26 × combined throughput for two concurrent symbol jobs → `MSD1_PARALLEL=2`.
- **Narrow engineering:** none to the engine. The study's own code is new: a protocol-scoped copy plus
  `tools/multi-security-d1-pool/`.
  - Before the freeze, `freezeCandidates` computed `rankInRobustOrdering` over all symbols instead of per symbol. It was
    fixed and E2 was re-sealed under the new digest.
  - After the freeze, two report-only tool fixes were made, both outside the evaluation closure:
    - the export cross-check compares the cent-rounded record with the ledger in cents;
    - the C19 tool test skips symbols without a selection.

## 3. Data readiness

`DATA_AUDIT.json` / `.csv` read development prices only. The validation window was audited from timestamps only.

| Symbol | Source / rows (whole file) | Dev sessions (NYSE 2,264) | Missing / dup / out-of-order | Median share of regular minutes traded | Sessions < 50 % minutes | No 16:00 print bar | Median daily $ volume | Splits in 2016–2024 | Max close vs independent | Validation sessions (2025-01-02 → 2026-10-23) |
|---|---|---:|---|---:|---:|---:|---:|---|---|---|
| COPX | Alpaca SIP 1Min raw, 572,425 (new) | 2,264 | 0 / 0 / 0 | 30 % | 1,294 | 435 | $2.65 M | none | 0.54 % (2018-12-20) | 454 / 454, end complete |
| ITB | 1,056,672 (new) | 2,264 | 0 / 0 / 0 | 99.5 % | 0 | 2 | $129.5 M | none | 0.23 % | 454 / 454 |
| DE | 1,056,071 (new) | 2,264 | 0 / 0 / 0 | 99.0 % | 2 | 476 | $329.2 M | none | 0.75 % | 454 / 454 |
| DIS | 1,283,882 (new) | 2,264 | 0 / 0 / 0 | 100 % | 2 | 1,056 | $846.7 M | none | 1.23 % (2021-10-25) | 454 / 454 |
| IYT | 656,666 (existing) | 2,264 | 0 / 0 / 0 | 57 % | 801 | 155 | $35.9 M | **4-for-1 on 2024-03-07** (ledger, Yahoo, raw −74.8 % gap; forward-adjusted) | 0.17 % | 454 / 454 |
| VGT | 947,261 (existing; appended to 2026-12-01) | 2,264 | 0 / 0 / 0 | 84 % | 0 | 3 | $139.5 M | none (8-for-1 on 2026-04-21, after every door) | 0.14 % | 454 / 454 |
| GDX | 1,505,942 (existing; appended to 2026-12-01) | 2,264 | 0 / 0 / 0 | 100 % | 0 | 1 | $685.9 M | none | **5.23 % (2020-03-18)** | 454 / 454 |

- **Source and acquisition.** The four new symbols were downloaded on 2026-12-02 with the project's Alpaca SIP tooling
  (`scripts/download.sh`). Credentials come from the git-ignored `.env`; nothing was bought. They were imported and verified
  with `npm run datasets`. Format: one CSV per symbol, UTC timestamps, America/New_York sessions, extended hours kept in the
  file but never used as bars. Paths, sha256 and first/last rows are in `DATA_AUDIT.json`.
- **Common effective interval.** Every file starts on 2016-01-04. All seven therefore share the identical scored window
  (2016-01-04 → 2024-12-31, 2,264 sessions) and the identical cold start, with no warm-up and no truncation.
- **Doors** (`data/DOOR_PINS.json`). Per symbol there are byte prefixes D19, D21, D23 and D24, each verified by size,
  sha256 and last row before parsing. No door reaches 2025. Every opening is logged with its purpose (`results/doors.jsonl`). Each door's first official opening came 2–3 s after
  the previous cutoff's selection commit: D21 at 19:49:54Z after C19's commit at 19:49:52Z, D23 at 21:36:01Z after
  21:35:59Z, D24 at 23:43:23Z after 23:43:20Z. Before the freeze D19–D24 were opened only by the engineering gates, for
  equality counts.
- **Quality findings (disclosed, not blockers):**
  - COPX is thin: 30 % median minute coverage, $2.65 M median daily dollar volume.
  - IYT is moderately thin.
  - Some sessions have no 16:00 print bar (COPX 435, DE 476, DIS 1,056). They close at the last regular trade, which is the
    canonical rule.
  - GDX's closing-print proxy differs from the official close by 5.23 % on 2020-03-18. This is a known data-path finding.
- **Exposure:** the validation interval is previously examined history (published VGT/GDX results, the user's charts). It
  can only ever be a retrospective validation.

## 4. Economics, splits and risk definitions

- **Economics** (canonical engine, unchanged):
  - $100,000 fixed notional per lot, fractional shares, no compounding, leverage multiplier or averaging.
  - **5 bps per executed side, inside the fill prices**, and $0 commission, so slippage is not double-counted.
  - **11 % simple annual interest** on the whole financed $100,000, accrued by calendar day from the entry date to the exit
    date ÷ 365. Weekends and holidays count; a same-day round trip accrues none.
  - Price-only: no dividends credited.
  - Fills at the next minute's open, the closing print, or the next session's opening trade. Stops fill at the stop level
    or the gapped open.
- **Holding semantics** (canonical D1; they matter for the long holds below):
  - The **maximum hold exits a lot only if it is below break-even at a session open** after the hold days
    (`src/app/allIn-trailingBuy-episodeLatch.ts`: `daysHeld ≥ maximumHoldDays && profitAt(open) < 0`).
  - The trailing stop is active only when filling at it would be profitable.
  - A profitable lot therefore runs until its trailing stop. This explains holds of 447 days (ITB), 329 days (DE) and
    323 days (VGT).
  - Cells C0/C1 disable the maximum hold; the protective stop then bounds a losing lot.
- **Splits:** the central ledger forward-adjusts the doors.
  - The only development-period split is IYT's 4-for-1 on 2024-03-07: prices × 4, volumes ÷ 4, run in first-session units.
  - The frozen expectation fails the doors closed on any other event, and Yahoo independently confirms it.
- **End of window:** a lot open at 2024-12-31 is marked (shares × last price − principal − accrued interest; the exit cost
  is not charged). It is included in net, excluded from realized net, and flagged `open` in the exports.
  - COPX's primary ends with lot 86 open at −$2,608; VGT's ends with lot 8 open at +$9,345.
  - No post-boundary price closes a trade.
- **Risk definitions** (`research/vg-l0-risk-metrics/METRIC_SPECIFICATION.md` §3–§5; `src/risk-envelope/policy.ts`; dollars
  and ÷ the fixed $100,000):
  - **Marked DD:** the maximum fall of marked net (realized + open lots' marked P&L) from its running peak. It is a strict
    tracker sampled at every regular-session minute close while a lot is held and at every session close, from 2016-01-04.
  - **Trade principal loss** (liquidation basis, gated): the worst over funded lots of the lot's liquidation-equivalent loss
    over every mark of its life and its exit.
  - **Banked-capital DD** (liquidation basis, gated): the largest gap between the best banked (realized) level and the
    liquidation-equivalent marked net. It counts realized erosion and open losses below the best banked level, never
    giveback of unbanked profit.
  - Marked twins, realized-equity DD, losing streaks and per-lot MAE are report-only.
  - Caps, where a value equal to its limit passes: marked DD $40,000, PL $25,000, BD $25,000. The secondary $35,000
    marked-DD check is never a gate.

## 5. Method, budgets, GPU parity and outcome identity

- **Search** (NL0 1.0.0 as P9-MSFT arm D executed it; `PROTOCOL.md` §6–§7), per symbol and cutoff:
  - 8 cells (D1 family A–D × prolonged-decline gate off/on) × 8 base replicates of NL0's V-cell schedule: screen 512 →
    plausibility → 64 → rung 1 → 2 NSGA-II islands of 256 evaluations each (population 32), with extensions → rungs 2/3 → refinement → shortlist.
  - Replicate rounds: at most 4, each run only if the last one raised the feasible union by > 2 %.
  - A stage-2 refinement of up to 8 qualified cells × 8 informed lanes.
  - Island extension: NL0's trigger up to NL0's cap, then performance components up to 16 islands.
  - Objective: −centre net, −robust net, P90 marked DD, with feasibility under 40/25/25.
- **Robustness instrument:** a Latin-hypercube neighbourhood around each centre (Study 8's / Assignment 2's radii), with
  common random numbers across centres and symbols.
  - Selection families: 2 × 128 (ranking). Confirmation: 3 × 128 (qualification).
  - **Robust net = ½ median + ½ P10.**
- **Qualification:** Q1 centre net > 0; Q2 centre envelope passes; Q3 confirmation P90 of each gated metric ≤ its limit;
  Q4 confirmation P10 net > 0; Q5 at 10 bps the net is > 0 and the envelope passes; Q6 the D1 book is funded.
- **Selection** (`select.ts`):
  - Primary: the highest selection robust net among qualified members. Ties break on lower BD (liq), marked DD, PL (liq),
    then id, then label.
  - Alternates: actual-profit, balanced and lower-drawdown role holders, then the robust order, each kept only if its
    funded-lot ledger is distinct; at most 2.
  - Population D-A (plain D1, cell A0) is report-only.
- **Folds:**
  - C19 trains on D19 (2016–2019) and is sliced on 2020–21.
  - C21 trains on D21 and is sliced on 2022–23.
  - C23 trains on D23 and is sliced on 2024.
  - C24 trains on D24 and produces the frozen candidates; it has no slice.
  - Every cutoff's selection of every symbol was sealed and **committed before the next door opened**.
- **Budgets realized** (identical rules for every symbol; the requested counts differ only through the frozen adaptive
  rules):

| Symbol | Requested evaluations C19 / C21 / C23 / C24 | Total requested | Fresh (all cutoffs) | GPU wall (h, sum of jobs) | Extra replicate rounds (cutoffs) | Feasible cells (every cutoff) | Island lanes beyond NL0 cap | Convergence |
|---|---|---:|---:|---:|---|---|---:|---|
| COPX | 3.73 M / 3.48 M / 3.69 M / 3.74 M | 14,648,877 | 13,756,334 | 1.52 | none | 8/8 | 0 | converged by the frozen rules |
| ITB | 3.52 M / 3.43 M / 3.68 M / 3.65 M | 14,277,290 | 13,507,635 | 2.02 | C23, C24 | 8/8 | 0 | converged by the frozen rules |
| DE | 3.76 M / 3.75 M / 3.98 M / 3.88 M | 15,370,188 | 14,568,771 | 2.05 | C23 | 8/8 | 0 | converged by the frozen rules |
| DIS | 3.82 M / 3.60 M / 3.42 M / 3.40 M | 14,240,961 | 13,408,307 | 2.09 | C23 | 8/8 | 4 | converged by the frozen rules |
| IYT | 3.86 M / 3.69 M / 3.77 M / 3.91 M | 15,229,264 | 14,509,711 | 1.52 | C24 | 8/8 | 4 | converged by the frozen rules |
| VGT | 3.66 M / 3.52 M / 3.90 M / 3.86 M | 14,932,149 | 14,186,226 | 1.65 | C19 | 8/8 | 0 | converged by the frozen rules |
| GDX | 3.79 M / 3.80 M / 3.78 M / 3.82 M | 15,193,211 | 14,326,498 | 1.71 | C19 | 8/8 | 1 | converged by the frozen rules |

Totals: **103,891,940 requested** (98,263,482 fresh) search evaluations, 12.6 GPU-job hours.
Qualification used 9,511,448 and fold slices 44,150. The official ledger total is **113,447,538** of the 250,000,000
safeguard. Per-cutoff detail (islands, distinct centres, stop reasons, replicate spread) is in `robustness/convergence.csv`.

- **GPU/CPU parity and sealed-form outcome identity:**
  - E4 matched every record field bit-identically (detailed and compact records, lot rows, risk envelope) on 4,284
    evaluations of all seven symbols on D19 and D24.
  - Every official job passed its own on-door parity mini-set and wrote an attestation (`results/gpu-attestations/`).
  - After the freeze, every frozen candidate was replayed on the **canonical CPU engine** on D24. The ledger was re-marked
    from raw minute bars and **reconciled exactly** with the engine and with the sealed GPU record: net, DD, lot count, BD
    and PL on both bases; `results/diagnostics/exports.json`, 21/21 ok.
  - The sealed-form regression test runs every selection and candidate function on sealed-form records (rows stripped,
    ±Infinity encoded) and requires identical results.
  - `npm run msd1 -- verify` re-hashed all 242 seals: 0 failures.

## 6. The seven-symbol comparable table

All values are for the C24 frozen candidates on 2016-01-04 → 2024-12-31 (D24, 2,264 sessions), at $100,000 per lot,
5 bps per side and 11 % interest. Robust and P10 values come from the sealed GPU neighbourhoods; centre values come from the
exact-reconciled CPU replay, which equals the sealed GPU centre. Machine-readable: `standalone_summary.csv`,
`frozen_candidates.json`, `results/diagnostics/exports.json`.

**Primaries: profit and activity**

| Symbol | Status | Primary (cell) · phenotype | Robust net (selection) | Confirmation P10 | Nominal net | Gross | Costs | Interest | End-of-window open lot | Net on $100k | Lots (closed / open) | Win rate (closed) | Profit factor | Time invested |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|
| COPX | QUALIFIED_PRIMARY | D.D0 · `rc1-8edb911cee427540` | $234,376 | $224,056 | $261,233 | $299,735 | $8,697 | $29,805 | −$2,608 (lot 86, entered 2024-12-20) | 261 % | 86 (85 / 1) | 72 % | 3.51 | 34 % |
| ITB | QUALIFIED_PRIMARY | D.B1 · `rc2-33ee42500f44d770` | $138,567 | $113,531 | $192,049 | $239,975 | $2,419 | $45,507 | flat | 192 % | 23 (23 / 0) | 57 % | 7.35 | 47 % |
| DE | QUALIFIED_PRIMARY | D.A1 · `rc1-4a985757632f1489` | $180,210 | $173,934 | $191,551 | $212,145 | $1,006 | $19,589 | flat | 192 % | 9 (9 / 0) | 67 % | 259.98 | 20 % |
| DIS | QUALIFIED_PRIMARY | D.D0 · `rc2-165a9b9c30304401` | $87,623 | $84,332 | $91,065 | $106,326 | $2,152 | $13,110 | flat | 91 % | 21 (21 / 0) | 67 % | 3.60 | 14 % |
| IYT | QUALIFIED_PRIMARY | D.B0 · `rc1-0f5065b22a890100` | $82,538 | $75,925 | $86,397 | $105,241 | $2,751 | $16,093 | flat | 86 % | 27 (27 / 0) | 56 % | 3.04 | 17 % |
| VGT | QUALIFIED_PRIMARY | D.C0 · `rc2-0816a8235281780d` | $124,712 | $116,840 | $135,290 | $172,344 | $829 | $36,225 | +$9,345 (lot 8, entered 2024-07-30) | 135 % | 8 (7 / 1) | 100 % | undefined (no losing lot) | 37 % |
| GDX | QUALIFIED_PRIMARY | D.B1 · `rc2-05ce8774e617d115` | $179,767 | $167,867 | $233,968 | $265,389 | $4,930 | $26,490 | flat | 234 % | 48 (48 / 0) | 46 % | 5.82 | 29 % |

**Primaries: the three canonical downside metrics, with peak and trough instants**

| Symbol | Marked DD (peak → trough, UTC) | ≤ $40k | ≤ $35k (secondary) | Banked-capital DD, liquidation (high → trough) | ≤ $25k | Trade principal loss, liquidation (lot, date) | ≤ $25k | Realized-equity DD (peak → trough) | Worst lot (exit reason) | MAE median / P10 / worst |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | $18,970 (2020-02-12T20:57 → 2020-03-23T19:59) | pass | pass | $15,659 (2020-02-18 → 2020-03-23) | pass | $6,514 (lot 11, 2018-10-23) | pass | $13,471 (2022-03-29 → 2022-07-14) | −$6,514 lot 11 2018-10-12 → 2018-10-23 (protective stop gap) | −$2,102 / −$5,815 / −$6,514 |
| ITB | $22,805 (2020-02-21T14:33 → 2020-05-14T15:40) | pass | pass | $12,183 (2021-12-20 → 2022-11-04) | pass | $5,956 (lot 6, 2020-03-09) | pass | $10,581 (2020-02-26 → 2020-03-11) | −$5,956 lot 6 2020-03-02 → 2020-03-09 (protective stop gap) | −$1,414 / −$4,806 / −$5,956 |
| DE | $31,666 (2021-05-10T14:18 → 2021-06-17T16:24) | pass | pass | $14,198 (2016-01-04 → 2020-03-18) | pass | $14,198 (lot 1, 2020-03-18) | pass | $600 (2022-06-13 → 2022-07-11) | −$600 lot 7 2022-06-24 → 2022-07-11 (maximum hold) | −$4,211 / −$9,822 / −$14,155 |
| DIS | $22,441 (2020-03-10T19:59 → 2020-03-18T13:30) | pass | pass | $19,222 (2016-01-04 → 2020-03-18) | pass | $19,222 (lot 1, 2020-03-18) | pass | $19,222 (2016-01-04 → 2020-03-18) | −$19,222 lot 1 2020-03-10 → 2020-03-18 (protective stop) | −$3,962 / −$8,441 / −$19,222 |
| IYT | $16,222 (2022-08-16T18:17 → 2022-10-21T14:35) | pass | pass | $10,085 (2022-06-09 → 2022-07-14) | pass | $5,495 (lot 15, 2020-06-15) | pass | $9,083 (2022-06-09 → 2022-07-13) | −$5,495 lot 15 2020-06-12 → 2020-06-15 (protective stop gap) | −$2,738 / −$3,547 / −$5,495 |
| VGT | $25,611 (2019-05-01T15:44 → 2020-03-23T15:44) | pass | pass | $12,879 (2019-05-23 → 2020-03-23) | pass | $12,879 (lot 2, 2020-03-23) | pass | $0 (2016-01-04 → 2016-01-04) | $1,684 lot 4 2022-05-20 → 2022-06-10 (trailing stop) | −$2,939 / −$11,158 / −$12,835 |
| GDX | $26,396 (2021-10-22T14:15 → 2022-11-03T18:05) | pass | pass | $17,944 (2021-11-01 → 2022-11-03) | pass | $6,345 (lot 36, 2022-07-14) | pass | $16,621 (2021-11-01 → 2022-11-02) | −$6,079 lot 45 2023-02-21 → 2023-02-24 (maximum hold) | −$1,640 / −$4,548 / −$6,298 |

**Primaries: trade statistics.** Exit reasons, per-lot MAE ($, %, timestamp) and peak-to-trough giveback are in
`trades/<SYM>-P.csv`.

| Symbol | Mean / median lot net | Largest win / loss | Hold, calendar days (mean / max) | Hold, sessions (mean / max) | Invested sessions of 2,264 | Years with entries (of 9) | Years without any entry or exit | Longest losing streak (lots, sum) | Hold mode (tail stress) |
|---|---|---|---|---|---:|---:|---|---|---|
| COPX | $3,104 / $2,602 | $31,387 / −$6,514 | 11.5 / 42 | 7.91 / 29 | 766 | 8 | 2016 | 2 (−$4,960, 2017-05-05 → 2017-06-15) | adaptive (bound 24 d) |
| ITB | $8,350 / $381 | $51,335 / −$5,956 | 65.65 / 447 | 45.3 / 306 | 1065 | 8 | 2017 | 2 (−$510, 2018-02-06 → 2018-03-19) | legacy (bound 10 d) |
| DE | $21,283 / $4,830 | $126,831 / −$600 | 72.22 / 329 | 49.89 / 227 | 458 | 3 | 2016, 2017, 2018, 2019, 2024 | 1 (−$70, 2020-04-13 → 2020-05-01) | legacy (bound 16 d) |
| DIS | $4,336 / $2,801 | $27,601 / −$19,222 | 20.71 / 49 | 14.48 / 32 | 325 | 5 | 2016, 2017, 2018, 2019 | 2 (−$8,754, 2022-05-03 → 2022-07-12) | adaptive (bound 30 d) |
| IYT | $3,200 / $644 | $21,944 / −$5,495 | 19.78 / 89 | 13.37 / 61 | 388 | 4 | 2016, 2017, 2021 | 2 (−$6,314, 2020-03-06 → 2020-03-11) | legacy (bound 26 d) |
| VGT | $17,992 / $16,209 | $46,136 / none | 150.25 / 323 | 103.25 / 222 | 834 | 5 | 2016, 2017 | none | disabled (bound 60 d) |
| GDX | $4,874 / −$141 | $37,564 / −$6,079 | 18.31 / 108 | 12.63 / 72 | 654 | 8 | 2024 | 6 (−$12,484, 2021-11-23 → 2022-10-13) | legacy (bound 3 d) |

**Primaries: annual marked net change.** Each cell is the year's change in marked net, with lots entered in parentheses.
A year can move with 0 entries because a lot was carried from the previous year. All years are shown, including those with
no lot. Realized-only columns are in `annual/`.

| Symbol (marked net change, lots entered) | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | Losing years |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| COPX | 0 (no lot) | +$18,100 (5) | +$10,385 (12) | +$38,965 (10) | +$43,642 (16) | +$70,009 (12) | +$38,669 (21) | +$17,155 (4) | +$24,308 (6) | 0 |
| ITB | +$3,900 (1) | +$51,341 (0) | −$1,952 (3) | +$26,775 (1) | +$37,354 (6) | +$30,768 (4) | −$389 (3) | +$26,895 (3) | +$17,357 (2) | 2 |
| DE | 0 (no lot) | 0 (no lot) | 0 (no lot) | 0 (no lot) | +$102,447 (4) | +$55,418 (1) | +$42,416 (4) | −$8,731 (0) | 0 (no lot) | 1 |
| DIS | 0 (no lot) | 0 (no lot) | 0 (no lot) | 0 (no lot) | +$34,299 (9) | −$316 (1) | +$35,346 (8) | +$22,819 (2) | −$1,083 (1) | 2 |
| IYT | 0 (no lot) | 0 (no lot) | +$1,342 (2) | +$8,620 (0) | +$50,634 (14) | 0 (no lot) | +$3,486 (10) | +$27,616 (1) | −$5,301 (0) | 1 |
| VGT | 0 (no lot) | 0 (no lot) | +$6,664 (1) | +$14,929 (0) | +$62,556 (2) | −$3,414 (0) | +$3,897 (3) | +$43,274 (1) | +$7,384 (1) | 1 |
| GDX | +$5,614 (2) | +$22,727 (11) | +$22,152 (2) | +$2,236 (1) | +$135,752 (10) | +$19,951 (6) | +$9,055 (11) | +$16,480 (5) | 0 (no lot) | 0 |

**All frozen candidates.** P is the primary; A1 and A2 are the alternates. Every candidate has a distinct funded-lot
ledger.

| Symbol | Role | Label | Phenotype | Rank (robust order) | Qualified 40/25/25 | Qualified $35k | Robust net (selection) | Confirmation P10 | Nominal net | Marked DD | BD liq | PL liq | Lots | Win rate |
|---|---|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| COPX | P | `C24/D/refine/D.D0/R103#2 robust` | `rc1-8edb911cee427540` | 1 | yes | yes | $234,376 | $224,056 | $261,233 | $18,970 | $15,659 | $6,514 | 86 | 72 % |
| COPX | A1 | `C24/D/refine/D.C1/R103#1 profit` | `rc1-966c9c8ae7cd902d` | 75 | yes | yes | $198,080 | $177,410 | $304,008 | $18,012 | $13,329 | $5,487 | 97 | 61 % |
| COPX | A2 | `C24/D/refine/D.D0/R107#3 balanced` | `rc1-9b8d81869509b27c` | 5 | yes | yes | $231,447 | $220,183 | $215,362 | $21,647 | $18,057 | $5,517 | 85 | 64 % |
| ITB | P | `C24/D/refine/D.B1/R107#2 robust` | `rc2-33ee42500f44d770` | 1 | yes | yes | $138,567 | $113,531 | $192,049 | $22,805 | $12,183 | $5,956 | 23 | 57 % |
| ITB | A1 | `C24/D/refine/D.B1/R108#1 profit` | `rc1-ade3d34f0181cec3` | 36 | yes | NO | $106,321 | $85,741 | $207,920 | $24,852 | $10,899 | $5,956 | 25 | 56 % |
| ITB | A2 | `C24/D/refine/D.B1/R106#3 balanced` | `rc1-b8bfa44af31cb31d` | 153 | yes | yes | $81,560 | $76,773 | $88,511 | $16,270 | $10,161 | $6,454 | 26 | 77 % |
| DE | P | `C24/D/refine/D.A1/R105#2 robust` | `rc1-4a985757632f1489` | 1 | yes | yes | $180,210 | $173,934 | $191,551 | $31,666 | $14,198 | $14,198 | 9 | 67 % |
| DE | A1 | `C24/D/refine/D.B0/R105#1 profit` | `rc2-f83bed86db823263` | 396 | yes | NO | $84,048 | $56,009 | $227,441 | $29,076 | $16,670 | $6,993 | 26 | 62 % |
| DE | A2 | `C24/D/broad/D.B1/R104#2 robust` | `rc1-b52cd3f0dd03acc5` | 196 | yes | yes | $132,034 | $124,546 | $145,591 | $18,863 | $11,615 | $10,793 | 14 | 71 % |
| DIS | P | `C24/D/refine/D.D0/R104#2 robust` | `rc2-165a9b9c30304401` | 1 | yes | yes | $87,623 | $84,332 | $91,065 | $22,441 | $19,222 | $19,222 | 21 | 67 % |
| DIS | A1 | `C24/D/refine/D.B1/R103#1 profit` | `rc1-279a7e97b8b48bfb` | 391 | yes | yes | $25,821 | $4,534 | $145,114 | $15,998 | $12,271 | $9,426 | 21 | 76 % |
| DIS | A2 | `C24/D/refine/D.B0/R107#2 robust` | `rc1-ea547fd84bd414c8` | 2 | yes | yes | $87,466 | $84,595 | $91,766 | $22,368 | $19,149 | $19,149 | 21 | 67 % |
| IYT | P | `C24/D/refine/D.B0/R106#2 robust` | `rc1-0f5065b22a890100` | 1 | yes | yes | $82,538 | $75,925 | $86,397 | $16,222 | $10,085 | $5,495 | 27 | 56 % |
| IYT | A1 | `C24/D/refine/D.D0/R107#1 profit` | `rc1-946564b5ea3a1a18` | 394 | yes | yes | $47,756 | $34,505 | $138,287 | $15,347 | $10,423 | $4,446 | 41 | 68 % |
| IYT | A2 | `C24/D/broad/D.D1/R102#1 profit` | `rc2-8b3820e119835ed3` | 234 | yes | yes | $63,636 | $49,874 | $93,464 | $12,250 | $6,701 | $6,701 | 18 | 89 % |
| VGT | P | `C24/D/refine/D.C0/R102#2 robust` | `rc2-0816a8235281780d` | 1 | yes | yes | $124,712 | $116,840 | $135,290 | $25,611 | $12,879 | $12,879 | 8 | 100 % |
| VGT | A1 | `C24/D/refine/D.C0/R107#1 profit` | `rc2-4bddb12e954f606a` | 149 | yes | yes | $89,853 | $61,395 | $168,692 | $21,967 | $12,735 | $12,735 | 13 | 92 % |
| VGT | A2 | `C24/D/refine/D.C1/R107#3 balanced` | `rc1-12d04643cd6bcb79` | 15 | yes | yes | $118,067 | $109,309 | $124,447 | $25,274 | $12,244 | $12,244 | 7 | 100 % |
| GDX | P | `C24/D/refine/D.B1/R107#2 robust` | `rc2-05ce8774e617d115` | 1 | yes | yes | $179,767 | $167,867 | $233,968 | $26,396 | $17,944 | $6,345 | 48 | 46 % |
| GDX | A1 | `C24/D/refine/D.B1/R105#1 profit` | `rc1-f666de7408238861` | 19 | yes | yes | $172,493 | $162,228 | $254,904 | $19,821 | $11,367 | $6,836 | 44 | 55 % |
| GDX | A2 | `C24/D/refine/D.A1/R103#2 robust` | `rc1-d1e3c13ed3bb8aae` | 23 | yes | yes | $167,960 | $154,129 | $203,627 | $18,779 | $11,663 | $11,663 | 20 | 85 % |

**Observations:**
- **The three caps barely bind at the frozen centres.** The largest primary marked DD is DE's $31.7k, the largest BD is
  DIS's $19.2k and the largest PL is DIS's $19.2k. The binding constraint is in the neighbourhood (Q3 P90), not at the
  centre (§7).
- **Activity varies by an order of magnitude** under one common search: 8 lots (VGT) to 86 lots (COPX), and 14 % (DIS) to
  47 % (ITB) of sessions invested. No activity threshold acts anywhere (standard §2.6). Low lot counts make DE's and VGT's
  statistics fragile: DE's profit factor of 260 comes from 3 small losing lots.
- **Ordering by robust net differs from ordering by nominal net.** ITB's and GDX's centres sit $53–54k above their
  robust value, so their parameter neighbourhoods are less flat. DIS's and IYT's sit within $4k, so their neighbourhoods
  are flatter.
- **Actual-profit alternates (A1) often earn more at the centre with a much lower robust net:** DIS A1 $145k nominal vs
  $26k robust; IYT A1 $138k vs $48k; DE A1 $227k vs $84k. This is exactly the overfitting the robust-profit rule is meant
  to avoid.
- **The historical references are not comparable selections** (AD8; evaluated after the freeze, report-only). N/original's
  D1·VGT book run standalone on VGT nets $96k ($23.1k DD) against this study's VGT primary $135,290. Its D1·GDX book
  on GDX nets $164k ($27.1k DD) against $233,968. Their ancestry includes incumbents chosen with 2025–2026 in view:

| Reference | Selection history | Net | Marked DD | BD liq | PL liq | Lots | 40/25/25 |
|---|---|---:|---:|---:|---:|---:|---|
| N/original D1·VGT book (standalone on VGT) | N/original (`research/vg-l0-full-joint/FROZEN_SELECTION.json (4080d4b1ca4db932…) C24/informed/GD.VB/R2#1 profit`) — chosen with 2025–2026 in view at earlier stages | $96,150 | $23,075 | $12,595 | $12,419 | 11 | within |
| N/original D1·GDX book (standalone on GDX) | N/original (`research/vg-l0-full-joint/FROZEN_SELECTION.json (4080d4b1ca4db932…) C24/informed/GD.VB/R2#1 profit`) — chosen with 2025–2026 in view at earlier stages | $163,925 | $27,053 | $20,108 | $12,365 | 37 | within |

## 7. Risk and robustness findings

**Neighbourhoods of the primaries.** Selection uses 2 × 128 draws and confirmation 3 × 128 independent draws.
Breach shares are at the $40k marked-DD cap, with Wilson 95 % intervals.

| Symbol | Selection: robust = (median + P10)/2 | median / P10 | P90 marked DD | Neighbours > $40k (share, 95 % interval) | Confirmation: robust | P10 | P90 marked DD | P90 PL liq | P90 BD liq | Robust − nominal |
|---|---:|---|---:|---|---:|---:|---:|---:|---:|---:|
| COPX | $234,376 | $243,395 / $225,358 | $28,838 | 10/256 (3.9 %, 2.1 %–7.0 %) | $233,438 | $224,056 | $29,042 | $12,669 | $24,825 | −$26,857 |
| ITB | $138,567 | $156,198 / $120,936 | $31,702 | 7/256 (2.7 %, 1.3 %–5.5 %) | $134,040 | $113,531 | $32,395 | $5,956 | $20,166 | −$53,482 |
| DE | $180,210 | $184,903 / $175,517 | $35,156 | 28/256 (10.9 %, 7.7 %–15.3 %) | $179,670 | $173,934 | $34,854 | $19,052 | $19,052 | −$11,341 |
| DIS | $87,623 | $90,761 / $84,485 | $23,354 | 0/256 (0.0 %, 0.0 %–1.5 %) | $87,333 | $84,332 | $23,440 | $20,021 | $20,121 | −$3,441 |
| IYT | $82,538 | $89,155 / $75,922 | $22,996 | 0/256 (0.0 %, 0.0 %–1.5 %) | $82,403 | $75,925 | $23,487 | $6,806 | $16,128 | −$3,858 |
| VGT | $124,712 | $130,627 / $118,797 | $33,227 | 15/256 (5.9 %, 3.6 %–9.4 %) | $123,373 | $116,840 | $33,146 | $16,510 | $21,049 | −$10,579 |
| GDX | $179,767 | $195,394 / $164,139 | $28,449 | 6/256 (2.3 %, 1.1 %–5.0 %) | $181,487 | $167,867 | $27,876 | $10,150 | $19,327 | −$54,201 |

- **Selection and confirmation agree closely** for every symbol: robust nets within 4 %, P90 DD within $0.7k. The
  selection families are not lucky draws.
- **DE's neighbourhood is the riskiest.** Its P90 marked DD is $35k, and 10.9 % of neighbours breach $40k. At C24 only
  256 of DE's 511 members would pass the secondary $35k rule, against 495 at 40/25/25.
- **COPX's neighbourhood BD P90 ($24.8k) sits just under its $25k cap.** COPX's failures at C24 are all on "Q3 P90 BD".
- **C24 qualification (all members):**

| Symbol | Stage | Members | Qualified 40/25/25 | Qualified $35k (secondary) | Failure reasons (40/25/25) |
|---|---|---:|---:|---:|---|
| COPX | broad | 192 | 188 | 192 | Q3 p90 BD > limit: 4 |
| COPX | refine | 304 | 299 | 304 | Q3 p90 BD > limit: 5 |
| ITB | broad | 212 | 204 | 194 | Q4 p10 ≤ 0: 7; Q3 p90 BD > limit: 1 |
| ITB | refine | 324 | 311 | 247 | Q3 p90 BD > limit: 7; Q4 p10 ≤ 0: 4; Q5 10 bps net ≤ 0: 2; Q3 p90 DD > limit: 1 |
| DE | broad | 192 | 186 | 116 | Q4 p10 ≤ 0: 4; Q3 p90 DD > limit: 2 |
| DE | refine | 319 | 309 | 140 | Q4 p10 ≤ 0: 8; Q3 p90 DD > limit: 2 |
| DIS | broad | 192 | 159 | 155 | Q4 p10 ≤ 0: 30; Q3 p90 BD > limit: 8; Q3 p90 PL > limit: 2 |
| DIS | refine | 322 | 298 | 299 | Q4 p10 ≤ 0: 23; Q3 p90 BD > limit: 3 |
| IYT | broad | 216 | 215 | 213 | Q5 10 bps BD > limit: 1 |
| IYT | refine | 340 | 332 | 333 | Q4 p10 ≤ 0: 7; Q3 p90 BD > limit: 1 |
| VGT | broad | 192 | 189 | 168 | Q3 p90 BD > limit: 3 |
| VGT | refine | 310 | 306 | 283 | Q4 p10 ≤ 0: 4 |
| GDX | broad | 192 | 189 | 186 | Q3 p90 BD > limit: 3 |
| GDX | refine | 324 | 317 | 322 | Q3 p90 BD > limit: 6; Q4 p10 ≤ 0: 1 |

**Cost, interest and stop stresses of the frozen candidates.** These are the sealed C24 evaluations; only Q5 at 10 bps
gates, the rest are report-only. Lots are path-dependent, so a stressed net can exceed the nominal one.

| Symbol | Role | Nominal (5 bps) net / DD | cost 0 bps: net / DD | cost 2 bps: net / DD | cost 10 bps: net / DD | cost 20 bps: net / DD | interest 14%: net / DD | stop slippage +10 bps: net / DD | stop slippage +25 bps: net / DD | next-open stops: net / DD |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | P | $261,233 / $18,970 | $270,080 / $18,284 | $266,540 / $18,558 | $217,238 / $19,656 | $239,945 / $21,027 | $257,240 / $19,127 | $217,380 / $19,662 | $204,992 / $20,699 | $263,918 / $18,342 |
| COPX | A1 | $304,008 / $18,012 | $313,999 / $17,222 | $310,002 / $17,538 | $294,027 / $18,802 | $274,095 / $20,379 | $295,362 / $18,292 | $294,072 / $18,810 | $279,167 / $20,006 | $298,502 / $18,924 |
| COPX | A2 | $215,362 / $21,647 | $262,342 / $20,911 | $256,366 / $21,206 | $247,217 / $22,464 | $231,898 / $24,208 | $248,794 / $21,869 | $207,505 / $22,373 | $195,719 / $23,715 | $257,383 / $21,455 |
| ITB | P | $192,049 / $22,805 | $194,537 / $22,505 | $193,521 / $22,625 | $189,784 / $23,105 | $185,278 / $23,704 | $180,014 / $22,912 | $190,009 / $23,128 | $186,948 / $23,611 | $190,380 / $22,682 |
| ITB | A1 | $207,920 / $24,852 | $210,499 / $24,539 | $209,397 / $24,664 | $205,295 / $25,164 | $177,522 / $23,664 | $196,017 / $24,958 | $205,964 / $25,201 | $203,029 / $25,724 | $207,018 / $25,074 |
| ITB | A2 | $88,511 / $16,270 | $89,961 / $15,978 | $88,883 / $16,095 | $85,819 / $16,563 | $84,303 / $17,146 | $87,188 / $16,344 | $85,818 / $16,571 | $81,778 / $17,022 | $86,542 / $17,161 |
| DE | P | $191,551 / $31,666 | $192,402 / $31,514 | $191,957 / $31,575 | $190,440 / $31,819 | $188,346 / $32,124 | $186,332 / $31,757 | $190,740 / $31,903 | $189,525 / $32,258 | $191,933 / $31,913 |
| DE | A1 | $227,441 / $29,076 | $230,305 / $28,690 | $229,159 / $28,844 | $194,800 / $27,386 | $72,881 / $27,031 | $190,730 / $27,300 | $225,270 / $29,475 | $222,014 / $30,073 | $228,852 / $29,493 |
| DE | A2 | $145,591 / $18,863 | $147,020 / $18,773 | $146,460 / $18,809 | $144,033 / $18,953 | $141,044 / $20,955 | $140,567 / $18,871 | $144,330 / $18,962 | $142,439 / $19,111 | $146,281 / $18,863 |
| DIS | P | $91,065 / $22,441 | $93,270 / $22,412 | $92,388 / $22,424 | $88,862 / $22,471 | $84,462 / $22,617 | $87,489 / $22,507 | $89,351 / $22,522 | $86,781 / $22,644 | $92,135 / $21,980 |
| DIS | A1 | $145,114 / $15,998 | $147,372 / $15,906 | $146,469 / $15,943 | $142,858 / $16,090 | $138,352 / $16,275 | $141,785 / $16,006 | $142,857 / $16,099 | $139,471 / $16,249 | $145,492 / $16,064 |
| DIS | A2 | $91,766 / $22,368 | $93,972 / $22,339 | $93,089 / $22,351 | $89,562 / $22,398 | $85,161 / $22,544 | $88,199 / $22,434 | $90,053 / $22,449 | $87,482 / $22,571 | $92,375 / $22,368 |
| IYT | P | $86,397 / $16,222 | $89,201 / $15,926 | $88,079 / $16,045 | $83,596 / $16,518 | $78,002 / $17,480 | $82,008 / $16,576 | $83,594 / $16,529 | $79,390 / $17,249 | $85,618 / $17,735 |
| IYT | A1 | $138,287 / $15,347 | $142,550 / $14,956 | $140,844 / $15,113 | $134,028 / $15,738 | $118,238 / $16,519 | $132,090 / $15,462 | $134,422 / $15,646 | $128,625 / $16,093 | $134,669 / $16,980 |
| IYT | A2 | $93,464 / $12,250 | $95,373 / $12,151 | $94,609 / $12,191 | $91,557 / $12,349 | $87,940 / $12,546 | $89,735 / $12,513 | $91,754 / $12,359 | $89,189 / $12,522 | $93,955 / $12,329 |
| VGT | P | $135,290 / $25,611 | $136,205 / $25,510 | $135,839 / $25,551 | $134,376 / $25,712 | $132,551 / $25,913 | $125,411 / $25,883 | $134,433 / $25,737 | $133,146 / $25,927 | $135,402 / $25,611 |
| VGT | A1 | $168,692 / $21,967 | $170,153 / $21,872 | $169,568 / $21,910 | $167,233 / $22,062 | $164,320 / $22,252 | $155,780 / $22,279 | $167,289 / $22,078 | $165,184 / $22,245 | $168,199 / $21,967 |
| VGT | A2 | $124,447 / $25,274 | $125,253 / $25,174 | $124,931 / $25,214 | $123,642 / $25,374 | $122,033 / $25,573 | $114,461 / $25,635 | $123,697 / $25,398 | $122,571 / $25,584 | $124,831 / $25,276 |
| GDX | P | $233,968 / $26,396 | $231,429 / $24,697 | $229,366 / $25,091 | $229,047 / $27,379 | $223,031 / $28,967 | $226,881 / $26,807 | $231,564 / $26,504 | $227,958 / $26,667 | $233,878 / $26,304 |
| GDX | A1 | $254,904 / $19,821 | $259,590 / $19,328 | $257,715 / $19,526 | $250,223 / $20,314 | $213,036 / $21,298 | $247,170 / $20,101 | $252,192 / $19,930 | $218,459 / $20,093 | $254,682 / $19,730 |
| GDX | A2 | $203,627 / $18,779 | $205,848 / $18,686 | $204,959 / $18,723 | $201,409 / $18,872 | $196,979 / $19,349 | $199,345 / $19,083 | $201,703 / $18,884 | $198,817 / $19,041 | $202,180 / $18,714 |

- **No stress pushes any frozen candidate over $40k DD.** Primaries keep 90–98 % of their nominal net at 20 bps per side
  (COPX 92 %, ITB 96 %, DE 98 %, DIS 93 %, IYT 90 %, VGT 98 %, GDX 95 %). 14 % interest costs 1.5–7.3 %.
- **Fragile alternates:** DE A1 falls from $227k to $73k at 20 bps; GDX A1 and COPX A1 fall by $42k and $30k.

**Maximum-hold-window tail stress on pre-2016 daily history** (AD9; report-only; disjoint from every door; daily
resolution).
- The stress buys a $100,000 lot at every session close and holds it over the candidate's maximum-hold window, ignoring the
  book's entry rule and stops. It is a stress path, not a backtest.
- For cells with the hold disabled (C0/C1) the window is a declared 60-day bound. Their real exposure is bounded by the
  protective stop.
- For adaptive holds it is the extended hold.

| Symbol | Reference history | Role | Hold mode (bound, calendar days) | Entries | Loss at hold end: P95 / worst (date) | Loss at the worst daily low inside the window (date) |
|---|---|---|---|---:|---|---|
| COPX | 2010-04-20 → 2015-12-31 | P | adaptive (24) | 1,437 | $16,222 / $31,350 (2011-09-09) | $34,890 (2011-09-16) |
| COPX | 2010-04-20 → 2015-12-31 | A1 | disabled (60) | 1,437 | $24,518 / $41,920 (2011-08-01) | $43,174 (2015-06-25) |
| COPX | 2010-04-20 → 2015-12-31 | A2 | adaptive (22) | 1,437 | $15,988 / $29,976 (2011-08-31) | $34,872 (2011-09-15) |
| ITB | 2006-05-05 → 2015-12-31 | P | legacy (10) | 2,432 | $10,595 / $32,282 (2008-11-10) | $38,344 (2008-11-11) |
| ITB | 2006-05-05 → 2015-12-31 | A1 | legacy (7) | 2,432 | $8,809 / $28,311 (2008-11-13) | $32,455 (2008-11-14) |
| ITB | 2006-05-05 → 2015-12-31 | A2 | legacy (25) | 2,432 | $16,157 / $43,725 (2008-10-01) | $50,735 (2008-11-04) |
| DE | 2006-01-03 → 2015-12-31 | P | legacy (16) | 2,517 | $10,513 / $40,336 (2008-09-22) | $46,653 (2008-09-22) |
| DE | 2006-01-03 → 2015-12-31 | A1 | legacy (6) | 2,517 | $6,550 / $28,465 (2008-09-26) | $31,563 (2008-09-30) |
| DE | 2006-01-03 → 2015-12-31 | A2 | legacy (16) | 2,517 | $10,513 / $40,336 (2008-09-22) | $46,653 (2008-09-22) |
| DIS | 2006-01-03 → 2015-12-31 | P | adaptive (30) | 2,517 | $10,777 / $31,875 (2008-09-26) | $39,114 (2008-09-19) |
| DIS | 2006-01-03 → 2015-12-31 | A1 | legacy (21) | 2,517 | $8,726 / $33,704 (2008-09-19) | $38,903 (2008-09-19) |
| DIS | 2006-01-03 → 2015-12-31 | A2 | legacy (27) | 2,517 | $10,535 / $31,251 (2008-09-30) | $39,084 (2008-09-19) |
| IYT | 2006-01-03 → 2015-12-31 | P | legacy (26) | 2,517 | $9,845 / $32,180 (2009-02-09) | $34,031 (2008-09-19) |
| IYT | 2006-01-03 → 2015-12-31 | A1 | adaptive (29) | 2,517 | $10,421 / $32,222 (2009-02-06) | $34,216 (2009-02-09) |
| IYT | 2006-01-03 → 2015-12-31 | A2 | adaptive (43) | 2,517 | $12,600 / $33,563 (2008-09-11) | $36,828 (2008-09-19) |
| VGT | 2006-01-03 → 2015-12-31 | P | disabled (60) | 2,517 | $12,865 / $40,035 (2008-08-28) | $42,469 (2008-09-26) |
| VGT | 2006-01-03 → 2015-12-31 | A1 | disabled (60) | 2,517 | $12,865 / $40,035 (2008-08-28) | $42,469 (2008-09-26) |
| VGT | 2006-01-03 → 2015-12-31 | A2 | disabled (60) | 2,517 | $12,865 / $40,035 (2008-08-28) | $42,469 (2008-09-26) |
| GDX | 2006-05-22 → 2015-12-31 | P | legacy (3) | 2,421 | $5,789 / $28,190 (2008-10-20) | $30,710 (2008-10-20) |
| GDX | 2006-05-22 → 2015-12-31 | A1 | legacy (5) | 2,421 | $7,348 / $26,610 (2008-10-20) | $34,746 (2008-10-20) |
| GDX | 2006-05-22 → 2015-12-31 | A2 | legacy (26) | 2,421 | $16,274 / $52,357 (2008-10-01) | $54,241 (2008-09-29) |

- In the 2008 crash (2011 for COPX, which started in 2010), a passive $100k lot over these windows could lose $26k–$52k by
  the window end, and $31k–$54k at the worst daily low. This is far beyond the primaries' worst realized lots in
  2016–2024 (at most $19.2k).
- The frozen books contain stops and entry filters that this stress ignores. Even so, a 2008-like episode is the scenario
  where the $25k principal-loss cap is most likely to bind. The stress therefore marks a risk outside the 2016–2024 sample,
  not a measured loss.

**Other §5.9 items:**
- Open-lot share at 2024-12-31: COPX −1 % and VGT +7 % of net; all other primaries are flat.
- Per-lot MAE distributions are in the risk table and in `trades/`.
- The fold primaries' next-slice neighbourhoods are in `robustness/folds.csv`.

## 8. Chronological evidence (fold slices, sequential verdicts)

Each cutoff's primary was selected on data through the cutoff, sealed and committed. It was then evaluated on the next
development slice (official GPU, continuous run from 2016-01-04, slice P&L and DD from the cutoff close). The sequential
path chains the three fold primaries (C19 → 2020–21, C21 → 2022–23, C23 → 2024), with a 5 bps-of-$100k charge per lot
closed or adopted at a switch.

- **Verdict:** supported iff every fold produced a primary, sequential net > 0, and sequential DD ≤ $40,000.
- **Labels:** chronological fold slices inside the development window; previously examined history, not validation.

| Symbol | C19 primary → slice 2020–21: net / DD | C21 primary → slice 2022–23: net / DD | C23 primary → slice 2024: net / DD | Sequential net / DD | Phenotype switch charges | Verdict (arm D) | Arm D-A (A0 only) net / DD, verdict |
|---|---|---|---|---|---:|---|---|
| COPX | `D/D.A1/R108#2 robust` $118,479 in training → +$13,778 / $43,507 (17 lots) **>$40k** | `D/D.B0/R107#2 robust` $184,484 in training → +$45,764 / $23,261 (29 lots) | `D/D.D0/R108#2 robust` $192,471 in training → +$26,015 / $9,687 (6 lots) | +$85,506 / $43,507 (C19 (minute reset drawdown inside the slice)) | $50 | **unsupported** | +$69,468 / $60,232, unsupported |
| ITB | `D/D.D1/R104#2 robust` $93,720 in training → +$28,523 / $51,006 (10 lots) **>$40k** | `D/D.B1/R104#2 robust` $160,123 in training → −$50,375 / $50,424 (6 lots) **>$40k** | `D/D.C0/R102#2 robust` $166,135 in training → −$19,018 / $35,973 (1 lot) | −$40,970 / $85,420 (C23 (from an earlier peak across the boundary)) | $100 | **unsupported** | +$18,964 / $68,423, unsupported |
| DE | `D/D.D0/R108#2 robust` $118,210 in training → +$44,880 / $47,808 (25 lots) **>$40k** | `D/D.B0/R108#5 profit order` $181,484 in training → +$15,715 / $25,662 (6 lots) | `D/D.B0/R103#2 robust` $186,736 in training → $0 / $0 (0 lots) | +$60,596 / $47,808 (C19 (minute reset drawdown inside the slice)) | $0 | **unsupported** | +$86,049 / $32,306, supported |
| DIS | `D/D.B0/R104#3 balanced` $60,645 in training → −$35,308 / $57,821 (53 lots) **>$40k** | `D/D.A1/R104#2 robust` $78,837 in training → −$14,032 / $27,795 (10 lots) | `D/D.D0/R108#2 robust` $95,220 in training → −$652 / $8,577 (1 lot) | −$50,092 / $65,516 (C21 (from an earlier peak across the boundary)) | $100 | **unsupported** | −$28,542 / $57,366, unsupported |
| IYT | `D/D.D1/R106#2 robust` $41,365 in training → −$11,796 / $38,642 (19 lots) | `D/D.B0/R108#2 robust` $102,071 in training → −$34,853 / $41,327 (4 lots) **>$40k** | `D/D.D0/R105#2 robust` $94,398 in training → −$9,717 / $25,300 (1 lot) | −$56,466 / $63,884 (C23 (from an earlier peak across the boundary)) | $100 | **unsupported** | −$30,992 / $55,041, unsupported |
| VGT | `D/D.D1/R105#2 robust` $93,743 in training → +$58,284 / $49,047 (4 lots) **>$40k** | `D/D.C1/R106#2 robust` $117,738 in training → −$24,388 / $64,930 (1 lot) **>$40k** | `D/D.C0/R108#2 robust` $123,114 in training → +$6,984 / $22,657 (1 lot) | +$40,680 / $65,516 (C21 (from an earlier peak across the boundary)) | $200 | **unsupported** | +$47,082 / $55,648, unsupported |
| GDX | `D/D.C1/R104#2 robust` $84,114 in training → −$7,261 / $22,391 (9 lots) | `D/D.A0/R105#2 robust` $175,808 in training → +$3,100 / $34,511 (11 lots) | `D/D.D1/R102#4 profit order` $240,850 in training → $0 / $0 (0 lots) | −$4,161 / $50,322 (C21 (from an earlier peak across the boundary)) | $0 | **unsupported** | +$13,804 / $47,389, unsupported |

- **0 of 7 symbols are supported** (H2 fails everywhere). Every fold of every symbol did produce a qualified primary.
- **Failure modes:**
  - Net loss over the chain: ITB, DIS, IYT, GDX.
  - Sequential drawdown above $40k with a positive net: COPX by $3.5k, DE by $7.8k, VGT by $25.5k.
  - Slices above $40k DD: C19 for COPX, ITB, DE, DIS and VGT; C21 for ITB, IYT and VGT.
- **Training-to-slice decay is severe.** C21 primaries earned $79k–$184k on 2016–2021, then made −$50k to +$46k on
  2022–23. The 2024 slice was nearly inactive: DE's and GDX's C23 primaries entered no lot, and ITB, DIS, IYT and VGT
  entered one lot each.
- **Plain D1 (D-A, report-only) is supported only for DE** (+$86k, $32.3k). Its verdict never nominates.
- **Interpretation.** At these budgets the procedure finds locally robust, high in-sample profit, but the profit does not
  carry forward reliably across regimes. 2020's crash-and-recovery dominates most symbols' training nets. Assignment 03's
  pool screen should treat the frozen primaries as fixed research inputs, and should weigh pooling's diversification
  against this weak single-symbol chronology. It should not read the standalone ranking as a forecast.

## 9. Negative, infeasible and blocked results

- **Chronological support:** none for any symbol (§8). The candidates are research baselines, not deployment-qualified
  (`frozen_candidates.json` `deploymentLabel`).
- **Non-qualified members:** every symbol had some at C24. The main reasons are Q4 (confirmation P10 ≤ 0) and Q3 (P90 BD
  above $25k); counts are in the C24 table in §7 and all cutoffs are in `robustness/qualification.csv`. They are preserved
  with reasons in the sealed qualification records. Infeasible lanes and fits are in the archives and convergence records.
- **No symbol is infeasible, diagnostic-only, missing or blocked.** `missing` is null for all seven.
- **Coverage-limited lanes:** C23 COPX has one lane that stopped on "class trigger only beyond NL0's cap" (performance
  converged; behaviour classes still growing), disclosed.
- **Engineering incidents, all before the freeze:**
  - E2's first form failed on sessions without a closing-print bar; it now discloses them, the canonical rule.
  - E5's first attempt killed the child after it had already finished; the kill is now event-driven. The failed record is
    kept.
  - E7 has one environmental npm-test failure (VGT/GDX vintages of another branch); explained in `VERIFY.md`.
- **Blocked for later stages:** the 2-slot pool engine blocks assignment 03 (`NEXT.md` §2). Nothing in assignment 01 was
  blocked.

## 10. Limitations and evidence labels

- **Training only.** Every number here is 2016–2024 development evidence. Fold slices are inside development and were
  previously examined. Nothing is validation, prospective or out-of-sample evidence in the standard's sense (§1.15–§1.16).
- **Local convergence.** "Converged by the frozen rules" is NL0's local stopping, not a global optimum. The search space is
  Study 8's D1 box with Assignment 2's RC 1/RC 2 controls; other D1 families were not searched (none were authorized).
- **Thin samples.**
  - DE (9 lots), VGT (8 lots) and DIS/ITB (about 21–23 lots) have wide sampling uncertainty.
  - 2020 dominates several symbols.
  - Win rate and profit factor are reported for closed lots only. "Undefined" means there was no losing lot; it is not a
    zero.
- **Execution realism.**
  - 5 bps per side is the canonical model. For COPX (30 % minute coverage) and IYT it may understate real slippage on a
    $100,000 order (see the stresses).
  - Fills use minute bars, with no order-book or queue model.
  - GDX's 2020-03-18 closing proxy is 5.2 % off.
- **Risk metrics** are exact minute-sampled engine metrics, with no proxies. They are screens, not guarantees of future
  maximum loss.
  - Strict-tracker DD starts on 2016-01-04, the first session; there is no pre-2016 state.
  - The tail stress is daily and ignores the stops.
- **Signal trace.** The D1 book arms only while flat, so the traces do not contain the opportunities that would have
  arisen while a lot was held, or the dip-arming instant (`NEXT.md` §1).
- **Validation end.** The brief's 2026-10-23 differs from R1's 2026-10-30. It is recorded (AD7) and does not affect this
  assignment.

## 11. Next assignment recommendation

Assignment 02 (training-only opportunity and contention analysis) can start from these frozen inputs without new search.
See `NEXT.md`:
- Per symbol, the primary's decision/fill/exit events (`signals/`) and virtual holding intervals (`trades/`).
- In the accepted pooled engine each D1 book is a virtual standalone book and the pool only funds, so these streams are
  exactly the contention inputs.
- If independent eligibility (opportunities while a lot is held, arming instants) is wanted, add an observe-only hook first.
  The hook would replay the frozen `ShadowBook` and record arming intervals plus a stateless would-arm detector. Its parity
  test is a byte-identical own ledger.
- Before assignment 03, the user needs to decide on the 2-slot pool engine: N-slot GPU engineering with a new acceptance,
  a pairs-only screen, or an approved non-official CPU screen.
- Carry the chronological result forward. Pool screening should report each pool's own chronological check, because single
  symbols do not pass one here.

## 12. Files

| Path | Contents |
|---|---|
| `REPORT.md`, `PROTOCOL.md` (frozen), `AMENDMENTS.md` (none), `STANDARD_ADOPTION.json`, `SCHEMA.md` | this report; the frozen design; the adoption manifest; columns and units of every machine-readable output |
| `manifest.json` | run identity, git base/head, commands, data hashes/coverage, engine/optimizer fingerprints, economics, risk, dates, seeds/budgets, execution status |
| `DATA_AUDIT.json` / `.csv`, `data/DOOR_PINS.json` | per-symbol audit, reuse decision, door pins |
| `standalone_summary.csv` | the seven-symbol table (one row per symbol: primary, alternates' ids, robust/nominal, risk flags, costs/interest, activity, chronology, counts) |
| `frozen_candidates.json` (sealed), `frozen_candidates_reproduce.json` | full parameter JSON (`cfg`), `cfgSha256`, roles, qualification gates, training evidence and reasons; per-candidate reproduction inputs and commands |
| `trades/`, `annual/`, `signals/` | per candidate `<SYM>-<role>.csv` and `ALL_*.csv`; plus `REF-NORIG-*` references |
| `robustness/` | `convergence.csv`, `qualification.csv`, `selections.csv`, `folds.csv`, `sequential.csv`, `candidates-neighbourhood.csv`, `pareto-C24.json`, `tables.json` |
| `results/` | sealed stage records (search, rounds, qualification, refine-plan, selection, slices, sequential), `seals.jsonl`, GPU attestations, engineering gates, `diagnostics/{exports,references,tail-stress}.json` |
| `VERIFY.md`, `NEXT.md`, `RUN_COMMANDS.md`, `RESEARCH_RECOVERY.md`, `CHECKSUMS.sha256` | verification evidence; handoff; exact commands; checkpoint; SHA-256 of every delivered study file plus references to the local large data |
| `bundle/multi-security-d1-pool-assignment01-handoff.zip` | the compact handoff ZIP: everything above, the study code and tools, `IDENTITY.txt`, `EXCLUSIONS.txt`, and its own `CHECKSUMS.sha256`. The sealed search and qualification JSON (~440 MB) are excluded and listed with their sha256; they are in Git. |

**Reproduction.**
- Official stages: `RUN_COMMANDS.md`. The chain is `MSD1_PARALLEL=2 /bin/bash research/multi-security-d1-pool/chains/chain.sh
  C19 C21 C23 C24`; it is idempotent and sealed stages refuse to rerun.
- Each frozen result: `GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports`. This is the canonical CPU replay on D24,
  2016-01-04 → 2024-12-31, reconciled exactly. Per-candidate inputs are in `frozen_candidates_reproduce.json`.
- This report: `python3 -I tools/multi-security-d1-pool/report_tables.py tools/multi-security-d1-pool/REPORT.template.md
  research/multi-security-d1-pool/REPORT.md`. It fills the template's tables from the records above only.
- Local-only artifacts (git-ignored, not in the ZIP):
  - job archives `cache/jobs/<job>/archive.sqlite.zst` (verified zstd; `storage/JOB_ACTIONS.jsonl`);
  - doors `cache/doors/`;
  - logs `cache/logs/`;
  - canonical data `data/<SYM>/data.csv`.
