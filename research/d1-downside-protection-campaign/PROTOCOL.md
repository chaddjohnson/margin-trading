# Protocol — D1 downside-protection optimization campaign (D1DP-C)

Status: **FROZEN for Assignment 3 once `results/protocol-freeze.json` records this file's sha256** (sealed by `main.ts
freeze` on a committed tree, before any official evaluation). Changes afterwards go to `AMENDMENTS.md` (append-only).
Assignment 2 freezes it and runs only the bounded engineering pilot (§12). **The folds, qualification, selection,
validation and post-validation evaluation need the user's separate authorization** (Assignment 3; Assignment 4 for the
final evaluation); the runner refuses a search job without `results/authorization/campaign-launch.json`.

## 0. Standard adoption

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` 5.0.0, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, scope **optimization** |
| Adoption | `STANDARD_ADOPTION.json` (evaluationBackend gpu-required; `npm run research-preflight -- --study research/d1-downside-protection-campaign`) |
| Briefs | Assignment 1 `research/d1-downside-protection/brief/BRIEF.md` (`795302a5…`); Assignment 2 `…/brief/ASSIGNMENT_02.md` (`96b84de0…`) |
| Decisions | `research/d1-downside-protection/DECISION_REGISTER.md` (U1–U5, D1–D5), `…/AMENDMENTS.md` AM1 |
| Proposal of record | `research/d1-downside-protection/OPTIMIZATION_PROTOCOL_PROPOSED.md` (unchanged; this protocol implements it with the approved additions; departures in §16) |
| Reference method | NL0 1.0.0 (`docs/research/methods/NEW_L0_METHOD.md`, `9b387bb4…`) as P5-NS executed it (`src/vg-l0-n-successor/`) |
| Code | `src/d1dp-campaign/` (runner `main.ts`, started through `src/gpu-backend/officialRunner.ts`); the code digest is sealed in the freeze |
| GPU | the accepted GPU Phase 10 record (`config/gpu-backend/acceptance.json`, study `research/gpu-phase10`); official runs only through `openOfficialGpuSession` → `GpuPool` → `EvalLab`; no CPU fallback |

## 1. Question

Can a D1 pair carrying optional downside-protection mechanisms **reduce severe individual funded-D1 principal losses** in
the pooled N/original portfolio **without materially sacrificing robust profitability**, when the mechanisms and the
existing D1 parameters of both books are optimized jointly in the actual pooled simulation — and is the procedure
chronologically supported? A negative or "no qualifying improvement" result is valid; N/original remains the fallback,
not an automatic recommendation.

## 2. Subjects and fixed elements

- **Searched (per track, §5):** both D1 books (D1·VGT, D1·GDX) with independent values: the existing D1 genes (Study 8's box),
  RC 1/RC 2 controls (families A–D: protective stop d 30–250 tenths, legacy / disabled / adaptive hold with hx 6–60 ≥ hold +
  3 and g 10–150; decline gate K 1–4, r 100–1000 step 10, c 5–250; stop activation next-session / entry-day) and the track's
  RC 3 / T1V mechanisms (Appendix A of the Assignment 1 protocol, unchanged; T1V per `MECHANISM_SPEC_T1V.md`).
- **Fixed (D5):** Growth·VGT = N/original's phenotype `134e40dc8739b464` (Growth 1.4.0); Growth·GDX OFF; Priority 3's L0 pool
  (one exclusive fixed $100,000 slot, D1 first, GDX before VGT, refusals never feed back, no preemption, no sizing change,
  no delayed/shadow eligibility); 5 bps per side; 11 % simple interest; calendar-day hold; market-event / share-unit and fill
  conventions of the engine; S1 staged stops OFF (U4).
- **Book-level virtual semantics (L0):** every RC 3 rule acts on the book's own virtual trades; an unfunded virtual loss
  arms that book's restriction; the allocator is not redesigned (§9.4 instruments the consequences).
- **Immutable controls** (reproduced before use at every cutoff, never edited): N/original `rc1-f1a8b57cb02455c3`; New L0
  `a2e385640ca61012` with its own Growth (literal benchmark). A successful configuration is a separately named research
  challenger.

## 3. Data and doors (R1, `config/research/date-ranges.json`; `src/d1dp-campaign/doors.ts`)

| Window | Sessions | Use |
|---|---|---|
| Development | 2016-01-04 → 2024-12-31 (doors D19, D21, D23, D24: Priority 3's verified byte prefixes) | search, qualification, selection, folds (each fold's own bound), the engineering pilot (D19 / D24) |
| Formal validation | 2025-01-02 → 2026-10-30 (FULL) | later assignment only; frozen catalog; opened once after `selection/C24.json`, `FROZEN_CATALOG.json` and `doors/FULL-authorization.json` are sealed and committed |
| Final holdout (reserved post-validation) | 2026-11-02 → the latest common complete session at one later pinned vintage | later assignment only, after the catalog, selection and validation records are sealed; **labelled previously examined manual post-validation evaluation** (the November 2026 episode motivated this study): not pristine, not prospective |
| All | 2016-01-04 → the same pinned endpoint | later continuous full runs of every retained candidate and control |

The fold order is strict (D19 → its slice D21 → … → D24), each door opened only after the previous record is sealed and
committed. No price, performance or evaluation after 2024-12-31 enters any design, domain, threshold, screening,
acceptance, pilot, search, refinement, selection or qualification. Appending market data never advances a window.

## 4. Genome (`src/d1dp-campaign/space.ts`)

80 genes: 24 categorical (families, gates, stop activations; per book: A1 mode off/raw/vol, A1 reference, A1/T1V activation,
T1V method, A3 on, A3 activation, restriction on, restriction method, expiry on) and 56 ordinal (16 D1, 12 control, per book
14 RC 3: L, Q, k, n, z, e, N, S, D, U, upCloses, sma, cooldown, M). Inactive conditional genes are dormant (never in the
identity, never mutated); the identity is RC 3's `riskId3` (= RC 2's identity for every configuration without an
effective RC 3 control, so identical effective strategies share one identity across tracks); relationship-inert settings
(an early stop no tighter than an always-on stop) canonicalize away. Behavioural duplicates (identical ledgers) are grouped
in reports, never merged in identity. Active dimensions by structure: `ENGINEERING.md` §2.

## 5. Tracks and protected strata (`src/d1dp-campaign/tracks.ts`; 45 strata)

| Track | Strata | Architecture |
|---|---|---|
| **T0** | 3 | existing genome only (matched re-optimized control): (a) both books family A, gates free; (b) both books a stop family B/C/D, activations and gates free; (c) families free, decline gate ON on ≥ 1 book. T2 (the conventional stop 3–25 %, both activations) is consolidated here; T0(b)/(c) are its reported view |
| **T1** | 9 | raw A1 ON on GDX / VGT / both × reference clamp / full / market; activation protected (balanced screen share) |
| **T1V** | 8 | T1V ON on GDX / VGT / both × method ret / atr, and the two asymmetric pairs (GDX ret + VGT atr, GDX atr + VGT ret); activation protected; reference clamp |
| **T3** | 3 | A3 ON on GDX / VGT / both; activation protected |
| **T4** | 3 | restriction `adaptive` ON on GDX / VGT / both; expiry free; the decline gate free (extension and replacement) |
| **T5** | 9 | restriction upCloses / sma / rebound (pinned) × ON on GDX / VGT / both |
| **T6** | 3 | restriction `cooldown` ON on GDX / VGT / both |
| **T7** | 7 | presence patterns A1, A3, B, A1+B, A3+B, A1+A3+B and **A1+A3** (added): each present mechanism ON on ≥ 1 book, per-book switches free, raw A1 reference and restriction method free per book (no shared method; protected asymmetric method exploration on every 4th screen position); absent mechanisms OFF; all-OFF = T0 |

Every stratum jointly evolves both books' existing genes (families, gates and activations free unless T0's stratum
restricts them). OFF is reachable where the stratum does not pin a switch. Screens balance the protected factors
(families, gates, activations of ON books, T7 switches) by Assignment 3's strata sequence.

**T1V's later combination (precommitted, development-only, fold-local):** at a cutoff, after that cutoff's T1 and T1V
qualification, a T7V track (T7's A1-containing patterns with T1V in place of raw A1, T7's budget per stratum) runs at that
cutoff iff some T1V member is Q1–Q7-qualified with selection robust net ≥ 95 % of the matched T0 reference AND its selection
p90 D1 loss is below every Q1–Q7-qualified T1 member's (or T1 has none). The decision uses only that cutoff's training
records; later folds and validation never decide it. No other combination is added.

## 6. Objectives and fitness (`src/d1dp-campaign/fitness.ts`)

- **NSGA-II objectives (identical in every track, T0 included):** minimize [−centre net, −robust net, the rung
  neighbourhood's p90 of the worst funded-D1 principal loss (liquidation basis)]; hypervolume of (−robust, p90 D1 loss)
  against (0, $25,000).
- **Feasibility = P5-NS's P0, unchanged:** centre net > 0, centre marked minute DD ≤ $35,000 (35 % of the slot, ≤), the
  rung neighbourhood's p90 DD ≤ $35,000, a D1 book and Growth·VGT both funded at the centre.
- **The D1 metric:** `record.d1Risk.principalLossLiquidation` — the maximum over FUNDED D1 lots (D1·GDX, D1·VGT) of the lot's
  liquidation principal loss max(0, −min λ), λ = marked P&L minus the open shares' exit cost; marks over the lot's life,
  the exit point (net), partial exits inside, open lots at their terminal mark; Growth lots and unfunded virtual trades
  excluded; exit costs charged once (`src/d1-risk-controls-rc3/risk.ts`; the Lab validates it against the all-lot envelope).
  **No funded D1 lot → null** (the centre is infeasible by P0's funding part; a neighbour counts 0 and is counted).
- **Robust net:** Priority 3's ½ median + ½ p10 of the neighbourhood's net — one statistic for every candidate and control.
- Three D1 loss notions are always reported separately: signed canonical MAE (may be positive), the marked / liquidation
  principal loss (nonnegative), the largest realized closed-trade loss.

## 7. Lanes (`src/d1dp-campaign/search.ts`, `lanes.ts`)

- **Independent (from-scratch) lanes** at C19, C21, C23 and C24 (doors D19, D21, D23, D24): Sobol screen 512 → promotion 64
  (¼ centre net, ¼ rank, ⅛ mechanism pattern, ⅛ control pattern, the rest diversity) → rung 1 (16) → NSGA-II islands → rung 2
  (12 × 64) → rung 3 (6 × 128) → refinement (one pass from the robust and profit starts) → shortlist 3. No incumbent, no
  later-selected value, no screening result enters them. Because Growth is fixed at N/original (selected with 2016–2024 in
  view) and the hypothesis came from later data, even these lanes are a **conditional/retrospective** procedure for D1 given
  that Growth — not an independent full-portfolio discovery (disclosed in every fold report).
- **Refinement lanes** (every cutoff): seeded with ≤ 3 shortlisted members of every independent replicate of the stratum
  at that cutoff + 2 focus seeds (the stratum's best feasible rung-3 fits), NL0's informed schedule.
- **Informed lanes** (C24 only; labelled informed; never chronological evidence): the deduplicated seed library
  (`src/d1dp-campaign/informed.ts`; DECISION_REGISTER.md §2) mapped legally into each stratum at the precommitted projection
  points; 16 seeds + 2 N/original focus seeds per lane. New L0's pair is a mapped seed (N/original's Growth), never its
  literal benchmark.
- **Island rule (P5-NS, two-tier):** NL0's trigger up to NL0's cap (6 broad / 8 refine and informed), beyond it the
  performance components only up to 16 islands; stops: triggers not met / class-only beyond NL0's cap / cap reached / guard.
- Deterministic seeds from the lane keys (`<cutoff>/<kind>/<stratum>/R<n>`, the campaign's own seed namespace, replicate
  numbers from R201).

## 8. Budgets, matching and escalation (`src/d1dp-campaign/budget.ts`)

| Cutoff | Broad replicates per stratum | Refinement lanes per stratum | Informed per stratum |
|---|---:|---:|---:|
| C19, C21, C23 | 2 | 1 | — |
| C24 | 4 | 2 | 2 |

- **Matched control:** T0's three strata get **×3** every count (the largest track's 9 strata over T0's 3), so T0's aggregate
  independent and informed effort equals T1's and T5's at every cutoff and stage; every extra replicate round of any
  track at a cutoff is mirrored in T0 (×3). Both the per-stratum (T0 strata vs each stratum) and the aggregate (T0 vs each
  track) comparisons are reported with requested, unique, cached and fresh counts.
- **Deterministic lane caps** (requested evaluations, every centre plausible, every island to its cap): broad 90,000,
  refinement 187,000, informed 171,000. **Base plan: 867 lanes, ≤ 111.0 M requested at the caps** (T0 19.6 M, T1 19.6 M,
  T1V 17.4 M, T3 6.5 M, T4 6.5 M, T5 19.6 M, T6 6.5 M, T7 15.2 M); expected ≈ 40–55 % of the caps (P5-NS executed ≈ 45 %).
- **Escalation (development-only triggers, P5-NS's union rule):** after the base replicates of a stratum at a cutoff, one
  more replicate round runs iff the last round raised the stratum's union of feasible rung-3 / shortlist fits — its
  hypervolume of (−robust, p90 D1 loss), its best robust net or its best centre net — by > 2 %, or gave it a first feasible
  fit; at most **2 extra rounds** per stratum and stage (broad; informed at C24); mirrored in T0. Escalation ceiling ≈ +54.2 M
  requested at the caps. A cap hit is reported as budget-bound, never as convergence.
- **Time** (measured pilot rates, `ENGINEERING.md` §4): reported as ranges with assumptions, never a guaranteed finish.
- **Convergence diagnostics** per lane / stratum / track: distinct genomes, hypervolume trajectories, structural
  representation (mechanism patterns, families, activations), replicate disagreement (best feasible robust nets differing by
  > 10 %), stop reasons.

## 9. Qualification (`src/d1dp-campaign/qualify.ts`)

- Members: every lane's shortlist, the track's role holders and Pareto members at C24, the informed nominees, and the controls
  (N/original, New L0 — literal, T0's members).
- Instrument (P5-NS's, unchanged): the detailed centre, the centre, the stresses (cost 10 / 20 / 0 / 2 bps, interest 14 %,
  stop slippage +25 / +10 bps, next-open stops), the causal removals, **selection 2 × 128** (ranking only) and
  **confirmation 3 × 128** (gates only), common random numbers per cutoff (labels ('select' | 'confirm', rep, cutoff)), every
  evaluation with the envelope and d1Risk; ≈ 655 evaluations per member.
- **Gates:** Q1 centre net > 0; Q2 centre DD ≤ $35,000; Q3 confirmation p90 DD ≤ $35,000; Q4 confirmation p10 net > 0; Q5 at
  10 bps net > 0 and DD ≤ $35,000; Q6 a D1 book and Growth funded; **Q7** confirmation p90 worst funded-D1 loss ≤ the matched
  T0 reference's (§10).
- **§9.4 Participation and anti-avoidance diagnostics (report-only, every member and control, per book D1·GDX, D1·VGT,
  Growth·VGT):** standalone (book-level, never summed into a pool figure) and pooled net; booked attribution; funded counts,
  wins, losses; exposure days and capital-days; decisions, grants, refusals and restriction-blocked counts; principal-loss
  and MAE tails (median, p90, p95, worst, worst-10 % mean); largest realized loss; time to recovery and recovery-episode
  participation vs N/original and T0; refused / unfunded losses that armed restrictions, release reasons, blocked
  opportunities and their effect on the other books' funding. Each member is classified: loss reduction via **improved
  exits** (same entries, smaller losses), via **reduced exposure / skipped trades**, or via **displacement by Growth**; zero or
  low D1 participation is labelled and needs an explicit interpretation. **No numerical participation gate beyond Q6/Q7 is
  imposed**; a stricter gate would be proposed with development-only evidence and flagged for the user before Assignment 3.

## 10. Selection (`src/d1dp-campaign/select.ts`; precommitted)

- **T0 reference** (per cutoff): the Q1–Q6-qualified T0 member with the highest selection robust net (ties: lower selection
  p90 D1 loss, higher centre net, id). Never replaced by a weaker T0 after results.
- **Primary of a track:** among Q1–Q7-qualified members with selection robust net ≥ **95 %** of BOTH the T0 reference's and
  N/original's (same instrument at the cutoff), the lowest **selection p90 worst funded-D1 loss**; ties higher robust net,
  higher centre net, id. None → "no qualifying improvement". 90 % and 100 % retention are sensitivity bands only.
- **Roles:** actual-profit, robust-profit, balanced (robust ÷ p90 D1 loss), lower-D1-loss (≥ 95 % of the T0 reference).
- **Material D1-risk improvement (label, confirmation family, independent of the selection draws):** confirmation p90 D1
  loss ≥ $2,500 or ≥ 20 % below N/original's, AND confirmation robust net ≥ 95 % of N/original's.
- **Pareto sets kept:** conventional (centre net, centre DD, confirmation p10 net, confirmation p90 DD) and risk (centre net,
  centre worst funded-D1 loss; a member without a funded D1 lot is never on it).
- Marked MAE, liquidation principal loss and largest realized loss, conventional marked / liquidation DD, banked-capital DD
  and losing streaks are reported for every candidate and per book. No re-ranking from validation or holdout.

## 11. Chronology, catalog and later evaluation

- **Folds C19 → C21 → C23 → C24:** each fold's selection sealed and committed before its next slice opens; the training
  neighbourhood replayed on the next slice; later folds never use later-selected seeds or earlier validation outcomes.
- **Verdict (frozen):** supported iff every fold produced a primary for the track, the sequential net > 0 and the
  sequential minute DD ≤ $35,000; reported beside it: the sequential worst funded-D1 loss vs T0's sequential path.
  Consequence (standard §1.8): otherwise "no chronological support"; an informed-lane selection has no independent
  chronological test. **Exposure disclosure (§5.9):** open-lot share at each cutoff, largest open lot, per-lot MAE (training
  and slice), the D1 hold-window tail stress on a declared reference history (GDXJ / GLD-miners proxy for GDX, pre-2016 VGT
  where available; labelled proxy).
- **Frozen catalog before formal validation:** every C24 qualified Pareto member, every track primary and role holder, the
  informed nominees, the fold primaries and the immutable controls (with T0's reference), with identities, vectors, origin,
  gates and the evaluation plan; identical effective strategies deduplicated without deleting roles. Every catalog member
  is evaluated (failures reported); intermediate genomes are never evaluated on later data; no secondary catalog after the
  holdout.
- **Validation and the final evaluation** (later assignments): `research/d1-downside-protection/FINAL_EVALUATION_PLAN.md`,
  including the report-only November 2026 GDX lot-45 diagnostic (never a target, gate, domain input, seed or promotion
  criterion).

## 12. The bounded engineering pilot (Assignment 2; `src/d1dp-campaign/pilot.ts`)

Shapes frozen here (D19 / D24 only; engineering-only; outputs reported as counts, rates and resources, never nets or risk
values): `P-D19-all` (all 45 strata), `P-D24-mix` (23 strata incl. all T1V and T7 asymmetric patterns), `P-D24-informed`,
`P-D24-refine`, `TP-D19` and `TP-D24` (the study broad schedule, 8 lanes, for throughput), `R-D19` and its recovery arms
(graceful stop via the Lab after 3,000 fresh, SIGTERM via `systemctl stop`, unit SIGKILL, GPU-server SIGKILL; each resumed
and compared with the uninterrupted job). Maximum evaluations per shape = lanes × the schedule's lane cap. Pilot measurements
may refine resource projections only by the predeclared rule: time = measured requested-evaluations per second by door and
schedule; storage = measured archive bytes per fresh evaluation; no method, domain, gate or budget rule is changed by them.

## 13. Execution, resources and storage

- One official job per (cutoff, track, kind, part) via `openJob` (`src/gpu-jobs/jobs.ts`); `--resume` replays from the
  archive after passing the official gate again; job names in `results/jobs/`.
- Containment: transient user units in a slice with MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0; at most two concurrent
  jobs (Mode A) if measured safe; VRAM headroom per the gate's memory check.
- **Storage guard:** a job launches only if free disk ≥ 40 GB + its expected archive bytes × 1.5 + the compression working
  space of the largest uncompressed sealed archive; a running job checkpoints and stops at < 40 GB free.
- **Compression (D3):** only completed, sealed, closed job archives with no live reader/writer, by the 2026-11-21
  procedure: original sha256, size and SQLite `integrity_check` recorded; `zstd` compress; decompress to a scratch copy and
  verify sha256 / size / integrity (restoration test); a manifest with reproducible recovery commands; the original removed
  only after the verified restoration. Never live DBs, incomplete checkpoints, other studies' archives or market data. The
  pending `cleanup/storage-2026-11-30` package is not assumed approved.
- Handoff: every completed official job/stage produces a compact report bundle; every assignment a consolidated ZIP (§15).

## 14. Commands (from the repository root; `node` = Node 24.21.0 with `--no-maglev`)

See `RUN_COMMANDS.md` (the freeze, the pilot shapes and recovery arms, and the guarded Assignment 3 search commands).

## 15. Recurring deliverable

Every assignment and every official job/stage produces a self-contained ZIP handoff (report, decision register,
protocol/specifications, execution plan, recovery checkpoint, acceptance/parity/test/pilot summaries, tables,
machine-readable summaries, file/hash manifests, verified commands; large artifacts by path, bytes, sha256 and retrieval
commands; no raw price files, binaries, credentials or unapproved later-window outputs), verified with `unzip -t`, its path,
size and sha256 printed in the report; never committed. Tools: per job `python3 -I tools/d1dp-campaign/stage-bundle.py <job>`
(a compact run-specific bundle `cache/bundles/<job>.zip`, manifest `results/bundles/BUNDLES.jsonl`; run by every chain after
each completed job or stage); per assignment `tools/d1-downside-protection/build-handoff.sh <NN> <remote-verified commit>`
(into `~/Downloads`, the user's existing handoff location). Every later assignment brief or run template of this program
carries both steps in its definition of done.

## 16. Departures from the proposal of record (explicit)

| # | Proposal | Here | Why |
|---|---|---|---|
| P1 | "+2 islands per lane" cap | P5-NS's two-tier island rule (NL0's cap, then performance-only up to 16) | the brief: preserve the existing lane schedule; more generous compute |
| P2 | T0 matched per stratum | T0 ×3 aggregate matching + mirrored rounds (D3) | the brief §5.2 |
| P3 | 6 T7 presence patterns | 7 (A1+A3 added) | the brief §5.1 |
| P4 | T1V deferred | T1V track, 8 strata, own budget; combination rule §5 | decision D4 |
| P5 | informed seeds without a dedup rule | deduplicated library; VGT D1 primary not a pair seed (no GDX book) | U1, U5 |
| P6 | third objective "worst D1 principal loss" (centre) | the rung-neighbourhood p90 of it (centre value reported; Q7 and selection use the confirmation / selection p90) | robustness, consistent with P5-NS's p90 DD objective; the same instrument for every track |
