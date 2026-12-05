# MSD1-A02 — Multi-security D1, assignment 02: main integration, opportunity complementarity, holding tails and Phase 12 adoption preparation

**Status: COMPLETE (assignment 02 only).** This is descriptive, training-only research (2016-01-04 → 2024-12-31). There
was no official evaluation, no search, no pooled profit screen and no validation access, and nothing was adopted, deployed
or merged into `main`. Reporting is written analysis, Markdown tables and machine-readable files (no visuals).

- **Authority:** the brief `brief/BRIEF.md` (2026-12-05) and this assignment's diagnostic protocol `PROTOCOL.md` (scope
  `diagnostic`, standard 5.0.0, preflight PASS).
- **Assignment 01 is untouched:** its sealed records still verify (242/242 seals; 1,253/1,253 checksums).
- **Hard limit honoured:** no configuration anywhere in this work has more than five books.

## 0. Summary

1. **`main` is merged, Phase 12 is verified, and the A01 baseline is unchanged.**
   - The merge of `main` `b047017c` into the study branch was clean (no conflict, no study file touched).
   - The Phase 12 record `16ca0f29…` equals its out-of-band pin. gb12 was rebuilt locally (`0b5828e7…`, equal to the record),
     and `verify-acceptance.sh --rebuild --device` reports VERIFIED (19/19).
   - On the merged code, the 21 frozen candidates reproduce A01's sealed trade and signal exports **byte for byte**.
   - As **one-book Phase 12 pools** (`D1:<SYM>`, emergency OFF) they reproduce the same lots, virtual trades, sealed GPU
     centres and envelopes, deterministically: 21/21.
   - The old `datasets.test.ts:501` failure is fixed by `main`'s VGT/GDX vintages. Full `npm test`: 2,063 tests, 0 failures.
   - The A01 baseline therefore needs **no migration decision**.
2. **The seven opportunity streams are strongly co-timed.**
   - There is not a single exact-instant decision collision between any two primaries.
   - But decisions cluster in the same sessions far beyond chance: a median **8.7×** the independence benchmark for the
     same session, and 3.8× for ±3 sessions (above the benchmark in 42/42 ordered pairs).
   - 2020 and 2022 hold **71 %** of all contended pair-opportunities (346 of 484).
   - D1 dip-buys are a common-shock phenomenon. A one-slot pool's capital is contended exactly when every book wants it.
3. **The long-holding books are the main blockers.**
   - VGT's virtual intervals contain 124 decisions of the other six primaries, DE's 79 and GDX's 75; COPX's only 36.
   - For example, 8 of DE's 9 decisions fall inside VGT intervals, and 22 of IYT's 27.
   - Across all seven independent traces (descriptive, not a pool), 65–100 % of each symbol's decisions fall inside at least
     one other primary's interval.
4. **The opportunities a pool would refuse are not systematically worse.** The contended decisions' original standalone
   win rates track each symbol's overall rate (e.g. COPX 76 % vs 72 %, GDX 43 % vs 46 %). These are counterfactual
   proxies only, never pool profit.
5. **Complementarity falls with pool size.** Under the accepted first-eligible rule, emulated from the traces and verified
   against the CPU reference allocator in 28/28 cases (timing only):
   - median refused share: pairs 29 %, triples 45 %, quadruples 53 %, quintuples 62 %;
   - median complementarity index: 0.80 → 0.52.
   - DIS is in 14 and ITB in 12 of the 16 size × category leaders: the two are active in different periods (DIS+ITB pair
     CI 0.97).
   - Pools containing VGT have a lower median CI at every size. The predeclared descriptive ordering places the original priority pools #5
     (DE+DIS+ITB) and #7 (COPX+DE+DIS+ITB+IYT) first in their sizes and #4 (COPX+ITB+VGT) 26th of 35.
   - This is coverage, not joint profitability.
6. **Pairwise relationships are not stable across folds.** The then-selected fold primaries were reproduced exactly (21/21
   sealed slices). Their pairwise co-activity ranks poorly with the frozen primaries' on the same slices (Spearman −0.18,
   0.28, 0.75 for 2020–21, 2022–23, 2024) and with the full period's (−0.04, 0.30, 0.19).
7. **Holding tails are winners.**
   - Lots held past their maximum hold are, by construction, profitable at the open; long tails are winners.
   - ITB, DE and VGT earn 60–94 % of their net from lots held more than 90 days. COPX, DIS and IYT never hold more than
     89 days.
   - A path diagnostic (not a capped backtest) shows that a 30-day cap would cut $82k–$107k from ITB's, DE's and VGT's tails
     while freeing 65–80 % of their virtually active sessions for other books.
   - The unconditional hold should therefore be optimized **jointly**, per security, with OFF included, as the owner
     planned. The design is in `HOLD_AND_EMERGENCY_DESIGN.md`.
8. **Execution realism is a material risk for COPX (and IYT).**
   - COPX's $100,000 entry is a median **5.6×** the dollar volume of its fill minute, and exceeds that minute's volume on
     70 of 86 entries and 44 of 86 exits.
   - Its modelled 5 bps cost is not credible for that size.
   - COPX is kept (brief), and an execution stress is designed for A09.
9. **Phase 12 is applicable without engineering, but it is not adopted.**
   - The draft amendment and a 112-pool manifest are ready (26 / 30 / 30 / 26 by category; 9,072 role configurations, all
     distinct; 1,596 fixed emergency-mask domains; door and domain hashes; guardrail tests refusing 0/6/7 books before any
     evaluation).
   - The draft's adoption manifest passes preflight when instantiated.
   - **The official gate was not opened**: adoption needs the user's authorization.

## 1. Integration, verification and the disabled-mode baseline

| Item | Value |
|---|---|
| Study HEAD before | `e96ec5ca` (= origin; A01 handoff) |
| Merged `main` | `b047017c` (fetched 2026-12-05; contains Phase 12 merge `e3d12f17` = `53568e1e` + `9e7dbc9b`, Phase 11, N/emergency) |
| Merge commit | `79c8b170` (normal merge, no rebase; 0 conflicts; 81 incoming commits; no file of `research/multi-security-d1-pool/` changed; the study's engine path `src/vg-d1-growth-joint`, `src/vg-l0-risk-*`, `src/d1-risk-controls*`, `src/app` untouched by `main`) |
| A01 identity | seals 242/242 (0444); `CHECKSUMS.sha256` 1,253/1,253 and external 35/35; `frozen_candidates.json` `1ada4ff8…`; freeze `57e134d6…`; A01 ZIP `eaf8acc5…`; A01 code digest `6a72f7ac…` before the merge (after it the digest differs only because `src/gpu-backend` changed: verify A01 at its own commit) |
| Phase 12 | record `16ca0f29…` = pin; 70 gates PASS / 65 evidence files; gb12 `0b5828e7…`; VERIFIED 19/19; preflight PASS (`GPU_READINESS.md`) |
| Data | canonical files unchanged since A01; 28 doors and the 2026-10-23 prefix pins verify (hash-only after 2024-12-31); `datasets.test.ts` 17/17 |

| Symbol | Candidates | Legacy trades CSV = A01 | Legacy signals CSV = A01 | Legacy centre = sealed | Pool lots = legacy | Pool virtual trades = legacy | Pool centre = sealed | Pool envelope = sealed | Deterministic | Pool identity (P) |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | 3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | `dp1-281b60803e444f2a` |
| ITB | 3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | `dp1-157d76b94cc9cdb1` |
| DE | 3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | `dp1-3e8fe238b5693832` |
| DIS | 3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | `dp1-76e15c1382829641` |
| IYT | 3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | `dp1-41f88777fd1ea79f` |
| VGT | 3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | `dp1-7ea1132594cf787b` |
| GDX | 3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | `dp1-5979db52589e1987` |

The baseline is the emergency-OFF, unconditional-hold-OFF state. (The latter does not exist yet: OFF is the current
engine.) It is **identical** to A01 in identity, trades, timestamps, reasons, costs, P&L, risk, boundaries and the sealed
centre, so there is nothing to migrate. Phase 12's one-book pool path is a faithful oracle for the frozen phenotypes.

## 2. The opportunity streams (frozen primaries)

Conventions (`PROTOCOL.md` §5):

- an opportunity is a D1 decision, which maps 1:1 to a lot (checked);
- its virtual interval is the closed interval [decision, final exit]: the accepted allocator reserves the slot at the grant
  and decides same-instant decisions before exits;
- censored lots end at the 2024-12-31 close;
- sessions are the common calendar of 2,264 sessions.

| Symbol | Decisions (deep / continuation) | Censored | Virtually active sessions (share of 2,264) | Idle gap median / max (sessions) | Leading idle sessions | Decisions 2016 … 2024 |
|---|---|---|---|---|---|---|
| COPX | 86 (63 / 23) | 1 | 766 (33.8 %) | 5 / 116 | 337 | 0 · 5 · 12 · 10 · 16 · 12 · 21 · 4 · 6 |
| DE | 9 (5 / 4) | 0 | 458 (20.2 %) | 7.5 / 219 | 1056 | 0 · 0 · 0 · 0 · 4 · 1 · 4 · 0 · 0 |
| DIS | 21 (12 / 9) | 0 | 325 (14.4 %) | 18.5 / 276 | 1052 | 0 · 0 · 0 · 0 · 9 · 1 · 8 · 2 · 1 |
| GDX | 48 (35 / 13) | 0 | 654 (28.9 %) | 0 / 224 | 242 | 2 · 11 · 2 · 1 · 10 · 6 · 11 · 5 · 0 |
| ITB | 23 (17 / 6) | 0 | 1065 (47.0 %) | 14.5 / 194 | 216 | 1 · 0 · 3 · 1 · 6 · 4 · 3 · 3 · 2 |
| IYT | 27 (26 / 1) | 0 | 388 (17.1 %) | 0 / 419 | 747 | 0 · 0 · 2 · 0 · 14 · 0 · 10 · 1 · 0 |
| VGT | 8 (4 / 4) | 1 | 834 (36.8 %) | 52 / 306 | 749 | 0 · 0 · 1 · 0 · 2 · 0 · 3 · 1 · 1 |

Activity is sparse and bursty. DE has 9 decisions and none before 2020. VGT has 8, and its intervals cover 37 % of all
sessions. COPX has 86 short lots. 2016 is nearly empty for everyone.

## 3. Pairwise coincidence and contention (21 pairs × both directions; primaries)

| Pair | Category | n A / n B | Exact collisions | Same session (sym. share) | ±1 | ±3 | ±5 | Session Jaccard | Both active (sessions) | Union active | Pair CI | A blocked by B | B blocked by A | Emulated refused A / B (lexical) | Refused share | Funded / virtual union |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| COPX+DE | neither | 86 / 9 | 0 | 6.3 % | 12.6 % | 15.8 % | 24.2 % | 0.0326 | 206 | 1018 | 0.8317 | 28 | 1 | 27 / 1 | 29.5 % | 99.6 % |
| COPX+DIS | neither | 86 / 21 | 0 | 14.9 % | 22.4 % | 30.8 % | 35.5 % | 0.0808 | 170 | 921 | 0.8442 | 22 | 8 | 15 / 8 | 21.5 % | 95.9 % |
| COPX+GDX | GDX only | 86 / 48 | 0 | 10.4 % | 26.1 % | 41.0 % | 48.5 % | 0.0551 | 285 | 1135 | 0.7993 | 34 | 12 | 30 / 6 | 26.9 % | 93.8 % |
| COPX+ITB | neither | 86 / 23 | 0 | 9.2 % | 12.8 % | 18.4 % | 25.7 % | 0.0481 | 391 | 1440 | 0.7865 | 33 | 7 | 26 / 6 | 29.4 % | 94.7 % |
| COPX+IYT | neither | 86 / 27 | 0 | 14.2 % | 30.1 % | 38.9 % | 40.7 % | 0.0762 | 198 | 956 | 0.8284 | 26 | 7 | 25 / 5 | 26.6 % | 97.8 % |
| COPX+VGT | VGT only | 86 / 8 | 0 | 2.1 % | 4.3 % | 11.7 % | 14.9 % | 0.0108 | 330 | 1270 | 0.7938 | 41 | 1 | 32 / 1 | 35.1 % | 89.1 % |
| DE+DIS | neither | 9 / 21 | 0 | 6.7 % | 6.7 % | 26.7 % | 43.3 % | 0.0345 | 168 | 615 | 0.7854 | 5 | 11 | 4 / 8 | 40.0 % | 92.2 % |
| DE+GDX | GDX only | 9 / 48 | 0 | 7.0 % | 10.5 % | 17.5 % | 22.8 % | 0.0364 | 224 | 888 | 0.7986 | 7 | 20 | 7 / 7 | 24.6 % | 76.5 % |
| DE+ITB | neither | 9 / 23 | 0 | 6.2 % | 6.2 % | 12.5 % | 25.0 % | 0.0323 | 167 | 1356 | 0.8903 | 0 | 6 | 0 / 6 | 18.8 % | 100.0 % |
| DE+IYT | neither | 9 / 27 | 0 | 11.1 % | 33.3 % | 47.2 % | 61.1 % | 0.0588 | 239 | 607 | 0.7175 | 4 | 13 | 4 / 8 | 33.3 % | 94.2 % |
| DE+VGT | VGT only | 9 / 8 | 0 | 11.8 % | 11.8 % | 35.3 % | 35.3 % | 0.0625 | 337 | 955 | 0.7392 | 8 | 1 | 8 / 0 | 47.1 % | 89.1 % |
| DIS+GDX | GDX only | 21 / 48 | 0 | 8.7 % | 8.7 % | 24.6 % | 33.3 % | 0.0455 | 168 | 811 | 0.8284 | 10 | 10 | 8 / 10 | 26.1 % | 98.6 % |
| DIS+ITB | neither | 21 / 23 | 0 | 9.1 % | 13.6 % | 18.2 % | 22.7 % | 0.0476 | 41 | 1349 | 0.9705 | 2 | 4 | 2 / 4 | 13.6 % | 98.8 % |
| DIS+IYT | neither | 21 / 27 | 0 | 16.7 % | 33.3 % | 58.3 % | 62.5 % | 0.0909 | 179 | 534 | 0.7489 | 10 | 11 | 10 / 7 | 35.4 % | 98.5 % |
| DIS+VGT | VGT only | 21 / 8 | 0 | 0.0 % | 6.9 % | 20.7 % | 37.9 % | 0 | 256 | 903 | 0.7791 | 15 | 3 | 8 / 3 | 37.9 % | 83.6 % |
| GDX+ITB | GDX only | 48 / 23 | 0 | 2.8 % | 8.5 % | 14.1 % | 21.1 % | 0.0143 | 412 | 1307 | 0.7603 | 20 | 9 | 14 / 9 | 32.4 % | 94.1 % |
| GDX+IYT | GDX only | 48 / 27 | 0 | 13.3 % | 26.7 % | 38.7 % | 41.3 % | 0.0714 | 204 | 838 | 0.8042 | 12 | 14 | 4 / 12 | 21.3 % | 91.2 % |
| GDX+VGT | both | 48 / 8 | 0 | 3.6 % | 3.6 % | 5.4 % | 7.1 % | 0.0182 | 287 | 1201 | 0.8071 | 28 | 1 | 27 / 1 | 50.0 % | 94.2 % |
| ITB+IYT | neither | 23 / 27 | 0 | 8.0 % | 16.0 % | 30.0 % | 34.0 % | 0.0417 | 187 | 1266 | 0.8713 | 5 | 2 | 5 / 2 | 14.0 % | 93.0 % |
| ITB+VGT | VGT only | 23 / 8 | 0 | 0.0 % | 12.9 % | 25.8 % | 25.8 % | 0 | 352 | 1547 | 0.8146 | 10 | 1 | 9 / 1 | 32.3 % | 81.8 % |
| IYT+VGT | VGT only | 27 / 8 | 0 | 17.1 % | 37.1 % | 45.7 % | 57.1 % | 0.0938 | 368 | 854 | 0.6989 | 22 | 0 | 22 / 0 | 62.9 % | 98.8 % |

Notes:

- **Exact collisions are zero for every primary pair**, so the tie order cannot change a primary pair's outcome
  (`tie_order_changes_outcomes` = 0 in 21/21). Among all 189 role combinations, 17 have exact collisions and 9 change
  outcomes under the reversed tie order. Tie sensitivity matters only for alternates.
- "Same session" and the windows count **nearby** decisions, not collisions. Ordered rates with their independence
  benchmarks are in `results/complementarity/pairs-ordered.csv`:

  | Window | Median ratio of the co-decision rate to the independence benchmark | Ordered pairs above the benchmark |
  |---|---:|---:|
  | Same session | 8.7× | 38/42 |
  | ±1 session | 5.0× | 42/42 |
  | ±3 sessions | 3.8× | 42/42 |
  | ±5 sessions | 3.5× | 41/42 |

- **Funded vs virtual.** Under the accepted rule (lexical tie order, timing only), funded occupancy covers 76–100 % of a
  pair's union of virtually active sessions. The rest is time in which only a refused book was virtually active.

**Who blocks whom.** Row = blocker (its virtual intervals); column = contended book; cell = contended decisions / the
column's decisions:

| Blocker ↓ / contended → | COPX | DE | DIS | GDX | ITB | IYT | VGT | Σ (others’ decisions inside) |
|---|---|---|---|---|---|---|---|---|
| COPX | — | 1/9 (11 %) | 8/21 (38 %) | 12/48 (25 %) | 7/23 (30 %) | 7/27 (26 %) | 1/8 (12 %) | 36 |
| DE | 28/86 (33 %) | — | 11/21 (52 %) | 20/48 (42 %) | 6/23 (26 %) | 13/27 (48 %) | 1/8 (12 %) | 79 |
| DIS | 22/86 (26 %) | 5/9 (56 %) | — | 10/48 (21 %) | 4/23 (17 %) | 11/27 (41 %) | 3/8 (38 %) | 55 |
| GDX | 34/86 (40 %) | 7/9 (78 %) | 10/21 (48 %) | — | 9/23 (39 %) | 14/27 (52 %) | 1/8 (12 %) | 75 |
| ITB | 33/86 (38 %) | 0/9 (0 %) | 2/21 (10 %) | 20/48 (42 %) | — | 2/27 (7 %) | 1/8 (12 %) | 58 |
| IYT | 26/86 (30 %) | 4/9 (44 %) | 10/21 (48 %) | 12/48 (25 %) | 5/23 (22 %) | — | 0/8 (0 %) | 57 |
| VGT | 41/86 (48 %) | 8/9 (89 %) | 15/21 (71 %) | 28/48 (58 %) | 10/23 (43 %) | 22/27 (81 %) | — | 124 |

**Cross-sectional contention and the attached outcomes.** This is over the seven independent standalone traces, not a
seven-book pool. Each opportunity is counted once even when several intervals hold it. Outcomes are the original
standalone lot nets, a **counterfactual opportunity proxy, not attainable pooled P&L or a proven loss**; never sum them
across symbols or pairs.

| Symbol (primary) | Decisions | Inside ≥ 1 other primary’s virtual interval | Contended closed: positive | negative | Σ positive (proxy) | Σ negative (proxy) | Median (proxy) | Censored (marked) | Win rate contended vs all closed |
|---|---|---|---|---|---|---|---|---|---|
| COPX | 86 | 76 (88 %) | 57 | 18 | $355,017 | −$75,616 | $3,235 | 1 (−$2,608) | 76 % vs 72 % |
| DE | 9 | 9 (100 %) | 6 | 3 | $192,290 | −$740 | $4,830 | 0 | 67 % vs 67 % |
| DIS | 21 | 19 (90 %) | 12 | 7 | $114,538 | −$35,071 | $2,801 | 0 | 63 % vs 67 % |
| GDX | 48 | 46 (96 %) | 20 | 26 | $256,991 | −$48,497 | −$210 | 0 | 43 % vs 46 % |
| ITB | 23 | 15 (65 %) | 10 | 5 | $157,447 | −$14,059 | $9,134 | 0 | 67 % vs 57 % |
| IYT | 27 | 26 (96 %) | 15 | 11 | $128,812 | −$39,133 | $861 | 0 | 58 % vs 56 % |
| VGT | 8 | 6 (75 %) | 5 | 0 | $103,253 | $0 | $20,833 | 1 ($9,345) | 100 % vs 100 % |

- **Delayed-entry availability.** 133 of the 484 blocked pair-opportunities were still virtually active when their
  blocker exited (median 9 sessions left, max 221). Every blocked decision's own entry fill also fell inside the blocker's
  interval (484/484).
- The accepted allocator has **no late entry**: a decision is funded only at its own instant.
- A late-funded trade would have another price, P&L, MAE and stop. None of that can be inferred from traces. It is
  A07's question.

**Role sensitivity** (all 3 × 3 role combinations per pair; 189 phenotype pairs in `roles-phenotype-pairs.csv`):

| Pair | B blocked rate min–median–max (9 role combos) | A blocked rate min–median–max | Pair CI min–max | Emulated refused share min–max | Direction (A>B / B>A / equal) | Consistent |
|---|---|---|---|---|---|---|
| COPX+DE | 0 % – 23 % – 44 % | 26 % – 33 % – 49 % | 0.7579 – 0.8583 | 18 % – 39 % | 2 / 7 / 0 | no |
| COPX+DIS | 24 % – 38 % – 48 % | 21 % – 26 % – 29 % | 0.8217 – 0.8587 | 15 % – 22 % | 8 / 1 / 0 | no |
| COPX+GDX | 5 % – 19 % – 33 % | 20 % – 38 % – 44 % | 0.7735 – 0.9016 | 16 % – 29 % | 0 / 9 / 0 | yes |
| COPX+ITB | 17 % – 36 % – 54 % | 9 % – 36 % – 41 % | 0.7755 – 0.9053 | 14 % – 32 % | 4 / 5 / 0 | no |
| COPX+IYT | 6 % – 26 % – 41 % | 15 % – 30 % – 35 % | 0.7932 – 0.8951 | 14 % – 29 % | 3 / 6 / 0 | no |
| COPX+VGT | 0 % – 12 % – 25 % | 48 % – 52 % – 66 % | 0.7479 – 0.8105 | 35 % – 56 % | 0 / 9 / 0 | yes |
| DE+DIS | 38 % – 52 % – 57 % | 27 % – 38 % – 56 % | 0.7573 – 0.868 | 21 % – 40 % | 5 / 4 / 0 | no |
| DE+GDX | 20 % – 40 % – 45 % | 27 % – 50 % – 78 % | 0.7769 – 0.8801 | 19 % – 30 % | 2 / 7 / 0 | no |
| DE+ITB | 17 % – 32 % – 65 % | 0 % – 8 % – 23 % | 0.8027 – 0.9174 | 11 % – 35 % | 9 / 0 / 0 | yes |
| DE+IYT | 29 % – 44 % – 78 % | 33 % – 44 % – 67 % | 0.6138 – 0.7676 | 27 % – 41 % | 4 / 5 / 0 | no |
| DE+VGT | 0 % – 12 % – 23 % | 69 % – 86 % – 89 % | 0.6992 – 0.8061 | 41 % – 58 % | 0 / 9 / 0 | yes |
| DIS+GDX | 14 % – 20 % – 21 % | 33 % – 48 % – 52 % | 0.8282 – 0.8978 | 20 % – 29 % | 0 / 9 / 0 | yes |
| DIS+ITB | 17 % – 28 % – 58 % | 5 % – 10 % – 14 % | 0.8348 – 0.9705 | 14 % – 30 % | 9 / 0 / 0 | yes |
| DIS+IYT | 24 % – 33 % – 41 % | 24 % – 38 % – 52 % | 0.7486 – 0.8649 | 26 % – 35 % | 2 / 7 / 0 | no |
| DIS+VGT | 8 % – 29 % – 43 % | 71 % – 71 % – 81 % | 0.7722 – 0.8135 | 32 % – 59 % | 0 / 9 / 0 | yes |
| GDX+ITB | 20 % – 39 % – 50 % | 0 % – 15 % – 48 % | 0.7475 – 0.9344 | 16 % – 36 % | 6 / 3 / 0 | no |
| GDX+IYT | 26 % – 44 % – 56 % | 10 % – 25 % – 34 % | 0.7721 – 0.9273 | 20 % – 29 % | 9 / 0 / 0 | yes |
| GDX+VGT | 12 % – 29 % – 43 % | 55 % – 57 % – 65 % | 0.8046 – 0.8204 | 32 % – 50 % | 0 / 9 / 0 | yes |
| ITB+IYT | 0 % – 11 % – 24 % | 22 % – 36 % – 62 % | 0.8064 – 0.9287 | 13 % – 32 % | 0 / 9 / 0 | yes |
| ITB+VGT | 0 % – 14 % – 15 % | 40 % – 56 % – 65 % | 0.7435 – 0.9315 | 30 % – 50 % | 0 / 9 / 0 | yes |
| IYT+VGT | 0 % – 25 % – 43 % | 72 % – 78 % – 81 % | 0.665 – 0.8064 | 20 % – 63 % | 0 / 9 / 0 | yes |

Twelve of 21 pairs keep the same contention direction in all nine combinations: every pair with VGT (VGT's long holds
block the partner more than the reverse), and COPX+GDX, DE+ITB, DIS+GDX, DIS+ITB, GDX+IYT and ITB+IYT. The other nine flip with the roles,
so their direction is not a robust property of the symbols.

## 4. Time structure: annual pattern and the seven traces together

| Year | Blocked pair-opportunities (Σ over 42 ordered pairs) | Sessions | Sessions with 0 / 1 / 2 / 3 / 4 / 5 / 6 / 7 of the seven standalone primaries virtually active | Mean active |
|---|---|---|---|---|
| all | 484 | 2264 | 452 / 479 / 687 / 281 / 135 / 135 / 86 / 9 | 1.9832 |
| 2016 | 2 | 252 | 216 / 26 / 10 / 0 / 0 / 0 / 0 / 0 | 0.1825 |
| 2017 | 21 | 251 | 0 / 32 / 181 / 38 / 0 / 0 / 0 / 0 | 2.0239 |
| 2018 | 17 | 251 | 100 / 88 / 57 / 2 / 0 / 4 / 0 / 0 | 0.9084 |
| 2019 | 23 | 252 | 0 / 72 / 101 / 35 / 10 / 34 / 0 / 0 | 2.3373 |
| 2020 | 176 | 253 | 0 / 43 / 74 / 14 / 36 / 41 / 41 / 4 | 3.3834 |
| 2021 | 39 | 252 | 10 / 55 / 89 / 70 / 28 / 0 / 0 / 0 | 2.2024 |
| 2022 | 170 | 251 | 37 / 30 / 46 / 16 / 38 / 44 / 35 / 5 | 3.1355 |
| 2023 | 25 | 250 | 44 / 55 / 40 / 66 / 23 / 12 / 10 / 0 | 2.18 |
| 2024 | 11 | 252 | 45 / 78 / 89 / 40 / 0 / 0 / 0 / 0 | 1.4921 |

The contention is concentrated in the 2020 and 2022 drawdowns: in 2020 no session is idle and up to seven books are
active at once. Calm years (2016, 2018, 2024) leave the slot idle much of the time. Complementarity in this universe is
mostly a calm-year property, and the crisis years are exactly when a one-slot pool must refuse most decisions.

## 5. Chronological folds (then-selected fold primaries; reproduced exactly)

The sealed slice records hold only date-level lot rows, so each then-selected fold primary was replayed on the CPU on its
own door. It was continuous from 2016-01-04, exactly as A01's slice run. **All 21 reproduce their sealed slice record**:
slice and whole-run net and DD, lots, and every lot's dates, reason and net. Carried lots are flagged and never counted as
new observations.

| Fold | Slice | Then-selected primary: cell, slice decisions + carried lots | Fold basis: blocked (Σ 21 pairs, both directions) | Fold basis: both-active pair-sessions | Frozen C24 basis (in-sample): blocked | C24 basis: both-active pair-sessions | Spearman of pair co-activity: fold vs C24 on the slice | Fold vs full-period C24 |
|---|---|---|---|---|---|---|---|---|
| C19 | 2020-01-02 → 2021-12-31 | COPX D.A1 17+0c, ITB D.D1 10+1c, DE D.D0 25+1c, DIS D.B0 53+0c, IYT D.D1 19+0c, VGT D.D1 4+1c, GDX D.C1 9+1c | 435 | 3396 | 215 | 1908 | -0.1773 | -0.0409 |
| C21 | 2022-01-03 → 2023-12-29 | COPX D.B0 29+1c, ITB D.B1 6+1c, DE D.B0 6+0c, DIS D.A1 10+1c, IYT D.B0 4+1c, VGT D.C1 1+1c, GDX D.A0 11+0c | 194 | 1986 | 195 | 2038 | 0.2849 | 0.299 |
| C23 | 2024-01-02 → 2024-12-31 | COPX D.D0 6+0c, ITB D.C0 1+1c, DE D.B0 0+0c, DIS D.D0 1+0c, IYT D.D0 1+1c, VGT D.C0 1+1c, GDX D.D1 0+0c | 21 | 774 | 11 | 209 | 0.7477 | 0.1911 |

The fold primaries are different phenotypes (other cells at every cutoff), and their pairwise co-activity on each slice
does not track the frozen C24 primaries' or the full-period pattern. On 2020–21 the C19 primaries generated twice the
contention of the C24 primaries on the same slice (DIS's C19 primary traded 53 lots there). The 2024 slice is nearly
inactive: DE's and GDX's C23 primaries never entered, and four others entered once. **No pairwise relationship can be
called stable across folds**; the full-period figures are in-sample descriptions dominated by 2020 and 2022.

## 6. Groups of 2–5: opportunity coverage (not a profit screen)

All 112 pools of primaries are in `results/complementarity/groups.csv`. The **predeclared descriptive ordering** within
each size is: complementarity index CI = |union of virtually active sessions| ÷ Σ members' active sessions (descending),
then the emulated refused share (ascending), then the lexical list. Standalone profit is never used.

| Size | Pools | Median CI | Median union active share | Median emulated refused share | Median mean active books |
|---|---|---|---|---|---|
| 2 | 21 | 0.799 | 42 % | 29 % | 0.54 |
| 3 | 35 | 0.683 | 58 % | 45 % | 0.84 |
| 4 | 35 | 0.578 | 69 % | 53 % | 1.14 |
| 5 | 21 | 0.515 | 74 % | 62 % | 1.44 |

| Size | Category | Pools | Highest CI (order within size) | CI | Emulated refused share | Union active share | Lowest CI | CI range |
|---|---|---|---|---|---|---|---|---|
| 2 | neither | 10 | DIS+ITB (#1) | 0.9705 | 14 % | 60 % | DE+IYT (0.7175) | 0.718 – 0.971 |
| 2 | VGT only | 5 | ITB+VGT (#8) | 0.8146 | 32 % | 68 % | IYT+VGT (0.6989) | 0.699 – 0.815 |
| 2 | GDX only | 5 | DIS+GDX (#6) | 0.8284 | 26 % | 36 % | GDX+ITB (0.7603) | 0.760 – 0.828 |
| 2 | both | 1 | GDX+VGT (#9) | 0.8071 | 50 % | 53 % | GDX+VGT (0.8071) | 0.807 – 0.807 |
| 3 | neither | 10 | DE+DIS+ITB (#1) | 0.8149 | 38 % | 67 % | DE+DIS+IYT (0.6302) | 0.630 – 0.815 |
| 3 | VGT only | 10 | DIS+ITB+VGT (#5) | 0.7239 | 40 % | 71 % | DE+IYT+VGT (0.5738) | 0.574 – 0.724 |
| 3 | GDX only | 10 | DIS+GDX+ITB (#7) | 0.7104 | 48 % | 64 % | COPX+GDX+ITB (0.6221) | 0.622 – 0.710 |
| 3 | both | 5 | DIS+GDX+VGT (#13) | 0.6878 | 47 % | 55 % | GDX+ITB+VGT (0.6424) | 0.642 – 0.688 |
| 4 | neither | 5 | DE+DIS+ITB+IYT (#1) | 0.6811 | 48 % | 67 % | COPX+DE+ITB+IYT (0.601) | 0.601 – 0.681 |
| 4 | VGT only | 10 | DIS+ITB+IYT+VGT (#5) | 0.6225 | 54 % | 72 % | DE+DIS+IYT+VGT (0.5107) | 0.511 – 0.623 |
| 4 | GDX only | 10 | DE+DIS+GDX+ITB (#3) | 0.6367 | 55 % | 70 % | COPX+GDX+ITB+IYT (0.5566) | 0.557 – 0.637 |
| 4 | both | 10 | COPX+DIS+GDX+VGT (#13) | 0.5929 | 52 % | 68 % | COPX+GDX+ITB+VGT (0.5336) | 0.534 – 0.593 |
| 5 | neither | 1 | COPX+DE+DIS+ITB+IYT (#1) | 0.5593 | 55 % | 74 % | COPX+DE+DIS+ITB+IYT (0.5593) | 0.559 – 0.559 |
| 5 | VGT only | 5 | DE+DIS+ITB+IYT+VGT (#3) | 0.544 | 62 % | 74 % | COPX+DE+DIS+IYT+VGT (0.494) | 0.494 – 0.544 |
| 5 | GDX only | 5 | DE+DIS+GDX+ITB+IYT (#2) | 0.5547 | 55 % | 71 % | COPX+DE+GDX+ITB+IYT (0.5032) | 0.503 – 0.555 |
| 5 | both | 10 | DE+DIS+GDX+ITB+VGT (#7) | 0.5192 | 66 % | 76 % | COPX+DE+GDX+ITB+VGT (0.4774) | 0.477 – 0.519 |

Historical prioritized pools (A01 brief), kept as hypotheses:

| Original priority (A01 brief) | Pool | Size | Category | Descriptive order within size | CI | Union active share | Inside-another share | Emulated refused share | Mean active books |
|---|---|---|---|---|---|---|---|---|---|
| 1 | COPX+DIS+ITB | 3 | neither | 4 of 35 | 0.7259 | 69 % | 56 % | 45 % | 0.9523 |
| 2 | COPX+ITB | 2 | neither | 14 of 21 | 0.7865 | 64 % | 37 % | 29 % | 0.8087 |
| 3 | DIS+GDX+ITB | 3 | GDX only | 7 of 35 | 0.7104 | 64 % | 57 % | 48 % | 0.9028 |
| 4 | COPX+ITB+VGT | 3 | VGT only | 26 of 35 | 0.648 | 76 % | 66 % | 45 % | 1.1771 |
| 5 | DE+DIS+ITB | 3 | neither | 1 of 35 | 0.8149 | 67 % | 45 % | 38 % | 0.8163 |
| 6 | COPX+DE+ITB | 3 | neither | 9 of 35 | 0.6946 | 70 % | 56 % | 52 % | 1.011 |
| 7 | COPX+DE+DIS+ITB+IYT | 5 | neither | 1 of 21 | 0.5593 | 74 % | 73 % | 55 % | 1.326 |

**Hypotheses, by category (evidential quality only; no symbol preference):**

- *Neither VGT nor GDX:* the DIS/ITB/DE/IYT family is the most complementary (DIS+ITB 0.97; DE+DIS+ITB first of 35).
  COPX brings the most decisions (86) and is the book most often refused in its pairs (15–32 of its 86 decisions).
- *VGT only:* VGT's long holds make it the strongest blocker, and it is itself almost never refused (0–3 decisions).
  - It pairs best with ITB (CI 0.81) and worst with IYT (CI 0.70, refused share 63 %).
  - Pools containing VGT have a lower median CI at every size (pairs 0.79 vs 0.80; quintuples 0.50 vs 0.53).
  - The direction is consistent across all roles.
- *GDX only:* GDX pairs best with DIS (CI 0.83) and worst with ITB (0.76).
- *Both:* these pools have the highest median refused share at sizes 3–5 (57 %, 60 %, 65 %) and the lowest or
  near-lowest median CI. GDX+VGT refuses half of all decisions.

The supporting evidence is thin: DE has 9 decisions, VGT 8 and DIS 21, and the fold analysis does not reproduce the
pairwise structure. These are hypotheses for A03's screen, not selections.

## 7. Holding time and the unconditional maximum hold (design input)

| Candidate | Lots (censored, days) | Mean / median / p90 / max days (closed) | >5 | >10 | >20 | >30 | >60 | >90 | >120 | >180 | Net share of lots 0–10 / 11–30 / 31–90 / 91–180 / >180 d | Median MAE ≤10 d / >90 d |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| COPX-P | 86 (1, 11 d) | 11.51 / 10 / 23 / 42 | 75 % | 48 % | 13 % | 4 % | 0 % | 0 % | 0 % | 0 % | 14 % / 75 % / 11 % / 0 % / 0 % | −$2,102 / — |
| COPX-A1 | 97 (1, 12 d) | 10.83 / 8.5 / 22 / 49 | 66 % | 45 % | 14 % | 5 % | 0 % | 0 % | 0 % | 0 % | -9 % / 87 % / 22 % / 0 % / 0 % | −$3,227 / — |
| COPX-A2 | 85 (0) | 10.06 / 10 / 19 / 43 | 73 % | 44 % | 6 % | 2 % | 0 % | 0 % | 0 % | 0 % | 8 % / 81 % / 11 % / 0 % / 0 % | −$2,870 / — |
| ITB-P | 23 (0) | 65.65 / 17 / 146 / 447 | 91 % | 65 % | 48 % | 39 % | 30 % | 13 % | 13 % | 9 % | -15 % / 18 % / 37 % / 21 % / 38 % | −$4,656 / −$1,272 |
| ITB-A1 | 25 (0) | 60.52 / 13 / 127 / 447 | 88 % | 52 % | 40 % | 32 % | 24 % | 12 % | 12 % | 8 % | -11 % / 17 % / 28 % / 19 % / 46 % | −$2,890 / −$1,272 |
| ITB-A2 | 26 (0) | 6.19 / 6 / 12 / 14 | 58 % | 19 % | 0 % | 0 % | 0 % | 0 % | 0 % | 0 % | 82 % / 18 % / 0 % / 0 % / 0 % | −$2,463 / — |
| DE-P | 9 (0) | 72.22 / 24 / 169 / 329 | 100 % | 100 % | 67 % | 33 % | 33 % | 22 % | 22 % | 11 % | 0 % / 17 % / 8 % / 8 % / 66 % |  / −$1,016 |
| DE-A1 | 26 (0) | 44.04 / 17 / 112 / 272 | 85 % | 58 % | 46 % | 38 % | 27 % | 15 % | 8 % | 4 % | -8 % / 14 % / 25 % / 13 % / 55 % | −$4,771 / −$1,401 |
| DE-A2 | 14 (0) | 32.29 / 18 / 85 / 126 | 93 % | 86 % | 43 % | 21 % | 14 % | 14 % | 7 % | 0 % | 4 % / 37 % / 14 % / 45 % / 0 % | −$6,857 / −$1,832 |
| DIS-P | 21 (0) | 20.71 / 20 / 35 / 49 | 81 % | 71 % | 48 % | 24 % | 0 % | 0 % | 0 % | 0 % | 7 % / 31 % / 62 % / 0 % / 0 % | −$2,497 / — |
| DIS-A1 | 21 (0) | 19.29 / 11 / 35 / 131 | 62 % | 52 % | 29 % | 14 % | 5 % | 5 % | 5 % | 0 % | 8 % / 53 % / 20 % / 18 % / 0 % | −$3,372 / −$104 |
| DIS-A2 | 21 (0) | 20.67 / 20 / 35 / 49 | 81 % | 71 % | 48 % | 24 % | 0 % | 0 % | 0 % | 0 % | 7 % / 32 % / 61 % / 0 % / 0 % | −$2,497 / — |
| IYT-P | 27 (0) | 19.78 / 10 / 59 / 89 | 56 % | 48 % | 26 % | 22 % | 11 % | 0 % | 0 % | 0 % | -21 % / 36 % / 86 % / 0 % / 0 % | −$3,235 / — |
| IYT-A1 | 41 (0) | 18.39 / 10 / 53 / 74 | 56 % | 46 % | 34 % | 24 % | 10 % | 0 % | 0 % | 0 % | -2 % / 40 % / 62 % / 0 % / 0 % | −$2,752 / — |
| IYT-A2 | 18 (0) | 27.17 / 19.5 / 51 / 102 | 78 % | 72 % | 50 % | 44 % | 6 % | 6 % | 0 % | 0 % | 22 % / 23 % / 35 % / 19 % / 0 % | −$842 / −$5,321 |
| VGT-P | 8 (1, 154 d) | 149.71 / 150 / 235 / 323 | 100 % | 100 % | 100 % | 86 % | 86 % | 71 % | 71 % | 14 % | 0 % / 1 % / 5 % / 79 % / 15 % |  / −$1,377 |
| VGT-A1 | 13 (1, 159 d) | 117.67 / 129 / 204 / 326 | 92 % | 83 % | 75 % | 67 % | 67 % | 58 % | 50 % | 25 % | -2 % / 5 % / 5 % / 61 % / 31 % | −$3,107 / −$1,586 |
| VGT-A2 | 7 (1, 153 d) | 177 / 165.5 / 250 / 324 | 100 % | 100 % | 100 % | 100 % | 100 % | 100 % | 83 % | 17 % | 0 % / 0 % / 0 % / 83 % / 17 % |  / −$4,921 |
| GDX-P | 48 (0) | 18.31 / 5 / 46 / 108 | 48 % | 33 % | 27 % | 25 % | 8 % | 2 % | 0 % | 0 % | 10 % / 16 % / 67 % / 7 % / 0 % | −$2,449 / $89 |
| GDX-A1 | 44 (0) | 21.39 / 8 / 49 / 108 | 75 % | 43 % | 32 % | 30 % | 9 % | 2 % | 0 % | 0 % | 15 % / 16 % / 63 % / 7 % / 0 % | −$2,924 / $89 |
| GDX-A2 | 20 (0) | 26.05 / 27.5 / 45 / 61 | 80 % | 80 % | 60 % | 30 % | 5 % | 0 % | 0 % | 0 % | 36 % / 18 % / 46 % / 0 % / 0 % | −$1,550 / — |

Cap path diagnostics. These are marks at the first open on or after entry + C days, for lots still open then: **not a
capped backtest** (a cap changes re-entries, the continuation window, the decline gate, funding and the emergency
recovery):

| Primary | Cap (days) | Lots beyond cap (closed winners / losers / censored) | Tail days (Σ) | Share of virtually active sessions in tails | Original net of those closed lots | Path mark at the cap (diagnostic) | Path − original | Lots better / worse at the cap | Other primaries’ decisions inside the tails |
|---|---|---|---|---|---|---|---|---|---|
| COPX | 5 | 65 (53 / 11 / 1) | 568 | 53 % | $284,175 | $132,020 | −$152,154 | 26 / 38 | 10 |
| COPX | 10 | 42 (35 / 6 / 1) | 312 | 28 % | $226,377 | $178,800 | −$47,576 | 25 / 16 | 5 |
| COPX | 20 | 11 (10 / 1 / 0) | 95 | 9 % | $86,620 | $73,533 | −$13,088 | 6 / 5 | 2 |
| COPX | 30 | 3 (3 / 0 / 0) | 28 | 2 % | $27,956 | $31,472 | $3,516 | 3 / 0 | 1 |
| COPX | 60 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| COPX | 90 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| COPX | 180 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| ITB | 5 | 20 (13 / 7 / 0) | 1381 | 90 % | $207,316 | $52,186 | −$155,130 | 8 / 12 | 50 |
| ITB | 10 | 16 (11 / 5 / 0) | 1297 | 84 % | $216,038 | $94,403 | −$121,635 | 9 / 7 | 45 |
| ITB | 20 | 11 (11 / 0 / 0) | 1171 | 76 % | $221,296 | $123,444 | −$97,852 | 5 / 6 | 42 |
| ITB | 30 | 9 (9 / 0 / 0) | 1069 | 69 % | $186,128 | $104,047 | −$82,081 | 3 / 6 | 38 |
| ITB | 60 | 7 (7 / 0 / 0) | 815 | 53 % | $176,613 | $130,115 | −$46,498 | 4 / 3 | 27 |
| ITB | 90 | 3 (3 / 0 / 0) | 676 | 44 % | $114,286 | $46,720 | −$67,567 | 0 / 3 | 22 |
| ITB | 180 | 2 (2 / 0 / 0) | 423 | 27 % | $73,751 | $33,371 | −$40,380 | 0 / 2 | 13 |
| DE | 5 | 9 (6 / 3 / 0) | 597 | 90 % | $191,551 | $8,093 | −$183,458 | 2 / 7 | 57 |
| DE | 10 | 9 (6 / 3 / 0) | 554 | 84 % | $191,551 | $53,197 | −$138,353 | 2 / 7 | 46 |
| DE | 20 | 6 (5 / 1 / 0) | 477 | 72 % | $187,391 | $68,942 | −$118,449 | 3 / 3 | 32 |
| DE | 30 | 3 (3 / 0 / 0) | 434 | 65 % | $158,365 | $51,167 | −$107,197 | 2 / 1 | 28 |
| DE | 60 | 3 (3 / 0 / 0) | 341 | 51 % | $158,365 | $83,676 | −$74,689 | 2 / 1 | 19 |
| DE | 90 | 2 (2 / 0 / 0) | 276 | 41 % | $143,054 | $66,523 | −$76,532 | 1 / 1 | 13 |
| DE | 180 | 1 (1 / 0 / 0) | 149 | 22 % | $126,831 | $69,491 | −$57,340 | 0 / 1 | 9 |
| DIS | 5 | 17 (11 / 6 / 0) | 329 | 72 % | $67,576 | −$11,489 | −$79,064 | 4 / 13 | 32 |
| DIS | 10 | 15 (10 / 5 / 0) | 255 | 55 % | $84,573 | $26,686 | −$57,888 | 5 / 10 | 19 |
| DIS | 20 | 11 (6 / 5 / 0) | 129 | 28 % | $46,002 | $27,408 | −$18,594 | 7 / 4 | 7 |
| DIS | 30 | 5 (4 / 1 / 0) | 43 | 10 % | $56,255 | $58,042 | $1,787 | 4 / 1 | 2 |
| DIS | 60 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| DIS | 90 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| DIS | 180 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| IYT | 5 | 15 (11 / 4 / 0) | 427 | 77 % | $97,891 | $26,376 | −$71,515 | 5 / 10 | 30 |
| IYT | 10 | 13 (11 / 2 / 0) | 346 | 64 % | $104,572 | $55,908 | −$48,664 | 6 / 7 | 21 |
| IYT | 20 | 8 (8 / 0 / 0) | 258 | 46 % | $97,895 | $59,554 | −$38,341 | 1 / 7 | 10 |
| IYT | 30 | 6 (6 / 0 / 0) | 187 | 34 % | $73,892 | $62,536 | −$11,357 | 2 / 4 | 5 |
| IYT | 60 | 3 (3 / 0 / 0) | 61 | 11 % | $48,097 | $61,803 | $13,706 | 3 / 0 | 1 |
| IYT | 90 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| IYT | 180 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |
| VGT | 5 | 8 (7 / 0 / 1) | 1156 | 96 % | $125,945 | $5,320 | −$120,625 | 1 / 6 | 106 |
| VGT | 10 | 8 (7 / 0 / 1) | 1118 | 93 % | $125,945 | $17,637 | −$108,308 | 1 / 6 | 95 |
| VGT | 20 | 8 (7 / 0 / 1) | 1039 | 86 % | $125,945 | $26,628 | −$99,317 | 1 / 6 | 78 |
| VGT | 30 | 7 (6 / 0 / 1) | 964 | 80 % | $124,261 | $39,252 | −$85,009 | 0 / 6 | 68 |
| VGT | 60 | 7 (6 / 0 / 1) | 758 | 63 % | $124,261 | $93,492 | −$30,769 | 3 / 3 | 43 |
| VGT | 90 | 6 (5 / 0 / 1) | 563 | 47 % | $117,779 | $93,253 | −$24,526 | 3 / 2 | 29 |
| VGT | 180 | 1 (1 / 0 / 0) | 143 | 12 % | $20,833 | $8,719 | −$12,115 | 0 / 1 | 3 |
| GDX | 5 | 26 (17 / 9 / 0) | 661 | 71 % | $204,539 | $92,564 | −$111,976 | 9 / 17 | 33 |
| GDX | 10 | 18 (15 / 3 / 0) | 572 | 60 % | $209,225 | $131,993 | −$77,232 | 6 / 12 | 25 |
| GDX | 20 | 14 (14 / 0 / 0) | 421 | 45 % | $184,108 | $162,747 | −$21,361 | 7 / 7 | 12 |
| GDX | 30 | 12 (12 / 0 / 0) | 295 | 31 % | $172,617 | $163,728 | −$8,889 | 7 / 5 | 11 |
| GDX | 60 | 4 (4 / 0 / 0) | 72 | 8 % | $64,144 | $79,233 | $15,089 | 3 / 1 | 3 |
| GDX | 90 | 1 (1 / 0 / 0) | 18 | 2 % | $16,972 | $17,890 | $919 | 1 / 0 | 1 |
| GDX | 180 | 0 (0 / 0 / 0) | 0 | 0 % | $0 | $0 | $0 | 0 / 0 | 0 |

Lots held past a conditional maximum hold are profitable at the open by construction. Above about 30 days every cut lot
except one (DIS) is a winner. A cap's value therefore depends on what other books do in the freed slot-time, and on the
capped book's own re-entry through its continuation window. That is why the hold must be optimized jointly at pool level
(`HOLD_AND_EMERGENCY_DESIGN.md`: implementation proposal, precedence, tests, pilot and matched arms).

## 8. Chronological weakness: descriptive root causes (existing evidence; no re-optimization)

| Symbol | Failure mode | Sequential net / DD | Slice nets C19 / C21 / C23 | Slice lots C19 / C21 / C23 | Next-slice neighbourhood breach share C19 / C21 / C23 | Cells C19 / C21 / C23 / C24 | 2020 share of C24 net | Largest lot share | D-A verdict |
|---|---|---|---|---|---|---|---|---|---|
| COPX | sequential DD > $40k (net > 0) | $85,506 / $43,507 | $13,778 / $45,764 / $26,015 | 17 / 29 / 6 | 53 % / 0 % / 0 % | D.A1 / D.B0 / D.D0 / D.D0 | 17 % | 12 % | unsupported |
| DE | sequential DD > $40k (net > 0) | $60,596 / $47,808 | $44,880 / $15,715 / $0 | 25 / 6 / 0 | 86 % / 0 % / 0 % | D.D0 / D.B0 / D.B0 / D.A1 | 53 % | 66 % | supported |
| DIS | sequential net ≤ 0 | −$50,092 / $65,516 | −$35,308 / −$14,032 / −$652 | 53 / 10 / 1 | 94 % / 40 % / 0 % | D.B0 / D.A1 / D.D0 / D.D0 | 38 % | 30 % | unsupported |
| GDX | sequential net ≤ 0 | −$4,161 / $50,322 | −$7,261 / $3,100 / $0 | 9 / 11 / 0 | 0 % / 4 % / 0 % | D.C1 / D.A0 / D.D1 / D.B1 | 58 % | 16 % | unsupported |
| ITB | sequential net ≤ 0 | −$40,970 / $85,420 | $28,523 / −$50,375 / −$19,018 | 10 / 6 / 1 | 100 % / 44 % / 0 % | D.D1 / D.B1 / D.C0 / D.B1 | 19 % | 27 % | unsupported |
| IYT | sequential net ≤ 0 | −$56,466 / $63,884 | −$11,796 / −$34,853 / −$9,717 | 19 / 4 / 1 | 19 % / 49 % / 0 % | D.D1 / D.B0 / D.D0 / D.B0 | 59 % | 25 % | unsupported |
| VGT | sequential DD > $40k (net > 0) | $40,680 / $65,516 | $58,284 / −$24,388 / $6,984 | 4 / 1 / 1 | 100 % / 100 % / 0 % | D.D1 / D.C1 / D.C0 / D.C0 | 46 % | 34 % | unsupported |

1. **Regime concentration.** 2020's crash-recovery makes 46–59 % of the net of GDX, IYT, DE and VGT. The C19 slice
   (2020–21) breaches $40k DD for five symbols.
2. **Structural instability.** The selected cell changes at almost every cutoff: three or four distinct cells across
   C19/C21/C23/C24 for every symbol. The procedure does not converge on one structure.
3. **Sparse samples.** The 2024 slice is nearly empty (0–6 lots), and DE's and VGT's whole training sets are 9 and 8 lots.
4. **Neighbourhood robustness does not transfer.** The C19 primaries' selection neighbourhoods breached even $35k in only
   0–16 % of draws in training. On the 2020–21 slice, 94–100 % of the same draws breached $40k for ITB, DIS and VGT. This
   is the standard's "local stability is not chronological reliability".
5. **Loss sequences.** 2022 losses drive ITB's, IYT's and DIS's negative chains.
6. **Concentration.** One DE lot is 66 % of its net.

Only DE's simpler plain-D1 family (D-A) is chronologically supported (+$86k, $32.3k DD). It is a labelled diagnostic,
never a selection. No candidate is deployment-qualified.

## 9. Execution risk (training-only liquidity; no fill model implemented)

| Symbol | Median minute coverage | Sessions < 50 % minutes | Median daily $ volume | Primary lots | Entry: $100k ÷ session $ vol (median / p90 / max) | Entry: $100k ÷ fill-minute $ vol (median / p90 / max) | Exit: ÷ fill-minute $ vol (median / p90) | Entries / exits with $100k > the fill minute’s $ vol |
|---|---|---|---|---|---|---|---|---|
| COPX | 30 % | 1294 | $2,651,910 | 86 | 1.82 % / 32.78 % / 266.9 % | 5.63× / 51.46× / 98.0× | 1.13× / 11.47× | 70 / 44 |
| DE | 99 % | 2 | $329,174,487 | 9 | 0.03 % / 0.04 % / 0.1 % | 0.07× / 0.22× / 0.3× | 0.04× / 0.10× | 0 / 0 |
| DIS | 100 % | 2 | $846,671,418 | 21 | 0.01 % / 0.01 % / 0.0 % | 0.01× / 0.05× / 0.0× | 0.01× / 0.06× | 0 / 0 |
| GDX | 100 % | 0 | $685,881,644 | 48 | 0.01 % / 0.02 % / 0.0 % | 0.03× / 0.10× / 0.1× | 0.02× / 0.05× | 0 / 0 |
| ITB | 99 % | 0 | $129,520,314 | 23 | 0.04 % / 0.08 % / 0.1 % | 0.13× / 0.33× / 1.0× | 0.06× / 0.52× | 1 / 0 |
| IYT | 57 % | 801 | $35,924,726 | 27 | 0.32 % / 0.60 % / 0.9 % | 0.95× / 5.70× / 6.4× | 0.40× / 1.72× | 13 / 5 |
| VGT | 84 % | 0 | $139,499,743 | 8 | 0.04 % / 0.05 % / 0.1 % | 0.21× / 0.48× / 0.5× | 0.05× / 0.24× | 0 / 0 |

COPX is the outlier:

- **COPX.** Its entry is a median 1.8 % of the whole session's dollar volume (p90 33 %; one session 267 %). It is a median
  5.6× the fill minute's dollar volume. On 70 of 86 entries and 44 of 86 exits, $100,000 exceeds what traded in that
  minute.
- **IYT** is marginal: 13 of 27 entries exceed the minute's volume.
- **The other five symbols** stay below 0.5× of the fill minute's dollar volume at the 90th percentile; one ITB entry
  is at 1.0×.

Proposed A09 stress design (per symbol, not implemented):

- cost 5/10/20/50 bps per side;
- delays of 1/5/15 minutes;
- a participation cap of 10 % or 20 % of minute dollar volume, with partial fills spread over the following minutes
  (VWAP of the filled parts) and an unfilled remainder either cancelled or completed at the close;
- reported with the fills' price impact and the share of lots not completed.

Proxy limits: minute bars carry no quotes or order book, and printed volume understates available liquidity at the close
auction. COPX is kept: thin liquidity is a risk to quantify, not a reason to drop it (brief §6).

## 10. Phase 12 adoption preparation (draft; no candidate evaluated)

| Item | Count |
|---|---|
| Pools (2–5 members) | 112 |
| by size 2 / 3 / 4 / 5 | 21 / 35 / 35 / 21 |
| by category neither / VGT only / GDX only / both | 26 / 30 / 30 / 26 |
| Excluded (6- and 7-symbol subsets) | 8 |
| Standalone references (separate) | 7 |
| Primary-only candidates | 112 |
| Primary + two alternates per member (Σ C(7,k)·3^k) | 9072 |
| Distinct candidate identities among them | 9072 |
| Emergency activation-mask domains (Σ C(7,k)·2^k, fixed policy) | 1596 |

The draft amendment (`amendment/AMENDMENT_A03_DRAFT.md`) and its adoption manifest (`STANDARD_ADOPTION.A03.draft.json`,
preflight PASS when instantiated) fix:

- the topology rules (lexical book order, lexical baseline tie order, tie sensitivity as a later arm);
- the fixed-primary books (exact mapping);
- emergency OFF, options and risk caps;
- the doors (`MSD1-D24` and fold doors D21/D23);
- the budget in two units, the instrument and metrics, the qualification analogues, chronology as governance, and
  category-fair advancement.

The guardrails (`src/multi-security-d1-pool-a02/pools.ts` + tests) refuse 0, 6 or 7 books, duplicates, unknown tickers and
invalid tie orders before anything is opened. GPU readiness is in `GPU_READINESS.md`.

## 11. Verification summary

| Check | Result |
|---|---|
| Baseline: 21 frozen candidates, legacy path = A01 exports; one-book pool = legacy; centre/envelope = sealed; determinism | 21/21 |
| Common calendar (dates, open and close instants) of the seven D24 doors | identical |
| Fold primaries replayed = sealed slice records | 21/21 |
| Allocation emulator = CPU runPoolN funding log (predeclared set) | 28/28 |

Full details in `VERIFY.md`.

## 12. Limitations

- Every figure is development-period evidence (2016–2024). Folds are inside development and were previously examined.
  Nothing is validation or prospective evidence.
- Trace sweeps describe **virtual** opportunity streams. The emulated funded occupancy is the accepted rule's timing only.
  No pooled net or risk was computed, and none may be inferred by summing standalone nets.
- Coincidence windows are in sessions. There are no intraday windows other than exact instants.
- Censored lots (COPX P, VGT P) end at 2024-12-31.
- The cap and liquidity analyses are proxies (path marks; minute dollar volume).
- The optional observe-only arming / stateless would-arm diagnostics (A01 `NEXT.md` §1) were **not** built. Arming while a
  lot is held is never fundable in the accepted engine, which funds only at a decision. Those diagnostics belong to A07's
  late-entry experiments, where they would be useful and testable against an engine change.

## 13. Files

| Path (under `assignment02/`) | Contents |
|---|---|
| `REPORT.md`, `SUMMARY.md`, `VERIFY.md`, `NEXT.md`, `GPU_READINESS.md`, `HOLD_AND_EMERGENCY_DESIGN.md`, `RUN_COMMANDS.md`, `SCHEMA.md` | reports, verification, roadmap and decisions, readiness, design, commands, column definitions |
| `PROTOCOL.md`, `AMENDMENTS.md`, `STANDARD_ADOPTION.json`, `brief/BRIEF.md` | the diagnostic protocol and its adoption (scope diagnostic); the brief |
| `amendment/` | the draft A03 amendment, its draft adoption manifest, the 112-pool manifest (`A03-pools.csv`, `A03-candidate-manifest.json`) and the 1,596 emergency-mask domains |
| `results/baseline/` | the disabled-mode baseline (21 candidates), the common calendar, per-lot extras |
| `results/complementarity/` | symbols, 42 ordered and 21 unordered pairs, 7 × 7 matrices, 189 phenotype pairs and role sensitivity, contended opportunities, cross-section, annual pairs, fold pairs, the 112 groups, the emulator verification, summary |
| `results/folds/` | fold-primary traces (21) and their reproduction record |
| `results/hold/`, `results/execution/`, `results/chronology/`, `results/gpu-readiness/` | holding profiles, caps and path marks; liquidity; chronology decomposition; readiness checks |
| `results/doors.jsonl` | every door opening of this assignment (D19–D24 only) |
| `evidence/` | Phase 12 verification logs, preflights, data checks, test logs |
| `CHECKSUMS.sha256` | sha256 of every assignment-02 file |
| code | `src/multi-security-d1-pool-a02/` (library + tests), `tools/multi-security-d1-pool/a02/` (tools) |
