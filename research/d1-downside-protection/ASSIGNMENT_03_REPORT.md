# D1 downside protection — Assignment 3 report: corrected campaign (revision 2), C19 → C24, frozen catalog

Status: **COMPLETE — Assignment 3 finished at the catalog freeze (2026-12-02 13:17:08Z); STOPPED there: Assignment 4 not
started, FULL never opened.** Brief: `brief/ASSIGNMENT_03.md` (sha256 `8d59ba3f…`, 234 lines, read in full). Branch
`research/d1-downside-protection` (never merged into `main`; no deployment). Campaign study: `research/d1-downside-protection-campaign/`.

## 0. Executive summary

**What ran.** The corrected campaign (revision 2: the complete four-stratum T0 control ×3, executable T7V, R11 chain)
ran on the accepted GPU path only (`openOfficialGpuSession` → `GpuPool` → `EvalLab`, every job through
`guarded-launch.sh`) from 2026-12-01 18:46:49Z to 2026-12-02 13:17:14Z (18 h 30 min): C19 → D21 slice → C21 → D23
slice → C23 → D24 slice → sequential verdict → C24 (independent, refinement and informed lanes) → frozen catalog. 180
official jobs (145 searches / 1,253 lanes, 32 qualifications, 3 slices) and 52 record-only stages; **56,314,816
requested evaluations** (28.2 % of the authorized 200,000,000 ceiling). No failure, retry, resume, storage refusal or
data-door violation; every door opened was D19 / D21 / D23 / D24 (verified byte prefixes, never FULL), so no row after 2024-12-31 was loaded by any stage.

**The T7V trigger never fired** (sealed before each selection). At C19 the best Q1–Q7-qualified T1 member's selection
p90 D1 loss is exactly 0 (a low-net "balanced" nominee with one funded D1 lot; 38 of its 256 selection draws fund no D1
lot), so no T1V member can be strictly below it — a property of the frozen rule, checked, not a defect; at C21 / C23 /
C24 the eligible T1V members (2 / 9 / 16) were above the best T1 member (4,943 vs 3,582; 5,806 vs 4,943; vs 3,582).
Hence no T7V job and no T0 matching round ran, and the pre-trigger T0 reference equals the final one at every cutoff.

**Headline — a negative result: no D1-protection track has chronological support.** Frozen rule: a primary at every
fold, sequential net > 0 and sequential drawdown ≤ $35,000.

| Track | Sequential net | Sequential DD | Verdict |
|---|---:|---:|---|
| T1V | −34,938 | 98,275 | unsupported |
| T5 | +68,015 | 86,797 | unsupported (drawdown) |
| T7 | −33,038 | 121,688 | unsupported |
| T1 | −3,446 | 73,672 | incomplete (no C19 primary) |
| T3, T6 | +15,461, +18,561 | 7,939 | incomplete (no C19 / C21 primary) |
| T4, T7V | 0 | 0 | no primary at any fold |
| T0 reference (matched control, descriptive) | −18,561 | 81,516 | unsupported |
| N/original fixed (descriptive; chosen with 2016–2024 in view) | +307,594 | 19,460 | — |

The fold-trained selections lost to N/original in every slice: D21 (2020–21) primaries −22,718 … +87,796 vs N/original
+171,402; D23 (2022–23) −38,756 … −18,807 vs +92,082; D24 (2024) most C23 primaries skipped N/original's single 2024
D1 entry (+28,650) and earned Growth's +15,461 vs N/original's +44,110.

**C24 and the catalog.** Every track has a C24 primary, all from **informed** lanes (projections of endorsed seeds,
N/original native to T0), which have no independent chronological test. On the frozen robust measure they beat
N/original (selection robust 282,661–300,289 vs 243,075; N/original's centre is a sharp peak), but on the 2016–2024
centre (= their training window; CPU replay equals the GPU centre to the cent) they earn 24,588–84,300 less than
N/original's 388,031, and their worst funded D1 liquidation loss differs from N/original's by only −1,700 … +1,228. The
catalog (`FROZEN_CATALOG.json` `a0f39c76…`, 418 members incl. N/original, New L0, every fold primary and T0 reference,
840 report-only ablations, 30 informed nominees) is sealed, committed and pushed before any validation.

**Recommendation.** Treat Assignment 3 as a negative development result: none of the new mechanisms produced a
procedure that survives the chronological test, and in-sample the C24 primaries' changes in worst D1 loss are small and come mostly from different entry timing (each has at most one matched entry with a smaller loss than N/original's), at comparable D1 participation (23–36 funded D1 lots vs 25).
The catalog is complete for Assignment 4's single validation pass, which should be run and read as **descriptive
reporting** (V1–V3, the lot-45 episode strictly report-only), not as a search for a deployable winner: under the
adopted standard §1.8 default no member is deployment-qualified without an explicit user decision. N/original remains
the reference. The T7V rule's dependence on the lowest-D1 T1 member (any near-zero-D1 nominee blocks it) is worth a
deliberate decision before any future campaign reuses it.

## 1. State verified at the start (2026-12-01 17:52–17:57Z)

| Item | Verified |
|---|---|
| Branch / HEAD | `research/d1-downside-protection` `54e2bf2e` = `origin` (`git ls-remote`); main checkout; the only other worktree is the Strategy Lab release checkout (locked, not ours); two unrelated untracked directories never staged |
| Running work | none (only `strategy-lab.service`); GPU idle; 243 GB free |
| GPU acceptance | `config/gpu-backend/acceptance.json` `9dbf0962…` ACCEPTED (Phase 10); `verify-acceptance.sh` VERIFIED; binary gb10 `1d517e6e…`; out-of-band pin = the record |
| Frozen campaign (rev 1) | PROTOCOL.md `68ac8b33…`, freeze `0992427c…`, code digest `f00f66d7…` (203 files), adoption `ad5c9dca…`; campaign seals 5/5, program seals 11; preflight PASS |
| Plan (rev 1) | 867 lanes / 111,027,000 requested at caps; escalation 510 lanes / 54,162,000 |

## 2. Correction A — the complete, matched T0 control

- **Defect (verified against the code).** Revision 1's T0 strata were (a) both books family A, gates free; (b) both books a
  stop family B/C/D; (c) families free with a decline gate ON on at least one book. The legal asymmetric architectures
  with both gates OFF — VGT-only stop (GDX A, VGT B/C/D) and GDX-only stop — were in **no** T0 stratum (12 of the 196
  legal discrete architectures), while (A, A) with a gate ON sat in both (a) and (c) and (B/C/D, B/C/D) with a gate ON in
  both (b) and (c). Family A = no protective stop (legacy hold); B = stop + legacy hold; C = stop + disabled hold (its D1
  hold and buffer inert); D = stop + adaptive hold (`src/vg-l0-full-joint/space.ts`, `d1dp-campaign/space.ts`).
- **Resolution.** Four mutually exclusive, collectively exhaustive stop-presence strata `T0/r2-neither`, `T0/r2-VGT-stop`,
  `T0/r2-GDX-stop`, `T0/r2-both-stops`; both decline gates free and protected (all four combinations in every screen);
  each stop book's family B/C/D and activation protected; legacy / disabled / adaptive hold, thresholds and hold
  parameters free where legal; on a family-A book only the inactive activation and stop / adaptive-hold controls are
  pinned at their dormant values; all RC 3 / T1V OFF. Revision 1's strata stay in `structures()` (Assignment 2's pilot and
  GPU Phase 10's sealed subject sets depend on it) and are never run.
- **Proof** (`src/d1dp-campaign/tests/t0coverage.test.ts`, effective-genome level): 196 architectures × 5 random legal
  ordinal settings = 980 canonical genomes, each in exactly one revision-2 stratum, the one its stop pattern names
  (20 / 120 / 120 / 720); the 12 asymmetric no-gate architectures in no revision-1 stratum and exactly one revision-2
  stratum; revision 1's overlap shown; 512-genome screens of each stratum legal, RC 3-free, round-tripping, every protected
  combination covered ≥ ⌊512 / P⌋ times; inactive parameters invariant (A-book activation and stop / hold controls, OFF
  gate's K / r / c, C book's hold and buffer, every RC 3 gene); the adaptive bound repaired; a hold without a stop refused;
  informed projections legal and round-tripping (N/original native to `T0/r2-both-stops`, identity `rc1-f1a8b57cb02455c3`);
  every configuration's device feature bits ⊆ the accepted domain.
- **Budget.** Multiplier 3 kept on every count → 12 stratum-equivalents vs T1's / T5's 9; T0 base 26,124,000 requested at
  caps (rev 1: 19,593,000); challenger budgets unchanged. Actual matched effort: `reports/A3/matching.md`.

## 3. Correction B — T7V executable and ordered

- **Defect.** Revision 1's code computed the T7V decision inside the (sealed) selection — after the fact, with no track,
  budget, lanes, qualification or ordering.
- **Track.** `T7V/V`, `T7V/V+B`, `T7V/V+A3`, `T7V/V+A3+B`: T7's raw-A1 patterns with T1V (reference clamp) in place of raw
  A1; raw A1 unreachable (`a1 ∈ {off, vol}`); each present mechanism ON on ≥ 1 book; switches and families protected;
  T1V methods free per book with a protected asymmetric quarter (i ≡ 0 mod 4), restriction methods with their own quarter
  (i ≡ 2 mod 4); activations free; T7's seven raw patterns unchanged; T7's per-stratum budgets (8,708,000 if triggered at
  every cutoff), escalation (+4,248,000), informed lanes at C24 (projection: the product of the present mechanisms'
  points, V = T1V's).
- **Trigger** (`t7v.ts`, revision 1 §5's rule unchanged): sealed `results/t7v/<C>.json` after T0, T1 and T1V are qualified
  and committed and **before** any T7V job, T0 matching round or the selection; the pre-trigger T0 reference frozen in it;
  equality passes at 95 % and Q7, a tie with the best qualified T1 member does not fire; no T0 reference → fail closed.
- **Order and references.** T7V-phase rounds with T0 **matching** rounds for any round T0 had not run (≤ 2 per cutoff and
  stage); matching lanes qualified separately; the final T0 reference = the frozen rule over main ∪ matching members;
  both recorded; the selection refuses if the pre-trigger reference it recomputes differs from the sealed one.
- **Tests:** `tests/t7v.test.ts` (18), `rounds.test.ts` (10), `orchestration.test.ts` (16: both trigger branches, restart,
  commit gates, absent references, a mock C19 → C24 run in which neither the selection nor a next door opens while T7V
  work is pending).

## 4. R11 and the stage chain (before any campaign job)

Slice runner (`slice.ts`), sequential verdict (`sequential.ts`, P5-NS's chain imported unchanged), catalog freeze
(`catalog.ts`: members, informed nominees, roles, dedup, ablations, evaluation plan), validation interface
(`validation.ts`: consumes the catalog; refuses without an Assignment 4 FULL authorization; FULL refused before any byte
is read), stage planner (`plan.ts`), orchestrator (`tools/d1dp-campaign/orchestrate.ts`), sealed search records and round
decisions. Engineering check on real GPU rows (`pilot-SL-D24`, D24 pilot use, C23 boundary): every consistency check true
(closes = sessions, boundary + slice = whole-run net, last close = net, Σ lots = net).

## 5. Freeze, acceptance impact and verification

| Item | Result |
|---|---|
| Amendment | campaign `AMENDMENTS.md` AM1; program AM2; `DECISION_REGISTER.md` §A3 |
| Revision-2 freeze | `results/protocol-freeze-r2.json` `c7ae5054…` (18:35:27Z) supersedes `0992427c…`; PROTOCOL_R2.md `fe182493…`; code digest `9fbde500…`; design `results/design-r2/`; revision 1 untouched |
| Acceptance impact | no pinned file changed (diff over every pinned path since Assignment 2: empty); record `9dbf0962…` VERIFIED → **no renewal**; device domain covers every new configuration |
| Targeted CPU/GPU parity (non-official, accepted gb10) | D19 384/384, D24 768/768 identical (trades, pool, record, envelope, per-book d1Risk) |
| Official-path engineering pilot | P2-D19-new, P2-D24-new, P2-D24-informed, SL-D24 pass; the live gate's 37 parity subjects (8 new) identical |
| Tests | campaign + RC 3 204/204; full `npm test` 2,138 / 2,134 pass / **0 fail** / 4 skipped; tsc 0 errors; 35/35 study preflights PASS |
| Authorization | `results/authorization/campaign-launch.json` (schema 1, bound to revision 2, ceiling 200,000,000; never FULL / post-validation / Assignment 4), committed and pushed `fb2cdbd5` |

## 6. The campaign — compute, convergence, escalation

Detail: `campaign/reports/A3/searches.md` (every job: lanes, requested, cap, cap share, fresh, archive hits, wall,
throughput), `rounds.md` (every round decision), `matching.md` (T0 vs challenger effort per cutoff, kind and track);
machine-readable `campaign/results/summary/*.json`. (`campaign/` = `research/d1-downside-protection-campaign/`.)

| Cutoff | Window | Search jobs | Lanes | Requested: broad / refine / informed | Qualification requested | Job wall (h) | Elapsed |
|---|---|---:|---:|---|---:|---:|---|
| C19 | D19 2016–2019 | 32 | 252 | 5,981,096 / 3,863,941 / — | 605,220 | 4.5 | 18:46:49Z → 21:18:42Z |
| C21 | D21 2016–2021 | 31 | 235 | 5,226,800 / 3,843,517 / — | 569,850 | 5.6 | 21:19:01Z → 00:29:05Z |
| C23 | D23 2016–2023 | 31 | 237 | 4,711,689 / 3,756,031 / — | 572,470 | 7.1 | 00:29:19Z → 04:25:47Z |
| C24 | D24 2016–2024 | 51 | 529 | 6,790,244 / 7,706,454 / 11,157,360 | 1,509,120 | 16.7 | 04:26:04Z → 13:16:51Z |
| **Total** | | **145** | **1,253** | 53,037,132 searches | 3,256,660 | 33.9 | 18 h 30 min |

Plus the three slices (21,024 requested) → the ledger (`stages.ts ledger()`: search + qualification + slices)
**56,314,816** of 200,000,000. The searches made 51,568,313 fresh device evaluations and 1,456,016 archive hits. Up to two jobs ran
concurrently (Mode A: the second admitted only with ≥ 12 GiB VRAM and ≥ 16 GiB RAM free).

- **Convergence, not budget.** Every lane stopped by its frozen termination rule, far below its cap: cap share broad
  26.6–35.5 % (median 31.5 %, 93 jobs), refinement 35.1–41.9 % (median 37.3 %), informed 36.4–45.1 % (median 42.9 %).
  No job hit a cap, so nothing is reported as budget-bound.
- **Escalation (the union-based 2 % rule, at most two extra rounds per stratum and stage) fired at every cutoff;**
  rounds fired on: C19 41 then 30 of 46 strata; C21 35 / 18; C23 35 / 21; C24 broad 18 / 9, informed 23 / 5 (two is the
  maximum). Whenever any stratum fired, T0 ran that round on all four of its strata (mirroring, ×3 replicates).
- **Matched T0 effort** (`matching.md`): T0 broad 12 lanes per stratum vs 2.3–5.3 for the challengers (×3 replicates
  × 4 strata = 12 stratum-equivalents), e.g. C19 broad T0 1,432,578 requested (358,145 per stratum) vs T1 912,952
  (101,439 per stratum); refinement and informed likewise ×3. No matching round was needed (T7V never ran).
- Diversity, hypervolume, replicate disagreement, promotion / refinement and termination reasons are in each sealed
  search record (`campaign/results/search/*.json`) and its job bundle; Pareto conventional / risk set sizes per track
  in `selections.md` and `views.md`.

## 7. Qualification, triggers and selections per cutoff

32 qualification records (4,972 member evaluations, P5-NS instrument: selection 2 × 128, confirmation 3 × 128, stress,
causal removal; Q1–Q6 per member, Q7 against the final T0 reference at selection). Q1–Q6 pass rates 95.7–100 % per record
(`qualification.md`).

**T7V triggers** (`t7v/<C>.json`, sealed and committed before each selection; `triggers.md`):

| Cutoff | Pre-trigger T0 reference | Eligible T1V (95 % + Q7) | Best eligible T1V sel. p90 D1 | Best Q1–Q7 T1 sel. p90 D1 | Fires |
|---|---|---:|---:|---:|---|
| C19 | `rc2-65abcada…` r2-GDX-stop (robust 159,950) | 2 | 5,948 | 0 | no |
| C21 | `rc2-49b2204d…` r2-GDX-stop (robust 233,140) | 2 | 4,943 | 3,582 | no |
| C23 | `rc2-6251919d…` r2-VGT-stop (robust 246,486) | 9 | 5,806 | 4,943 | no |
| C24 | `rc1-f7d3f2dd…` r2-VGT-stop, informed (robust 297,271) | 16 | 9,321 | 3,582 | no |

**Primaries** (lowest selection p90 D1 loss among Q1–Q7 members retaining ≥ 95 % of both N/original's and the T0
reference's selection robust net; `selections.md` has members, Q1–Q6 counts, the 90 % / 100 % sensitivity bands,
material-risk labels and Pareto sizes):

| Track | C19 | C21 | C23 | C24 |
|---|---|---|---|---|
| T1 | none | `rc3-1009112e…` | `rc3-4a8a8275…` | `rc3-0f6a3bfa…` |
| T1V | `rc3-b07d8d2f…` | `rc3-4c578941…` | `rc3-834a8981…` | `rc3-277b3b72…` |
| T3 | none | none | `rc3-17d8aa56…` | `rc3-c74c0028…` |
| T4 | none | none | none | `rc3-03dfaced…` |
| T5 | `rc3-00e3fc24…` | `rc3-dcad58d4…` | `rc3-66591395…` | `rc3-076b3771…` |
| T6 | none | none | `rc3-a6b36ba8…` | `rc3-ebbfa215…` |
| T7 | `rc3-325a380f…` | `rc3-1e9f6830…` | `rc3-d10bdd76…` | `rc3-feaab4e8…` |
| T7V | not triggered | not triggered | not triggered | not triggered |
| N/original selection robust / p90 D1 | 60,256 / 5,126 | 156,590 / 12,503 | 214,943 / 12,619 | 243,075 / 12,529 |

"none" = the honest no-qualifying-improvement outcome (no Q1–Q7 member retaining 95 % of both references). At C19 the
T0 reference's selection robust net (159,950) was 2.7 × N/original's (60,256).

## 8. Chronological slices and the sequential verdict

Slices (`slices/C19.json`, `C21.json`, `C23.json`; `slices.md`): one continuous causal run per subject from
2016-01-04 (state, lots, setups, restrictions, allocator carried across the boundary), slice P&L from the boundary
close, slice DD restarted at the boundary; every number labelled a development, retrospective conditional D1 procedure
test (Growth·VGT fixed at N/original, chosen with 2016–2024 in view; the hypothesis motivated by November 2026).

| Slice | Fold primaries' slice net | T0 reference | N/original | Note |
|---|---|---:|---:|---|
| C19 → D21 (2020–2021) | T1V −11,443; T5 +87,796; T7 −22,718 | −12,053 | +171,402 | primaries' slice DD 44,407–60,713 |
| C21 → D23 (2022–2023) | T1 −18,807; T1V −38,756; T5 −35,042; T7 −25,580; T0 primary −36,979 | −21,769 | +92,082 | primaries' slice DD 67,680–84,801 |
| C23 → D24 (2024) | T1, T1V, T3, T5, T7, T0 +15,461 (no D1 lot); T6 +18,561 | +15,461 | +44,110 | N/original's one 2024 D1 lot +28,650 |

The sequential verdict (`sequential.json` `9a4509e2…`, sealed and committed before C24; P5-NS chain: 5 bps switch
charge per open lot closed or adopted, flat folds, GPU-observable drawdown) is tabulated in §0: **no track supported**;
T1V, T5, T7 unsupported, T1 / T3 / T6 chronologically incomplete, T4 / T7V without any fold primary. Every role holder
(actual-profit, robust-profit, balanced, lower-D1-loss) of every track is also unsupported or incomplete (descriptive
rows in `sequential.md`). Consequence (standard §1.8 default, adopted): no C24 selection is a deployment-qualified
candidate without an explicit user decision; the informed-lane selections have no independent chronological test.

## 9. C24 and the frozen catalog

C24 (D24 training, 2016–2024): all unconditional tracks with independent, refinement and informed lanes; T7V not
triggered; T0 reference `rc1-f7d3f2dd…` (informed, r2-VGT-stop; selection robust 297,271, confirmation p90 D1 11,257).
Every track produced a primary, **each one from an informed lane**:

| Track | Primary | Sel. robust | Sel. p90 D1 | Conf. p90 D1 | Centre net (D24) | Centre DD | D1 lots | vs N/original: net / worst D1 liq. loss |
|---|---|---:|---:|---:|---:|---:|---:|---|
| T0 | `rc1-04075c8f…` r2-both-stops | 294,318 | 8,477 | 8,152 | 337,005 | 20,043 | 36 | −51,026 / −387 |
| T1 | `rc3-0f6a3bfa…` VGT/market | 282,661 | 8,398 | 8,473 | 352,925 | 22,271 | 23 | −35,106 / −962 |
| T1V | `rc3-277b3b72…` both/GDXatr-VGTret | 291,922 | 9,321 | 9,321 | 303,731 | 21,610 | 35 | −84,300 / +1,228 |
| T3 | `rc3-c74c0028…` both | 291,288 | 8,324 | 8,423 | 363,443 | 23,777 | 30 | −24,588 / −41 |
| T4 | `rc3-03dfaced…` adaptive/GDX | 287,499 | 9,033 | 8,810 | 327,517 | 18,214 | 30 | −60,514 / −1,398 |
| T5 | `rc3-076b3771…` rebound/GDX | 286,715 | 9,321 | 9,321 | 341,541 | 20,088 | 29 | −46,490 / −1,700 |
| T6 | `rc3-ebbfa215…` cooldown/VGT | 300,289 | 9,076 | 9,030 | 340,716 | 20,666 | 35 | −47,315 / −1,506 |
| T7 | `rc3-feaab4e8…` A1+A3 | 291,357 | 8,738 | 8,617 | 352,402 | 19,325 | 35 | −35,629 / 0 |
| N/original | `rc1-f1a8b57c…` | 243,075 | 12,529 | 12,569 | 388,031 | 19,460 | 25 | — |

(Centre figures are whole-window CPU replays and equal the GPU centre exactly.) Against their own T0-equivalents (every
new mechanism OFF), the T1V and T6 primaries produce identical outcomes over 2016–2024, T4's differs by entry timing
only (+1,338 net, worst D1 loss unchanged), and T1 / T3 / T5 / T7 show improved exits or timing shifts (net −17,660 …
+21,389; worst D1 liquidation loss −3,576 … −312) — `diagnostics.md` §3b.

**Frozen catalog** — `research/d1-downside-protection-campaign/FROZEN_CATALOG.json` sha256
`a0f39c7645fa746fafa5ffbb82a577295f6345eda2f8417e8a562e85cc845b4b`, frozen 2026-12-02 13:17:08Z, committed and pushed
(`348171e0`): 418 members (C24 primary, the four role holders and both Pareto sets of every track; 30 informed nominees;
every fold primary and fold T0 reference; N/original, New L0 literal with its own Growth, the C24 T0 reference
pre-trigger = final), identities deduplicated with every role kept; per member the executable configuration, exact
effective parameters, provenance (cutoff, track, stratum, stage, lane, pick, replicate), the engine / acceptance
(`9dbf0962…`, binary `1d517e6e…`) / data pins, the sealed selection and qualification references; 840 report-only
ablations (per book each new mechanism OFF; all new OFF = the T0-equivalent; `FINAL_EVALUATION_PLAN.md` §4: never
ranked, selected or promoted); the Assignment 4 evaluation plan (FULL door, validation 2025-01-02 → 2026-10-30, once;
V1–V3 descriptive; the post-validation and lot-45 episode report-only per the frozen plan and schema). The catalog
contains members that look worse; there is no winner-only catalog. `src/d1dp-campaign/validation.ts` consumes it and
refuses without the Assignment 4 FULL authorization (none exists).

## 10. Diagnostics (report-only)

Run after the catalog was sealed (non-official CPU, purpose `diagnostic`, D24 door, contained unit; 1,259 replays in
104 s; tail stress 24 s): `campaign/results/diagnostics/catalog-d24.json` `dc976401…`, `tail-stress.json`
`6344b8d4…`, tables in `campaign/reports/A3/diagnostics.md` (`tools/d1dp-campaign/diagnostics-report.py`). No
threshold or gate is applied.

- **Participation.** C24 primaries fund 23–36 D1 lots over 2016–2024 (N/original 25; ratio 92–144 %), D1
  principal-days 84–113 % of N/original's; Growth lots 6–9 (N/original 7). Catalog-wide D1 lots relative to N/original:
  20 % minimum, 56 % 10th percentile, 100 % median, 288 % maximum; 10 members never fund a D1·VGT lot; 126 of 418 enter
  no D1 lot in 2024 (N/original enters one). The lowest-participation members (5–8 D1 lots, mostly "balanced" T0 / T1
  / T4 picks and Pareto members) are listed explicitly; their lower D1 losses are at least partly avoidance.
- **Three D1 loss notions** (MAE floored, marked and liquidation principal loss, realized) per book and per subject:
  for every named subject the worst marked loss equals the worst floored MAE and the liquidation basis adds 0–48; worst realized losses
  are reported separately (e.g. T1V primary −9,321, N/original −6,455).
- **Matched comparisons** (by book and entry instant). Versus N/original across 418 members: 3,676 matched D1 entries,
  78 with a smaller loss and 1 larger; 6,774 skipped and 6,687 added entries; worst-loss attribution: unchanged 120,
  timing shift 117, **skipped with the slot idle (reduced exposure / restriction-blocked / un-armed) 113**, improved
  exit 41, displacement by the other D1 book 27. Versus each member's T0-equivalent: 7,613 matched (185 smaller, 2
  larger); unchanged 252, improved exit 49, timing / displacement / mixed 28, idle-slot skip 5.
- **Restrictions** (T4 / T5 primaries): T4 13 armings (9 by unfunded virtual trades; arming-trade net −86,877, worst
  −7,672), 28 refused entries, releases deeper 3 / rebound 10; T5 6 armings (5 virtual; −40,925), 26 refusals,
  rebound releases 6.
- **§5.9 tail stress** (daily-bar approximation; in-sample, and proxies XLK / GDXJ read only through 2024-12-31): the
  worst unprotected D1 hold-window loss across all members is −39,444 (D1·GDX, entry 2020-02-24); the worst windows
  fall in 2020-01…03 for every member and book. With their protective stops (6.3–8.2 %), the C24 primaries' D1·GDX
  in-sample worst is −11,974 … −12,765 (T6's 16.1 % stop −22,035; N/original's 15.9 % stop −23,515), gaps through
  the stop 3.6–6.0 % (N/original 6.9 %); their D1·VGT protected worst is −14,172 … −16,225 (N/original −15,917). T7's
  primary and New L0 have no D1·GDX protective stop (unprotected worst −34,154 / −30,988).

## 11. Resources, storage, integrity, Git, limitations and Assignment 4 readiness

| Item | Result |
|---|---|
| Orchestrator | `d1dp-a3-orch` 18:46:49Z → 13:17:14Z; events: 180 launch / job-done / compress / bundle, 52 record steps, 40 commits, 9 pushes (each remote = local); no failure, retry, resume, wait or stop |
| Storage | free 242.3 GiB at the start, 208.3 GiB minimum at an admission, 211.4 GiB at the end (floor 40 GiB never approached); 180 of 180 campaign admissions granted (the one refusal on record is Assignment 2's intentional guard test) |
| Compression | 180 campaign archives 248.0 GiB → 20.4 GiB zstd (ratio 0.082), every one with complete / WAL-empty / not-open / quick-check / streamed-decompression-equal / restoration (sha256, integrity, rows) checks true before the original was removed (`results/storage/ARCHIVE_MANIFEST.jsonl`); 37 GiB in `campaign/cache` |
| Bundles | 251 entries in `results/bundles/BUNDLES.jsonl`: all 180 campaign jobs, all 52 record-only stages (rounds, refinement plans, triggers, selections, sequential, catalog) and 19 pilot bundles |
| Seals | `main.ts verify` 243 / 243 ok; every stage record 0444; the planner (`main.ts next --all`) reports all four cutoffs done, nothing pending |
| Code | no change under `src/` or `config/` since the launch commit `fb2cdbd5` (code digest `9fbde500…` = the revision-2 freeze); post-launch additions only in `tools/` (`diagnostics-report.py`) and reports |
| Tests (end) | campaign + RC 3 204 / 204 pass, 0 fail, 0 skip; pre-launch full `npm test` 2,138 / 2,134 pass / 0 fail / 4 skip (§5) |
| Preflight / acceptance (end) | study preflight PASS (standard 5.0.0); `verify-acceptance.sh` VERIFIED (pinned files unchanged, gb10 `1d517e6e…`) |
| Data | doors D19 / D21 / D23 / D24 only (273 logged opens incl. Assignment 2's pilots); no FULL, no validation, no post-2026-10-30 data; proxies (XLK, GDXJ) through 2024-12-31 only |
| Git | branch `research/d1-downside-protection`, pushed after every selection / slice / verdict / catalog; never merged into `main`; no force-push or history rewrite; unrelated `research/msft-d1-growth/`, `research/qqq-multi-hour-feasibility/` never staged |

**Limitations.** (1) Every slice is previously examined development history, and Growth·VGT is fixed at a phenotype
chosen with 2016–2024 in view: these are retrospective conditional D1 procedure tests, not pristine whole-portfolio
evidence. (2) The C24 primaries come from informed lanes (no independent chronological test). (3) The tail stress is a
daily-bar approximation and does not model the RC 3 restrictions; proxies cover the same period. (4) The drawdown in the
sequential chain is the GPU-observable lower bound (P5-NS AD4). (5) The T7V trigger, as frozen, never fired; its
dependence on the lowest-D1 qualified T1 member is a rule property to decide on deliberately before reuse. (6) Per-book
standalone (enabled-mask) runs are report-only work of the final evaluation, not of this assignment.

**Assignment 4 readiness.** Ready, pending the user's separate authorization: the catalog, its 840 ablations and the
evaluation plan are frozen and committed; `validation.ts` refuses until `results/doors/FULL-authorization.json` (Assignment
4 only, never created here) exists; the FULL door has never been opened. Remaining for Assignment 4: the single formal
validation run of every catalog member (2025-01-02 → 2026-10-30), its sealing, the pinned post-validation endpoint
and continuous full runs with per-period attribution, the standalone per-book runs and ablations, and the lot-45
episode strictly report-only per `FINAL_EVALUATION_PLAN.md` and `schemas/lot45-episode.schema.json`. Nothing of
Assignment 4 was started.

## 12. Consolidated handoff ZIP

| Item | Value |
|---|---|
| Command | `tools/d1-downside-protection/build-handoff.sh 03 7667cddf91998315fa3d552b5efd62977cd3aae1` (HEAD = `git ls-remote` verified before packaging) |
| File | `~/Downloads/d1-downside-protection-assignment-03-handoff-2026-12-02.zip` |
| Bytes | 52,020,073 |
| sha256 | `5843a743d58f48c839895cd03312a54147c38a0fed79aae34eeb8733dafd7ac5` |
| Source commit | `7667cddf` — contains the final campaign state, every sealed record, the diagnostics, this report (byte-identical to `REPORT.md` in the ZIP; sections 0–11) and the COMPLETE checkpoints. This section and the checkpoints' ZIP line are added by the next commit, which records the ZIP and changes nothing else. |
| Verification | `zip -T` and `unzip -t`: no errors; after extraction 1,830 / 1,830 files match `SHA256SUMS.txt` (re-verified independently in a fresh directory); no database, archive, market-data or binary file; secret-pattern and personal-data scans clean |
| Included | the report, decision register, program and campaign amendments, both protocols (revision 1 superseded, revision 2), freeze / adoption records, readiness / execution plan / engineering / run commands / preflight, GPU Phase 10 acceptance record and report, `FROZEN_CATALOG.json`, the program and campaign study directories (every committed file under 2 MB, or under 40 MB for decision records, summaries, reports and diagnostics), all 251 per-job / per-stage bundles (each ≤ 3 MB), the orchestrator and test logs (tails), the branch's code patch against `main` and the new modules' source, `OMITTED_ARTIFACTS.md`, `IDENTITY.txt`, `SHA256SUMS.txt` |
| Excluded (listed in `OMITTED_ARTIFACTS.md` with bytes, sha256 and retrieval) | the 145 sealed search records (per-lane summaries are in `results/summary/searches.json`), larger committed files, the compressed job archives (`campaign/cache`, 37 GiB on Apollo; manifest `results/storage/ARCHIVE_MANIFEST.jsonl` with original / compressed hashes and restore commands), the GPU binary, market data; no later-window output exists to include |
