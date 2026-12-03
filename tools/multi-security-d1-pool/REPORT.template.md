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
  - Cost: **{{TOTAL_REQUESTED}} requested official GPU evaluations** in the searches; 113,447,538 including qualification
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

{{TABLE_BUDGET}}

Totals: **{{TOTAL_REQUESTED}} requested** ({{TOTAL_FRESH}} fresh) search evaluations, {{TOTAL_GPU_H}} GPU-job hours.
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

{{TABLE_PERF}}

**Primaries: the three canonical downside metrics, with peak and trough instants**

{{TABLE_RISK}}

**Primaries: trade statistics.** Exit reasons, per-lot MAE ($, %, timestamp) and peak-to-trough giveback are in
`trades/<SYM>-P.csv`.

{{TABLE_ACTIVITY}}

**Primaries: annual marked net change.** Each cell is the year's change in marked net, with lots entered in parentheses.
A year can move with 0 entries because a lot was carried from the previous year. All years are shown, including those with
no lot. Realized-only columns are in `annual/`.

{{TABLE_ANNUAL}}

**All frozen candidates.** P is the primary; A1 and A2 are the alternates. Every candidate has a distinct funded-lot
ledger.

{{TABLE_CANDIDATES}}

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
  D1·VGT book run standalone on VGT nets $96k ($23.1k DD) against this study's VGT primary {{REF_VGT_P}}. Its D1·GDX book
  on GDX nets $164k ($27.1k DD) against {{REF_GDX_P}}. Their ancestry includes incumbents chosen with 2025–2026 in view:

{{TABLE_REFS}}

## 7. Risk and robustness findings

**Neighbourhoods of the primaries.** Selection uses 2 × 128 draws and confirmation 3 × 128 independent draws.
Breach shares are at the $40k marked-DD cap, with Wilson 95 % intervals.

{{TABLE_NEIGHBOURHOOD}}

- **Selection and confirmation agree closely** for every symbol: robust nets within 4 %, P90 DD within $0.7k. The
  selection families are not lucky draws.
- **DE's neighbourhood is the riskiest.** Its P90 marked DD is $35k, and 10.9 % of neighbours breach $40k. At C24 only
  256 of DE's 511 members would pass the secondary $35k rule, against 495 at 40/25/25.
- **COPX's neighbourhood BD P90 ($24.8k) sits just under its $25k cap.** COPX's failures at C24 are all on "Q3 P90 BD".
- **C24 qualification (all members):**

{{TABLE_QUAL}}

**Cost, interest and stop stresses of the frozen candidates.** These are the sealed C24 evaluations; only Q5 at 10 bps
gates, the rest are report-only. Lots are path-dependent, so a stressed net can exceed the nominal one.

{{TABLE_STRESS}}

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

{{TABLE_TAIL}}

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

{{TABLE_CHRONO}}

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
