# OPTIMIZATION_PROTOCOL_PROPOSED — D1 downside-protection optimization campaign (for the user's review)

Status: **PROPOSAL — not frozen, not authorized, nothing launched.** It becomes a study protocol only after the user's
review and authorization, written from `docs/research/STUDY_PROTOCOL_TEMPLATE.md` under the standard in force
(5.0.0, sha256 `68487de7…`), with its own adoption manifest (scope `optimization`, `evaluationBackend` gpu-required) and
preflight. Official runs are **blocked** until RC 3's CUDA port (done in this assignment on a development binary, bit-identical
on 20,125 candidates) passes the full acceptance campaign and a new ACCEPTED acceptance record exists
(ENGINEERING_VERIFICATION.md §5). Budgets and resources: EXECUTION_PLAN.md. The domains of every new
gene were frozen before any screening result (PROTOCOL.md Appendix A); the screening (SCREENING_RESULTS.md) changed none
of them and excludes no family.

## 1. Question, subject and fixed elements

- **Question.** Can a D1 pair carrying optional downside-protection mechanisms reduce severe individual D1 losses in the
  N/original portfolio while retaining approximately its profitability and robustness, when the mechanisms and the existing
  D1 parameters are optimized jointly in the actual pooled simulation — and is the procedure chronologically supported?
- **Searched:** both D1 books (D1·VGT, D1·GDX), each with its own values: the existing D1 genes and RC 1/RC 2 controls
  (Study 8's box; d 30–250, hx 6–60 ≥ hold + 3, g 10–150, K 1–4, r 100–1000 step 10, c 5–250; activation) plus, per track,
  the new RC 3 genes of PROTOCOL.md Appendix A. VGT and GDX never share a value or a switch by construction.
- **Fixed in every track:** Growth·VGT = N/original's exact phenotype `134e40dc8739b464` and logic (Growth 1.4.0); Growth·GDX
  OFF; Priority 3's L0 pool (one exclusive $100,000 slot, D1 first, GDX before VGT, refusals never feed back, no
  preemption, no sizing change, no shadow/delayed eligibility); 5 bps per side; 11% simple interest; calendar-day
  loss-only maximum hold; stops at the level or the gapped open. No portfolio-wide re-entry lockout exists or is added.
- **Controls (immutable, reproduced to the cent before use):** N/original (`rc1-f1a8b57cb02455c3`) and New L0
  (`a2e385640ca61012`, with its own Growth·VGT) at every cutoff; a successful configuration is a **separately named research
  challenger**, never an edit of either.

## 2. Tracks (matched budgets; each a separate lane family)

| Track | Existing D1 genes | Experimental architecture | Protected structural strata (each with its own lanes) |
|---|---|---|---|
| **T0** | joint VGT + GDX | none (existing RC 1/RC 2 only) — the matched, re-optimized control, not a replay | the existing family/gate structures as free genes; protected strata: (a) both books family A (legacy), (b) at least one protective-stop family (B/C/D) per book, (c) gate ON on at least one book |
| T1 | joint | **A1** decline exit, per-symbol switch | A1 ON on GDX only / VGT only / both (3) × reference clamp (primary) / full / market (3) = 9 strata; activation a gene with a protected entry-day share (≥ ¼ of each stratum's initial population); matching A1-OFF control lanes = T0 |
| T2 | — | conventional protective stop | **consolidated with T0** (d 3–25% and both activations are T0 genes); T0's stratum (b) is reported as T2's view |
| T3 | joint | **A3** early stop, per-symbol | ON on GDX / VGT / both (3); activation protected share |
| T4 | joint | restriction, method **adaptive** (B2) | ON on GDX / VGT / both (3); expiry a gene; the existing gate free (extension and replacement both reachable) |
| T5 | joint | restriction, recovery-confirmed (B3) | method **upCloses / sma / rebound** × ON on GDX / VGT / both = 9 protected strata (each method pinned: no early extinction of a method) |
| T6 | joint | restriction, method **cooldown** (B4) | ON on GDX / VGT / both (3) |
| T7 | joint | A1, A3 and the restriction combined | per-symbol ON/OFF switches for each mechanism (no "same mechanism on both" requirement) and the method as a categorical gene; protected strata: one per mechanism-presence pattern on at least one book (A1-only, A3-only, B-only, A1+B, A3+B, A1+A3+B) = 6; the all-OFF corner is T0 |

Every track runs the **same lane schedule and budget per stratum-lane** (§5); OFF settings are always reachable by
mutation (switch genes) except in a stratum that pins them ON, so each stratum's search can still discover that "less
mechanism" is better on one book. T1–T6 give each mechanism a real joint-optimization opportunity regardless of the
fixed-phenotype screening.

**Unpruned comparator.** No existing mechanism is pruned (ENDORSED_CANDIDATES_AND_PRUNING.md). If the user prunes family
C (decision U3), T0′ = T0 with family C reinstated at T0's budget is run beside every track as the unpruned comparator.

## 3. Lanes

- **From-scratch (independent) lanes** at every cutoff C19, C21, C23, C24 (training doors D19/D21/D23/D24 only): a Sobol
  space-filling screen of the stratum's genome (the existing Study 8 / NL0 procedure), NSGA-II islands, promotion with the
  standard's guard (≥ ¼ of each promotion by centre profit within constraints, the rest by robust rank and diversity),
  successive neighbourhood rungs (16 → 64 → 128), local refinement and a diverse shortlist; R replicates per stratum with
  independent seeds. **No incumbent, no later-selected value, no screening result** enters these lanes. Because Growth·VGT
  is fixed at N/original (selected with 2016–2024 in view) and the hypothesis came from later data, even these lanes are a
  **conditional/retrospective** procedure, not an independent full-portfolio discovery; their chronological verdict is a
  test of the D1 procedure given that Growth.
- **Informed lanes** (C24 only; labelled informed; never used as chronological evidence): seeds = N/original's D1 pair,
  New L0's D1 pair, VG #2's pair (= C4 / C4-refined), IJ1's pair and the D1 pairs of P5-NS Track N finalists, each mapped
  legally into the track's structure with the new mechanism OFF and at the Appendix A projection points (A1: L 30/50/80 ×
  Q 40/50/80 × k 1/2/3 clamp; A3: e 30/50 × N 2/3; restriction S 1/2/5% × the method's middle values), then NSGA-II and
  refinement. Informed seeds never enter an earlier fold.

## 4. Objectives, constraints, qualification and selection (all precommitted before any search)

- **Search objectives (NSGA-II, every track identical):** maximize development centre net; minimize the **worst D1 trade
  principal loss (liquidation basis)** over the funded D1 lots; constraint: centre marked minute DD ≤ $35,000 (≤, the
  standard's §2.1 convention; 35% of one fixed $100,000 budget). T0 uses exactly the same objectives (matched).
- **Reported for every centre (report-only unless listed in a gate):** banked-capital DD (marked, liquidation), conventional
  DD (liquidation), worst realized D1 loss, D1 MAE tail (p95, worst-10% mean), losing streaks, exposure.
- **Qualification gates** (P5-NS's Q1–Q6, retained): Q1 centre net > 0; Q2 centre DD ≤ $35k; Q3 confirmation p90 DD ≤ $35k;
  Q4 confirmation p10 net > 0; Q5 at 10 bps per side net > 0 and DD ≤ $35k; Q6 a D1 book and Growth both funded. **Added,
  D1-specific (so Growth cannot mask weak D1 behaviour):** Q7 the confirmation neighbourhood's p90 of the worst D1 trade
  principal loss (liquidation) ≤ the matched T0 primary's confirmation p90 of the same quantity. Neighbourhood instrument:
  P5-NS's (one Latin hypercube, CRN, radii N1 for D1 genes and the control radii; new genes: L, Q ±10, k fixed, e ±10, N ±1,
  S ±10, D ±10, U ±10, upCloses/sma/cooldown ±1/±2/±1, M ±10; categorical genes fixed); selection 2 × 128, confirmation
  3 × 128 = 384 draws with independent seeds.
- **Roles** (selection families): actual-profit, robust-profit, balanced, and **lower-D1-loss**: the lowest selection p90
  of the worst D1 principal loss among members whose robust net ≥ 95% of the matched T0 primary's.
- **Primary-selection rule (a defined compromise, proposed):** among qualified members of the track whose selection robust
  net ≥ 95% of BOTH the matched T0 primary's and N/original's (same instrument), the one with the lowest selection p90 of
  the worst D1 principal loss; ties by robust net. 90% and 100% retention are reported as sensitivity bands only. If no
  member qualifies, the outcome is **"no qualifying improvement"** — a valid result; no successor is forced, and the
  no-improvement fallback is N/original (standard §3.2).
- **Material-improvement bands (for the successor label, precommitted):** a track's primary is a *material D1-risk
  improvement* iff its confirmation p90 worst-D1-principal-loss is ≥ $2,500 or ≥ 20% below N/original's, with confirmation
  robust net ≥ 95% of N/original's; otherwise "no material improvement". No threshold refers to November 2026 or any
  validation outcome.
- **Pareto set** (standard §2.4) kept and reported on (centre net, centre DD, p10 net, p90 DD) and additionally on (centre
  net, worst D1 principal loss).

## 5. Search schedule and budgets (per stratum-lane; identical in every track)

The NL0 / P5-NS Track F schedule per lane: Sobol screen 512 → promotion 64 → rung 1 (16 neighbours) → 2 NSGA-II islands ×
256 → rung 2 (12 × 64) → rung 3 (6 × 128) → refinement → shortlist 3; per-lane cap 90,000 requested evaluations
(broad), 174,000 (refinement), 171,000 (informed); qualification ≈ 655 evaluations per member. Replicates: R = 4 per
stratum at C24 and R = 2 at C19/C21/C23 (base); escalation to R = 6 / 4 by the §6 triggers. The counts of distinct
effective genomes per stage and the totals are in EXECUTION_PLAN.md §2.

## 6. Escalation, convergence and stopping (development diagnostics only)

- **Extension triggers** (each measured on development fits of the lane's own cutoff): union hypervolume of (−robust net,
  p90 worst-D1-principal-loss) against (0, $25,000) rose > 5% in the latest round; the best feasible robust net rose > 5%;
  a new structural class or ledger-signature cluster became feasible; replicate disagreement (the replicates' best
  feasible robust nets differ by > 10%). **Caps:** +2 islands per lane, +2 replicate rounds per stratum, +100% of the base
  budget per track. **Stopping:** budget exhausted (never called convergence), triggers not met, cap reached, resource
  guard, user stop; the record names the condition. Progress per 10,000 evaluations is recorded per round.
- **Matched comparison:** a track's extension is mirrored in T0 at the same cutoff (so T0 always has the budget of the
  largest track).

## 7. Chronology

- **Folds:** C19, C21, C23 (training through 2019-12-31, 2021-12-31, 2023-12-29; doors D19/D21/D23) and C24 (D24), every
  track's independent lanes at every fold with the same budget; each fold's selection sealed and committed before its
  slice (2020–21, 2022–23, 2024) opens; the training neighbourhood replayed on the next slice (standard §5.9).
- **Verdict (frozen):** *supported* iff every fold produced a primary, the sequential net > 0 and the sequential minute DD
  ≤ $35,000; additionally reported: the sequential worst D1 principal loss vs T0's sequential path.
- **Consequence (standard §1.8):** "no chronological support: the final selection is not a deployment-qualified candidate
  without an explicit user decision"; an informed-lane selection is labelled "no independent chronological test".
- **Exposure disclosure (§5.9):** open-lot share at each cutoff, largest open lot, per-lot MAE (training / next slice), the
  D1 hold-window tail stress on a declared reference history (GDXJ/GLD-miners proxy for GDX and pre-2016 VGT where
  available; labelled proxy).

## 8. Validation, full-run and catalog reporting (mandatory; frozen before validation opens)

- **Freeze before opening:** the complete retained catalog — every track's primary and role holders, the Pareto members
  qualified at C24, the informed nominees, the fold primaries, and the controls (N/original, New L0, T0's primary) — with
  their parameter vectors, identities, code digest, data pins and this validation plan, sealed and committed.
- **Formal validation** 2025-01-02 → 2026-10-30 (R1): one continuous causal pooled run per frozen configuration from
  2016-01-04 (carried positions, eligibility, stops, interest and allocator state across every boundary); validation P&L =
  marked change from the 2024-12-31 close; reset and whole-run DD both reported. No retuning, reselection, promotion or
  silent discard; failures reported.
- **After the validation records are sealed:** every retained configuration and control is evaluated on all common complete
  data **at one pinned evaluation vintage frozen once for all candidates** (the latest common complete session at the
  freeze; a byte-prefix pin), labelled **manual post-validation evaluation** (standard §1.13; the November 2026 sessions
  are previously examined and not pristine). Reported per configuration: development, validation, post-validation and
  full-history metrics separately; P&L attribution by marked-equity differences (straddling trades never double-counted);
  period-reset vs continuous DD; open positions at each boundary; within-period vs lifetime MAE; complete funded-lot ledgers
  (every lot's MAE, entry/exit, costs/interest, reasons); per-year and per-book attribution; baseline comparisons; a
  Strategy Lab-compatible export plan for finalists (the catalog format of `apps/strategy-lab/catalog/pooled-candidates.json`,
  requiring Strategy Lab's engine to run RC 3 — a separately authorized integration).
- Intermediate optimizer genomes are never evaluated on later data; their development records are archived separately.

## 9. Execution constraints

GPU only for every official evaluation (no CPU fallback), one job per cutoff-track-lane group with `openJob`, the official
gate's attestation on every (re)start, receipts and the conservation invariant, two concurrent jobs at most (Mode A), the
study slice (MemoryHigh 44G / MemoryMax 48G / swap 0); EXECUTION_PLAN.md gives commands, resources and recovery.
