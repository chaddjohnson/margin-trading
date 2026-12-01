# Protocol — D1 downside-protection optimization campaign (D1DP-C), REVISION 2

Status: **revision 2 of the campaign protocol, FROZEN once `results/protocol-freeze-r2.json` records this file's sha256**
(sealed by `main.ts freeze-revision` on a committed tree, before any campaign search). It **supersedes** revision 1
(`PROTOCOL.md`, sha256 `68ac8b33…`, frozen by `results/protocol-freeze.json` `0992427c…` on 2026-12-01T16:38:11Z), which
stays byte-identical, sealed and committed as the record of Assignment 2's protocol and engineering pilot. The changes are
the user's approved **pre-campaign** corrections (Assignment 3 brief `research/d1-downside-protection/brief/ASSIGNMENT_03.md`
sha256 `8d59ba3f…`, §3–§6), recorded in `AMENDMENTS.md` AM1 (append-only); no campaign search, qualification or selection
ran under revision 1. Sections marked **[R2]** changed; every other rule is revision 1's, unchanged. Later changes go to
`AMENDMENTS.md` (append-only).

## 0. Standard adoption

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` 5.0.0, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, scope **optimization** (retained pinned standard 5.0.0) |
| Adoption | `STANDARD_ADOPTION.json` **[R2]** (protocol = this file; budget ceiling and deviation AD6 updated; evaluationBackend gpu-required; `npm run research-preflight -- --study research/d1-downside-protection-campaign`) |
| Briefs | Assignment 1 `…/brief/BRIEF.md` (`795302a5…`); Assignment 2 `…/brief/ASSIGNMENT_02.md` (`96b84de0…`); **Assignment 3 `…/brief/ASSIGNMENT_03.md` (`8d59ba3f…`) [R2]** |
| Decisions | `research/d1-downside-protection/DECISION_REGISTER.md` (U1–U5, D1–D5; **§A3 [R2]**), `…/AMENDMENTS.md` AM1–AM2 |
| Amendment of record | `AMENDMENTS.md` AM1 (this revision: corrections A and B, R11, the freeze chain, budgets) |
| Proposal of record | `research/d1-downside-protection/OPTIMIZATION_PROTOCOL_PROPOSED.md` (unchanged) |
| Reference method | NL0 1.0.0 (`docs/research/methods/NEW_L0_METHOD.md`, `9b387bb4…`) as P5-NS executed it (`src/vg-l0-n-successor/`) |
| Code | `src/d1dp-campaign/` (runner `main.ts`, started through `src/gpu-backend/officialRunner.ts`); the revision-2 code digest is sealed in `results/protocol-freeze-r2.json` |
| GPU | the accepted GPU Phase 10 record (`config/gpu-backend/acceptance.json` `9dbf0962…`, study `research/gpu-phase10`); official runs only through `openOfficialGpuSession` → `GpuPool` → `EvalLab`; no CPU fallback. Revision 2 changes no pinned file (§17) |

## 1. Question

Unchanged: can a D1 pair carrying optional downside-protection mechanisms **reduce severe individual funded-D1 principal
losses** in the pooled N/original portfolio **without materially sacrificing robust profitability**, when the mechanisms
and the existing D1 parameters of both books are optimized jointly in the actual pooled simulation — and is the procedure
chronologically supported? A negative or "no qualifying improvement" result is valid; N/original remains the fallback.

## 2. Subjects and fixed elements

Unchanged (revision 1 §2): both D1 books searched (existing D1 genes, RC 1/RC 2 controls families A–D with protective
stop d 30–250 tenths, legacy / disabled / adaptive hold hx 6–60 ≥ hold + 3, g 10–150, decline gate K 1–4, r 100–1000 step
10, c 5–250, stop activation next-session / entry-day, and the track's RC 3 / T1V mechanisms); fixed Growth·VGT =
N/original's `134e40dc8739b464` (Growth 1.4.0) in every pooled simulation; Growth·GDX OFF; Priority 3's L0 pool (one
exclusive fixed $100,000 slot, D1 first, GDX before VGT, no preemption, no feedback from refusals, no delayed/shadow
eligibility, no sizing change); 5 bps per side; 11 % simple interest; calendar-day hold; S1 staged stops OFF; book-level
virtual semantics (an unfunded virtual loss arms that book's restriction); immutable controls N/original
`rc1-f1a8b57cb02455c3` and New L0 `a2e385640ca61012` (literal, its own Growth).

## 3. Data and doors

Unchanged (revision 1 §3): development 2016-01-04 → 2024-12-31 through doors D19, D21, D23, D24 (Priority 3's verified
byte prefixes); FULL (2025-01-02 → 2026-10-30) only in Assignment 4 after the frozen catalog and a separate FULL
authorization; the post-validation window only in Assignment 4 (previously examined manual post-validation evaluation).
**[R2]** Training and slice doors additionally require the sealed, committed revision-2 freeze and the sealed, committed
launch authorization (`doors.ts`); FULL is refused before any byte is read unless the validation stage holds a valid FULL
authorization (none exists in Assignment 3).

## 4. Genome

Unchanged (revision 1 §4): 80 genes (24 categorical, 56 ordinal); inactive conditional genes dormant (never in the
identity, never mutated); identity `riskId3`; relationship-inert settings canonicalize away. **[R2]** A structure may carry
a second protected asymmetric pair (`asymmetric2`, applied on screen positions i ≡ 2 mod 4; the first pair keeps
i ≡ 0 mod 4); every revision-1 structure screens exactly as before.

## 5. Tracks and protected strata **[R2]** (`src/d1dp-campaign/tracks.ts` `campaignStructures()`; 46 unconditional + 4 conditional)

| Track | Strata | Architecture |
|---|---|---|
| **T0** **[R2]** | 4 | existing genome only (all RC 3 / T1V OFF), four **mutually exclusive, collectively exhaustive** stop-presence strata over the existing legal architecture: `T0/r2-neither` (both books family A), `T0/r2-VGT-stop` (GDX A, VGT B/C/D), `T0/r2-GDX-stop` (GDX B/C/D, VGT A), `T0/r2-both-stops` (B/C/D, B/C/D). In every stratum both decline gates are free and **protected** (all four gate combinations in every screen); every stop book's family B/C/D and stop activation are protected factors; legacy, disabled and adaptive hold, stop thresholds and hold parameters free where legal; on a family-A book only the inactive stop activation and stop / adaptive-hold controls are pinned (dormant). T2 (the conventional protective stop) stays consolidated in T0 and is reported as its view (the three stop-bearing strata), never as a separate optimization |
| T1 | 9 | unchanged: raw A1 ON on GDX / VGT / both × reference clamp / full / market; activation protected |
| T1V | 8 | unchanged: T1V ON on GDX / VGT / both × ret / atr, and the two asymmetric pairs; activation protected; clamp |
| T3 | 3 | unchanged: A3 ON on GDX / VGT / both; activation protected |
| T4 | 3 | unchanged: restriction `adaptive` on GDX / VGT / both; expiry free; gate free |
| T5 | 9 | unchanged: restriction upCloses / sma / rebound × GDX / VGT / both |
| T6 | 3 | unchanged: restriction `cooldown` on GDX / VGT / both |
| T7 | 7 | unchanged: presence patterns A1, A3, B, A1+B, A3+B, A1+A3+B, A1+A3 |
| **T7V** **[R2]** (conditional) | 4 | T7's raw-A1-containing patterns with the volatility-normalized A1 (T1V; reference clamp, MECHANISM_SPEC_T1V.md) in place of raw A1: `T7V/V`, `T7V/V+B`, `T7V/V+A3`, `T7V/V+A3+B`. Each present mechanism ON on at least one book; per-book switches free (protected factors with the families); the T1V method free per book with a protected asymmetric quarter (methods differ on i ≡ 0 mod 4); with B, the restriction method free per book with its own asymmetric quarter (i ≡ 2 mod 4); activations free; raw A1 never reachable (`a1 ∈ {off, vol}`); absent mechanisms OFF; T0 (all new OFF) is the control |

Revision 1's three T0 strata (`T0/a-legacy`, `T0/b-stops`, `T0/c-gated`) omitted the asymmetric architectures with both
decline gates OFF (VGT-only and GDX-only stop: 12 legal architectures) and overlapped elsewhere; they stay in
`structures()` (revision 1's list, used by Assignment 2's pilot and GPU Phase 10's sealed subject sets) and are never run
by the campaign. The coverage proof is `src/d1dp-campaign/tests/t0coverage.test.ts` (§17).

**The T7V trigger (precommitted, development-only, fold-local; revision 1 §5's rule, unchanged) [R2: made executable].**
At each cutoff, after that cutoff's T0, T1 and T1V qualification records are sealed and committed, the **pre-trigger T0
reference** is the T0 reference rule (§10) over T0's main qualification record. T7V runs at that cutoff **iff** a T1V
member is Q1–Q7-qualified against that reference (Q7: confirmation p90 D1 loss ≤ the reference's; equality passes) with
selection robust net ≥ 95 % of the reference's (equality passes) **and** its selection p90 D1 loss is **strictly below**
every Q1–Q7-qualified T1 member's (a tie does not fire), or no T1 member is Q1–Q7-qualified. **Fail closed:** no
Q1–Q6-qualified T0 member → no reference → T7V does not run (never an arbitrary benchmark); no eligible T1V member → does
not run; a non-finite statistic never satisfies a comparison. The decision is sealed in `results/t7v/<C>.json` (every
input file and sha256, every T1V candidate's statistics, the qualified T1 members, the best T1 p90, the reason) and
committed **before** any T7V job, any T0 matching round and the cutoff's selection; it is never rewritten, and a later,
more complete T0 reference never cancels an authorized T7V track. An earlier fold's decision never enters a later fold.

## 6. Objectives and fitness

Unchanged (revision 1 §6): NSGA-II objectives [−centre net, −robust net, the rung neighbourhood's p90 of the worst
funded-D1 liquidation principal loss] identical in every track (T0 and T7V included); P5-NS's P0 feasibility (centre net
> 0, centre and rung-p90 marked minute DD ≤ $35,000, a D1 book and Growth·VGT funded at the centre); the D1 metric
`d1Risk.principalLossLiquidation` (funded D1 lots only; no funded D1 lot → null; a neighbour without one counts 0);
robust net = ½ median + ½ p10; the three D1 loss notions reported separately.

## 7. Lanes

Unchanged (revision 1 §7): independent lanes at C19, C21, C23, C24 (Sobol screen 512 → promotion 64 → rungs → NSGA-II
islands → rungs → refinement → shortlist 3; no incumbent, later-selected value or screening result; a conditional /
retrospective D1 procedure given the fixed Growth); refinement lanes at every cutoff (≤ 3 shortlisted members of every
independent replicate of the stratum at the cutoff — **[R2]** base and replicate-round lanes, never T0 matching lanes — + 2
focus seeds); informed lanes at C24 only (the deduplicated library mapped legally into each stratum; **[R2]** T7V's
projection points = the product of its present mechanisms' points, V taking T1V's); P5-NS's two-tier island rule; seeds
from the lane keys `<cutoff>/<kind>/<stratum>/R<n>`, replicates from R201. **[R2]** A T7V lane exists only at a cutoff
whose sealed trigger fired, and its provenance names the trigger record.

## 8. Budgets, matching and escalation **[R2]** (`src/d1dp-campaign/budget.ts`, `rounds.ts`)

| Cutoff | Broad replicates per stratum | Refinement lanes per stratum | Informed per stratum |
|---|---:|---:|---:|
| C19, C21, C23 | 2 | 1 | — |
| C24 | 4 | 2 | 2 |

- **Matched control [R2]:** T0's **four** strata keep the frozen multiplier **×3** on every count (base broad, refinement,
  informed, every replicate round): 12 stratum-equivalents against T1's / T5's 9 — at least as well funded per stratum
  and in aggregate as the largest challenger track. The extra control compute is approved by the user; no challenger
  budget is reduced. The multiplier is a constant (3), no longer derived from a strata ratio.
- **Lane caps (unchanged):** broad 90,000, refinement 187,000, informed 171,000 requested evaluations.
- **Exact plan [R2]** (deterministic caps; `main.ts plan`): **unconditional base 918 lanes, 117,558,000 requested**
  (T0 204 / 26,124,000; T1 153 / 19,593,000; T1V 136 / 17,416,000; T3, T4, T6 51 / 6,531,000 each; T5 153 / 19,593,000;
  T7 119 / 15,239,000); **conditional T7V base 68 lanes, 8,708,000** if triggered at every cutoff (C19, C21, C23 12 /
  1,468,000 each; C24 32 / 4,304,000); **escalation ceiling 540 lanes, 57,348,000** (unconditional, T0 ×3 on four strata)
  plus **T7V 40 lanes, 4,248,000**; worst-case search ceiling **187,862,000**; qualification ≈ 655 per member (≤ ≈ 4.1 M
  in the worst case) and slices (≈ 20–60 thousand) separately; the authorized hard ceiling (adoption, ledger-enforced
  before every job) **200,000,000 requested**.
- **Escalation (unchanged rule, per STRATUM):** after the base of a stage (broad; informed at C24) at a cutoff, round k
  (1, 2) of a stratum runs iff it ran round k − 1 and that last round (the last replicate group: a challenger's last
  replicate, T0's last three) raised the stratum's union of feasible rung-3 / shortlist fits — hypervolume of (−robust,
  p90 D1 loss) against (0, $25,000), best robust net or best centre net — by > 2 %, or gave it its first feasible fit; a
  fired challenger stratum runs one more replicate; at most **2 extra rounds** per stratum, cutoff and stage. A cap hit is
  budget-bound, never convergence. Each round decision is sealed (`results/rounds/<C>-<stage>-<phase>-<k>.json`) before its
  jobs, which read their strata and replicates only from it.
- **Mirroring [R2: made deterministic over four strata].** *Main phase* (the unconditional tracks, before any
  qualification): T0 runs round k on **all four** strata, 3 replicates each, iff at least one stratum of any unconditional
  track — T0's own strata included — fires round k at (cutoff, stage). *T7V phase* (after a fired trigger): T7V's strata
  take the same trigger; T0 runs a **matching round** k (parts m1, m2; the replicate numbers its round k would have had)
  on all four strata iff a T7V stratum fires round k and T0 has not already run round k at (cutoff, stage). T0 therefore
  never exceeds two extra rounds per cutoff and stage, no round is mirrored twice, and the escalation ceiling above
  already contains every matching round. Replicate numbers: base R201…; round k follows the base (e.g. C19 T0 base
  R201–R206, round 1 R207–R209, round 2 R210–R212; a challenger's round 1 R203).
- **Reference timing [R2].** Matching rounds never change the sealed pre-trigger reference or the sealed trigger. Their
  lanes are qualified separately (`qualification/<C>-T0-match.json`; identities already qualified excluded) and enter
  only the **final T0 reference** of the cutoff's selection (§10). T0's refinement is not repeated after matching rounds.
- **Time and storage:** reported as ranges from measured rates (`EXECUTION_PLAN.md`), never a guaranteed finish.
- **Convergence diagnostics** per lane / stratum / track (unchanged).

## 9. Qualification

Unchanged instrument (revision 1 §9: the detailed centre, the centre, the stresses, the causal removals, selection 2 × 128
for ranking, confirmation 3 × 128 for gates, common random numbers per cutoff; ≈ 655 evaluations per member; Q1–Q6; Q7
against the matched T0 reference; §9.4 participation and anti-avoidance diagnostics, report-only, no new numerical
participation gate). **[R2]** Members: every lane's shortlist of the track at the cutoff (base, replicate rounds,
refinement; informed at C24); T7V when triggered; T0's matching lanes in a separate `match` part; the controls N/original
(every cutoff) and New L0 literal (C24) in every main record.

## 10. Selection **[R2: the reference timing]** (`src/d1dp-campaign/select.ts`, `fold.ts selectionOf`; rules unchanged)

- **T0 reference (rule unchanged):** the Q1–Q6-qualified T0 member with the highest selection robust net (ties: lower
  selection p90 D1 loss, higher centre net, id). **Pre-trigger reference:** the rule over T0's main members (sealed in the
  trigger record). **Final reference:** the rule over T0's main ∪ matching members (equal to the pre-trigger one when no
  matching round ran); because it is the maximum of the frozen rule over a superset, it is never weaker in selection
  robust net. Both are recorded; the selection refuses if the pre-trigger reference it recomputes differs from the sealed
  trigger's.
- **Primary of a track** (T1, T1V, T3–T7, and T7V when triggered): among Q1–Q7-qualified members (Q7 against the **final**
  reference) with selection robust net ≥ 95 % of BOTH the final T0 reference's and N/original's, the lowest selection p90
  worst funded-D1 loss; ties higher robust net, higher centre net, id. None → "no qualifying improvement". 90 % and 100 %
  are sensitivity bands; the primaries against the pre-trigger reference are reported (sensitivity) when the references
  differ.
- **Roles, material label, Pareto sets:** unchanged (revision 1 §10). T0's own primary and roles are reported.
- **Order:** the selection runs only after every unconditional qualification, the trigger and (if triggered) T7V's and
  T0's matching qualifications are sealed and committed; it is sealed and committed before the next slice door opens;
  it is never rerun to add candidates.

## 11. Chronology, catalog and later evaluation **[R2: the runners]**

- **Folds C19 → C21 → C23 → C24** (unchanged order and doors). **Slice runner** (`slice.ts`): after the committed
  selection, one official job on the slice door (C19 → D21 2020-01-02 → 2021-12-31; C21 → D23 2022-01-03 → 2023-12-29;
  C23 → D24 2024-01-02 → 2024-12-31) replays every selection subject (every track's primary and role holders, T0's
  primary, roles and both references, N/original) and New L0 literal (descriptive) as ONE continuous causal run from
  2016-01-04 with the cutoff close as boundary (no cold start, no reset), the frozen stresses, each subject's selection
  family 2 × 128 regenerated (the training neighbourhood on the next slice), and 16-boundary session-close series; sealed
  `results/slices/<C>.json` with per-book D1 slice figures (marked principal loss of D1 lots in the slice, worst realized
  D1 loss) and the §5.9 exposure disclosure (open lot at the cutoff close and its give-back).
- **Verdict (frozen, unchanged)** (`sequential.ts`, P5-NS's chain imported unchanged: switch charge 5 bps of $100,000 per
  open lot closed or adopted; a fold without a primary is flat; the GPU-observable strict drawdown, a lower bound of the
  CPU minute chain): supported iff every fold produced a primary for the track, the sequential net > 0 and the
  sequential drawdown ≤ $35,000; reported beside it, per fold and over the chain, the worst funded-D1 lot loss of the
  track's path against the final T0 reference's path. **[R2] An absent T7V fold** (not triggered) is flat under the
  unchanged rule: T7V is "supported" only if triggered with a primary at every fold; otherwise labelled "not
  independently chronologically supported (conditional track absent at …)". Sealed `results/sequential.json`, committed
  before C24's training door opens. Consequence (standard §1.8, adopted) unchanged.
- **Frozen catalog** (`catalog.ts`; sealed `FROZEN_CATALOG.json` before any validation): C24, per track (T0, T1–T7, T7V
  when triggered at C24): the primary, the four role holders and both Pareto sets' members; **informed nominees [R2
  definition, precommitted]**: per track, the primary and the four role holders computed by the same rules over the
  track's C24 informed-lane members only (labelled informed; no chronological test); the fold primaries (C19, C21, C23,
  every track and T0); the controls (N/original, New L0 literal, the C24 T0 reference final and pre-trigger, every fold's
  T0 reference). Identical identities deduplicated with every role and origin kept; exact configurations, readable
  parameters, sealed evidence summaries and record provenance; the report-only ablation set (FINAL_EVALUATION_PLAN.md §4:
  each new mechanism OFF per book where ON, and all new OFF); the evaluation plan and the lot-45 schema by sha256. Every
  member stays and is reported later, whatever its result.
- **Validation and the final evaluation:** Assignment 4 only (`validation.ts` interface: the catalog's members through the
  slice machinery on FULL with the 2024-12-31 boundary, once, after a sealed FULL authorization bound to the catalog and
  the C24 selection; V1–V3 descriptive). Assignment 3 never opens FULL or later data and never creates that authorization.
  The lot-45 diagnostic stays report-only per `FINAL_EVALUATION_PLAN.md`.

## 12. The bounded engineering pilot

Revision 1's shapes stay as sealed engineering records. **[R2]** Before the launch: `P2-D19-new`, `P2-D24-new` (the eight
new strata, one lane each, pilot schedule), `P2-D24-informed` (T0/r2-both-stops, T7V/V+A3+B) and `SL-D24` (the slice /
sequential / validation machinery on D24 with the C23 boundary; booleans and counts only) — engineering-only, never
selection evidence, never read by a fold; no net or risk value reported.

## 13. Execution, resources and storage

Unchanged (revision 1 §13: one official job per (cutoff, track, kind, part) via `openJob`; containment in `d1dp.slice`
MemoryHigh 44G / MemoryMax 48G / swap 0; at most two concurrent jobs if measured safe; the storage guard — admission free ≥
40 GiB + expected archive × 1.5 + running jobs' remaining growth + compression headroom, watchdog stop below 40 GiB;
lossless zstd of completed sealed archives with a restoration test). **[R2]** Every evaluating stage launches through
`tools/d1dp-campaign/guarded-launch.sh`; the orchestrator (`tools/d1dp-campaign/orchestrate.ts`, operational, outside the
code closure) follows the stage planner (`plan.ts`), resumes interrupted jobs, compresses and bundles each completed job,
commits at the planner's gates and pushes at selections, slices, the sequential verdict and the catalog. Every official
stage requires the code closure and the protocol documents committed (an official run starts from a commit) and the
ledger below the authorized ceiling.

## 14. Commands

`RUN_COMMANDS.md` (revision-2 commands: `plan`, `next`, `freeze-revision`, `authorize-campaign`, `search … --part
base|r<k>|m<k>`, `round`, `refine-plan`, `qualify [--part match]`, `t7v-trigger`, `select`, `slice`, `sequential`,
`catalog`; the orchestrator).

## 15. Recurring deliverable

Unchanged (revision 1 §15): every completed official job/stage → a compact bundle (`stage-bundle.py <job>`, **[R2]** with
its sealed record and a results summary; `--record <path> <name>` for record-only stages); every assignment → the
consolidated ZIP (`tools/d1-downside-protection/build-handoff.sh <NN> <remote-verified commit>`), verified, never
committed.

## 16. Departures from the proposal of record (explicit)

| # | Proposal | Here | Why |
|---|---|---|---|
| P1–P6 | (revision 1 §16, unchanged) | | |
| **P7 [R2]** | T0 three protected strata | four disjoint stop-presence strata, ×3 each | the user's Assignment 3 brief §3 (correction A: complete and matched control) |
| **P8 [R2]** | T7V a decision hook | executable conditional track, budgeted, ordered before the fold selection, with T0 matching rounds | brief §4 (correction B) |
| **P9 [R2]** | the selection decided T7V after the fact (revision 1 code) | the sealed trigger record before T7V work and the selection; pre-trigger and final T0 references | brief §4.3 |
| **P10 [R2]** | R11 later | slice, sequential, catalog and validation interface implemented and tested before the launch | brief §5 |
| **P11 [R2]** | hard ceiling 170 M requested | 200 M (worst case 187.9 M search + qualification + slices) | brief §0, §3.3, §4.3 (the user's approval of the additional compute) |

## 17. Verification of revision 2 (before the freeze)

- **Coverage proof (correction A):** all 196 legal existing discrete architectures × 5 random legal ordinal settings land
  in exactly one revision-2 T0 stratum (the one their stop pattern names); the 12 asymmetric no-gate architectures are in
  no revision-1 T0 stratum and in exactly one revision-2 stratum; revision 1's overlaps shown; every screen genome legal,
  RC 3-free, round-tripping, every protected combination covered; inactive parameters invariant; informed projections
  legal; every configuration inside the accepted device domain (`tests/t0coverage.test.ts`).
- **T7V (correction B):** structures, methods, activations, asymmetric quarters, no raw A1, inactive invariance, device
  domain, informed projection, the trigger's every branch and boundary, the exact budget (`tests/t7v.test.ts`); rounds and
  mirroring (`tests/rounds.test.ts`); the freeze chain and authorization (`tests/freeze.test.ts`); a miniature complete
  orchestration with both trigger branches, restart, commit gates and the pure selection / sequential / catalog /
  validation functions (`tests/orchestration.test.ts`).
- **Acceptance impact:** revision 2 changes only `src/d1dp-campaign/**` and `tools/d1dp-campaign/**` — no file of the
  acceptance record's cpu / cuda / host / policy pins; the device domain already enumerates every RC 2 family × gate ×
  activation × RC 3 / T1V combination; the official gate's parity subjects add one genome of each new stratum; the
  revision-2 engineering pilot runs the new strata on the accepted path (`ENGINEERING.md` §5).
