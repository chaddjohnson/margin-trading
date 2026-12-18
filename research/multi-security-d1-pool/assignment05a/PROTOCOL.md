# MSD1-A05A — Causal per-cutoff joint search of the frozen 60 (PROTOCOL 1.0.0, frozen at preparation)

**Status.** Frozen for preparation under the owner authorization of 2026-12-18
(`brief/CONTINUATION_2026-12-18_PREPARATION_AUTHORIZATION.md`, sha256 `36816b0f…`; the earlier draft `brief/BRIEF.md`
`c5134c79…` where not superseded). **No stage of this protocol is authorized to run.** The pilot (§11) needs the
owner's explicit approval of both limits; the campaign (§§4–10) needs another separate explicit approval after pilot
review. Until then the allowance is **0 requested evaluations and 0 GPU-job seconds**. Changes after this freeze are
`AMENDMENTS.md` entries (standard §0.2 [A]); operational changes are `O*` amendments (§6).

## 0. Standard adoption

- Optimization standard **6.0.0**, `docs/research/OPTIMIZATION_STANDARD.md`, sha256
  `ff6b90227e1b4d9e386344d19b928c9b510e22f70b09762228a5ed6f98d68e55` (registry `optimization-standard.versions.json`,
  current 6.0.0), read in full 2026-12-18. Campaign operations policy **2.2.0** (`docs/research/CAMPAIGN_OPERATIONS.md`);
  storage policy §10. Adopted by owner decision C1 (scientific invariance verified:
  `preparation/evidence/integration/verify-integration.post-*.json.gz`, 13/13 PASS). Prior MSD1 studies keep their pins
  (SD05 5.0.0 / 2.1.1; SD04 5.0.0).
- Scope `continuation` (a material continuation of MSD1: new search, budget, cutoffs). Adoption manifest:
  `STANDARD_ADOPTION.json`; preflight `npm run research-preflight -- --study research/multi-security-d1-pool/assignment05a`.
- Deviations: `STANDARD_ADOPTION.json` (DP1–DP3 departures citing the owner's briefs; AD1–AD9 adaptations).

## 1. Question, objective, outcomes

- **Question.** For each of the 60 frozen compositions, does an independent causal joint search per cutoff (C19, C21,
  C23, C24) find a shared-capital D1 pool whose fixed-composition chain C19 → C21 → C23 has strict three-cap support,
  and how do the seeded, genuinely unseeded and protected plain-D1 arms compare under matched budgets?
- **Primary selection rule** (robust profit; SD03/SD04 unchanged, standard §2.5): §8.3. **Roles** (§2.3, reported):
  actual-profit (nominal), robust-profit (= primary), balanced, lower-drawdown; Pareto set (§2.4); capital productivity
  (net per occupied session). Only the composition primary of each cutoff feeds chronology (unchanged from SD04).
- **Outcomes.** Per composition: strict / legacy / unsupported / incomplete / blocked chain labels, legacy and flat-start
  bases, continuous banked DD (§9.3), per-arm results; per cutoff: qualified sets, roles, coverage. "No qualifying
  candidate" and "no chronological support" are valid outcomes.
- **Chronological consequence** (§1.8 [S], default adopted): a composition without strict three-cap support has "no
  chronological support: not a deployment-qualified candidate without an explicit owner decision". Governance only.

## 2. Prior knowledge and provenance (disclosed)

- Membership is **retrospective and conditional**: the 60 were frozen by SD05 (`security-discovery05/results/SD05_FREEZE.json`,
  file `cba0f002…`, content `ea06a208…`) with SD04's full-period (C24) development results and the discovery history in
  view (SD05 AD2). Membership is fixed for every cutoff; **training inputs are cutoff-eligible only** (§4.3).
- The 2016–2024 development history has been examined by SD01–SD05 and A01–A04D; chronology over this universe is
  conditional evidence, never an untouched test. The validation window stays closed (DP3).
- Known prior outcomes (never inputs to an earlier search): SD04's selections and chains, SD05's continuous exposure,
  the 22 C24 centres with nominal net above N (`preparation/risk/RISK_RECONSTRUCTION.md` §5).

## 3. Data, doors and windows

- Research date range **R1** (`config/research/date-ranges.json`); development 2016-01-04 → 2024-12-31 only.
- **Doors:** SD03's pinned per-symbol byte prefixes (`security-discovery03/data/DOOR_PINS.json` sha256 `b3d62ac4…`):
  D19 → 2019-12-31, D21 → 2021-12-31, D23 → 2023-12-29, D24 → 2024-12-31 (capUtc the next day 05:00Z). A job's door
  holds exactly its composition's symbols in canonical order (AD8). Size, sha256, last row, splits
  (`config/market-events/splits.json` `e5bde427…`) and session count are verified before parsing; a wrong or truncated
  input is refused before use. **No FULL door, nothing from 2025, no refreshed or appended data, no validation read** —
  in the pilot, tests and cache construction too.
- **Cutoffs and slices.** Training through C19/C21/C23/C24 on D19/D21/D23/D24. Forward slices: 2020–21 (on D21),
  2022–23 (on D23), 2024 (on D24). **No C24 forward slice.**
- **Prefix invariance** (gate G2, §12): a run on a shorter door equals the longer run through its cutoff, decision for
  decision (synthetic fixtures now; real doors in the pilot's P0).

## 4. Arms, seeds and causal order

### 4.1 Arms (every composition × cutoff; matched budgets)

| Arm | Domain | Seeds |
|---|---|---|
| seeded | full joint per-book domain (§5) | ≤ 64 initial points: SD03 banks at this cutoff and SD04's selection at this cutoff for this composition, when present |
| unseeded | full joint per-book domain | none (genuinely from scratch) |
| plain | protected plain D1 per book: family A, no gate, hold cap OFF, emergency OFF; activation, ordinal D1 genes and controls searchable | none |

- The plain arm is the baseline: it is never displaced by another arm and never a risk exemption.
- **Seed versus parameter** (resolves survey flag 8): a seed is an initial point of the seeded arm's population. It is
  evaluated, selected and qualified exactly like a searched point, under the same budget and gates. No SD03/SD04 centre
  is adopted as an A05A parameter without passing through the seeded arm's search, selection and confirmation.

### 4.2 RNG streams

`deriveSeed` (`src/optimizer/rng.ts`, sfc32) with namespace `msd1-a05a` (resolves flag 7; SD04's label mismatch is not
inherited): search `[msd1-a05a, <C>, <SD05-id>, <arm>, search]`; selection families `[…, <arm>, select, 1|2]`;
confirmation families `[msd1-a05a, <C>, <SD05-id>, confirm, 1|2|3]`; stresses are deterministic. The exact table is
`preparation/plan/job-matrix.json` (`seed.hex`, four little-endian words). Selection and confirmation seeds are
disjoint by label; confirmation seeds are never used for ranking.

### 4.3 Causal order (sealing)

1. C19: 180 search jobs → 60 confirmation jobs → **seal C19 selections** (records + `seals.jsonl`) and commit.
2. C21: may read only D21, its own seeds and sealed C19 selections; its confirmation jobs also evaluate the C19 fold's
   forward-slice rows and §5.9 neighbourhoods on D21. Seal; commit. Then C23, then C24 the same way.
3. A door guard refuses a later cutoff's data before the earlier cutoff's selection record exists unchanged.
4. Later-cutoff seeds, ranks, parameters, features and outcomes never inform an earlier search (they do not exist yet).
5. Pilot data and outputs (§11) live in `results/pilot/` and never enter training, selection, seeding or performance
   decisions.

## 5. Engine, space and conventions

- Official GPU evaluator only (standard §9; `openOfficialGpuSession` → `GpuPool` → `EvalLab`; record
  `config/gpu-backend/acceptance.json` sha256 `76ff80fd…`, Phase 14, poolCapability: 1–5 books, emergency off/fixed/search,
  holdCap off/fixed/search). No CPU fallback. CPU only under `diagnostic` / `cpu-reference` purposes (§9.4 of SD04
  practice: CPU detail identity).
- Economics: one shared funded slot, $100,000 fixed, non-compounding, 11% simple annual margin interest, 5 bps per side;
  canonical tie order = book order (DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB); shadow decisions unchanged.
- **Per-book genome** (`src/d1-pools/genome.ts`): family A–D, gate, activation; ordinal X, Y, stop, hold, L, buffer, P, W;
  controls d, hx, g, k, r, c; emergency on/off with the fixed policy AND 975/1/100; unconditional hold cap on/off + days
  (the pool domain's 10 levels, SD03 `CAP_DAYS` 5…180; resolves flag 3: the pool encoding is used, SD03's single
  11-level gene maps onto it one to one). **Cooldown OFF.** No allocator search, Growth, A04E, new feature or security.
- Canonical identity drops inactive genes; duplicates (identity) are evaluated once per job; behavioural duplicates
  (identical funded-lot ledgers) are grouped in coverage reports.
- Capability coverage (§9.4): the reachable domain is checked against the acceptance record's `poolCapability` at every
  job open; an unsupported combination refuses the job.

## 6. Resource contract and storage (standard §6.5, §6.6)

- Slice `msd1.slice`: MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0; one GPU job at a time; ≤ 8 D1 host workers;
  `GpuPool` batch 8192 / linger 30 ms / 8 workers unless the pilot's stable-throughput rule (§11) selects otherwise
  (an `O*` amendment); child-process gc cadence as SD04. CPU chains sized separately (SD04: failed at 12,288 MiB old
  space, succeeded at 24,576 MiB; streaming, bounded buffers, checkpoints).
- Host contract: `preparation/host/THRESHOLDS-v2.json` (sha256 `bd04a374…`; tightening-only successor of v1), enforced
  by the campaign tool's host guard (persisted holds; `tools/campaign/README.md`). Admission needs MemAvailable ≥ stage
  MemoryHigh + 8 GiB; runtime floor 8 GiB; holds latch and clear only by an explicit `resume --note` after ≥ 120 s of
  stable recovery with ≥ 12 GiB available.
- Storage lifecycle: the campaign manifest's `storage` block — roots `research/multi-security-d1-pool/assignment05a/results/`
  (rule: lossless zstd of completed per-job archives after their seals verify; keep every sealed record) and
  `research/multi-security-d1-pool/assignment05a/cache/` (rule: duplicate datasets whose retained copy is the SD03
  door file are removable after verification; keep checkpoints until the gate); validation/holdout material: none
  exists. Estimate (pinned at launch from the pilot's measured per-job bytes): planning bound 30 GiB peak, checked against
  the 100 GiB reserve after other campaigns' peaks.

## 7. Search, budget and stopping

### 7.1 One search job = (composition, cutoff, arm): 720 jobs

| Stage | Calls × evaluations | Requested |
|---|---|---:|
| screen: scrambled Sobol over the joint domain (seeded arm: ≤ 64 seeds replace points) | 3 × 4,096 | 12,288 |
| promotion → rung 1: 64 centres × 16 (≥ ¼ of slots by centre-profit rank within the caps, §2.4 guard) | 1 × 1,024 | 1,024 |
| NSGA-II: 8 islands × population 128 × 30 generations (SD03 lane objectives and constraint handling) | 30 × 1,024 | 30,720 |
| rung 2: 16 × 64 | 1 × 1,024 | 1,024 |
| rung 3: 8 × 128 | 1 × 1,024 | 1,024 |
| refinement: one pass around the top 4 (≤ 980 moves each) | 8 × 490 | 3,920 |
| **core search E** | | **50,000** |
| selection families: 10 shortlisted centres × 2 × 128 (§8.1) | 1 × 2,560 | 2,560 |
| job gate (28 parity subjects + 1 smoke) | | 29 |

- The shortlist of 10 reserves ≥ 3 slots by centre-profit rank (promotion guard), the rest by provisional R, distinct
  ledgers preferred.
- **Selection neighbourhoods are not inside E** (proof: `preparation/plan/plan.json` `selectionProof`; SD03 added its
  650 per member to lane budgets; SD04's P2 394 reused P1-paid selection draws; the A05A basis priced neither). They
  are a separate line; the core search is not reduced.
- Coverage disclosure (flag 9): E = 50,000 ≈ 2.5% of one SD03 symbol-cutoff job and ≈ 2.8 SD03 broad lanes, for a
  genome of up to five books. Stopping: budget exhausted (never "converged"); resource guard; owner stop. No extension
  rounds (no triggers) in A05A.

### 7.2 One confirmation job = (composition, cutoff): 240 jobs

10 centres × 394 (detail centre, centre, 8 stresses, 3 × 128 confirmation draws) + the previous fold's forward-slice rows
(composition primary + three arm primaries, legacy + flat start: 8) + its §5.9 next-slice neighbourhood (256) + §2.6
causal removal reruns of the composition primary (each book disabled + top episode blacked out: size + 1) + gate 29.
(Resolves flag 2: confirmation across arms needs its own job; its gate is priced.)

### 7.3 Budget (both units binding; one cumulative ledger across manifests and resumptions)

| Line | Requested |
|---|---:|
| core search 720 × 50,000 | 36,000,000 |
| selection families 720 × 2,560 | 1,843,200 |
| confirmation 240 × 3,940 | 945,600 |
| gates: search 720 × 29 + confirmation 240 × 29 | 27,840 |
| forward-slice rows 180 × 8 | 1,440 |
| §5.9 next-slice neighbourhoods 180 × 256 | 46,080 |
| §2.6 causal removal reruns Σ(size + 1) over 240 | 996 |
| **subtotal** | **38,865,156** |
| + 1% forecast contingency (never retry authority) | 388,652 |
| **planned total** | **39,253,808** |

Ceilings (binding, cumulative, pilot and preparation included): **50,000,000 requested; 144,000 GPU-job seconds**.
Distinct proposals ≤ 720 × 50,000 (canonical identities; duplicates are cache hits). Requested = fresh + hits;
retries, interrupted attempts and gate charges are charged as recorded (a superseded attempt: its planned bound + 29,
SD04 pairing), never capped at the reservation.

GPU-job time (MODEL, `plan.json` `gpuModel`): central 15.35 h, conservative 39.0 h (per call: floor + 5-book small-call
rate; fresh-process overhead). **Pre-registered sizing stop:** before the campaign, the pilot's measured rates by size
and door project the 960 jobs; if the projection × 1.10 plus all spend to date exceeds 144,000 s, or requested exceeds
50,000,000, the study stops at the sizing gate and requests an owner decision (no silent reduction, standard §4.6).

## 8. Neighbourhood, selection, qualification

### 8.1 Instrument (SD03/A03/SD04 AD4 unchanged)

Latin hypercube u ∈ [−1, 1], a fixed 14-column block per book (common random numbers across centres), radii and clipping
as SD03; categorical genes, emergency and hold cap fixed at the centre's; inactive genes untouched; rounding to the
grid; duplicates of the centre/earlier draws dropped and counted. Selection families 2 × 128 (labels `select`);
confirmation 3 × 128 (labels `confirm`). Failed draws count at −C0 in R.

### 8.2 Job-level ranking (selection families only)

R = ½ P50 + ½ P10 of the pooled unique selection draws.

### 8.3 Composition-and-cutoff selection (the robust order; SD03 `select.ts`, SD04 `strata.ts`)

Over the 30 selection-ranked centres of the three arms: band = R ≥ R* − 2%·|R*|; inside the band, selection P10
descending; outside, R descending; ties: selection P90 marked DD, centre banked DD (liq.), centre marked DD, centre
principal loss (liq.), active inputs, id, key. The top 10 in this order are confirmed; the plain arm's best centre is
always among them (it replaces the 10th if absent). **The primary** = the first centre in the robust order that passes
Q1–Q6. Confirmation qualifies only, never ranks (resolves flag 1: A04C's "highest confirmation p10" is not used).
Abstention: no qualified centre → recorded, the chain becomes incomplete.

### 8.4 Q1–Q6 (unchanged)

Q1 centre net > 0; Q2 centre passes `re-40-25-25@1.0.0` (marked DD ≤ $40,000; principal loss and banked DD on the
liquidation basis ≤ $25,000 each); Q3 unrounded confirmation P90 of each gated metric ≤ its limit; Q4 unrounded
confirmation P10 net > 0; Q5 the 10 bps stress net > 0 and its envelope passes; Q6 every member book has ≥ 1 funded lot.
Eight stresses: cost 0/2/10/20 bps, interest 14%, stop slippage +10/+25 bps, next-open stops. Detail centre = centre
= search row (identity gate). The $35,000 flags are report-only.

### 8.5 Per-arm reporting

Each arm's best qualified centre (the arm primary) is reported and chained (report-only method comparison; standard
§3.4: no superiority claim from a single historical pair).

## 9. Chronology

### 9.1 Chains (per composition; legacy and flat start; never requalified retroactively)

C19 → C21 → C23 primaries over 2020–21, 2022–23 and 2024, chained with A04C `chainOfRows` (5 bps of $100,000 per open
lot closed or adopted at a configuration switch). **Strict three-cap support:** complete, chained net > 0, chained
marked DD ≤ $40,000, and every slice's liquidation-basis principal loss and reset banked DD ≤ $25,000. Legacy support:
complete, net > 0, marked DD ≤ $40,000. Incomplete (an abstained fold), blocked (identity/semantics failure),
unsupported — all kept distinct.

### 9.2 Slice rows

Evaluated on the door holding the slice in the next cutoff's confirmation job; CPU detail identity (diagnostic) for
every slice row: legacy run, flat-start run and the retained path with **gap, timestamps and boundary lot state**.

### 9.3 Continuous risk (G4: mandatory, supplementary, never a gate)

Continuous liquidation-basis banked DD through every boundary and the full chain, for legacy and flat-start chains,
under the sealed A04D rule and — pending owner decision D-R1 — the gap-consistent definition
(`preparation/risk/RISK_RECONSTRUCTION.md` §4). Never inferred from slice maxima. $35,000 flags report-only.

### 9.4 Concentration diagnostics (report-only)

Per composition primary and fold: net and funded lots by symbol (book); net by calendar year and slice; the largest lot
and largest pool-level episode's share of net, with the §2.6 causal reruns (each book disabled; top episode blacked
out); occupancy and net per held session (`msd1-occupancy@1.0.0`, `msd1-exits@1.0.0`); like-for-like N/original and
N/emergency benchmarks from their existing sealed development records (any new N run is a CPU reference replay,
separately authorized). §5.9 exposure disclosure for every fold primary. The 22 C24 nominal exceedances and SD05's
alternatives are reported as context only: never promoted, never seeds before C24.

## 10. Rounds, records, guards, exit codes

- Records: `results/<C>/jobs/<job>/…` (job.json, events, receipts, telemetry, complete.json), per-cutoff sealed
  selection records, `results/ledger.jsonl` (start/end pairing), `results/gpu-attestations/`, `seals.jsonl`.
- Resume: a job without a sealed record is pending; an existing job resumes only with identical identity; RNG and search
  state checkpointed per generation; `MT_CHECKPOINT_EXPECT_DONE`, contiguous ids and two-way result/reservation
  membership are reconciled before any advance.
- **Runner exit codes** (resolves flags 5 and 6): 0 complete; 3 safe stop (hold, budget reprojection, owner stop;
  resumable); 2 helper/usage error (fatal); 4 accounting/reconciliation mismatch (fatal); 5 integrity, authorization or
  policy refusal (fatal; officialRunner's own exit 3 before import is mapped to 5). No exit code means "pending".
  Only classified neutral failures retry (≤ 3, 60/120/300 s); holds, safety, scientific, parity, integrity,
  authorization and budget failures never retry automatically.

## 11. Pilot (proposed; inert; not authorized)

Specification: `preparation/pilot/PILOT_SPEC.json` (generated from `preparation/plan/plan.json` `pilot`). Representative
component fixed by rule before any outcome: the first size-5 composition in registry order, C24, unseeded arm. Components
P0 smoke/attestation per door; P1 sizing (one truncated job per size 1–5 at D19 and D24); P2 worker/batch sweep; P3
determinism repeat; P4 recovery (graceful stop, unit kill, worker kill: identical resumption against P3); P5
confirmation-job sizing; PA paired A/B (two pairs, A→B then B→A, the same full job). Stable-throughput rule: the
fastest setting whose three consecutive batch rates lie within ±5% of their median and whose memory and pressure stay
inside THRESHOLDS-v2; ties → fewer workers. Pilot outputs never enter training, selection, seeding or ranking.

## 12. Engineering gates (before the campaign; all sealed)

G1 canonical parity per job (28 subjects + smoke; zero tolerance); G2 causal data access (prefix invariance); G3
accounting reconciliation (Σ lots = net; principal ≤ budget); G4 single-book identity (a pool with other books disabled
equals that book's standalone run); G5 superset-door identity (own door = SD04 superset row, one composition per size);
G6 sealed-form regression; G7 runner fault acceptance (`preparation/runner/`); G8 rerun/resume equivalence.
Real-data gates wait for the pilot approval and count against its allowance.

## 13. Reporting

Written analysis, Markdown tables, JSON/CSV only (standard §7.7). Evidence categories named; budgets in both units with
requested, distinct, executed, cache-hit, measured, outstanding and reserved quantities separate; coverage per structural
class; failures and abstentions kept.
