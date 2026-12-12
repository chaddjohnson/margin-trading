# MSD1-SD04 — Exhaustive progressive shared-capital screening (PROTOCOL 1.0.0)

Study `research/multi-security-d1-pool` (continuation), assignment **SD04** under Gate D2 authorization. Brief:
`security-discovery04/brief/BRIEF.md` (the owner's upload `709fd971-D1_Multi_Security_Study_Prompt_SD04.md`; **114 lines,
30,846 bytes, sha256 `9ada27a6df63c7e212861b06c324a343dd6a6edeb6dd01348edb45dc7396ef12`**, read in full to its final stop
rule). Optimization standard **5.0.0** (`docs/research/OPTIMIZATION_STANDARD.md`, sha256
`68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`), scope `continuation`; adoption `STANDARD_ADOPTION.json`. Amendments: `AMENDMENTS.md`. Code: `src/multi-security-d1-pool-sd04/`
(the freeze records its digest; a later change needs a sealed code amendment). This file is frozen by
`results/protocol-freeze.json` before any official evaluation; every official job refuses a different protocol hash.

**What SD04 is.** A screening of FIXED, already-qualified standalone phenotypes (SD03's sealed banks) trading against ONE
shared capital pool — not joint phenotype optimization. Nothing in SD04 creates a phenotype: the neighbourhood draws of
P1/P2 qualify centres, they never become winners or seeds. Nothing is deployment-qualified; SD04 stops at owner review
(Gate D3). Authorized: SD04 and the read-only E1/E2 reporting audit (`REPORTING_ERRATA.md`, done before the freeze). Not
authorized: SD05, A05, A06, validation, deployment, new features, universe discovery.

## 1. Lineage and fixed inputs

| Input | Source | Use in SD04 |
|---|---|---|
| Universe | SD03 (brief G1): DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB, in this (SD03) order | the only symbols; a request with any other name (COPX, VGT, IYT, DIS, …), a duplicate, 0 or more than 5 names is refused before any data access (`enumerate.ts admit`) |
| Banks | SD03 sealed `results/selection/<C>.json` (picks) joined to `results/selection/<C>/<S>.json` (subjects) | every distinct qualified pick of every bank (brief G2): roles merged per id, no pruning; mode 0444 and the sha256 recorded in SD03's `seals.jsonl` verified before parsing (`banks.ts`) |
| Pool candidates | A02/A03 `mapToPoolBook`, `canonicalCandidate`, `topologyOf` | §3 |
| Instrument | A03 `perturbBook`, `latinOffsets`, `BLOCK` = 14 | §6 |
| Qualification | SD03 Q1–Q6 (A03 `poolVerdict`, arm D, re-40-25-25@1.0.0) | §8 |
| Robust order | SD03 `robustOrder` semantics (2 % band, selection P10, ties) | §7.3, re-implemented in `strata.ts` and tested |
| Doors | SD03 pinned training doors D19, D21, D23, D24 (verified byte prefixes, `security-discovery03/data/DOOR_PINS.json`) | §2 |
| Chronology | A04C `outer`, `chainOfRows`; A04D continuous banked DD | §9 |

Bank sizes (members / plain-D1 members) per cutoff, from the sealed banks (recomputed; equal to SD03 NEXT §3):

| Cutoff | DE | GDX | IBB | XME | XLB | EWA | SLV | XLV | KBE | XBI | ITB | Census |
|---|---|---|---|---|---|---|---|---|---|---|---|---:|
| C19 | 5/1 | 5/1 | 5/2 | 5/2 | 5/1 | 5/1 | 5/1 | 5/1 | 4/1 | 5/2 | 4/1 | 1,388,649 |
| C21 | 5/2 | 4/1 | 5/1 | 4/1 | 5/2 | 5/1 | 3/1 | 4/1 | 5/1 | 5/1 | 4/1 | 936,209 |
| C23 | 4/2 | 5/2 | 5/1 | 4/1 | 5/1 | 5/2 | 5/1 | 5/1 | 5/1 | 4/1 | 4/1 | 1,148,099 |
| C24 | 4/1 | 5/1 | 5/1 | 4/1 | 5/1 | 5/1 | 5/1 | 5/2 | 4/1 | 4/1 | 5/1 | 1,148,099 |

Total census 4,621,056 (C24 by size 51 / 1,181 / 16,391 / 151,491 / 978,985). Every symbol has at least one plain-D1
member at every cutoff, so the plain stratum has no shortfall (recorded per subset anyway).

## 2. Data, doors and causality (brief §4)

- **Window.** Strategy evaluation only on 2016-01-04 … 2024-12-31 (R1 development). No row after 2024-12-31 is read,
  parsed, hashed by a price routine, exported or shown. No validation stage; 2025-01-01 → today stays closed.
- **Doors** (SD03's, unchanged): C19 → D19 (through 2019-12-31), C21 → D21 (2021-12-31), C23 → D23 (2023-12-29),
  C24 → D24 (2024-12-31). Causal slices: C19's selection on 2020-01-02 … 2021-12-31 (on D21), C21's on 2022-01-03 …
  2023-12-29 (on D23), C23's on 2024-01-02 … 2024-12-31 (on D24). C24 has no slice.
- **Superset doors.** Every official job runs on one **5-symbol superset door** `SD04-<D>-<s1>_…_<s5>` built by
  `poolDoorOf` from SD03's per-symbol prefix files of that door (the same pinned bytes; `doors.ts` refuses to cut a new
  prefix file into SD03's cache and refuses any door not in {D19, D21, D23, D24}). The engine and the GPU encoder evaluate
  only a candidate's own books; the calendars of the eleven symbols are identical on every door (checked by `poolDoorOf`).
  **Superset identity gate (§4.3):** every 1-book census row must equal SD03's sealed centre of the same member (net and
  marked DD) — in the pilot and, for all 11 symbols × every bank member, before each plan-B; a difference stops the study.
- **Datasets.** One write-once dataset cache per training door (`cache/datasets/<D>`, git-ignored, content-addressed by
  the job machinery); a door's datasets are deleted only after their last use (§12).
- **Causal order.** C19 → C21 → C23 → C24; within a cutoff A → plan-B → B → plan-C → C → select. A cutoff's selection is
  sealed **and committed** before the next cutoff's round A opens its door (which holds the slice). Mechanical guards
  (`stages.ts foldGuard`): round A needs the previous selection sealed and committed; no later cutoff directory may exist;
  a closed round cannot be reopened; a sealed record is never rewritten. A cutoff's selection reads only its own bank and
  its own door's records. C24's bank and rankings never select an earlier configuration; slice outcomes never tune a later
  rule (every rule is frozen here).
- **Honest status.** Earlier folds were examined by earlier assignments and the universe is discovery-informed (SD02 saw
  2016 → 2026-12-08): the evidence is conditional development evidence, never pristine validation.
- **Tests:** a future-row mutation/append leaves the verified prefix unchanged; a truncated source is refused; unknown,
  FULL and post-2024 doors are refused before reading a byte (`tests/sd04.test.ts`).

## 3. Economics and the pool candidate (fixed)

- One funded position at a time across the pool; $100,000 fixed non-compounding principal; 11 % annual margin interest;
  5 bps per side; canonical allocation, tie order (= book order = SD03 symbol order), funding and accounting
  (`src/d1-pools`). Pool options `{}` (SD03 arm D's, A03 `baseOptions`). No partial fills, latency or execution model.
- A configuration = one bank member per symbol of a subset → ONE D1-only pool candidate (`candidate.ts poolCandidate`):
  per book the member's exact A01 D1 genes and controls (`mapToPoolBook`), its unconditional maximum hold when SD03's cap
  is set (`{ mode: 'on', days }`, 5–180 calendar days as sealed), the fixed emergency AND 975/1/100 (9.75 % threshold,
  1 trading session, 1 % recovery; SD03 `EM_POLICY`) when SD03's emergency switch is ON; **never a cooldown** (the
  domain lacks `F_D1_CAP_COOLDOWN`; every job asserts it). A one-book candidate is byte-identical to SD03's own (tested).
- **Search domain of every job** (`jobs.ts domainOf`): the superset's five books with A01's families A–D, gates and
  activations, emergency OFF or fixed, cap OFF or SD03's day values; attested per job (Phase 14, `poolCapability`).

## 4. Enumeration (P0 frame)

1. **Subsets:** the 1,023 non-empty subsets of the eleven symbols in canonical order (size, then lexicographic order of
   SD03 indices): 11 / 55 / 165 / 330 / 462.
2. **Configurations:** per subset the Cartesian product of its members' banks; index = mixed radix (first symbol most
   significant); key `<s1+…+sk>#<i1.….ik>` (bank member indices). Exact counts per cutoff in §1.
3. **Door assignment** (`enumerate.ts assignDoors`, from C24's bank sizes, the same for every cutoff): every size-5
   subset on its own door (462 doors); then sizes 4, 3, 2, 1 in canonical order, each subset on the least-loaded door
   (configurations, C24 counts) among the supersets containing it, ties by canonical superset order. Load 2,125 / 2,500 /
   3,125 (min / median / max).
4. **Identity:** one exact centre per configuration; a centre re-requested later (round B, P2) must equal its census
   record (net; P2 also detail = centre and signature) or the job fails.

## 5. P0 — the census (every configuration, every cutoff)

Round A of each door evaluates every configuration of its subsets once (official GPU, `risk: true`). Each census row
(`evidence.ts CENSUS_COLUMNS`): key, dp1 id, net, marked DD, principal loss and banked DD (liquidation and marked bases),
lots, wins, losses, interest, costs, sessions held, sessions, **riskPass** (= net > 0 ∧ the envelope passes all three
caps of re-40-25-25@1.0.0), allFunded (every book ≥ 1 lot), per-book lots and principal-days. No exclusion by standalone
rank. Every subset is reported even when none passes.

## 6. The joint neighbourhood instrument (P1 selection, P2 confirmation)

SD03/A03's instrument applied jointly to every book: one Latin hypercube per family, **n = 128 rows over 154 columns**
(11 symbols × A03's 14-column block in SD03 order: A01's 8 D1 genes then 6 controls); a pool uses its members' blocks
(fixed offsets per symbol, so a symbol's perturbation is common to every configuration of the cutoff: common random
numbers). Per book exactly A03 `perturbBook` (active D1 genes by round(u × radius), controls by grid steps, clipped to
the box widened to the centre, categorical inputs fixed); **cap and emergency fixed at the centre's**. A row identical to
the centre or to an earlier row of its family is dropped; an invalid row is counted. Seeds:
`deriveSeed('msd1-sd04', 'nbhd', role, rep, cutoff)` — never a symbol, subset or member. **Selection:** 2 × 128
(reps 1–2); **confirmation:** 3 × 128 (reps 1–3), independent. Robust R = ½ P50 + ½ P10 of the pooled unique selection
draws (A03 `pooledStats`; failed draws at −C0). Confirmation never ranks, tunes or creates candidates.

## 7. P1 — stratified robustness selection

### 7.1 Strata (a configuration may belong to several; it is evaluated once; every membership is recorded)

| Stratum | Members | When |
|---|---|---|
| S1 single-pair | every configuration of every 1- and 2-security subset | round A (a priori) |
| S2 top-nominal | the first **5,000** of the nominal order of each size 3, 4, 5 (all when fewer) | plan-B (global) |
| S3 promising | per subset the first of its promising order (risk-pass first, then nominal; when none passes, the best diagnostic = the first by net) | round A (subset-local) |
| S4 plain | per subset whose every symbol has a plain member: every all-plain configuration; otherwise the missing symbols are recorded as a shortfall | round A (a priori) |
| S5 de-ewa | per size 1–5 the first of the promising order among configurations containing DE; containing EWA; containing neither (the fair stratum) | plan-B (global) |
| S6 rescue | per size 3–5, **500** drawn without replacement from the nominal ranks 5,001… (seed `('rescue', cutoff, size)`); a frame ≤ 500 is taken whole; an empty frame is recorded | plan-B (global) |
| S7 control | per size 3–5, **500** drawn without replacement from the whole frame in canonical order (seed `('control', cutoff, size)`) | round A (a priori) |

Nominal order: net descending, ties by canonical (subset index, configuration index). Promising order: riskPass first,
then the nominal order. Sampling: sparse Fisher–Yates over the frame with uniform integers by rejection (sfc32,
`strata.ts sampleIndices`). Protected strata: **S4, S6, S7**. S1 keeps all singles (DE and EWA included) and pairs;
DE/EWA protection is research coverage, never a risk exemption or an allocation priority. SD03 NEXT §4's standalone
chronological strata are reporting frames only (never an exclusion).

### 7.2 Execution

Round A evaluates the a-priori strata (S1, S4, S7) and S3 of the door's subsets with their 2 × 128 selection draws (the
census record serves as the centre). Plan-B (no evaluation) computes S2, S5, S6 from the complete census and assigns the
not-yet-assessed centres to their doors; round B evaluates them (the centre re-requested: identity with the census, then
the 2 × 128 draws). Worst case per cutoff (exact, `plan.ts`): C19 22,855 P1 centres (5,873,735 requested), C21 22,003
(5,654,771), C23 22,764 (5,850,348), C24 21,591 (5,548,887), each centre charged 256 draws + 1. Untested centres remain
nominal-only, never implicitly qualified.

### 7.3 The robust order (SD03, unchanged)

Over a set of centres with selection statistics: R* = the best R; the band = R ≥ R* − 2 %·|R*|; band members first by
selection P10 descending, the rest by R descending; ties: selection P90 marked DD, centre banked DD (liquidation), centre
marked DD, centre principal loss (liquidation), active inputs (Σ over members), the dp1 id, the configuration key.

## 8. P2 — independent qualification and the fixed-subset selection

### 8.1 Q1–Q6 (SD03, unchanged; 394 requested per centre: detail centre, centre, 8 stresses, 384 confirmation draws)

Q1 centre net > 0; Q2 the centre envelope passes all three caps (marked DD ≤ $40,000, principal loss ≤ $25,000 and
banked DD ≤ $25,000, liquidation basis); Q3 confirmation P90 of each gated risk metric within its limit; Q4 confirmation
P10 net > 0; Q5 the 10 bps/side stress positive and risk-pass; Q6 funded activity (every member funded ≥ 1 lot, A03's
pool Q6; token participation < 5 % of principal-days is reported, never a gate). The $35,000 marked-DD verdict (A3 CTRL
arm) and the eight SD03 stresses (cost 0 / 2 / 10 / 20 bps per side, interest 14 %, stop slippage +10 / +25 bps,
next-open stops) are recorded, report-only except Q5 (cost 10 bps). Confirmation P10/P50/P90 are reported.

### 8.2 Round B — the per-subset list

Per subset its **band-choice** = the first of the robust order over its complete P1 set (round A ∪ round B), qualified in
round B. **Runner-up policy (predeclared):** when the band-choice fails, at most **K** runner-ups = the next K of the same
order (K = 1 under sizing Plan A, K = 0 under Plans B and C; §11.3): at most 1,023 × K extra centres per cutoff. Every
subset is thus tested (≥ 1 centre); this list contains the brief's "strongest selection-ranked centre for each subset"
for every subset (also those represented in the global list — a superset of the brief's list; AD6).

### 8.3 Plan-C and round C — the global list

The first **600** of the robust order over every P1 centre of the cutoff, then protected (S4, S6, S7) centres in robust
order until at least **100** protected centres are listed (fewer only when fewer exist), then the **promotion guard**
(standard §2.4): the first **250** not yet listed of the centre-profit order (risk-pass centres by centre net descending,
ties by key) — at least ¼ of the global list (250 of at most 950). Centres already P2-tested in round B are not
repeated. Worst case per cutoff: 1,023 × (1 + K) + 950 P2 centres (2,996 with K = 1; 1,180,424 requested).

### 8.4 Selection (no evaluation)

Per subset the first of the robust order over its **qualified** P2 centres (selection statistics only); none = an
**abstention** ("no tested centre passed Q1–Q6"; never a claim about untested alternatives). At most one configuration
per subset per cutoff. The selection record also holds the P2 ranking (every qualified centre in robust order) and the
next fold's slice-diagnostic subjects (§9.3). Sealed `results/<C>/selection.json` and **committed** before the next door
opens.

### 8.5 Roles and the Pareto set (standard §2.3–§2.4; reported per cutoff over its qualified P2 centres)

- **Robust-profit (primary; prioritizes robust profit, §2.5):** the first of the robust order (§7.3) — per subset (the
  fixed-subset selection of §8.4) and over the whole cutoff.
- **Actual-profit:** the highest centre net among qualified centres (ties: robust order).
- **Balanced:** the highest selection robust net ÷ selection P90 marked DD (ties: robust order).
- **Lower-drawdown:** the lowest selection P90 marked DD among qualified centres whose robust net is ≥ 50 % of the
  cutoff's robust-profit holder's (ties: robust order).
- **Pareto set:** the non-dominated qualified centres on centre net (max), centre marked DD (min), selection P10 net (max),
  selection P90 marked DD (min).

All roles use selection statistics and centre records only; confirmation decides qualification only. Roles are
report-only except the per-subset robust-profit selection, which feeds the chronology.

## 9. P3 — causal fixed-subset chronology

### 9.1 Slice rows (official GPU, in the next cutoff's round A, on the door holding the slice)

Every selected configuration of C19, C21 and C23: (a) the **legacy** row — one continuous run from 2016-01-04 with the
cutoff close as period boundary (state, open lots and marks preserved), detail + risk; (b) the **flat start**
(`fundFrom` = the slice's first session), detail + risk. Recorded: slice net and marked DD (`periods[0]`), boundary
equity, whole-run net/DD, the envelope, lots and the canonical detail hash (record without envelope). Worst case 2 × 1,023
per fold.

### 9.2 Chains (after C23's slices; CPU diagnostic tool, no evaluation of new subjects)

Per subset (fixed security membership; the phenotype may change per fold): C19 → C21 → C23 selections chained with A04C
`chainOfRows` (5 bps of $100,000 per open lot closed or adopted at a switch). **Strict three-cap support:** complete chain
(selected at C19, C21, C23 and every slice row present), chained net > 0, chained marked DD ≤ $40,000, and in every slice
principal loss (liq.) ≤ $25,000 and banked DD (liq., reset at the boundary) ≤ $25,000. **Legacy support** (complete,
chained net > 0, chained marked DD ≤ $40,000) reported separately; flat-start chains, the continuous banked DD across
boundaries (A04D), the $35,000 flag and crash exposure are report-only. An abstention at any fold = **incomplete, no
support**. Different subsets are never stitched; a dynamically selected universe, if shown, is separate and descriptive.

### 9.3 Slice diagnostics (report-only)

Per fold (C19, C21, C23) **50** selected configurations chosen prior-only in the selection record: the best (robust
order of the selected centres) containing DE; containing EWA; containing neither; all-plain; of each size 1–5; then the
robust order. Each gets the fold's selection families on the slice (legacy options): **256** draws (2 × 128) under Plans
A and B, **128** (1 × 128) under Plan C; slice net/DD quantiles, breach share at $40,000 with Wilson 95 %, the $35,000
count. Never a selector.

### 9.4 CPU detail identity (mandatory; diagnostic purpose)

Every official slice row (legacy and flat) is replayed on the authoritative TypeScript engine (A04C `outer`); the CPU
canonical detail hash must equal the GPU's, else the chain row is blocked and reported. Exported C24 leaders and
representatives are replayed likewise against their P2 detail hash. Cap: **5,000 replayed subjects** (one subject = one
configuration's replay at one fold, both its runs; worst case 3 × 1,023 slice subjects + ≤ 200 export subjects = 3,269);
CPU engine runs are reported too. If the projected subjects exceed the cap the study stops before the slice replays and
asks for a revised diagnostic budget.

## 10. Rounds, records and guards

| Stage | Evaluation | Output (sealed, 0444) |
|---|---|---|
| A per superset door | previous fold's slice rows and diagnostics of the door's subsets → census → S1/S3/S4/S7 P1 | `results/<C>/A/<door>.json.gz` |
| plan-B | none (superset identity gate; global strata) | `results/<C>/plan-B.json` |
| B per superset door | P1 remainder → band-choice P2 → runner-ups | `results/<C>/B/<door>.json.gz` |
| plan-C | none (global list: robust 600, protected ≥ 100, centre-profit 250) | `results/<C>/plan-C.json` |
| C per door with plan-C centres | P2 | `results/<C>/C/<door>.json.gz` |
| select | none | `results/<C>/selection.json` (committed before the next door) |

Every official stage checks (`officialGuards`): the adoption preflight; the freeze sealed and committed; PROTOCOL.md's
hash; the code digest (frozen, or a sealed committed amendment chain); the acceptance record's hash; the door pins' hash;
a clean tree for code and study documents. Plans and rounds need their predecessor sealed and committed (§2). A job that
exists without a sealed record is resumed only with `--resume` (its own identity); a duplicate launch is refused
(JOB_EXISTS). Every job declares a frozen upper bound of requested evaluations (`maxFresh`).

## 11. Pilot, ceilings and sizing

### 11.1 Timing pilot (separate namespace `results/pilot/`; never a selection, ranking or design input)

Official jobs, one at a time: **pilot-D19** (door D19, superset DE+GDX+IBB+XME+XLB, C19 banks) and **pilot-D24** (D24,
EWA+SLV+XLV+KBE+ITB, C24 banks): nominal mode (1-book all, 2-book all, the first 2,000 of the 5-book subset), robustness
(2 × 128 for configurations 0–3 of the 2- and of the 5-book subset, one call per shape), full detail (P2's 394 for
configurations 0–1 of each shape); pilot-D24 also the slice mode (legacy and flat detail with the C23 boundary) and one
128-draw slice-diagnostic family. **pilot-D19-rerun / pilot-D24-rerun:** a new job on the cached dataset repeating the
2-book nominal rows and the first P1 centre's draws — every canonical record hash equal (determinism). **pilot-D19-stop:**
the same items with a requested stop after 150 fresh evaluations; a second launch without `--resume` must be refused;
then `--resume` — every record equal. **pilot-negative** (no evaluation): admission refusals (0 / 6 books, duplicate,
unknown, COPX, VGT), the cooldown-free domain, unknown/FULL door refusals. Gates: the superset identity (§2) of the 1-book
rows; every official job's attestation; ledger identity.

### 11.2 Ceilings and accounting (brief G4)

Hard: **40,000,000 requested official evaluations AND 24 GPU-job hours**, pilot, gates/parity (29 per job: 1 smoke + 28
parity subjects), failed/interrupted jobs, retries, reruns and archive hits included (requested = fresh + hits; an
unpaired job counts at its planned bound). Ledger `results/ledger.jsonl` (start/end per job, wall open → release).
Launch guard (`jobs.ts launchRefusal`): used + planned + gate ≤ 40 M; used + planned hours ≤ 24 h − 120 s; free disk −
the job's estimate ≥ 100 GiB. A wall timer requests a stop before the hour ceiling inside a job. Never reset.

### 11.3 Sizing rule (frozen; `size`, no evaluation)

Exact worst-case counts (`plan.ts`): census 4,621,056; P1 22,855 / 22,003 / 22,764 / 21,591 centres; P2 2,996 centres per
cutoff at K = 1; slices 2 × 1,023 per fold; diagnostics 50 × draws per fold; 5,544 jobs (462 doors × 3 rounds × 4
cutoffs) with their gate charges (160,776); total **32,475,807** requested at Plan A. Time: per mode the worst measured seconds per
fresh evaluation of the batched 2-/5-book calls, linearly interpolated in sessions between D19 and D24 (slice modes: D24's
for every door); per job the worst first-build overhead (round A) or cached overhead (rounds B, C), interpolated likewise
and never below D19's; + 1 % interrupted-work allowance; + the pilot's actual spend. Ladder — the first plan with
**≤ 36,000,000 requested AND ≤ 21.6 GPU-job hours** is GO:

| Plan | Runner-ups K | Slice-diagnostic draws |
|---|---|---|
| A | 1 | 256 (2 × 128) |
| B | 0 | 256 |
| C | 0 | 128 (1 × 128) |

None fits → **STOP** before any campaign job: no silent reduction, no reserve spending, no ceiling increase; `NEXT.md`
quantifies options (e.g. P1 top 2,500 per size, a predeclared C19-only cohort) for the owner. The record
`results/plan/sizing.json` is sealed and committed before the first campaign job. Projected versus actual is reprojected
at every cutoff (`reproject`, no evaluation: the ledger's actual use plus the remaining cutoffs' worst case at the sealed
rates and overheads); if it exceeds the planning bounds the chain stops at that cutoff boundary for the owner.

### 11.4 CPU work

Engineering and diagnostic CPU work (tests, the errata audit, replays, chains, reports) is accounted separately under
`GPU_POLICY_PURPOSE=diagnostic`; never a score, selection or qualification. Replay cap §9.4.

## 12. Operations and storage

- One official job at a time; every stage command in its own `systemd-run --user` unit inside `msd1.slice`
  (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0; absolute node path; no restart); a durable fail-fast chain script
  (`tools/multi-security-d1-pool/sd04/`) running one cutoff at a time with explicit stage gates (each command's status
  tested; seal → commit verified before a door transition), a machine-readable status file and safe resume; it never
  continues past SD04 and leaves no watcher at delivery.
- Storage (`docs/research/STORAGE_POLICY.md`, `tools/storage/`): free-space preflight per job (100 GiB hard reserve,
  120 GiB warning); completed job archives compressed with zstd at each round's close (test, restore-and-compare by
  sha256, then removal of the raw copy); a training door's superset datasets removed after their last use (D19 after
  C19 round C; D21 after C21 round C; D23 after C23 round C; D24 at the end), hashes recorded. Peak usage measured and
  reported. No purge of older evidence.
- Recovery: `RESEARCH_RECOVERY.md` at every milestone (stage, commands, jobs, ledger, next action).

## 13. Commands

`GPU_POLICY_PURPOSE=official-optimization node --no-maglev --expose-gc --experimental-transform-types
--disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts
research/multi-security-d1-pool/security-discovery04 src/multi-security-d1-pool-sd04/main.ts <command>` with
`plan | status | verify | freeze | code-amendment | pilot <step> | size | round --cutoff C --round A|B|C [--resume]
[--limit n] | plan-b --cutoff C | plan-c --cutoff C | select --cutoff C`. Order: freeze → commit → pilot (negative,
D19, D24, D19-rerun, D24-rerun, D19-stop) → size → commit → C19 A → plan-b → commit → B → plan-c → commit → C → select →
commit → C21 … → C23 … → chains/replays → C24 … → reports. Exact lines: `RUN_COMMANDS.md`.

## 14. Reporting (brief §7; text, Markdown tables and JSON only)

- `SUMMARY.md`, `REPORT.md`, `RANKINGS.md` (all 1,023 subsets numbered: best nominal centre, best qualified robust
  centre, stage coverage, chronology status — nominal-only / qualified / unsupported / incomplete / not evaluated; by
  size, robust, nominal, strict chronology, risk, capital productivity; top 20 overall, top 5 per size; DE/EWA/plain/
  other strata; confirmation P10/P50/P90 and Q1–Q6 failures, never used to rank), `POOL_BANKS.md` (every member: id,
  role, settings, cap, emergency), `VERIFY.md`, `DATA_BOUNDARY_AUDIT.md`, `NEXT.md` (owner table for SD05/A05,
  proposals only), machine-readable manifests, census and scored records (or sealed pointers).
- Occupancy and exits use the corrected helpers (`reporting.ts`, `msd1-occupancy@1.0.0`, `msd1-exits@1.0.0`; E1/E2).
- Comparators (report-only, sealed records, no replay): N/original and N/emergency ($388,031.02 nominal marked net each
  in the development period, with their own risk metrics), SD03 standalone leaders; like with like (nominal with
  nominal; robust only under the same instrument); no claim across different economic, risk or chronology definitions.
- Attrition P0 → P1 → P2 → P3; rescue/control false-negative estimates; rank correlations; throughput, GPU-job versus wall
  time, ledger, storage, archive hashes, incidents and deviations. Nothing is deployment-qualified.

## 15. Engineering gates

| Gate | What |
|---|---|
| E1 | Phase 14 acceptance VERIFIED (`tools/gpu-backend/verify-acceptance.sh`), entrypoint audit clean, `seal-protect --check` clean, preflight PASS |
| E2 | targeted tests `src/multi-security-d1-pool-sd04/tests/*.test.ts` (enumeration and counts, admission refusals, banks, candidates = SD03's, cap/emergency/no-cooldown, instrument determinism and CRN, sampling, door assignment, band rule, protected list, worst case, door refusals, prefix mutation/truncation, resource guard, E1/E2 helpers) — pass/fail/skip totals reported; no unrestricted suite (it reads post-2024 rows) |
| E3 | every official job's gate: purpose, acceptance, server/binary/device, capability coverage of the reachable pool domain, smoke kernel, memory, attested host path, the pool parity subjects on the job's own door; attestation per job |
| E4 | the pilot (§11.1): determinism, interruption/resume, duplicate refusal, superset identity, negative checks |
| E5 | the CPU detail identity of every slice row (§9.4); the export/ranking tools tested on pilot-schema fixtures before the campaign's reports |

## 16. Deviations and adaptations (also in `STANDARD_ADOPTION.json`)

DP1 risk policy re-40-25-25@1.0.0 (the $35,000 rule a secondary flag); DP2 dataPins = the eleven D24 door files (nothing
after 2024-12-31 is read); DP3 no validation (Gate D3); AD1 research range R1, discovery-informed; AD2 the progressive
census/stratified screen of fixed phenotypes replaces a search (no phenotype is created); AD3 the robust order (SD03); AD4
the joint instrument with fixed categorical inputs; AD5 fixed-subset chronology; AD6 the band-choice of every subset is
P2-tested (a superset of the brief's per-subset addition), the runner-up policy of §8.2 and the 250-centre promotion
guard of §8.3; AD7 one job at a time in
`msd1.slice`; AD8 5-symbol superset doors with the superset identity gate.
