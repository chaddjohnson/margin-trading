# MSD1-A03 — official frozen-phenotype shared-capital screen of the 112 supported pools (report)

**Evidence category:** formal historical research on the development window 2016-01-04 → 2024-12-31 only (standard §1.16).
The validation window 2025-01-01 → 2026-10-23 stayed sealed: no door after 2024-12-31 was opened. Every figure is an actual
pooled replay on the accepted official GPU evaluator (GPU Phase 12, record `16ca0f29…`), never a sum of standalone results.
**Nothing here is a deployment recommendation:** every configuration is a research candidate, and every one is labelled
**not deployment-qualified** (brief §4). "Selected" and "qualified" mean "by the frozen A03 rules on 2016–2024".

## 1. What was done

- **Universe and cap.** COPX, DE, DIS, GDX, ITB, IYT, VGT, each with its sealed A01 primary (P) and two alternates (A1 =
  actual-profit role, A2 = balanced role). **112 pools** of 2–5 distinct symbols (21 / 35 / 35 / 21; categories neither VGT
  nor GDX 26, VGT only 30, GDX only 30, both 26), each with every role combination: **9,072 configurations**, including the
  112 primary-only ones. One funded $100,000 position at a time, non-compounding, fractional shares, 11 % interest, 5 bps
  per side, harmonized arming, emergency OFF on every book, lexical tie order. No six- or seven-book pool was ever built.
- **Instrument (A01's, joint).** Per configuration: the centre, a 10 bps per side stress, 2 × 128 joint Latin-hypercube
  selection draws (ranking) and 3 × 128 independent confirmation draws (qualification), common random numbers across all
  configurations (a fixed 14-column block per symbol), A01's per-book radii.
- **Qualification Q1–Q6** (A01's analogues): Q1 centre net > 0; Q2 the centre within marked DD ≤ $40,000, principal loss
  (liq.) ≤ $25,000, banked-capital DD (liq.) ≤ $25,000; Q3 the confirmation p90 of each of those ≤ its cap; Q4
  confirmation p10 net > 0; Q5 at 10 bps: net > 0 and the caps; Q6 every member funded at least once.
- **Selection.** Per pool, the qualified configuration with the highest selection robust net (½ median + ½ p10); ties: lower
  selection p90 DD, then identity. Per category, the first ≤ 3 pools advance (provisional shortlist).
- **Chronology (governance).** Every pool's fold-primary chain: the then-selected fold primaries pooled at C19 (slice
  2020–21 on D21), C21 (2022–23 on D23), C23 (2024 on D24), chained; supported iff chained net > 0 and chained marked DD
  ≤ $40,000. A report-only role-matched chain for shortlisted selections holding an alternate.
- **Sensitivity of the shortlist.** Tie order (reversed, left rotation), member removal, A01's eight stresses and, for COPX,
  whole-pool uniform 20 / 50 bps.

## 2. Findings in brief

1. **Pooling helps on 2016–2024, but almost only with alternates.** 735 of 9,072 configurations pass Q1–Q6; 96 of 112
   pools have at least one qualified configuration, and in **all 96 the selected configuration holds at least one
   alternate**. Only 9 of the 112 primary-only configurations qualify (7 pairs, 2 triples; no 4- or 5-book primary pool).
2. **The binding constraint is the banked-capital drawdown (liquidation basis).** Q3 fails for 8,284 configurations;
   for primary-only pools, 99 of the 101 Q3 failures involve the confirmation p90 banked-capital DD above $25,000 and 57
   the marked DD above $40,000. Principal loss never binds. Q1 and Q4 never fail: every configuration has a positive centre
   net and a positive confirmation p10. Larger pools earn more but breach the banked-DD cap more often: qualification falls
   from 51 % of pair configurations to 2.6 % of quintuple configurations.
3. **The provisional shortlist (3 per category, no shortfall) contains COPX in all 12 pools**, mostly through COPX·A2
   (the balanced alternate). Its selected configurations have selection robust nets of $222k–$427k (the strongest one-book
   reference, COPX·P, has $233k), the GDX-only category is the strongest (COPX+DE+GDX+ITB, $427k) and VGT-only the weakest
   ($222k–$251k). Independent confirmation draws reproduce the selection robust nets (median difference −$199).
4. **No pool is chronologically supported (0 of 112).** 66 fold-primary chains end with a positive net, but every chained
   marked drawdown exceeds $40,000 (the lowest $42,965, GDX+VGT): the C19 → 2020–21 slice alone has a median reset DD of
   $58,933. All 12 role-matched chains of the shortlist are also unsupported. **Every configuration is not
   deployment-qualified.**
5. **The shortlist is fragile in specific, measured ways:** COPX's $100k entries are a median 3.3–11.2× the fill minute's
   dollar volume (67–90 % exceed it); at a whole-pool 50 bps per side the shortlist loses $4k–$104k and 5 of 12 breach a
   cap; the largest single episode carries 35–62 % of net and 2020 22–46 %; reversing the tie order changes the funded
   ledger in 10 of 48 sensitivity runs and qualification in 7; small execution changes reshuffle the allocation (a cost
   increase raised one pool's net by $45.8k).
6. **A02's descriptive complementarity barely predicts pooled outcomes** (Spearman ρ of the complementarity index with the
   primary-only robust net −0.08 overall, 0.20–0.47 within a size); contention is not penalized — pools whose members
   contend most (A02's emulated refused share) earn more (ρ 0.46–0.63 within a size), because the contending books are the
   active, profitable ones.

## 3. The provisional shortlist

<!-- TABLE:shortlist -->

Category coverage and shortfalls:

<!-- TABLE:shortfall -->

Top of each category (selected configuration per pool):

<!-- TABLE:category_rankings -->

- The shortlist is **provisional** and development-in-sample. A04 covers all 112 pools; a low A03 rank never eliminates a pool.
- **Alternates decide the shortlist.** In none of the 12 shortlisted pools did the primary-only configuration qualify (its
  robust net is $8.7k–$102.5k below the selection's); the selection replaced P with an alternate in 1–4 members. The
  actual-profit role holder equals the selection in 9 of the 12 pools.
- **COPX everywhere, VGT as a drag.** COPX contributes 6–47 % of principal-days and 9–37 % of booked P&L; removing it costs
  $26k–$149k ($220k in the size-2 COPX reference). In three of the six VGT-containing selections, removing VGT *raises* pooled
  net (+$63.0k, +$55.6k, +$7.8k), and removing DIS raises it in all three DIS-containing ones (+$5.9k to +$10.5k): long VGT holds and DIS's token participation block or displace
  more profitable decisions.
- Token participation (< 5 % of principal-days; a label, never a veto) in 4 of the 12 selections: DIS (2), ITB (2), DE (1).
- Occupancy (time with a funded lot) is 45–78 %; median holds 8–14 calendar days, with 1–7 lots per selection held more
  than 90 days (maximum 447 days); 44–139 decisions refused for capital per selection (refusals by occupant, collisions and
  surviving refused opportunities are in `results/exports/*-summary.json`; surviving opportunities are descriptive only and
  never summed as achievable profit).
- The best qualified **non-COPX** pools, for context (not advanced; the frozen rule ranks them lower): DE+DIS+ITB ($198k,
  rank 14 of neither), DE+DIS+ITB+VGT ($219k, rank 5 of VGT only), DE+GDX+ITB ($339k, rank 6 of GDX only),
  DE+GDX+ITB+VGT ($272k, rank 8 of both). 56 qualified pools contain no COPX and 40 do; all 16 pools without any qualified
  configuration contain COPX (mostly with VGT or DIS).

## 4. Qualification: what fails, and why

All 9,072 configurations by size and by primary-only versus alternates:

<!-- TABLE:gates -->

By category:

<!-- TABLE:gates_category -->

- **Q3 (confirmation p90 of a gated metric) is the dominant failure** (8,284 of 9,072), then Q5 (1,943: the 10 bps stress
  pushes banked DD or marked DD over a cap), Q2 (1,681) and Q6 (399). Q1 and Q4 never fail.
- **Q6 (a member never funded)** concentrates where VGT is present (93 VGT-only and 267 both configurations): long VGT holds
  occupy the slot when other members decide, consistent with A02's blocking measurement. A token member is labelled, not
  failed.
- At the brief's secondary $35,000 marked-DD rule (report-only), 1,591 configurations would qualify: the banked-capital cap,
  not the marked-DD level, is what A03's caps add.

## 5. Primary-only leaderboard (the separate primary screen)

<!-- TABLE:primary_top -->

The separate primary-only screen: 9 of 112 qualify — DE+GDX ($215k), DE+DIS ($177k), DE+ITB+VGT ($161k), GDX+VGT ($159k),
ITB+IYT ($148k), DE+VGT, DE+IYT+VGT, DIS+VGT and IYT+VGT. The highest primary-only robust nets (COPX+DE+DIS+GDX+ITB $344k and
other COPX/GDX/ITB pools) all fail Q3 on the banked-capital DD. Where a pool's primary-only configuration qualified, the
selection still chose an alternate combination (median gain $19.7k over the primary, 9 pools).

## 6. Alternates: selection gains, sensitivity to the role, multiplicity

Each member's role changed from P to A1 or A2, every other member fixed, paired over every pool that holds the symbol:

<!-- TABLE:roles -->

The selected configuration is the maximum of up to 243 selection estimates per pool. Its independent confirmation robust net
is the unbiased check:

<!-- TABLE:multiplicity -->

- **Role effects are symbol-specific.** COPX·A2 raises the selection robust net in 96.6 % of pairings (median +$8.4k) and adds
  152 qualifications without losing one: it is the lower-risk COPX phenotype. VGT's alternates (A1, A2) raise robust net in
  88 % of pairings (+$24k / +$20k): VGT's primary is the long-holding phenotype that blocks the pool. ITB·A2 lowers robust
  net (−$23.6k) yet adds 180 qualifications (it lowers risk). GDX·A2 and IYT·A2 are mixed; DE's and GDX·A1's alternates
  mostly hurt. A role that helps standalone does not necessarily help in the pool, and the reverse.
- **Multiplicity.** The selection maximizes over up to 243 role combinations per pool. The independent confirmation draws
  reproduce the selected configurations' robust nets (median selection − confirmation −$199; 44.8 % positive), so the
  neighbourhood *estimate* is not inflated by the search over roles. This does **not** remove the larger multiplicity:
  9,072 configurations were compared on one historical path (2016–2024); selecting among them can fit that path, and only
  chronology (§7, unsupported) or the sealed validation window can speak to other periods.

## 7. Chronology (governance label)

<!-- TABLE:chronology -->

Role-matched chains of shortlisted selections holding an alternate (descriptive; never validation of the combination):

<!-- TABLE:chronology_rm -->

- **0 of 112 supported.** The chain fails on the drawdown, not on profit: 66 chains end positive (median +$7.8k, from
  −$112.9k to +$134.8k), but the chained marked DD is $42,965 at best and $66,262 at the median. The C19 fold primaries,
  pooled, have a median reset drawdown of $58.9k in the 2020–21 slice; only 2 of 112 pools stay within $40,000 there. The C21 →
  2022–23 slice has a negative median net (−$14.2k; 40 of 112 positive). The C23 → 2024 slice is mild (every slice DD ≤
  $40,000; median net −$2.8k).
- The role-matched chains (each shortlisted member's role mapped to the then-selected holder of the same role) are all
  unsupported (chained DD $42.5k–$69.6k), with every role holder available. They are descriptive, never validation of the
  frozen alternate combination or of the alternate-selection procedure, and they do not change the selection.
- This repeats A01's standalone finding (0 of 7 symbols supported) at the pool level: pooling frozen fold primaries does not
  repair the 2020 drawdown; the fold primaries differ from the C24 candidates, so the chain describes the procedure's
  instability, not the frozen configurations. **Not deployment-qualified** applies to every configuration (brief §4);
  the drawdown-driven failure is reported for A08.

## 8. Tie order, removal attribution, stresses and COPX execution

Tie-order sensitivity (each permutation against the lexical baseline; values in parentheses are the baseline's):

<!-- TABLE:tie -->

Each constituent removed in turn (causal conditional removal with the other phenotypes unchanged — not re-optimized
incremental value):

<!-- TABLE:removal -->

Stresses (report-only) and COPX's whole-pool uniform cost arms:

<!-- TABLE:stresses -->

- **Tie order matters for some alternate combinations.** In 10 of 48 permuted runs the funded-lot ledger changed; 7 qualification
  verdicts changed (for example COPX+DE+GDX+VGT reversed: centre net −$30.0k and Q-fail; COPX+IYT+VGT reversed:
  unqualified). Same-instant collisions in the shortlisted selections are rare (0–4 per selection over 2016–2024), but a
  collision near a large episode moves the outcome. Primaries alone never collide (A02), so invariance must not be
  inferred from primaries. The lexical baseline stays; alternatives belong to A07.
- **Removal attribution** (causal conditional removal; the remaining phenotypes unchanged, never "re-optimized incremental
  value"): removing COPX or GDX costs the most ($26k–$149k and $48k–$157k across the shortlist); removing VGT helps in 3 of
  6 cases; removing DIS helps in all 3. Every removal leaves the centre within the caps except COPX's removal from COPX+DE+DIS+ITB (BD $25.2k).
- **Stresses.** Every shortlisted selection stays within the three caps at 0/2/10/20 bps, 14 % interest, stop slippage +10
  and +25 bps, and next-open stops. Responses are not monotonic (cost 20 bps *raised* COPX+DE+GDX+VGT's net by $45.8k; next-open
  stops raised COPX+IYT+VGT's by $30.7k): a changed exit reshuffles which book is funded next. This allocation path dependence
  is itself a fragility.
- **COPX execution.** Whole-pool uniform costs (a per-symbol cost arm is not supported by the accepted engine): at 20 bps per
  side the shortlist's net changes by −$27k to +$46k (path dependence again); at **50 bps** it loses **$4k–$104k** (median
  ≈ $66k) and **5 of 12 breach the banked-DD cap**. Liquidity
  (training rows only): funded COPX entries are a median **3.3–11.2×** the fill minute's dollar volume and **67–90 %** of them
  exceed it (`results/exports/copx-liquidity.csv`). A fixed bps stress cannot establish executable capacity; COPX's results
  are conditional on modeled execution. COPX stays eligible; A09 (participation caps, partial fills, delays) should come
  before any decision that depends on COPX.

## 9. Context: references, best by size, the A01 brief's 14 hypothesized pools, complementarity

One-book standalone references under the same instrument:

<!-- TABLE:references -->

Best qualified pool by size and category (diagnostic; no size quota):

<!-- TABLE:by_size -->

The 14 pools the A01 brief hypothesized (reported, never auto-advanced):

<!-- TABLE:priority -->

Does A02's descriptive complementarity predict the actual pooled outcome? (primary-only configurations; Spearman ρ):

<!-- TABLE:complementarity -->

- The one-book references are all qualified under the same instrument (COPX·P $233k robust; DE·P $180k; GDX·P $179k). The best
  pools exceed the best reference by up to $194k (COPX+DE+GDX+ITB $427k); many pools do not beat COPX·P alone.
- Best by size (diagnostic, no quota): pairs DE+GDX ($317k), triples COPX+DE+GDX ($409k), quadruples COPX+DE+GDX+ITB ($427k),
  quintuples COPX+DE+DIS+GDX+ITB ($420k): the gain flattens after three to four books while the banked-DD constraint tightens.
- VGT+GDX: selected GDX·P+VGT·A2 ($220k; the only qualified "both" pair); primary-only GDX+VGT qualified ($159k).
- The A01 brief's 14 hypothesized pools: none of their primary-only configurations qualifies; with alternates 12 do;
  COPX+DE+ITB (#6) ranks first in its category; COPX+ITB+VGT (#4) and COPX+DE+DIS+ITB+IYT (#7) have no qualified
  configuration. They were reported, never advanced.
- Complementarity (A02) versus actual pooled outcomes: see finding 6. Interpretation: A02's index rewards non-overlapping
  activity, but in a one-slot pool the profitable books are the ones that are often active and therefore contend; refusals
  are not costly when the occupant is the more profitable book. Descriptive complementarity is not a substitute for the
  pooled replay.

## 10. Accounting, throughput and storage

<!-- TABLE:accounting -->

Throughput by book count (jobs with more than 1,000 fresh evaluations; the job body includes host encode/decode and
evidence, not the gate):

<!-- TABLE:throughput -->

- **Official evaluations:** 5,993,275 requested, 5,992,366 fresh, 896 archive hits (the resumed P0-DET jobs), 18,340 parity
  subjects and 655 smoke kernels in 655 jobs — **6,012,270 counted against the 18,000,000 ceiling** (33.4 %); the frozen
  upper bound was 6,012,454. CPU-scored: 0 in every batch. Non-official CPU reference work (not counted): the pre-freeze
  equivalence check (21 × 642 replays) and the 37 export replays.
- **Wall clock:** freeze 16:04Z → all official stages 20:05Z (≈ 4 h 01 min); S4's job bodies 96 min. Throughput 935–1,243
  fresh evaluations per second (host-bound: encode/decode and evidence on the main thread); batch 8,192 (P0-DET's interruption
  jobs 128); peak VRAM 4,990 MiB (5-book jobs, desktop included); the gate ≈ 10 s per job.
- **Storage:** 300.14 GiB available at the start, never below 264.9 GiB; 655 archives compressed at close 23.57 → 2.31 GiB
  (ratio 0.098; 16 restore tests with integrity_check and the Store consumer digest; ledger `storage/JOB_ACTIONS.jsonl`);
  343 shared pool datasets 35.1 GB kept (reproducible; listed in the handoff exclusions).

## 11. Interpretation and limits

- **Concentration: beneficial or fragile?** Mostly fragile, by the evidence measured here. The best pools draw on one
  security (COPX in all 12) whose modeled entries exceed the observed minute volume, on one year (2020: 22–46 %) and on one
  episode (35–62 %). Pooling raises the 2016–2024 net mainly by keeping the slot busy (occupancy 45–78 %) with books whose
  standalone results were already strong; the banked-capital drawdown limits how much activity can be added.
- **Overfitting.** The shortlist is the maximum of 9,072 in-sample comparisons on one path, and every selection is an
  alternate combination chosen after seeing that path. Neighbourhood robustness (selection and independent confirmation
  agree) measures parameter sensitivity, not out-of-period reliability; the chronology fails everywhere.
- **Why A02's complementarity did not predict:** see §9. The one-slot allocator rewards the profitable occupant, not
  coverage.
- **Evidence categories:** everything here is development in-sample (formal historical research on 2016–2024). The
  chronology is a governance label on fold primaries, not validation of any frozen configuration. The retrospective
  validation window (2025-01-01 → 2026-10-23) is unopened.
- **Limits:** one market history and few independent stress episodes; fixed-bps execution; no delayed or shadow funding; the
  lexical tie order; the A01 frozen phenotypes (no pool-level re-optimization yet); fractional shares; price-only
  (no dividends).
