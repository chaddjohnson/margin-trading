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

<!-- TABLE:baseline -->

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

<!-- TABLE:symbols -->

Activity is sparse and bursty. DE has 9 decisions and none before 2020. VGT has 8, and its intervals cover 37 % of all
sessions. COPX has 86 short lots. 2016 is nearly empty for everyone.

## 3. Pairwise coincidence and contention (21 pairs × both directions; primaries)

<!-- TABLE:pairs -->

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

<!-- TABLE:matrix -->

**Cross-sectional contention and the attached outcomes.** This is over the seven independent standalone traces, not a
seven-book pool. Each opportunity is counted once even when several intervals hold it. Outcomes are the original
standalone lot nets, a **counterfactual opportunity proxy, not attainable pooled P&L or a proven loss**; never sum them
across symbols or pairs.

<!-- TABLE:union -->

- **Delayed-entry availability.** 133 of the 484 blocked pair-opportunities were still virtually active when their
  blocker exited (median 9 sessions left, max 221). Every blocked decision's own entry fill also fell inside the blocker's
  interval (484/484).
- The accepted allocator has **no late entry**: a decision is funded only at its own instant.
- A late-funded trade would have another price, P&L, MAE and stop. None of that can be inferred from traces. It is
  A07's question.

**Role sensitivity** (all 3 × 3 role combinations per pair; 189 phenotype pairs in `roles-phenotype-pairs.csv`):

<!-- TABLE:roles -->

Twelve of 21 pairs keep the same contention direction in all nine combinations: every pair with VGT (VGT's long holds
block the partner more than the reverse), and COPX+GDX, DE+ITB, DIS+GDX, DIS+ITB, GDX+IYT and ITB+IYT. The other nine flip with the roles,
so their direction is not a robust property of the symbols.

## 4. Time structure: annual pattern and the seven traces together

<!-- TABLE:annual -->

The contention is concentrated in the 2020 and 2022 drawdowns: in 2020 no session is idle and up to seven books are
active at once. Calm years (2016, 2018, 2024) leave the slot idle much of the time. Complementarity in this universe is
mostly a calm-year property, and the crisis years are exactly when a one-slot pool must refuse most decisions.

## 5. Chronological folds (then-selected fold primaries; reproduced exactly)

The sealed slice records hold only date-level lot rows, so each then-selected fold primary was replayed on the CPU on its
own door. It was continuous from 2016-01-04, exactly as A01's slice run. **All 21 reproduce their sealed slice record**:
slice and whole-run net and DD, lots, and every lot's dates, reason and net. Carried lots are flagged and never counted as
new observations.

<!-- TABLE:folds -->

The fold primaries are different phenotypes (other cells at every cutoff), and their pairwise co-activity on each slice
does not track the frozen C24 primaries' or the full-period pattern. On 2020–21 the C19 primaries generated twice the
contention of the C24 primaries on the same slice (DIS's C19 primary traded 53 lots there). The 2024 slice is nearly
inactive: DE's and GDX's C23 primaries never entered, and four others entered once. **No pairwise relationship can be
called stable across folds**; the full-period figures are in-sample descriptions dominated by 2020 and 2022.

## 6. Groups of 2–5: opportunity coverage (not a profit screen)

All 112 pools of primaries are in `results/complementarity/groups.csv`. The **predeclared descriptive ordering** within
each size is: complementarity index CI = |union of virtually active sessions| ÷ Σ members' active sessions (descending),
then the emulated refused share (ascending), then the lexical list. Standalone profit is never used.

<!-- TABLE:groupsizes -->

<!-- TABLE:groups -->

Historical prioritized pools (A01 brief), kept as hypotheses:

<!-- TABLE:priority -->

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

<!-- TABLE:holds -->

Cap path diagnostics. These are marks at the first open on or after entry + C days, for lots still open then: **not a
capped backtest** (a cap changes re-entries, the continuation window, the decline gate, funding and the emergency
recovery):

<!-- TABLE:caps -->

Lots held past a conditional maximum hold are profitable at the open by construction. Above about 30 days every cut lot
except one (DIS) is a winner. A cap's value therefore depends on what other books do in the freed slot-time, and on the
capped book's own re-entry through its continuation window. That is why the hold must be optimized jointly at pool level
(`HOLD_AND_EMERGENCY_DESIGN.md`: implementation proposal, precedence, tests, pilot and matched arms).

## 8. Chronological weakness: descriptive root causes (existing evidence; no re-optimization)

<!-- TABLE:chronology -->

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

<!-- TABLE:execution -->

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

<!-- TABLE:manifest -->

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

<!-- TABLE:verification -->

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
