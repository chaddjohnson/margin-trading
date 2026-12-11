# MSD1-SD03 — amendments (append-only)

Every change after the protocol freeze (`results/protocol-freeze.json`) is recorded here: ID, UTC time (from `date -u`),
the change, why, which results existed, and its effect. Criteria are never loosened by amendment once results they govern
exist. Code amendments are also sealed under `results/amendments/A<n>.json` (the code-digest chain the guards accept).

AM1 (below) is the first amendment; I1 is an incident record, not an amendment.

## Incident I1 — the sealed sizing rule stopped the study (2026-12-09T14:50:02Z; no amendment)

- **What:** the frozen rule of PROTOCOL.md §8.3 (`results/plan/sizing.json`, sha256
  `e05440742edb657e5fcf9bdba69a4f6507e0dfb9930eca7e5c44c6084fdd4204`, commit `720f3885`) projected every allocation over
  the planning bound of 30 GPU-job hours (L = 8: 56.4 h; L = 6: 47.6 h; L = 4: 38.8 h; L = 3: 34.4 h; all ≤ 171.8 M requested,
  i.e. the evaluation bound of 165 M was not binding for L ≤ 6). Decision `refineLanes: null` → **STOP with a proposal**
  (brief §4: "If full balanced plan cannot fit, stop with a proposal").
- **Results existing:** the protocol freeze, the four timing-only pilot jobs (DE and ITB × D19/D24, replicate R901; never
  study evidence) and the sizing record. No study lane, selection, slice or chain exists.
- **Effect:** no criterion, bound or allocation was changed after the projection: the 30-hour planning bound is a frozen rule
  whose result exists, so it is not loosened by amendment. The continuation options and their projections are in `NEXT.md`
  §2 for the owner; any of them is a new amendment (AM1) that needs the owner's explicit agreement before any further
  official evaluation. The study code already implements the whole campaign; only the allocation constants change.

## AM1 — the owner's P1 continuation allocation and its sizing rule (2026-12-10T09:50:11Z)

- **Owner's decision (verbatim, the owner's actual response to `NEXT.md` §2–§3):** "I’ll go with your recommendations".
  Recorded in the continuation brief `brief/CONTINUATION_P1_AM1.md` (sha256
  `9ec7387dfb4598c9c44d5ebc7614a40c036651c646253d6d47b804f0c3bf77c1`, 114 lines, read in full), which states that this
  response authorizes P1 as clarified there, including the limited planning-budget amendment. No more detailed owner
  quotation exists; the decisions below are the brief's clarification of what the response approves.
- **Decisions approved (S1–S3 of `NEXT.md` §3):** S1 = P1; S2 = budget unchanged (40 GPU-job hours AND 220,000,000
  requested official evaluations, cumulative from the pilot); S3 = Gate D2 after the continued SD03, on its C24 banks.
  P2, P3 and P4 are not authorized.

| Item | Frozen 1.0.0 (PROTOCOL.md §7–§8) | AM1 (P1) |
|---|---|---|
| Broad replicates per lane cell | 8 (R101–R108): 72 base lanes per symbol and cutoff | **6 (R101–R106): 54 base lanes** (plain cell P.A0: 6 of 54 = 11.1 %, unchanged share) |
| Replicate rounds | A01's 2 % trigger, ≤ 2 rounds (+9 lanes each) | unchanged: ≤ 2 rounds, R107 then R108, ≤ 18 more lanes |
| Refinement lanes per refined cell L | largest of {8, 6, 4, 3} fitting the planning bound (result: none → STOP) | **L = 3** (fixed by the owner's choice; no other value) |
| Refined cells | plain + ≤ 5 full | unchanged |
| Securities / cutoffs | 11 × C19, C21, C23, C24 | unchanged (44 symbol-cutoff searches; no substitution) |
| Hard ceilings | 40 GPU-job hours AND 220 M requested, pilot included | unchanged |
| Planning bound: evaluations | ≤ 165,000,000 projected | unchanged (165 M) |
| Planning bound: GPU-job hours | ≤ 30 h (75 % of 40) | **≤ 32.1 h at the reported one-decimal precision** (accommodates the documented P1 worst case, both rounds firing everywhere), for this approved allocation only |
| Sizing record | `results/plan/sizing.json` (`e0544074…`, STOP) | stays byte-identical; a **new** sealed record `results/plan/sizing-AM1.json` |
| Projection (pilot included) | L = 3: 104.8 M / 34.4 h (1 round) | 1 round 90.6 M / 29.8 h; 2 rounds 97.7 M / 32.1 h (exact: 90,631,648 / 29.81 h; 97,692,392 / 32.12 h) |

- **Planning-reserve correction.** `NEXT.md` §2 described P1 as keeping "a 25 % reserve … for the worst case". That is
  wrong: the worst-case projection (32.12 h) leaves **7.88 h = 19.7 % of the 40 h ceiling**, not 25 %. No 25 % time reserve is
  claimed. The 30 h planning threshold is amended by the owner **before any search or selection outcome exists**.
- **Why.** The frozen sizing rule stopped the study (incident I1): every frozen allocation projected over the 30 h planning
  bound because one-book D1 pool throughput on the GPU (≈ 700–1,130 requested/s) and the four-fold causal design (44
  searches) exceed the brief's planning basis. P1 is the smallest reduction that keeps every name, every fold, the protected
  plain-D1 lane, refinement, qualification, matched references, slices, CPU replays and chains, inside the existing hard
  authority.
- **Results existing when AM1 was made:** the protocol freeze (`226742144…`, `0eed4471`), the four timing-only pilot jobs
  (DE and ITB × D19/D24, replicate R901; 648,031 requested incl. 4,289 archive hits; 0.213583 GPU-job hours; never seeds,
  study lanes or strategy evidence) and the original sizing STOP record (`e0544074…`, `720f3885`). **No study lane, round,
  qualification, selection, slice or chain existed.** The pilot's results are used only through the sealed sizing
  measurements (rates, mean broad lane, job overhead), exactly as in the frozen rule; nothing is tuned on them.
- **Not changed (scientific methodology):** the universe, doors, data boundary (no row after 2024-12-31), folds, risk policy
  `re-40-25-25@1.0.0` and the $35,000 report-only flag, every search domain (cap OFF/5…180 days; emergency OFF / AND
  975/1/100; no cooldown), lane schedules, lane caps, seeds and their symbol-free construction (the six retained replicates
  have exactly the frozen keys `<cutoff>/D/broad/<cell>/R101…R106`; rounds use R107/R108 as before), the round trigger,
  refinement plan, Q1–Q6, the selection band rule, bank roles, the confirmation instrument (qualification only), matched
  references, slices, CPU replays, chronology rules, the per-job launch guards and the hard ceilings.
- **Effect on comparability and coverage (standard §4.6).** Equal effort across all 11 names and 4 folds is preserved (one
  allocation for every symbol-cutoff). Search depth falls: base broad proposals per symbol-cutoff 54 × 1,024 = 55,296
  instead of 73,728 (−25 %; 2,433,024 instead of 3,244,032 over the campaign before refinement, extension islands and
  rounds); six broad replicates per cell are 75 % of A01's per-cell broad depth (8), and L = 3 is the frozen rule's lowest
  refinement option. Comparisons with A01 (8 replicates, ≤ 4 rounds) are labelled as lower-depth. The "budget-limited (not
  converged)" labelling rule is unchanged (> 10 % of lanes at the extension cap, or a second round fired). The adoption
  manifest is not rewritten: its budget figures (220 M, 40 h) are unchanged; its notes' 72-lane proposal count and 30 h
  planning bound are superseded by AM1 for the continuation.
- **Code amendment A1 (minimal; sealed `results/amendments/A1.json` through the guarded official runner
  `code-amendment --id A1`):** `budget.ts` `replicates.base` 8 → 6 and `refineLanes()` reads the sizing record in force
  (`context.ts` `effectiveSizingFile`: AM1's record once it exists, else the original); `stages.ts` the AM1 sizing rule
  (`runSizeAm1`: refuses unless the original record is the sealed, committed STOP `e0544074…`, A1 is sealed and committed
  and this entry exists; re-derives the pilot measurements and requires them equal to the original record's; projects
  L = 3 with one and two rounds; decision L = 3 only if both fit 165 M and 32.1 h (one decimal), stay within the approved
  90.6 / 97.7 M and 29.8 / 32.1 h and within the hard ceilings, else STOP with the exact discrepancy), with the frozen
  measurement and projection code factored out unchanged (`measurePilot`, `projectCampaign`; the original projection
  keeps 8 replicates, `FROZEN_BASE_REPLICATES`; a test reproduces the sealed original projections exactly);
  `symbolExpected` takes the replicate and round counts; `runSymbol` requires the record in force sealed and committed;
  `main.ts` `size --amendment AM1` and `status` shows the record in force; `jobs.ts` the launch guard factored into
  `launchRefusal` (identical checks and messages). New targeted tests `tests/am1.test.ts`.
- **Resource enforcement as implemented (disclosed, unchanged by AM1):** before each job the guard refuses if ledger usage
  + the job's frozen evaluation bound (`maxFresh`, the worst case) + 29 gate evaluations > 220 M, if ledger hours + the job's
  expected hours > 40, or if free disk − its archive estimate < 100 GiB. Inside a job the Lab stops at `maxFresh` (hard);
  wall time is not interrupted automatically. A job can be stopped safely at any time by stopping its unit (checkpointed;
  `--resume` reads its archive back); an interrupted job counts its frozen bound and its logged wall time. The campaign is
  reprojected at every fold boundary; a job whose worst case could cross a ceiling is not launched.

## AM2 — reporting errata E1 (slice occupancy) and E2 (C24 cap-exit count) and as-run disclosures (2026-12-11T22:57:08Z)

Reporting only. No search, qualification, selection, bank, slice, chain or ranking value changes. No sealed record is
edited, re-hashed or resealed. The code closure is unchanged: `verify` 458/458 seals, and the code digest equals A1's.

**E1. Slice occupancy in the sealed CPU replays is the FLAT share.**

- **Cause:** A04C's `replay.ts` (`occupiedSlice`), reused unchanged by SD03's diagnostic replay
  (`tools/multi-security-d1-pool/sd03/replay.ts`), counts a slice session as held when `heldAtClose[s]` is truthy. The
  D1-pool engine (`src/d1-pools/pool.ts`) writes −1 when flat and the book index when held. SD03 pools have one book,
  at index 0. So the sealed field `legacy.occupancy` of every row in `results/replay/<C>/<S>.json` is the share of
  slice sessions flat at the close, and `legacy.netPerOccupiedSession` divides by the flat sessions.
- **Evidence:** hold lengths contradict the field and agree with 1 − field. C19 IBB's 7 slice lots held 33 calendar
  days in total, against a sealed occupancy of 0.9505. C19 SLV's 21 lots held 585 days, against 0.2297. Every slice
  with no lot reads 1.0.
- **Scope:** these are diagnostic fields only. No gate, three-cap, chain, rank or selection uses them. The C24 figures
  (`analysis/c24-metrics.json`, `rankings`) are unaffected: they use the engine's own `sessionsHeld`
  (`src/d1-pools/evaluate.ts`).
- **Correction (smallest change):** corrected occupancy = 1 − sealed field, exact for a one-book pool. Corrected net per
  occupied session = sealed × occ / (1 − occ). Both are applied in reporting only, by
  `tools/multi-security-d1-pool/sd03/report_tables.ts`, which writes every row's sealed and corrected values to
  `analysis/errata/E1-slice-occupancy.json` (0444; sha256 in `CHECKSUMS.sha256`). The reports quote only corrected values.
- **Not examined:** the same expression exists in A04C's `replay.ts`, and its effect on A04C/A04D figures depends on
  their book indices. Those studies are frozen and were not examined or changed. This is noted for the owner
  (`NEXT.md` §6).

**E2. `capExits` in `analyze.ts`'s output is always 0.**

- **Cause:** `tools/multi-security-d1-pool/sd03/analyze.ts` (line 219) counts hold-cap exits with
  `/cap|max.?hold|hold.?cap/i`. That pattern never matches the engine's hold-cap exit reason, "unconditional maximum hold".
  It would also wrongly match D1's own "maximum hold".
- **Scope:** `capExits` in `analysis/c24-metrics.json` and `rankings.json` is 0 for all 84 rows. It is report-only. The
  per-lot exit reasons (trade exports) and `exitReasons` are correct.
- **Correction:** the reports count cap exits as `exitReasons['unconditional maximum hold']`. That is 654 lots over the
  84 rows; for example, the GDX leader has 41 of its 47. Every row is listed in `analysis/errata/E2-cap-exits.json` (0444).
  `analyze.ts` is not edited, so the exercised tool and its outputs stay as run.

**As-run disclosures (no methodological effect):**

- **D-a. Chained launch.** `chains` and `fold C24` ran in one fail-fast unit, `msd1sd03-chain-chains-C24`, which ran
  `bash -c "sd03.sh chains && sd03.sh fold C24"` (2026-12-11T15:17:37Z → 19:53:40Z). RUN_COMMANDS lists them as two
  lines. The order, the steps and the one-job-at-a-time rule are unchanged.
- **D-b. Idle gap.** The C23 chain ended at 2026-12-10T20:17:48Z. The session watcher that would have launched the next
  stage ended with its session. The next stage was launched after a session recovery at 2026-12-11T15:16Z. Nothing
  was lost or rerun, and the gap cost no GPU-job time.
- **D-c. Verification helpers.** These are new post-freeze, read-only report helpers outside the code closure:
  - `tools/multi-security-d1-pool/sd03/report_data.ts` verifies `analysis/rankings.json` against the sealed C24
    selection and chronology (exit 2 on any difference) and computes the Gate D2 counts;
  - `tools/multi-security-d1-pool/sd03/report_tables.ts` renders `analysis/tables.md` and the E1 file.
- **D-d. Type fix.** The targeted test `tests/am1.test.ts` received a type-only fix (two non-null assertions) so that
  `tsc` reports 0 errors. Its assertions are unchanged, and it is outside the code closure.
