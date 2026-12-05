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

| Category | Rank | Pool | Selected configuration | Sel. robust | Conf. robust | Centre net | Marked DD | Sel. p90 DD | PL (liq.) | BD (liq.) | Net @10 bps | Lots | Time in market | Token members | Chronology | Chain net | Chain DD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| neither | 1 | COPX+DE+ITB | COPX·A2+DE·P+ITB·A1 | 335,086 | 335,637 | 374,573 | 35,991 | 37,524 | 14,198 | 22,032 | 368,565 | 57 | 66.8 % | — | unsupported | 113,100 | 49,155 |
| neither | 2 | COPX+DE+DIS+ITB | COPX·A2+DE·P+DIS·P+ITB·P | 324,333 | 325,777 | 361,244 | 33,245 | 36,944 | 14,198 | 22,032 | 355,332 | 57 | 69.8 % | DIS | unsupported | 34,028 | 65,197 |
| neither | 3 | COPX+DE+DIS | COPX·A2+DE·P+DIS·P | 312,035 | 310,688 | 321,291 | 31,666 | 34,036 | 14,198 | 21,122 | 314,031 | 69 | 45.1 % | — | unsupported | 74,007 | 61,926 |
| VGT only | 1 | COPX+ITB+IYT+VGT | COPX·A2+ITB·P+IYT·A2+VGT·A1 | 250,876 | 251,504 | 312,459 | 19,941 | 32,198 | 12,735 | 12,735 | 317,994 | 51 | 73.4 % | — | unsupported | 5,795 | 66,609 |
| VGT only | 2 | COPX+DE+ITB+IYT+VGT | COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | 247,377 | 248,772 | 301,808 | 24,974 | 33,963 | 12,735 | 16,048 | 305,420 | 57 | 77.7 % | — | unsupported | 33,778 | 65,982 |
| VGT only | 3 | COPX+IYT+VGT | COPX·A2+IYT·A2+VGT·A1 | 222,269 | 224,672 | 264,310 | 26,638 | 29,504 | 12,735 | 15,706 | 288,915 | 54 | 61.0 % | — | unsupported | 32,915 | 56,249 |
| GDX only | 1 | COPX+DE+GDX+ITB | COPX·A1+DE·P+GDX·A2+ITB·A2 | 427,081 | 427,413 | 527,732 | 31,666 | 34,118 | 11,663 | 12,632 | 518,310 | 89 | 53.6 % | ITB | unsupported | 101,953 | 53,979 |
| GDX only | 2 | COPX+DE+DIS+GDX+ITB | COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | 420,225 | 417,190 | 483,972 | 31,666 | 34,037 | 11,663 | 21,609 | 476,142 | 73 | 53.8 % | DIS|ITB | unsupported | 8,743 | 80,677 |
| GDX only | 3 | COPX+DE+GDX | COPX·A2+DE·P+GDX·A2 | 409,344 | 409,292 | 468,369 | 31,666 | 34,036 | 11,663 | 21,609 | 460,856 | 70 | 51.9 % | — | unsupported | 111,436 | 53,979 |
| both | 1 | COPX+DE+GDX+VGT | COPX·A1+DE·P+GDX·A1+VGT·A2 | 311,958 | 311,625 | 364,056 | 28,771 | 34,754 | 12,166 | 15,689 | 355,198 | 85 | 58.4 % | DE | unsupported | 97,251 | 58,272 |
| both | 2 | COPX+GDX+ITB+IYT+VGT | COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | 280,815 | 280,147 | 360,964 | 19,941 | 31,661 | 12,735 | 12,735 | 371,236 | 48 | 75.5 % | — | unsupported | 5,113 | 59,304 |
| both | 3 | COPX+GDX+VGT | COPX·A1+GDX·P+VGT·A2 | 277,801 | 275,548 | 353,109 | 28,771 | 32,001 | 12,166 | 15,689 | 343,800 | 91 | 57.5 % | — | unsupported | 86,049 | 42,965 |

Category coverage and shortfalls:

| Category | Pools | Pools with a qualified configuration | Advanced | Shortfall | Research-only references |
|---|---:|---:|---:|---:|---:|
| neither | 26 | 24 | 3 | 0 | — |
| VGT only | 30 | 19 | 3 | 0 | — |
| GDX only | 30 | 30 | 3 | 0 | — |
| both | 26 | 23 | 3 | 0 | — |

Top of each category (selected configuration per pool):

| Category | Rank | Pool | Selected | Sel. robust | Conf. robust | Centre net | Marked DD | Qualified configs | Alternate wins | Chronology |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| neither | 1 | COPX+DE+ITB | COPX·A2+DE·P+ITB·A1 | 335,086 | 335,637 | 374,573 | 35,991 | 5/27 | yes | unsupported |
| neither | 2 | COPX+DE+DIS+ITB | COPX·A2+DE·P+DIS·P+ITB·P | 324,333 | 325,777 | 361,244 | 33,245 | 5/81 | yes | unsupported |
| neither | 3 | COPX+DE+DIS | COPX·A2+DE·P+DIS·P | 312,035 | 310,688 | 321,291 | 31,666 | 4/27 | yes | unsupported |
| neither | 4 | COPX+DE | COPX·A2+DE·P | 308,943 | 310,043 | 331,837 | 31,666 | 2/9 | yes | unsupported |
| neither | 5 | COPX+DIS+ITB | COPX·A2+DIS·P+ITB·P | 300,913 | 299,957 | 330,941 | 25,775 | 5/27 | yes | unsupported |
| neither | 6 | COPX+ITB | COPX·A2+ITB·P | 276,559 | 276,148 | 289,907 | 26,592 | 3/9 | yes | unsupported |
| VGT only | 1 | COPX+ITB+IYT+VGT | COPX·A2+ITB·P+IYT·A2+VGT·A1 | 250,876 | 251,504 | 312,459 | 19,941 | 2/81 | yes | unsupported |
| VGT only | 2 | COPX+DE+ITB+IYT+VGT | COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | 247,377 | 248,772 | 301,808 | 24,974 | 1/243 | yes | unsupported |
| VGT only | 3 | COPX+IYT+VGT | COPX·A2+IYT·A2+VGT·A1 | 222,269 | 224,672 | 264,310 | 26,638 | 1/27 | yes | unsupported |
| VGT only | 4 | COPX+DE+IYT+VGT | COPX·A2+DE·A1+IYT·A2+VGT·A1 | 221,222 | 225,774 | 253,659 | 26,638 | 1/81 | yes | unsupported |
| VGT only | 5 | DE+DIS+ITB+VGT | DE·P+DIS·A2+ITB·A2+VGT·A2 | 218,586 | 216,308 | 248,966 | 32,224 | 4/81 | yes | unsupported |
| VGT only | 6 | DE+DIS+VGT | DE·P+DIS·A2+VGT·A2 | 209,903 | 209,786 | 220,237 | 32,224 | 7/27 | yes | unsupported |
| GDX only | 1 | COPX+DE+GDX+ITB | COPX·A1+DE·P+GDX·A2+ITB·A2 | 427,081 | 427,413 | 527,732 | 31,666 | 13/81 | yes | unsupported |
| GDX only | 2 | COPX+DE+DIS+GDX+ITB | COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | 420,225 | 417,190 | 483,972 | 31,666 | 9/243 | yes | unsupported |
| GDX only | 3 | COPX+DE+GDX | COPX·A2+DE·P+GDX·A2 | 409,344 | 409,292 | 468,369 | 31,666 | 17/27 | yes | unsupported |
| GDX only | 4 | COPX+DE+DIS+GDX | COPX·A2+DE·P+DIS·P+GDX·A2 | 406,325 | 404,642 | 458,853 | 31,666 | 11/81 | yes | unsupported |
| GDX only | 5 | COPX+GDX+ITB | COPX·A1+GDX·A2+ITB·A2 | 345,471 | 347,409 | 454,787 | 18,012 | 3/27 | yes | unsupported |
| GDX only | 6 | DE+GDX+ITB | DE·P+GDX·A2+ITB·A2 | 339,131 | 337,709 | 387,251 | 32,211 | 15/27 | yes | unsupported |
| both | 1 | COPX+DE+GDX+VGT | COPX·A1+DE·P+GDX·A1+VGT·A2 | 311,958 | 311,625 | 364,056 | 28,771 | 6/81 | yes | unsupported |
| both | 2 | COPX+GDX+ITB+IYT+VGT | COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | 280,815 | 280,147 | 360,964 | 19,941 | 4/243 | yes | unsupported |
| both | 3 | COPX+GDX+VGT | COPX·A1+GDX·P+VGT·A2 | 277,801 | 275,548 | 353,109 | 28,771 | 4/27 | yes | unsupported |
| both | 4 | COPX+DIS+GDX+IYT+VGT | COPX·A2+DIS·P+GDX·A2+IYT·A2+VGT·A2 | 276,068 | 275,340 | 319,999 | 30,444 | 2/243 | yes | unsupported |
| both | 5 | COPX+GDX+ITB+VGT | COPX·A2+GDX·P+ITB·P+VGT·A1 | 275,823 | 271,780 | 345,002 | 23,601 | 4/81 | yes | unsupported |
| both | 6 | COPX+DE+GDX+ITB+VGT | COPX·A2+DE·A2+GDX·P+ITB·P+VGT·A1 | 274,602 | 268,577 | 344,423 | 23,601 | 4/243 | yes | unsupported |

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

| Size | Set | Configurations | Qualified | Fail Q1 | Fail Q2 | Fail Q3 | Fail Q4 | Fail Q5 | Fail Q6 | Qualified at $35k (secondary) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| all | all | 9072 | 735 | 0 | 1681 | 8284 | 0 | 1943 | 399 | 1591 |
| all | primary-only | 112 | 9 | 0 | 26 | 101 | 0 | 31 | 3 | 13 |
| all | with alternates | 8960 | 726 | 0 | 1655 | 8183 | 0 | 1912 | 396 | 1578 |
| 2 | all | 189 | 96 | 0 | 14 | 91 | 0 | 18 | 0 | 118 |
| 2 | primary-only | 21 | 7 | 0 | 3 | 13 | 0 | 5 | 0 | 10 |
| 2 | with alternates | 168 | 89 | 0 | 11 | 78 | 0 | 13 | 0 | 108 |
| 3 | all | 945 | 246 | 0 | 137 | 690 | 0 | 160 | 11 | 322 |
| 3 | primary-only | 35 | 2 | 0 | 8 | 32 | 0 | 9 | 1 | 2 |
| 3 | with alternates | 910 | 244 | 0 | 129 | 658 | 0 | 151 | 10 | 320 |
| 4 | all | 2835 | 261 | 0 | 541 | 2550 | 0 | 623 | 80 | 554 |
| 4 | primary-only | 35 | 0 | 0 | 10 | 35 | 0 | 11 | 1 | 1 |
| 4 | with alternates | 2800 | 261 | 0 | 531 | 2515 | 0 | 612 | 79 | 553 |
| 5 | all | 5103 | 132 | 0 | 989 | 4953 | 0 | 1142 | 308 | 597 |
| 5 | primary-only | 21 | 0 | 0 | 5 | 21 | 0 | 6 | 1 | 0 |
| 5 | with alternates | 5082 | 132 | 0 | 984 | 4932 | 0 | 1136 | 307 | 597 |

By category:

| Category | Configurations | Qualified | Fail Q1 | Fail Q2 | Fail Q3 | Fail Q4 | Fail Q5 | Fail Q6 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| neither | 1008 | 97 | 0 | 218 | 911 | 0 | 252 | 0 |
| VGT only | 2340 | 138 | 0 | 451 | 2194 | 0 | 490 | 93 |
| GDX only | 2340 | 250 | 0 | 434 | 2085 | 0 | 528 | 39 |
| both | 3384 | 250 | 0 | 578 | 3094 | 0 | 673 | 267 |

- **Q3 (confirmation p90 of a gated metric) is the dominant failure** (8,284 of 9,072), then Q5 (1,943: the 10 bps stress
  pushes banked DD or marked DD over a cap), Q2 (1,681) and Q6 (399). Q1 and Q4 never fail.
- **Q6 (a member never funded)** concentrates where VGT is present (93 VGT-only and 267 both configurations): long VGT holds
  occupy the slot when other members decide, consistent with A02's blocking measurement. A token member is labelled, not
  failed.
- At the brief's secondary $35,000 marked-DD rule (report-only), 1,591 configurations would qualify: the banked-capital cap,
  not the marked-DD level, is what A03's caps add.

## 5. Primary-only leaderboard (the separate primary screen)

| Rank | In category | Pool (primaries) | Category | Sel. robust | Conf. robust | Centre net | Marked DD | PL (liq.) | BD (liq.) | Qualified | Failed gates |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1 | DE+GDX | GDX only | 215,239 | 213,457 | 231,409 | 27,991 | 6,345 | 12,411 | yes | — |
| 2 | 1 | DE+DIS | neither | 177,280 | 178,134 | 171,981 | 31,666 | 19,222 | 19,222 | yes | — |
| 3 | 1 | DE+ITB+VGT | VGT only | 160,509 | 159,442 | 195,584 | 36,193 | 12,879 | 23,460 | yes | — |
| 4 | 1 | GDX+VGT | both | 158,546 | 157,625 | 185,005 | 23,295 | 12,879 | 13,965 | yes | — |
| 5 | 2 | ITB+IYT | neither | 148,063 | 149,336 | 182,922 | 27,519 | 5,956 | 17,549 | yes | — |
| 6 | 2 | DE+VGT | VGT only | 125,071 | 123,999 | 135,221 | 25,611 | 12,879 | 12,879 | yes | — |
| 7 | 3 | DE+IYT+VGT | VGT only | 106,520 | 105,609 | 118,819 | 31,926 | 12,879 | 19,193 | yes | — |
| 8 | 4 | DIS+VGT | VGT only | 106,090 | 106,336 | 114,842 | 31,998 | 19,222 | 19,222 | yes | — |
| 9 | 5 | IYT+VGT | VGT only | 105,716 | 104,980 | 118,888 | 31,926 | 12,879 | 19,193 | yes | — |
| 10 | 2 | COPX+DE+DIS+GDX+ITB | GDX only | 343,976 | 344,315 | 414,698 | 27,991 | 6,345 | 15,366 | no | Q3 |
| 11 | 3 | COPX+DIS+GDX+ITB | GDX only | 342,121 | 342,435 | 426,912 | 21,425 | 6,345 | 15,366 | no | Q3 |
| 12 | 4 | COPX+DE+GDX+ITB | GDX only | 338,488 | 339,642 | 381,985 | 28,834 | 6,345 | 15,646 | no | Q3 |
| 13 | 5 | COPX+GDX+ITB | GDX only | 335,846 | 335,109 | 393,200 | 21,829 | 6,345 | 18,398 | no | Q3 |
| 14 | 6 | COPX+DE+DIS+GDX | GDX only | 329,825 | 326,234 | 401,832 | 27,991 | 6,345 | 15,226 | no | Q3 |
| 15 | 7 | COPX+DE+GDX | GDX only | 328,216 | 328,179 | 373,175 | 28,834 | 6,345 | 15,646 | no | Q3 |

The separate primary-only screen: 9 of 112 qualify — DE+GDX ($215k), DE+DIS ($177k), DE+ITB+VGT ($161k), GDX+VGT ($159k),
ITB+IYT ($148k), DE+VGT, DE+IYT+VGT, DIS+VGT and IYT+VGT. The highest primary-only robust nets (COPX+DE+DIS+GDX+ITB $344k and
other COPX/GDX/ITB pools) all fail Q3 on the banked-capital DD. Where a pool's primary-only configuration qualified, the
selection still chose an alternate combination (median gain $19.7k over the primary, 9 pools).

## 6. Alternates: selection gains, sensitivity to the role, multiplicity

Each member's role changed from P to A1 or A2, every other member fixed, paired over every pool that holds the symbol:

| Symbol | Role vs P | Paired configs | Median Δ sel. robust | p10 Δ | p90 Δ | Share better | Median Δ centre net | Qualification gained | lost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| COPX | A1 | 1908 | -2,004 | -29,819 | 19,741 | 45.7 % | 37,997 | 24 | 2 |
| COPX | A2 | 1908 | 8,382 | 2,335 | 16,166 | 96.6 % | 6,082 | 152 | 0 |
| DE | A1 | 1908 | -5,265 | -34,621 | 7,129 | 31.7 % | 8,384 | 36 | 64 |
| DE | A2 | 1908 | -3,393 | -29,523 | 6,499 | 36.0 % | -12,937 | 95 | 12 |
| DIS | A1 | 1908 | -4,501 | -19,813 | 35,484 | 39.3 % | 3,714 | 185 | 30 |
| DIS | A2 | 1908 | -537 | -1,840 | 298 | 24.1 % | 0 | 9 | 6 |
| GDX | A1 | 1908 | -3,076 | -6,930 | 173 | 11.5 % | 3,683 | 3 | 33 |
| GDX | A2 | 1908 | 1,969 | -18,279 | 26,254 | 53.4 % | 11,442 | 95 | 81 |
| ITB | A1 | 1908 | -3,759 | -14,075 | 1,692 | 18.4 % | 3,551 | 17 | 45 |
| ITB | A2 | 1908 | -23,578 | -54,640 | -3,503 | 7.1 % | -28,775 | 180 | 29 |
| IYT | A1 | 1908 | -5,092 | -18,622 | 4,243 | 24.1 % | 3,024 | 1 | 79 |
| IYT | A2 | 1908 | 2,349 | -18,111 | 14,266 | 58.0 % | 7,129 | 192 | 12 |
| VGT | A1 | 1908 | 24,123 | -2,202 | 41,191 | 88.1 % | 42,520 | 100 | 7 |
| VGT | A2 | 1908 | 20,177 | -527 | 71,524 | 88.7 % | 31,152 | 134 | 4 |

The selected configuration is the maximum of up to 243 selection estimates per pool. Its independent confirmation robust net
is the unbiased check:

| Set | Pools | Median (selection − confirmation) robust | p10 | p90 | Share selection > confirmation |
|---|---:|---:|---:|---:|---:|
| selected configurations | 96 | -199 | -2,949 | 2,217 | 44.8 % |
| primary-only of the same pools | 96 | 48 | -2,276 | 1,806 | 52.1 % |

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

| Category | Size | Pools | Supported |
|---|---:|---:|---:|
| GDX only | 2 | 5 | 0 |
| GDX only | 3 | 10 | 0 |
| GDX only | 4 | 10 | 0 |
| GDX only | 5 | 5 | 0 |
| VGT only | 2 | 5 | 0 |
| VGT only | 3 | 10 | 0 |
| VGT only | 4 | 10 | 0 |
| VGT only | 5 | 5 | 0 |
| both | 2 | 1 | 0 |
| both | 3 | 5 | 0 |
| both | 4 | 10 | 0 |
| both | 5 | 10 | 0 |
| neither | 2 | 10 | 0 |
| neither | 3 | 10 | 0 |
| neither | 4 | 5 | 0 |
| neither | 5 | 1 | 0 |

Role-matched chains of shortlisted selections holding an alternate (descriptive; never validation of the combination):

| Pool | Verdict | Chain net | Chain DD | Unavailable roles |
|---|---:|---:|---:|---:|
| COPX+DE+DIS | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 61,302 | 61,926 | — |
| COPX+DE+DIS+GDX+ITB | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 42,575 | 66,217 | — |
| COPX+DE+DIS+ITB | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 17,866 | 65,197 | — |
| COPX+DE+GDX | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 101,936 | 44,831 | — |
| COPX+DE+GDX+ITB | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 67,166 | 58,555 | — |
| COPX+DE+GDX+VGT | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 42,537 | 69,556 | — |
| COPX+DE+ITB | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 82,915 | 46,885 | — |
| COPX+DE+ITB+IYT+VGT | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 66,867 | 51,515 | — |
| COPX+GDX+ITB+IYT+VGT | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 58,425 | 42,536 | — |
| COPX+GDX+VGT | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 11,821 | 61,302 | — |
| COPX+ITB+IYT+VGT | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 34,408 | 52,714 | — |
| COPX+IYT+VGT | unsupported (chained net ≤ 0 or chained marked drawdown > $40,000) | 41,785 | 51,192 | — |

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

| Pool | Tie order | Configuration | Δ centre net | Marked DD (base) | Sel. robust (base) | Qualified (base) | Same funded ledger |
|---|---:|---:|---:|---:|---:|---:|---:|
| COPX+DE+DIS | reversed | COPX·A2+DE·P+DIS·P | 0 | 31,666 (31,666) | 311,825 (312,035) | 1 (1) | yes |
| COPX+DE+DIS | reversed | COPX·P+DE·P+DIS·P | 0 | 31,666 (31,666) | 303,031 (303,349) | 0 (0) | yes |
| COPX+DE+DIS | rotate-left-1 | COPX·A2+DE·P+DIS·P | 0 | 31,666 (31,666) | 311,825 (312,035) | 1 (1) | yes |
| COPX+DE+DIS | rotate-left-1 | COPX·P+DE·P+DIS·P | 0 | 31,666 (31,666) | 303,031 (303,349) | 0 (0) | yes |
| COPX+DE+DIS+GDX+ITB | reversed | COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | 12,196 | 31,666 (31,666) | 424,880 (420,225) | 1 (1) | NO |
| COPX+DE+DIS+GDX+ITB | reversed | COPX·P+DE·P+DIS·P+GDX·P+ITB·P | 0 | 27,991 (27,991) | 343,827 (343,976) | 0 (0) | yes |
| COPX+DE+DIS+GDX+ITB | rotate-left-1 | COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | 12,196 | 31,666 (31,666) | 424,498 (420,225) | 1 (1) | NO |
| COPX+DE+DIS+GDX+ITB | rotate-left-1 | COPX·P+DE·P+DIS·P+GDX·P+ITB·P | 0 | 27,991 (27,991) | 343,976 (343,976) | 0 (0) | yes |
| COPX+DE+DIS+ITB | reversed | COPX·A2+DE·P+DIS·P+ITB·P | 0 | 33,245 (33,245) | 323,412 (324,333) | 1 (1) | yes |
| COPX+DE+DIS+ITB | reversed | COPX·P+DE·P+DIS·P+ITB·P | 0 | 34,044 (34,044) | 310,613 (311,262) | 0 (0) | yes |
| COPX+DE+DIS+ITB | rotate-left-1 | COPX·A2+DE·P+DIS·P+ITB·P | 0 | 33,245 (33,245) | 323,498 (324,333) | 1 (1) | yes |
| COPX+DE+DIS+ITB | rotate-left-1 | COPX·P+DE·P+DIS·P+ITB·P | 0 | 34,044 (34,044) | 310,644 (311,262) | 0 (0) | yes |
| COPX+DE+GDX | reversed | COPX·A2+DE·P+GDX·A2 | 0 | 31,666 (31,666) | 409,344 (409,344) | 1 (1) | yes |
| COPX+DE+GDX | reversed | COPX·P+DE·P+GDX·P | 0 | 28,834 (28,834) | 328,216 (328,216) | 0 (0) | yes |
| COPX+DE+GDX | rotate-left-1 | COPX·A2+DE·P+GDX·A2 | 0 | 31,666 (31,666) | 409,344 (409,344) | 1 (1) | yes |
| COPX+DE+GDX | rotate-left-1 | COPX·P+DE·P+GDX·P | 0 | 28,834 (28,834) | 328,216 (328,216) | 0 (0) | yes |
| COPX+DE+GDX+ITB | reversed | COPX·A1+DE·P+GDX·A2+ITB·A2 | 0 | 31,666 (31,666) | 421,071 (427,081) | 1 (1) | yes |
| COPX+DE+GDX+ITB | reversed | COPX·P+DE·P+GDX·P+ITB·P | 0 | 28,834 (28,834) | 338,335 (338,488) | 0 (0) | yes |
| COPX+DE+GDX+ITB | rotate-left-1 | COPX·A1+DE·P+GDX·A2+ITB·A2 | 0 | 31,666 (31,666) | 421,071 (427,081) | 1 (1) | yes |
| COPX+DE+GDX+ITB | rotate-left-1 | COPX·P+DE·P+GDX·P+ITB·P | 0 | 28,834 (28,834) | 338,335 (338,488) | 0 (0) | yes |
| COPX+DE+GDX+VGT | reversed | COPX·A1+DE·P+GDX·A1+VGT·A2 | -30,007 | 28,771 (28,771) | 303,652 (311,958) | 0 (1) | NO |
| COPX+DE+GDX+VGT | reversed | COPX·P+DE·P+GDX·P+VGT·P | 0 | 28,314 (28,314) | 209,417 (209,417) | 0 (0) | yes |
| COPX+DE+GDX+VGT | rotate-left-1 | COPX·A1+DE·P+GDX·A1+VGT·A2 | -30,007 | 28,771 (28,771) | 304,187 (311,958) | 1 (1) | NO |
| COPX+DE+GDX+VGT | rotate-left-1 | COPX·P+DE·P+GDX·P+VGT·P | 0 | 28,314 (28,314) | 209,417 (209,417) | 0 (0) | yes |
| COPX+DE+ITB | reversed | COPX·A2+DE·P+ITB·A1 | 0 | 35,991 (35,991) | 334,484 (335,086) | 0 (1) | yes |
| COPX+DE+ITB | reversed | COPX·P+DE·P+ITB·P | 0 | 34,044 (34,044) | 298,184 (298,779) | 0 (0) | yes |
| COPX+DE+ITB | rotate-left-1 | COPX·A2+DE·P+ITB·A1 | 0 | 35,991 (35,991) | 334,484 (335,086) | 0 (1) | yes |
| COPX+DE+ITB | rotate-left-1 | COPX·P+DE·P+ITB·P | 0 | 34,044 (34,044) | 298,184 (298,779) | 0 (0) | yes |
| COPX+DE+ITB+IYT+VGT | reversed | COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | -6,140 | 24,974 (24,974) | 247,489 (247,377) | 0 (1) | NO |
| COPX+DE+ITB+IYT+VGT | reversed | COPX·P+DE·P+ITB·P+IYT·P+VGT·P | 0 | 27,258 (27,258) | 216,652 (214,657) | 0 (0) | yes |
| COPX+DE+ITB+IYT+VGT | rotate-left-1 | COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | 0 | 24,974 (24,974) | 247,738 (247,377) | 0 (1) | yes |
| COPX+DE+ITB+IYT+VGT | rotate-left-1 | COPX·P+DE·P+ITB·P+IYT·P+VGT·P | 0 | 27,258 (27,258) | 216,652 (214,657) | 0 (0) | yes |
| COPX+GDX+ITB+IYT+VGT | reversed | COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | -6,140 | 23,601 (19,941) | 271,447 (280,815) | 1 (1) | NO |
| COPX+GDX+ITB+IYT+VGT | reversed | COPX·P+GDX·P+ITB·P+IYT·P+VGT·P | 0 | 27,258 (27,258) | 226,330 (225,993) | 0 (0) | yes |
| COPX+GDX+ITB+IYT+VGT | rotate-left-1 | COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | 0 | 19,941 (19,941) | 280,815 (280,815) | 1 (1) | yes |
| COPX+GDX+ITB+IYT+VGT | rotate-left-1 | COPX·P+GDX·P+ITB·P+IYT·P+VGT·P | 0 | 27,258 (27,258) | 226,330 (225,993) | 0 (0) | yes |
| COPX+GDX+VGT | reversed | COPX·A1+GDX·P+VGT·A2 | -21,387 | 28,771 (28,771) | 270,547 (277,801) | 1 (1) | NO |
| COPX+GDX+VGT | reversed | COPX·P+GDX·P+VGT·P | 0 | 28,314 (28,314) | 217,169 (217,169) | 0 (0) | yes |
| COPX+GDX+VGT | rotate-left-1 | COPX·A1+GDX·P+VGT·A2 | -21,387 | 28,771 (28,771) | 270,547 (277,801) | 1 (1) | NO |
| COPX+GDX+VGT | rotate-left-1 | COPX·P+GDX·P+VGT·P | 0 | 28,314 (28,314) | 217,169 (217,169) | 0 (0) | yes |
| COPX+ITB+IYT+VGT | reversed | COPX·A2+ITB·P+IYT·A2+VGT·A1 | -6,140 | 21,597 (19,941) | 248,672 (250,876) | 0 (1) | NO |
| COPX+ITB+IYT+VGT | reversed | COPX·P+ITB·P+IYT·P+VGT·P | 0 | 27,258 (27,258) | 216,225 (214,948) | 0 (0) | yes |
| COPX+ITB+IYT+VGT | rotate-left-1 | COPX·A2+ITB·P+IYT·A2+VGT·A1 | 0 | 19,941 (19,941) | 250,806 (250,876) | 1 (1) | yes |
| COPX+ITB+IYT+VGT | rotate-left-1 | COPX·P+ITB·P+IYT·P+VGT·P | 0 | 27,258 (27,258) | 216,225 (214,948) | 0 (0) | yes |
| COPX+IYT+VGT | reversed | COPX·A2+IYT·A2+VGT·A1 | -6,140 | 26,638 (26,638) | 220,524 (222,269) | 0 (1) | NO |
| COPX+IYT+VGT | reversed | COPX·P+IYT·P+VGT·P | 0 | 28,314 (28,314) | 183,829 (183,829) | 0 (0) | yes |
| COPX+IYT+VGT | rotate-left-1 | COPX·A2+IYT·A2+VGT·A1 | 0 | 26,638 (26,638) | 222,269 (222,269) | 1 (1) | yes |
| COPX+IYT+VGT | rotate-left-1 | COPX·P+IYT·P+VGT·P | 0 | 28,314 (28,314) | 183,829 (183,829) | 0 (0) | yes |

Each constituent removed in turn (causal conditional removal with the other phenotypes unchanged — not re-optimized
incremental value):

| Configuration | Removed | Net | Δ vs centre | Marked DD | PL (liq.) | BD (liq.) | Time in market | Within caps |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| COPX·A1+DE·P+GDX·A1+VGT·A2 | D1:COPX | 274,695 | -89,361 | 25,248 | 12,166 | 12,166 | 49.8 % | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | D1:DE | 368,833 | 4,777 | 28,771 | 12,166 | 15,689 | 58.0 % | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | D1:GDX | 233,083 | -130,973 | 28,771 | 12,244 | 15,689 | 50.4 % | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | D1:VGT | 427,102 | 63,045 | 19,517 | 5,804 | 10,686 | 50.7 % | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | D1:COPX | 387,251 | -140,481 | 32,211 | 11,663 | 12,301 | 32.8 % | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | D1:DE | 454,787 | -72,945 | 18,012 | 11,663 | 13,329 | 47.1 % | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | D1:GDX | 390,244 | -137,488 | 31,666 | 14,198 | 16,726 | 45.7 % | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | D1:ITB | 503,400 | -24,332 | 31,666 | 11,663 | 15,513 | 52.0 % | 1 |
| COPX·A1+GDX·A2 | D1:COPX | 203,627 | -220,372 | 18,779 | 11,663 | 11,663 | 16.9 % | 1 |
| COPX·A1+GDX·A2 | D1:GDX | 304,008 | -119,991 | 18,012 | 5,487 | 13,329 | 36.4 % | 1 |
| COPX·A1+GDX·P+VGT·A2 | D1:COPX | 265,260 | -87,849 | 25,248 | 12,166 | 12,166 | 48.5 % | 1 |
| COPX·A1+GDX·P+VGT·A2 | D1:GDX | 237,860 | -115,249 | 28,771 | 12,244 | 15,689 | 50.0 % | 1 |
| COPX·A1+GDX·P+VGT·A2 | D1:VGT | 408,672 | 55,563 | 21,086 | 6,079 | 16,403 | 49.9 % | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | D1:COPX | 275,684 | -26,124 | 24,974 | 12,735 | 14,944 | 73.4 % | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | D1:DE | 312,459 | 10,651 | 19,941 | 12,735 | 12,735 | 73.4 % | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | D1:ITB | 253,659 | -48,149 | 26,638 | 12,735 | 16,048 | 65.4 % | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | D1:IYT | 297,506 | -4,302 | 24,974 | 12,735 | 16,048 | 77.0 % | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | D1:VGT | 296,104 | -5,704 | 24,427 | 6,701 | 14,567 | 71.0 % | 1 |
| COPX·A2+DE·P+DIS·P | D1:COPX | 171,981 | -149,310 | 31,666 | 19,222 | 19,222 | 25.0 % | 1 |
| COPX·A2+DE·P+DIS·P | D1:DE | 241,970 | -79,321 | 23,787 | 5,704 | 18,244 | 34.5 % | 1 |
| COPX·A2+DE·P+DIS·P | D1:DIS | 331,837 | 10,546 | 31,666 | 14,198 | 21,122 | 42.7 % | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | D1:COPX | 335,952 | -148,020 | 32,211 | 19,222 | 19,923 | 37.8 % | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | D1:DE | 395,175 | -88,797 | 22,726 | 11,663 | 18,243 | 45.8 % | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | D1:DIS | 493,488 | 9,515 | 31,666 | 11,663 | 21,609 | 52.5 % | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | D1:GDX | 326,585 | -157,387 | 31,666 | 14,198 | 23,942 | 45.9 % | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | D1:ITB | 458,853 | -25,119 | 31,666 | 11,663 | 21,609 | 53.1 % | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | D1:COPX | 301,310 | -59,934 | 36,434 | 19,222 | 25,178 | 64.4 % | 0 |
| COPX·A2+DE·P+DIS·P+ITB·P | D1:DE | 330,941 | -30,303 | 25,775 | 5,956 | 18,244 | 64.2 % | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | D1:DIS | 367,104 | 5,860 | 33,245 | 14,198 | 22,032 | 67.6 % | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | D1:ITB | 321,291 | -39,953 | 31,666 | 14,198 | 21,122 | 45.1 % | 1 |
| COPX·A2+DE·P+GDX·A2 | D1:COPX | 358,212 | -110,157 | 34,877 | 11,663 | 11,663 | 31.6 % | 1 |
| COPX·A2+DE·P+GDX·A2 | D1:DE | 361,357 | -107,011 | 21,646 | 11,663 | 18,055 | 42.0 % | 1 |
| COPX·A2+DE·P+GDX·A2 | D1:GDX | 331,837 | -136,532 | 31,666 | 14,198 | 21,122 | 42.7 % | 1 |
| COPX·A2+DE·P+ITB·A1 | D1:COPX | 330,514 | -44,059 | 38,039 | 14,198 | 24,080 | 59.7 % | 1 |
| COPX·A2+DE·P+ITB·A1 | D1:DE | 300,483 | -74,090 | 29,337 | 5,956 | 18,057 | 58.8 % | 1 |
| COPX·A2+DE·P+ITB·A1 | D1:ITB | 331,837 | -42,736 | 31,666 | 14,198 | 21,122 | 42.7 % | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | D1:COPX | 302,511 | -58,454 | 21,967 | 12,735 | 12,735 | 69.8 % | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | D1:GDX | 312,459 | -48,506 | 19,941 | 12,735 | 12,735 | 73.4 % | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | D1:ITB | 341,527 | -19,437 | 26,638 | 12,735 | 15,706 | 67.9 % | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | D1:IYT | 345,002 | -15,962 | 23,601 | 12,735 | 12,735 | 73.9 % | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | D1:VGT | 368,736 | 7,772 | 28,080 | 6,701 | 24,537 | 68.1 % | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | D1:COPX | 250,164 | -62,295 | 21,967 | 12,735 | 12,735 | 65.1 % | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | D1:ITB | 264,310 | -48,149 | 26,638 | 12,735 | 15,706 | 61.0 % | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | D1:IYT | 306,631 | -5,828 | 25,694 | 12,735 | 14,998 | 72.6 % | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | D1:VGT | 283,748 | -28,710 | 25,775 | 6,701 | 18,057 | 65.7 % | 1 |
| COPX·A2+IYT·A2+VGT·A1 | D1:COPX | 172,739 | -91,570 | 21,967 | 12,735 | 12,735 | 47.6 % | 1 |
| COPX·A2+IYT·A2+VGT·A1 | D1:IYT | 236,383 | -27,926 | 26,638 | 12,735 | 15,706 | 60.0 % | 1 |
| COPX·A2+IYT·A2+VGT·A1 | D1:VGT | 235,986 | -28,324 | 21,647 | 6,701 | 18,057 | 40.5 % | 1 |

Stresses (report-only) and COPX's whole-pool uniform cost arms:

| Configuration | Stress | Net | Δ vs centre | Marked DD | PL (liq.) | BD (liq.) | Within caps |
|---|---:|---:|---:|---:|---:|---:|---:|
| COPX·A1+DE·P+GDX·A1+VGT·A2 | cost 0 bps | 372,663 | 8,607 | 28,576 | 12,078 | 15,504 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | cost 2 bps | 369,116 | 5,059 | 28,654 | 12,113 | 15,578 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | cost 10 bps | 355,198 | -8,859 | 28,966 | 12,254 | 15,874 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | cost 20 bps | 409,903 | 45,847 | 32,124 | 12,430 | 16,242 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | interest 14% | 349,369 | -14,687 | 29,232 | 12,207 | 15,804 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | stop slippage +10 bps | 356,631 | -7,425 | 28,989 | 12,166 | 15,786 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | stop slippage +25 bps | 417,455 | 53,398 | 32,258 | 12,166 | 15,931 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | next-open stops | 360,322 | -3,735 | 28,798 | 12,166 | 15,689 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | COPX arm: uniform cost 20 bps (every book) | 409,903 | 45,847 | 32,124 | 12,430 | 16,242 | 1 |
| COPX·A1+DE·P+GDX·A1+VGT·A2 | COPX arm: uniform cost 50 bps (every book) | 359,621 | -4,435 | 33,035 | 12,954 | 18,689 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | cost 0 bps | 536,903 | 9,171 | 31,514 | 11,575 | 12,344 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | cost 2 bps | 533,130 | 5,398 | 31,575 | 11,610 | 12,459 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | cost 10 bps | 518,310 | -9,422 | 31,819 | 11,752 | 12,919 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | cost 20 bps | 503,476 | -24,256 | 32,124 | 11,928 | 13,494 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | interest 14% | 514,508 | -13,224 | 31,757 | 11,688 | 12,763 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | stop slippage +10 bps | 518,653 | -9,079 | 31,903 | 11,663 | 12,831 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | stop slippage +25 bps | 505,034 | -22,698 | 32,258 | 11,663 | 13,130 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | next-open stops | 521,921 | -5,811 | 31,913 | 11,663 | 12,635 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | COPX arm: uniform cost 20 bps (every book) | 503,476 | -24,256 | 32,124 | 11,928 | 13,494 | 1 |
| COPX·A1+DE·P+GDX·A2+ITB·A2 | COPX arm: uniform cost 50 bps (every book) | 449,515 | -78,216 | 33,035 | 12,455 | 17,901 | 1 |
| COPX·A1+GDX·A2 | cost 0 bps | 434,219 | 10,220 | 19,924 | 11,575 | 15,329 | 1 |
| COPX·A1+GDX·A2 | cost 2 bps | 430,130 | 6,131 | 20,001 | 11,610 | 15,403 | 1 |
| COPX·A1+GDX·A2 | cost 10 bps | 413,789 | -10,210 | 20,312 | 11,752 | 15,698 | 1 |
| COPX·A1+GDX·A2 | cost 20 bps | 393,400 | -30,600 | 20,701 | 11,928 | 16,067 | 1 |
| COPX·A1+GDX·A2 | interest 14% | 412,870 | -11,129 | 20,167 | 11,688 | 15,563 | 1 |
| COPX·A1+GDX·A2 | stop slippage +10 bps | 414,031 | -9,968 | 20,327 | 11,663 | 15,610 | 1 |
| COPX·A1+GDX·A2 | stop slippage +25 bps | 399,079 | -24,920 | 20,640 | 11,663 | 15,754 | 1 |
| COPX·A1+GDX·A2 | next-open stops | 418,500 | -5,499 | 20,118 | 11,663 | 15,513 | 1 |
| COPX·A1+GDX·A2 | COPX arm: uniform cost 20 bps (every book) | 393,400 | -30,600 | 20,701 | 11,928 | 16,067 | 1 |
| COPX·A1+GDX·A2 | COPX arm: uniform cost 50 bps (every book) | 328,475 | -95,524 | 28,475 | 12,455 | 23,828 | 1 |
| COPX·A1+GDX·P+VGT·A2 | cost 0 bps | 354,962 | 1,853 | 28,576 | 12,078 | 15,504 | 1 |
| COPX·A1+GDX·P+VGT·A2 | cost 2 bps | 351,142 | -1,967 | 28,654 | 12,113 | 15,578 | 1 |
| COPX·A1+GDX·P+VGT·A2 | cost 10 bps | 343,800 | -9,309 | 28,966 | 12,254 | 15,874 | 1 |
| COPX·A1+GDX·P+VGT·A2 | cost 20 bps | 329,020 | -24,089 | 29,356 | 12,430 | 17,028 | 1 |
| COPX·A1+GDX·P+VGT·A2 | interest 14% | 338,756 | -14,353 | 29,232 | 12,207 | 15,804 | 1 |
| COPX·A1+GDX·P+VGT·A2 | stop slippage +10 bps | 345,677 | -7,432 | 28,989 | 12,166 | 15,786 | 1 |
| COPX·A1+GDX·P+VGT·A2 | stop slippage +25 bps | 334,528 | -18,581 | 29,315 | 12,166 | 15,931 | 1 |
| COPX·A1+GDX·P+VGT·A2 | next-open stops | 349,998 | -3,111 | 28,798 | 12,166 | 15,689 | 1 |
| COPX·A1+GDX·P+VGT·A2 | COPX arm: uniform cost 20 bps (every book) | 329,020 | -24,089 | 29,356 | 12,430 | 17,028 | 1 |
| COPX·A1+GDX·P+VGT·A2 | COPX arm: uniform cost 50 bps (every book) | 256,983 | -96,126 | 30,520 | 12,954 | 24,462 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | cost 0 bps | 320,913 | 19,105 | 24,877 | 12,647 | 15,262 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | cost 2 bps | 315,936 | 14,127 | 24,916 | 12,682 | 15,576 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | cost 10 bps | 305,420 | 3,612 | 25,072 | 12,823 | 16,833 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | cost 20 bps | 295,509 | -6,299 | 25,516 | 12,999 | 18,178 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | interest 14% | 292,906 | -8,902 | 25,287 | 12,957 | 16,492 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | stop slippage +10 bps | 297,115 | -4,693 | 25,093 | 12,735 | 16,444 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | stop slippage +25 bps | 290,074 | -11,734 | 25,271 | 12,735 | 17,038 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | next-open stops | 311,756 | 9,948 | 25,673 | 12,735 | 16,031 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | COPX arm: uniform cost 20 bps (every book) | 295,509 | -6,299 | 25,516 | 12,999 | 18,178 | 1 |
| COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | COPX arm: uniform cost 50 bps (every book) | 259,977 | -41,831 | 28,200 | 13,524 | 22,647 | 1 |
| COPX·A2+DE·P+DIS·P | cost 0 bps | 329,354 | 8,063 | 31,514 | 14,112 | 20,643 | 1 |
| COPX·A2+DE·P+DIS·P | cost 2 bps | 324,145 | 2,854 | 31,575 | 14,147 | 20,835 | 1 |
| COPX·A2+DE·P+DIS·P | cost 10 bps | 314,031 | -7,260 | 31,819 | 14,284 | 21,601 | 1 |
| COPX·A2+DE·P+DIS·P | cost 20 bps | 302,671 | -18,620 | 32,124 | 14,455 | 22,558 | 1 |
| COPX·A2+DE·P+DIS·P | interest 14% | 309,999 | -11,292 | 31,757 | 14,214 | 21,229 | 1 |
| COPX·A2+DE·P+DIS·P | stop slippage +10 bps | 315,111 | -6,180 | 31,903 | 14,198 | 21,516 | 1 |
| COPX·A2+DE·P+DIS·P | stop slippage +25 bps | 305,841 | -15,450 | 32,258 | 14,198 | 22,106 | 1 |
| COPX·A2+DE·P+DIS·P | next-open stops | 325,493 | 4,202 | 31,913 | 14,198 | 21,695 | 1 |
| COPX·A2+DE·P+DIS·P | COPX arm: uniform cost 20 bps (every book) | 302,671 | -18,620 | 32,124 | 14,455 | 22,558 | 1 |
| COPX·A2+DE·P+DIS·P | COPX arm: uniform cost 50 bps (every book) | 256,994 | -64,297 | 34,428 | 14,967 | 28,572 | 0 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | cost 0 bps | 492,606 | 8,634 | 31,514 | 11,575 | 21,129 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | cost 2 bps | 487,169 | 3,197 | 31,575 | 11,610 | 21,321 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | cost 10 bps | 476,142 | -7,830 | 31,819 | 11,752 | 22,089 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | cost 20 bps | 465,196 | -18,776 | 32,124 | 11,928 | 22,824 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | interest 14% | 470,428 | -13,544 | 31,757 | 11,688 | 22,053 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | stop slippage +10 bps | 477,419 | -6,553 | 31,903 | 11,663 | 21,799 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | stop slippage +25 bps | 467,589 | -16,383 | 32,258 | 11,663 | 22,085 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | next-open stops | 482,929 | -1,043 | 31,913 | 11,663 | 21,235 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | COPX arm: uniform cost 20 bps (every book) | 465,196 | -18,776 | 32,124 | 11,928 | 22,824 | 1 |
| COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | COPX arm: uniform cost 50 bps (every book) | 416,105 | -67,867 | 34,257 | 12,455 | 29,873 | 0 |
| COPX·A2+DE·P+DIS·P+ITB·P | cost 0 bps | 368,120 | 6,876 | 32,749 | 14,112 | 21,553 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | cost 2 bps | 363,365 | 2,122 | 32,947 | 14,147 | 21,745 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | cost 10 bps | 355,332 | -5,912 | 33,741 | 14,284 | 22,510 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | cost 20 bps | 346,651 | -14,592 | 34,732 | 14,455 | 23,465 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | interest 14% | 343,439 | -17,804 | 33,418 | 14,214 | 22,163 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | stop slippage +10 bps | 356,204 | -5,040 | 33,770 | 14,198 | 22,424 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | stop slippage +25 bps | 348,645 | -12,599 | 34,558 | 14,198 | 23,013 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | next-open stops | 361,548 | 305 | 33,733 | 14,198 | 22,605 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | COPX arm: uniform cost 20 bps (every book) | 346,651 | -14,592 | 34,732 | 14,455 | 23,465 | 1 |
| COPX·A2+DE·P+DIS·P+ITB·P | COPX arm: uniform cost 50 bps (every book) | 256,892 | -104,352 | 37,692 | 14,967 | 28,572 | 0 |
| COPX·A2+DE·P+GDX·A2 | cost 0 bps | 476,685 | 8,316 | 31,514 | 11,575 | 21,129 | 1 |
| COPX·A2+DE·P+GDX·A2 | cost 2 bps | 471,375 | 3,006 | 31,575 | 11,610 | 21,321 | 1 |
| COPX·A2+DE·P+GDX·A2 | cost 10 bps | 460,856 | -7,513 | 31,819 | 11,752 | 22,089 | 1 |
| COPX·A2+DE·P+GDX·A2 | cost 20 bps | 446,200 | -22,169 | 32,124 | 11,928 | 22,824 | 1 |
| COPX·A2+DE·P+GDX·A2 | interest 14% | 455,318 | -13,051 | 31,757 | 11,688 | 22,053 | 1 |
| COPX·A2+DE·P+GDX·A2 | stop slippage +10 bps | 462,035 | -6,333 | 31,903 | 11,663 | 21,799 | 1 |
| COPX·A2+DE·P+GDX·A2 | stop slippage +25 bps | 452,536 | -15,833 | 32,258 | 11,663 | 22,085 | 1 |
| COPX·A2+DE·P+GDX·A2 | next-open stops | 470,266 | 1,898 | 31,913 | 11,663 | 21,235 | 1 |
| COPX·A2+DE·P+GDX·A2 | COPX arm: uniform cost 20 bps (every book) | 446,200 | -22,169 | 32,124 | 11,928 | 22,824 | 1 |
| COPX·A2+DE·P+GDX·A2 | COPX arm: uniform cost 50 bps (every book) | 401,996 | -66,373 | 33,035 | 12,455 | 25,293 | 0 |
| COPX·A2+DE·P+ITB·A1 | cost 0 bps | 381,334 | 6,761 | 35,482 | 14,112 | 21,553 | 1 |
| COPX·A2+DE·P+ITB·A1 | cost 2 bps | 376,576 | 2,003 | 35,686 | 14,147 | 21,745 | 1 |
| COPX·A2+DE·P+ITB·A1 | cost 10 bps | 368,565 | -6,008 | 36,498 | 14,284 | 22,510 | 1 |
| COPX·A2+DE·P+ITB·A1 | cost 20 bps | 347,181 | -27,392 | 32,124 | 14,455 | 23,465 | 1 |
| COPX·A2+DE·P+ITB·A1 | interest 14% | 357,863 | -16,710 | 36,163 | 14,214 | 22,163 | 1 |
| COPX·A2+DE·P+ITB·A1 | stop slippage +10 bps | 369,623 | -4,950 | 36,542 | 14,198 | 22,424 | 1 |
| COPX·A2+DE·P+ITB·A1 | stop slippage +25 bps | 362,198 | -12,375 | 37,369 | 14,198 | 23,013 | 1 |
| COPX·A2+DE·P+ITB·A1 | next-open stops | 376,148 | 1,575 | 36,660 | 14,198 | 22,605 | 1 |
| COPX·A2+DE·P+ITB·A1 | COPX arm: uniform cost 20 bps (every book) | 347,181 | -27,392 | 32,124 | 14,455 | 23,465 | 1 |
| COPX·A2+DE·P+ITB·A1 | COPX arm: uniform cost 50 bps (every book) | 305,881 | -68,692 | 34,655 | 14,967 | 26,694 | 0 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | cost 0 bps | 381,869 | 20,904 | 19,648 | 12,647 | 12,647 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | cost 2 bps | 379,687 | 18,723 | 19,765 | 12,682 | 12,682 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | cost 10 bps | 371,236 | 10,271 | 20,233 | 12,823 | 12,823 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | cost 20 bps | 360,998 | 34 | 20,816 | 12,999 | 12,999 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | interest 14% | 357,367 | -3,597 | 20,089 | 12,957 | 12,957 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | stop slippage +10 bps | 356,424 | -4,540 | 20,244 | 12,735 | 12,735 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | stop slippage +25 bps | 349,614 | -11,351 | 20,700 | 12,735 | 12,735 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | next-open stops | 375,582 | 14,618 | 20,015 | 12,735 | 12,735 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | COPX arm: uniform cost 20 bps (every book) | 360,998 | 34 | 20,816 | 12,999 | 12,999 | 1 |
| COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | COPX arm: uniform cost 50 bps (every book) | 326,341 | -34,623 | 22,007 | 13,524 | 13,524 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | cost 0 bps | 330,970 | 18,511 | 17,819 | 12,647 | 12,647 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | cost 2 bps | 326,230 | 13,771 | 17,988 | 12,682 | 12,682 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | cost 10 bps | 317,994 | 5,536 | 18,564 | 12,823 | 12,823 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | cost 20 bps | 309,263 | -3,196 | 18,995 | 12,999 | 12,999 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | interest 14% | 305,687 | -6,772 | 18,247 | 12,957 | 12,957 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | stop slippage +10 bps | 307,766 | -4,693 | 20,244 | 12,735 | 12,735 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | stop slippage +25 bps | 300,727 | -11,732 | 20,700 | 12,735 | 12,735 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | next-open stops | 323,360 | 10,902 | 19,437 | 12,735 | 12,735 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | COPX arm: uniform cost 20 bps (every book) | 309,263 | -3,196 | 18,995 | 12,999 | 12,999 | 1 |
| COPX·A2+ITB·P+IYT·A2+VGT·A1 | COPX arm: uniform cost 50 bps (every book) | 280,326 | -32,132 | 22,558 | 13,524 | 13,524 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | cost 0 bps | 301,763 | 37,454 | 26,442 | 12,647 | 15,521 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | cost 2 bps | 297,102 | 32,792 | 26,521 | 12,682 | 15,595 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | cost 10 bps | 288,915 | 24,606 | 26,834 | 12,823 | 15,891 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | cost 20 bps | 280,160 | 15,850 | 27,224 | 12,999 | 16,260 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | interest 14% | 279,101 | 14,792 | 27,140 | 12,957 | 15,871 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | stop slippage +10 bps | 259,385 | -4,925 | 26,854 | 12,735 | 15,801 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | stop slippage +25 bps | 251,997 | -12,313 | 27,179 | 12,735 | 15,944 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | next-open stops | 295,004 | 30,694 | 26,753 | 12,735 | 15,706 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | COPX arm: uniform cost 20 bps (every book) | 280,160 | 15,850 | 27,224 | 12,999 | 16,260 | 1 |
| COPX·A2+IYT·A2+VGT·A1 | COPX arm: uniform cost 50 bps (every book) | 230,430 | -33,880 | 28,392 | 13,524 | 17,363 | 1 |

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

| One-book reference | Sel. robust | Conf. robust | Centre net | Marked DD | PL (liq.) | BD (liq.) | Lots | Qualified | Failed |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| COPX·P | 233,402 | 233,610 | 261,233 | 18,970 | 6,514 | 15,659 | 86 | yes | — |
| COPX·A1 | 204,368 | 202,492 | 304,008 | 18,012 | 5,487 | 13,329 | 97 | yes | — |
| COPX·A2 | 230,763 | 230,623 | 215,362 | 21,647 | 5,517 | 18,057 | 85 | yes | — |
| DE·P | 180,352 | 180,595 | 191,551 | 31,666 | 14,198 | 14,198 | 9 | yes | — |
| DE·A1 | 78,682 | 79,798 | 227,441 | 29,076 | 6,993 | 16,670 | 26 | yes | — |
| DE·A2 | 131,120 | 131,745 | 145,591 | 18,863 | 10,793 | 11,615 | 14 | yes | — |
| DIS·P | 87,462 | 87,701 | 91,065 | 22,441 | 19,222 | 19,222 | 21 | yes | — |
| DIS·A1 | 26,495 | 26,877 | 145,114 | 15,998 | 9,426 | 12,271 | 21 | yes | — |
| DIS·A2 | 87,478 | 87,744 | 91,766 | 22,368 | 19,149 | 19,149 | 21 | yes | — |
| GDX·P | 179,480 | 179,952 | 233,968 | 26,396 | 6,345 | 17,944 | 48 | yes | — |
| GDX·A1 | 173,428 | 173,573 | 254,904 | 19,821 | 6,836 | 11,367 | 44 | yes | — |
| GDX·A2 | 169,114 | 169,808 | 203,627 | 18,779 | 11,663 | 11,663 | 20 | yes | — |
| ITB·P | 133,187 | 135,237 | 192,049 | 22,805 | 5,956 | 12,183 | 23 | yes | — |
| ITB·A1 | 103,783 | 105,663 | 207,920 | 24,852 | 5,956 | 10,899 | 25 | yes | — |
| ITB·A2 | 81,247 | 80,945 | 88,511 | 16,270 | 6,454 | 10,161 | 26 | yes | — |
| IYT·P | 81,980 | 81,837 | 86,397 | 16,222 | 5,495 | 10,085 | 27 | yes | — |
| IYT·A1 | 46,668 | 46,635 | 138,287 | 15,347 | 4,446 | 10,423 | 41 | yes | — |
| IYT·A2 | 60,826 | 62,090 | 93,464 | 12,250 | 6,701 | 6,701 | 18 | yes | — |
| VGT·P | 124,782 | 124,226 | 135,290 | 25,611 | 12,879 | 12,879 | 8 | yes | — |
| VGT·A1 | 85,287 | 88,755 | 168,692 | 21,967 | 12,735 | 12,735 | 13 | yes | — |
| VGT·A2 | 117,498 | 117,887 | 124,447 | 25,274 | 12,244 | 12,244 | 7 | yes | — |

Best qualified pool by size and category (diagnostic; no size quota):

| Size | Category | Qualified pools | Best pool | Best configuration | Sel. robust |
|---|---:|---:|---:|---:|---:|
| 2 | all | 20 | DE+GDX | DE·P+GDX·A2 | 317,484 |
| 2 | neither | 10 | COPX+DE | COPX·A2+DE·P | 308,943 |
| 2 | VGT only | 4 | ITB+VGT | ITB·P+VGT·A1 | 171,704 |
| 2 | GDX only | 5 | DE+GDX | DE·P+GDX·A2 | 317,484 |
| 2 | both | 1 | GDX+VGT | GDX·P+VGT·A2 | 220,389 |
| 3 | all | 32 | COPX+DE+GDX | COPX·A2+DE·P+GDX·A2 | 409,344 |
| 3 | neither | 10 | COPX+DE+ITB | COPX·A2+DE·P+ITB·A1 | 335,086 |
| 3 | VGT only | 7 | COPX+IYT+VGT | COPX·A2+IYT·A2+VGT·A1 | 222,269 |
| 3 | GDX only | 10 | COPX+DE+GDX | COPX·A2+DE·P+GDX·A2 | 409,344 |
| 3 | both | 5 | COPX+GDX+VGT | COPX·A1+GDX·P+VGT·A2 | 277,801 |
| 4 | all | 29 | COPX+DE+GDX+ITB | COPX·A1+DE·P+GDX·A2+ITB·A2 | 427,081 |
| 4 | neither | 4 | COPX+DE+DIS+ITB | COPX·A2+DE·P+DIS·P+ITB·P | 324,333 |
| 4 | VGT only | 6 | COPX+ITB+IYT+VGT | COPX·A2+ITB·P+IYT·A2+VGT·A1 | 250,876 |
| 4 | GDX only | 10 | COPX+DE+GDX+ITB | COPX·A1+DE·P+GDX·A2+ITB·A2 | 427,081 |
| 4 | both | 9 | COPX+DE+GDX+VGT | COPX·A1+DE·P+GDX·A1+VGT·A2 | 311,958 |
| 5 | all | 15 | COPX+DE+DIS+GDX+ITB | COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | 420,225 |
| 5 | neither | 0 | — | — |  |
| 5 | VGT only | 2 | COPX+DE+ITB+IYT+VGT | COPX·A2+DE·A1+ITB·P+IYT·A2+VGT·A1 | 247,377 |
| 5 | GDX only | 5 | COPX+DE+DIS+GDX+ITB | COPX·A2+DE·P+DIS·P+GDX·A2+ITB·A2 | 420,225 |
| 5 | both | 8 | COPX+GDX+ITB+IYT+VGT | COPX·A2+GDX·P+ITB·P+IYT·A2+VGT·A1 | 280,815 |

The 14 pools the A01 brief hypothesized (reported, never auto-advanced):

| A01 priority | Pool | Category | Category rank | Selected | Sel. robust | Primary qualified | Primary sel. robust | Chronology |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | COPX+DIS+ITB | neither | 5 | COPX·A2+DIS·P+ITB·P | 300,913 | no | 298,495 | unsupported |
| 2 | COPX+ITB | neither | 6 | COPX·A2+ITB·P | 276,559 | no | 276,295 | unsupported |
| 3 | DIS+GDX+ITB | GDX only | 24 | DIS·A1+GDX·A2+ITB·A2 | 231,356 | no | 227,384 | unsupported |
| 4 | COPX+ITB+VGT | VGT only | no qualified config | — |  | no | 219,085 | unsupported |
| 5 | DE+DIS+ITB | neither | 14 | DE·P+DIS·A2+ITB·A2 | 198,242 | no | 248,871 | unsupported |
| 6 | COPX+DE+ITB | neither | 1 | COPX·A2+DE·P+ITB·A1 | 335,086 | no | 298,779 | unsupported |
| 7 | COPX+DE+DIS+ITB+IYT | neither | no qualified config | — |  | no | 274,926 | unsupported |
| 8 | DIS+ITB+VGT | VGT only | 19 | DIS·A2+ITB·A2+VGT·P | 112,005 | no | 162,032 | unsupported |
| 9 | COPX+ITB+IYT | neither | 11 | COPX·A2+ITB·P+IYT·A2 | 252,669 | no | 241,189 | unsupported |
| 10 | COPX+GDX+ITB | GDX only | 5 | COPX·A1+GDX·A2+ITB·A2 | 345,471 | no | 335,846 | unsupported |
| 11 | COPX+DIS+IYT | neither | 9 | COPX·A2+DIS·P+IYT·P | 261,239 | no | 257,567 | unsupported |
| 12 | COPX+GDX+ITB+VGT | both | 5 | COPX·A2+GDX·P+ITB·P+VGT·A1 | 275,823 | no | 232,234 | unsupported |
| 13 | DE+ITB | neither | 16 | DE·P+ITB·A2 | 192,079 | no | 236,796 | unsupported |
| 14 | DIS+GDX+VGT | both | 21 | DIS·A1+GDX·P+VGT·A2 | 201,685 | no | 153,076 | unsupported |

Does A02's descriptive complementarity predict the actual pooled outcome? (primary-only configurations; Spearman ρ):

| Pools | A02 metric | A03 outcome (primary-only) | n | Spearman ρ |
|---|---:|---:|---:|---:|
| all | a02_complementarity_index | primary_select_robust | 112 | -0.0819 |
| all | a02_union_active_share | primary_select_robust | 112 | 0.3108 |
| all | a02_emulated_refused_share | primary_select_robust | 112 | 0.4766 |
| 2 | a02_complementarity_index | primary_select_robust | 21 | 0.4716 |
| 2 | a02_union_active_share | primary_select_robust | 21 | 0.5273 |
| 2 | a02_emulated_refused_share | primary_select_robust | 21 | 0.4629 |
| 3 | a02_complementarity_index | primary_select_robust | 35 | 0.3835 |
| 3 | a02_union_active_share | primary_select_robust | 35 | 0.3081 |
| 3 | a02_emulated_refused_share | primary_select_robust | 35 | 0.5747 |
| 4 | a02_complementarity_index | primary_select_robust | 35 | 0.2566 |
| 4 | a02_union_active_share | primary_select_robust | 35 | 0.1733 |
| 4 | a02_emulated_refused_share | primary_select_robust | 35 | 0.6334 |
| 5 | a02_complementarity_index | primary_select_robust | 21 | 0.1961 |
| 5 | a02_union_active_share | primary_select_robust | 21 | 0.1598 |
| 5 | a02_emulated_refused_share | primary_select_robust | 21 | 0.5434 |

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

| Stage | Jobs | Requested | Fresh | Archive hits | Parity subjects | Smoke | Job body seconds |
|---|---:|---:|---:|---:|---:|---:|---:|
| P0-EQ | 7 | 13,482 | 13,482 | 0 | 196 | 7 | 11 |
| P0-PL | 4 | 2,568 | 2,568 | 0 | 112 | 4 | 9 |
| P0-DET | 4 | 2,568 | 1,672 | 896 | 112 | 4 | 17 |
| S3 | 112 | 71,904 | 71,904 | 0 | 3,136 | 112 | 258 |
| S3-REF | 7 | 13,482 | 13,482 | 0 | 196 | 7 | 11 |
| S4 | 112 | 5,752,320 | 5,752,320 | 0 | 3,136 | 112 | 5,764 |
| S5-CH | 336 | 95,648 | 95,648 | 0 | 9,408 | 336 | 926 |
| S5-RM | 36 | 10,248 | 10,248 | 0 | 1,008 | 36 | 99 |
| S5-TIE | 24 | 30,816 | 30,816 | 0 | 672 | 24 | 69 |
| S5-SENS | 13 | 239 | 226 | 0 | 364 | 13 | 24 |
| **total** | 655 | 5,993,275 | 5,992,366 | 896 | 18,340 | 655 | 7,188 |

Throughput by book count (jobs with more than 1,000 fresh evaluations; the job body includes host encode/decode and
evidence, not the gate):

| Books | Jobs (> 1,000 fresh) | Fresh | Job body seconds | Fresh per second |
|---|---:|---:|---:|---:|
| 1 | 14 | 26,964 | 22 | 1242.58 |
| 2 | 21 | 107,856 | 95 | 1132.94 |
| 3 | 45 | 597,060 | 508 | 1174.62 |
| 4 | 43 | 1,807,872 | 1,733 | 1043.02 |
| 5 | 27 | 3,270,348 | 3,497 | 935.29 |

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
