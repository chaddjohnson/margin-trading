# MSD1-SD04 — Amended protocol 1.1.0 (amendment AM3: the O1 continuation)

**What this file is.** PROTOCOL 1.1.0 is PROTOCOL.md 1.0.0 (sha256 `69983a643924d72f2fecc3d1dbf55a7f5b64a3f9cfe602704f15d989634d4ce5`, as frozen by
`results/protocol-freeze.json`; unchanged and never edited) **plus the changes below, and nothing else**. Every section of 1.0.0 that this file does not replace governs
unchanged: the universe, banks, economics, enumeration, census, strata, instruments, Q1–Q6, the band and promotion rules,
selection, slices, chains, diagnostics, CPU identity, rounds, records, causality, reporting and deviations DP1–DP3,
AD1–AD8. This file is frozen by `results/protocol-freeze-AM3.json`, the AM3 link of the amendment chain (§9), which pins
the original freeze's sha256, PROTOCOL.md 1.0.0, this file, the continuation brief, the code digest and the code
amendments.

**Owner authorization.** The owner reviewed the SD04 STOP handoff and stated: **“I agree with your recommendations. Please
create a downloadable prompt for Claude.”** The resulting brief `brief/CONTINUATION_O1_AM3.md` (107 lines and a final line
without newline, 29,717 bytes, sha256 `b6f7ab012ffeb3fe58a68af1643afd0ab3e80336d17731766a53e07ec2e4736c`, read in full to
§7 "Final stop rule") records binding decisions S4-1 to S4-5:

| Decision | Owner-approved action (brief §0) |
|---|---|
| S4-1 scope | **O1 = the full frozen design, Plan A**: all 1,023 subsets at C19/C21/C23/C24; full census 4,621,056; P1/P2/P3 as frozen; K = 1 runner-up; 256 diagnostic draws |
| S4-2 sizing | the corrected, empirically verified batched/in-process model (§4), slice-specific, with a conservative margin on evaluation AND overhead |
| S4-3 resources | hard **55 GPU-job hours AND 40,000,000 requested**; planning **49.5 h AND 36,000,000**; the reserve is never spent |
| S4-4 E2 | no new GPU capability (pool doors stay ≤ 5 symbols); no acceptance phase |
| S4-5 sequencing | complete SD04 before SD05/A05; nothing beyond SD04 |

Only O1/Plan A is authorized: no O2–O9, no Plan B/C, no smaller chronology cohort, no quota reduction, no bank pruning, no
risk-gate change, no ceiling increase beyond §2, no reserve spending.

## 1. Unchanged scientific scope

PROTOCOL.md 1.0.0 §§1–10 and §14–§16 govern unchanged. In particular: the eleven SD03 symbols in SD03 order; every distinct
qualified SD03 bank member per cutoff; census 1,388,649 / 936,209 / 1,148,099 / 1,148,099 = **4,621,056**; P1 strata
S1–S7 with the global top 5,000 per size 3–5, rescue/control 500 per size, the robust order; P2 Q1–Q6 (394 requested per
centre), per-subset band-choice with K = 1 runner-up, the global list 600 / ≥ 100 / 250; P3 legacy and flat slice rows of
every selected configuration, 50 prior-only diagnostics per fold at 256 draws, strict and legacy support, the CPU detail
identity of every slice row (cap 5,000 subjects); 462 five-symbol superset doors, three rounds per cutoff, causal order
C19 → C21 → C23 → C24 with every selection sealed and committed before the next door opens. Exact Plan A worst case:
**5,544 jobs, 160,776 gate charges, 32,475,807 requested** (before the allowance and the spend).

## 2. Ceilings and accounting (replaces 1.0.0 §11.2's two ceilings; the accounting is unchanged)

- Hard: **55 GPU-job hours AND 40,000,000 requested official evaluations**, cumulative from the start of SD04: the 1.0.0
  pilot (7 sessions, 12,959 requested, 0.0387 h including the failed interruption test and every gate charge), the AM3
  timing confirmation (§3), every campaign job, failures, interruptions, retries, reruns and archive hits. Requested =
  fresh + hits + 29 gate charges per job; GPU-job hours = Σ job walls (open → release). The ledger is never reset.
- Planning bounds: **49.5 GPU-job hours AND 36,000,000 requested**; the 5.5 h / 4,000,000 reserve is never allocated.
- Launch guard per job (`jobs.ts launchRefusal`): used + planned + 29 ≤ 40 M; used + planned hours ≤ 55 h − 120 s;
  free disk − the job's estimate ≥ 100 GiB; **every comparison refuses a non-finite, negative or fractional input**
  (A2). The in-job wall timer requests a stop at 55 h − 120 s − the hours used before the job.
- Ledger pairing (A2): a start row pairs only with an end row of the same job that precedes that job's next start; a
  start superseded by a later start (a killed run that was resumed) is charged its wall time up to that next start and
  its planned bound; the last start without an end is unpaired, counted to its last event and its planned bound.

## 3. Supplemental timing confirmation (new; namespace `results/pilot-am3/`; timing only)

**Purpose.** Validate the amended sizing rule (§4) with the campaign's real call shapes in the campaign's
one-process-per-round pattern. It is never a selection, ranking or design input: its records hold counts, timings and
storage bytes only (no net, risk, rank or identity of a result is stored), and no stage except `size-am3` reads them.
The 1.0.0 pilot (parity, determinism, interruption, negatives) is not repeated.

**Design (predeclared, deterministic from the frozen door assignment; `am3.ts timingJobs`, `timingPlanOf`).** One
process per door group D19, D21, D23, D24 (training doors only; banks of C19, C21, C23, C24 respectively), four
sequential official jobs each:

| Job | Kind | Superset door | Why |
|---|---|---|---|
| J1 | cold, first in its process (parses its 5 symbols) | DE+GDX+XME+KBE+XBI (the first door with the most assigned subsets, 7; includes XBI, never measured before) | first-job surplus, parse, the largest slice call |
| J2 | cold (parses 5 more symbols) | IBB+XLB+EWA+SLV+XLV (the first door with 5 symbols not in J1) | parse, per-job overhead |
| J3 | cold, every symbol memoized | DE+GDX+IBB+XME+XLB (the first door inside J1 ∪ J2) | the repeated in-process startup gate and dataset build without parse |
| J4 | cached dataset (J1's door again) | DE+GDX+XME+KBE+XBI | cached opening, round-B shapes |

Call shapes (the campaign's): J1–J3 — the door's real census (its assigned subsets at the door's cutoff, one batched
call), a round-A P1 call (12 five-book centres × 2 × 128 draws = 3,072), a P2 call (3 centres × 394), and on D21/D23/D24
the slice-detail call of the door's assigned subsets (legacy + flat, detail + risk, the previous cutoff's boundary, one
call of 2 × assigned items) and one 256-draw slice-diagnostic call (2 × 128, legacy options); J4 — a round-B P1 call (36
centres × 257 = 9,252) and P2 calls of 3 band-choice and 1 runner-up centres. Measured per job: the ledger phases (door
open/parse/build, session = gate, lab open, body, close/release), each call's items/fresh/elapsed, the CPU post-processing
of each call (census rows + JSON + gzip, P1 statistics, P2 evidence, slice rows; computed in memory, not stored), the
dataset and archive bytes. A dataset of J1–J3 left by an earlier stage is removed first (sha256 logged in
`storage/DATASET_ACTIONS.jsonl`) and its rebuilt sha256 compared (a byte-identity check of the rebuild).

Exact requested counts (sealed SD03 banks; job planned bound + 29 gate):

| Door | J1 | J2 | J3 | J4 |
|---|---:|---:|---:|---:|
| D19 | 8,204 | 7,379 | 8,004 | 10,828 |
| D21 | 7,829 | 6,012 | 7,014 | 10,828 |
| D23 | 7,264 | 7,637 | 7,014 | 10,828 |
| D24 | 6,748 | 7,637 | 7,014 | 10,828 |

Total **131,532 requested** including 16 × 29 gate charges (sublimit 250,000). Hours: each job is launched only if the
timing confirmation's ledger hours + 0.06 h ≤ **0.5 GPU-job hours** and its requested + planned + 29 ≤ 250,000; the
expected total is ≈ 0.2 h. Both sublimits count inside §2's budgets. If representative timing cannot be obtained within
them the study STOPs with a proposal. The openings of the training doors are timing-only and disclosed separately from
the campaign (no market data after 2024-12-31; SD03's pinned prefixes).

## 4. Amended sizing rule (replaces 1.0.0 §11.3; `size-am3`, no evaluation; `results/plan/sizing-AM3.json`)

The original rule and its STOP (`results/plan/sizing.json`) remain sealed history. The amended rule:

1. **Rates per door and mode, never proxied across modes.** Nominal, P1 and P2: seconds per FRESH evaluation of the
   batched calls — the 1.0.0 pilot's `nominal-five` (2,000 items), `p1-two`/`p1-five` (1,024), `p2-two`/`p2-five`
   (788) on D19 and D24, and the AM3 `census`, `p1RoundA`, `p1RoundB`, `p2`, `p2RunnerUp` calls on every door; the
   point estimate is the **maximum** observation per mode and door (the latency-bound 5- and 25-item calls are not a
   census shape and are reported only). Slice detail and slice diagnostics are latency-bound and charged **per call**:
   the maximum elapsed seconds of one call per door (1.0.0 D24 `slice-detail` 4 items and `slice-diagnostics` 128
   draws; AM3 J1–J3 slice calls of 2–14 items and 256 draws). This corrects `options.ts spe()`, which mapped slice to P2
   and diagnostics to P1.
2. **Overheads.** Per job: the maximum over J2, J3, J4 of (job wall − Σ evaluation calls − the job's own symbol parse),
   where a job's own parse = its door phase − J3's door phase (all symbols memoized); it contains the gate (smoke + 28
   parity subjects), dataset build or cached open, lab open, CPU post-processing, record serialization, archive close and
   release. It is charged to **every** job (cold, because §6 removes each job's dataset). Per round process (3 per
   cutoff): the 11-symbol parse (J1 + J2 parse, ten distinct symbols, scaled by 11/10) plus the first-job surplus
   (max(0, J1's overhead − the per-job overhead)). Work outside job walls (process start, guards) is wall-clock only and
   reported separately.
3. **Counts.** The exact Plan A worst case of 1.0.0 §11.3 per cutoff: census, P1 evaluations (centres × 257), P2
   (2,996 centres × 394), 2 × 1,023 slice items and 50 × 256 diagnostic draws per fold (C19, C21, C23; evaluated in the
   next cutoff's round A on its door: 462 slice-detail calls and 50 diagnostic calls on D21, D23, D24), 1,386 jobs and
   3 round processes per cutoff, 29 gate charges per job. Sum before allowance **32,475,807**; the O1 figure 32,813,525
   = ⌈32,475,807 × 1.01⌉ + 12,959 (the 1.0.0 pilot).
4. **Scenarios** on the forecast only (never on actual spend): **expected** (×1, ×1); **evaluation ×1.25**; **BINDING:
   evaluation AND overhead elapsed time ×1.25**. ×1.25 means 25 % longer elapsed time, i.e. throughput × 0.8 (a 20 %
   throughput decrease); a 25 % throughput decrease would be ×1.333 elapsed.
5. **Totals.** Hours = ledger hours (unmultiplied; includes §3) + (evaluation × m_e + overhead × m_o) × 1.01 / 3600.
   Requested = ledger requested + ⌈forecast requested × 1.01⌉. Fresh evaluations and archive hits are not distinguished in
   the forecast (every item is charged as requested).
6. **Decision.** **GO only if the binding total ≤ 49.5 GPU-job hours AND requested ≤ 36,000,000** for the complete O1
   Plan A scope; otherwise **STOP** before any campaign job with quantified alternatives (no switch to Plan B/C). The
   record lists the dispersion of every rate and overhead (observations, minimum, maximum, max/min); a ratio above 1.25
   is flagged — the forecast already uses the maximum observation, which is then more conservative than the minimum ×
   1.25 — and an overhead or rate that cannot be measured at all is a STOP.
7. The record publishes per cutoff and mode the counts, rates, units, source measurements (file + sha256), overheads, the
   three scenarios and the totals; `sizing-AM3.json` is sealed and committed before the first campaign job. Every
   campaign stage reads it validated field by field (A2: plan A, K = 1, 256 draws, finite positive rates and overheads
   for all four doors, multipliers ≥ 1.25, allowance 0.01); a missing or non-finite field refuses.

## 5. Reprojection and drift (replaces the reprojection paragraph of 1.0.0 §11.3)

- **When:** every 25 jobs of a round process, after every round process, and at every cutoff boundary (after `select`),
  appended to `results/plan/reprojections.jsonl`.
- **What:** actual (ledger) + the remaining work — exact where the plans and the previous selection are sealed (pending
  round-A doors with their real census, strata, slices and diagnostics; plan-B remainders; plan-C remainders), the worst
  case otherwise — at the sealed model with multipliers max(1.25, observed drift) per part, + 1 % on the forecast.
- **Drift:** per part (evaluation, overhead), actual / expected over completed campaign jobs, from the per-job timing log
  `results/plan/job-timing.jsonl` (written after each sealed round record) joined to the ledger's complete end rows.
- **Action:** a projection beyond either planning bound stops the round between jobs (exit 3) and the controller stops
  at that safe checkpoint for the owner; a hard limit or the disk reserve is enforced by the launch guard and the in-job
  timer. No relaxation of the model from fast observations (the multiplier never falls below 1.25).

## 6. Storage (replaces the dataset bullet of 1.0.0 §12; the rest of §12 is unchanged)

Free space at AM3 was 235.6 GiB (100 GiB hard reserve, 120 GiB warning). A door group's 462 superset datasets take
≈ 43 GB (D19) to ≈ 95 GB (D24), and a round B writes ≈ 23 GB of raw archives before its close; keeping a cutoff's datasets
through its three rounds would breach the warning. Therefore **every campaign job removes its superset dataset after its
record is sealed and its job is complete** (`--drop-datasets`; the file's sha256 and bytes logged in
`storage/DATASET_ACTIONS.jsonl`); the next job on that door rebuilds it from SD03's pinned prefix files and its
attestation records the dataset sha256 (compared with the log by the analysis tool). The sizing charges the cold overhead
to every job (§4). Completed job archives are compressed with zstd at each round's close (unchanged); peak usage is
measured before each round and reported.

## 7. Code amendment A2 (engineering only; no scientific rule changes)

`results/amendments/A2.json`, chained from A1's digest. Changes: the AM3 chain link (`verifyAm3` inside
`officialGuards`; every AM3 job's identity carries the AM3 freeze's sha256); ceilings of §2; the ledger pairing and
NaN-refusing launch guard (§2); the validated AM3 sizing record (§4.7) and per-job planned hours under its binding model;
the disk estimate `planned × 6,144 + the door's dataset bytes` (the 1.0.0 estimate of 2,048 bytes per evaluation was half
the measured 3,871–4,213); round B's P1 remainder submitted in chunks of ≤ 32,896 items in canonical order (identical
records; a door's remainder can reach 4,375 × 257 ≈ 1.12 M items); round-A records evicted from memory after each round-B
/C job; one ledger end row per job (a post-completion failure is a `note` row); per-job phase timings and parsed symbols
in the ledger; the per-job timing log; the drift check in `round`; the dataset removal of §6; the commands of §8. The
review that motivated several of these is `evidence/am3/REVIEW_A2_PRE_CAMPAIGN.md` (dispositions recorded there).

## 8. Tooling (outside the code digest; `tools/multi-security-d1-pool/sd04/`; tested on fixtures before C19 round A)

- **Controller** `campaign.sh`: a durable fail-fast chain in `systemd-run --user` units inside `msd1.slice` (MemoryHigh
  44G, MemoryMax 48G, MemorySwapMax 0), one official job at a time; per cutoff A → commit → plan-b → commit → B →
  commit → plan-c → commit → C → commit → select → commit → reproject; every command's status tested; a seal is
  committed and the commit verified before the next door; zstd at each round's close; the storage monitor before each
  round; a machine-readable status file; resume = rerun the controller (sealed stages skipped, an unpaired job resumed
  with `--resume` only); exit 3 from a drift check stops the chain; it never continues past SD04 and leaves no watcher.
- **CPU slice replay and chains** (1.0.0 §9.2, §9.4): every official slice row replayed on the TypeScript engine (A04C
  `outer`), the canonical detail hash compared and the risk-envelope values reconciled field by field (hash equality alone
  is not proof); strict support uses the slice-level liquidated principal loss and the boundary-reset liquidated banked
  DD computed by the CPU replay, chained net and marked DD by A04C `chainOfRows`; the continuous banked DD (no reset) is
  report-only. Verified on deterministic fixtures before use (brief §4.1).
- **Analysis, export and ranking** (1.0.0 §14): tested on fixtures with complete chains, abstentions, failures, duplicate
  roles, empty strata, ties and all-plain cases.

## 9. Commands and order (amends 1.0.0 §13)

New commands of `main.ts`: `freeze-am3`, `pilot-am3 timing --door D`, `size-am3`, `reproject --cutoff C [--round R]`
(AM3 rule), `round … [--drop-datasets]` (drift check every 25 jobs and after the round; exit 3 = stopped). Order: commit
→ `code-amendment --id A2` → commit → `freeze-am3` → commit → `pilot-am3 timing` D19, D21, D23, D24 → `size-am3` →
commit → (GO) tooling gates → C19 A → plan-b → B → plan-c → C → select → reproject → C21 … → C23 … → chains/replays
after C23's slices are evaluated on D24 → C24 … → reports. Exact lines: `RUN_COMMANDS.md`.

## 10. Compatibility, deviations and disclosures

- The 1.0.0 pilot records, the A1 amendment, the original freeze and the STOP sizing stay valid history; the amended
  sizing uses the 1.0.0 pilot's batched calls as additional observations. The code digest moves only through sealed
  amendments (A1 → A2); the AM3 freeze pins the A2 digest, and a later amendment must chain after it.
- `STANDARD_ADOPTION.json` is not rewritten (SD03 AM1 precedent: the preflight pins its declaration); the budget and
  standard-relevant deviations of AM3 are recorded here and in `AMENDMENTS.md` AM3: **DV1** the GPU-hour ceilings 24 →
  55 h (plan 21.6 → 49.5 h) by owner decision S4-3; **DV2** the sizing rule of §4 replaces 1.0.0 §11.3 by owner decision
  S4-2; **DV3** the supplemental timing confirmation of §3; **DV4** per-job dataset removal (§6) instead of removal after
  a door group's last use.
