# MSD1-SD04 — Amendments

Amendment log of PROTOCOL.md 1.0.0. The protocol is frozen by `results/protocol-freeze.json`; it is never edited after
the freeze. A change after the freeze is recorded here (id, date from the clock, reason, scope, effect on budgets and
records) before it takes effect; a code change after the freeze also needs a sealed code amendment
(`results/amendments/A<n>.json`, chained from the frozen code digest). Disclosures of as-run events (incidents, retries,
storage actions) are recorded here too.

**Head: AM4** (living pointer: this paragraph is the only text of this file that is ever rewritten — it names the
amendment in force; every section below it is append-only. PROTOCOL.md 1.0.0 and `PROTOCOL-1.1.0.md` unchanged; amended
protocol `PROTOCOL-1.2.0.md` frozen by `results/protocol-freeze-AM4.json`, chained to `results/protocol-freeze-AM3.json`
and through it to `results/protocol-freeze.json`.)

## AM1 — 2026-12-12 — incident I1 (the interruption test did not interrupt) and code amendment A1

- **What happened.** The pilot chain (unit `sd04-pilot`, started 2026-12-12T16:05:29Z) sealed pilot-negative,
  pilot-D19, pilot-D24, pilot-D19-rerun and pilot-D24-rerun (both reruns identical to their references). The
  interruption test `pilot-D19-stop` requested a stop after 150 fresh evaluations, but its 281 items were one call that
  fit one GPU batch: the pool lets the batch in flight finish, the call returned complete, and the test failed closed
  ("the interruption test did not stop"; job `sd04-pilot-D19-stop` ended `complete`, 281 requested + 29 gate charge,
  12.8 s, ledger-counted). No record was sealed for the step; the chain stopped.
- **Code amendment A1** (`results/amendments/A1.json`): the interruption test's items run in sequential calls of 64
  (a requested stop then takes effect at the next call, `GpuPool.run`), under the new job name
  `sd04-pilot-D19-stop-r2` (the first job's name is taken; a job is never overwritten). Test-only: no scientific rule,
  stage, record schema, count or budget rule changes; the other pilot records stand.
- **Budget effect:** the failed test's 310 requested and 12.8 s are counted; the rerun adds ≤ 281 + 2 × 29 requested.

## AM2 — 2026-12-12 — sizing STOP and as-run disclosures (no protocol change)

- **Sizing decision STOP** (`results/plan/sizing.json`, sealed 2026-12-12T16:10:18Z; PROTOCOL.md §11.3 as frozen): no
  ladder plan fits ≤ 36 M requested AND ≤ 21.6 GPU-job hours (Plan A 32.81 M / 114.8 h; B 31.19 M / 113.3 h; C 31.17 M /
  113.2 h). Per brief §6 and G4 the study stops before the campaign with quantified options (`NEXT.md`); no round was
  launched, no frozen rule, ceiling, plan bound or coverage was changed, and no reserve was spent.
- **Post-STOP diagnostics (purpose `diagnostic`, no evaluation, not official):** `tools/multi-security-d1-pool/sd04/
  door_timing.ts` (opened the D19 and D24 symbol doors eight times to time the 5-symbol door parse; logged in
  `results/doors.jsonl` with purpose "door timing (diagnostic)"; training doors only, ≤ 2024-12-31),
  `options.ts` (counts and projections from the sealed pilot and sizing records; `analysis/options.json`) and
  `listings.ts` (POOL_BANKS, RANKINGS enumeration, `analysis/subsets.csv`, `analysis/pool-banks.json` from SD03's
  sealed banks). They are outside the code digest (the import closure of `main.ts`, still `c75e7e0d…`) and use no SD04
  score; the options use throughput and counts only (PROTOCOL.md §11.1).
- **Disclosure D-a (sizing record field):** `sizing.json` lists `sessions` D21 = D23 = 0 (doors not opened by the
  pilot); its interpolation used the code fallback 1,510 / 2,011 sessions, the actual counts are 1,511 / 2,012 (SD03's
  door log). Effect on any projection < 0.1 %; the decision is unaffected (`options.ts` reproduces Plan A as 114.78 h
  with the actual counts against the sealed 114.77 h).
- **Disclosure D-b (frozen rule conservatism):** the frozen rule charges (i) the census at the worst observed shape — a
  latency-bound call of 25 two-book items (0.045–0.057 s per evaluation) — while every round submits a door's census in
  one batched call (`stages.ts`; measured 0.0010–0.0016 s per evaluation at 2,000 five-book items), and (ii) per-job
  overheads measured in fresh processes (door parse + gate), while `round` runs all doors of a round in one process
  (`stages.ts runRound`; symbol doors memoized), so a campaign job pays the gate only (a second in-process session at
  D19: 6.31 s against 11.46 s fresh). Even with both corrected the frozen design needs ≈ 36.9 GPU-job hours (> 24 h
  ceiling), so the STOP does not depend on this conservatism. A resumed plan needs an owner-approved amended rule.
- **Disclosure D-c (tooling not built):** the campaign chain script, the CPU detail-identity replay tool and the
  analysis/export tools (PROTOCOL.md §9.2, §9.4, §12) were not written, because the study stopped before they were needed;
  a resumption must build and test them on pilot-schema fixtures before its first round.
- **Disclosure D-d (storage):** the six pilot job archives were compressed with zstd at close
  (`tools/multi-security-d1-pool/sd04/jobzstd_sd04.py`, a copy of SD03's helper with the SD04 root; restore-tested;
  actions in `storage/JOB_ACTIONS.jsonl`). The two superset datasets (`cache/datasets/D19`, `D24`; 286 MB,
  reproducible from SD03's pinned prefix files) are kept for a possible resumption (PROTOCOL.md §12 removes a door's
  datasets after their last use, D19 after C19 round C and D24 at the end; neither stage ran).


## AM3 — 2026-12-12T19:39:09Z — owner-authorized O1 continuation (PROTOCOL 1.1.0; code amendment A2)

- **Authorization.** The owner reviewed the SD04 STOP handoff and stated: **“I agree with your recommendations. Please
  create a downloadable prompt for Claude.”** The continuation brief `brief/CONTINUATION_O1_AM3.md` (29,717 bytes,
  sha256 `b6f7ab012ffeb3fe58a68af1643afd0ab3e80336d17731766a53e07ec2e4736c`) records decisions S4-1 to S4-5: scope O1 =
  the full frozen design at Plan A (K = 1, 256 diagnostic draws); a corrected batched/in-process sizing model; hard
  ceilings **55 GPU-job hours AND 40,000,000 requested**, planning **49.5 h AND 36,000,000**; no new GPU capability;
  SD04 before SD05/A05.
- **What changes** (`PROTOCOL-1.1.0.md`, a delta over 1.0.0; 1.0.0 is unchanged and keeps governing everything else):
  §2 the GPU-hour ceilings (24 → 55 h; plan 21.6 → 49.5 h; the evaluation ceilings unchanged) and two accounting
  corrections (ledger pairing of resumed jobs; NaN-refusing guards); §3 a supplemental timing confirmation (16 jobs,
  131,532 requested, ≤ 250,000 and ≤ 0.5 h, timing only, namespace `results/pilot-am3/`); §4 the amended sizing rule
  (shape-specific batched rates, slice modes per call, per-job and per-process overheads, binding scenario evaluation AND
  overhead × 1.25, + 1 %, + actual spend; GO only at ≤ 49.5 h AND ≤ 36 M); §5 reprojection with drift every 25 jobs,
  after every round and at every cutoff boundary; §6 per-job removal of the superset dataset (storage); §7 code amendment
  A2; §8 the campaign tools; §9 commands.
- **What does not change:** the universe, banks, economics, risk policy, enumeration, census, strata and quotas, the
  instruments, Q1–Q6, the band/runner-up/promotion rules, selection, slices, chains, diagnostics, the CPU identity and its
  cap, causality and reporting. No Plan B/C, no scope option O2–O9, no reserve spending.
- **Why the 1.0.0 freeze is not edited:** the guards now verify an amendment chain — the original freeze (its sha256),
  PROTOCOL.md 1.0.0 (its frozen hash), the AM3 link (`results/protocol-freeze-AM3.json`: PROTOCOL-1.1.0.md, the brief,
  the code digest and the code amendments) — and every AM3 job carries the AM3 freeze's sha256 in its identity.
- **Code amendment A2** (`results/amendments/A2.json`, chained from A1's `c75e7e0d…`): the engineering of PROTOCOL-1.1.0
  §7. An independent pre-campaign review (`evidence/am3/REVIEW_A2_PRE_CAMPAIGN.md`) found no defect in the scientific
  logic and four guard/accounting defects, fixed in A2 (ledger pairing, NaN-refusing guards with a validated sizing
  record, the disk estimate, chunked round-B P1 calls) plus memory/cosmetic items; one finding (a failed slice record
  aborts the next round A) is kept fail-closed by design and disclosed.
- **Budget effect:** none by itself; the timing confirmation's spend counts inside the AM3 budgets. The original sizing
  decision (STOP) and its record stay sealed history; `results/plan/sizing-AM3.json` is the decision in force once sealed.
- **Deviations** (standard-relevant; `STANDARD_ADOPTION.json` is not rewritten, SD03 AM1 precedent): DV1 GPU-hour
  ceilings 24 → 55 h; DV2 the sizing rule; DV3 the supplemental timing confirmation; DV4 per-job dataset removal.

### AM3 as-run (disclosures; no amendment)

- **Timing confirmation complete** (2026-12-12, unit `sd04-am3-timing`, 19:40:27Z → 19:48:20Z, every step exit 0). It sealed
  `results/pilot-am3/timing-D19/D21/D23/D24.json`: 16 jobs, 131,532 requested, 0.1258 GPU-job h (sublimits 250,000 and
  0.5 h).
- **Amended sizing decision: STOP** (`results/plan/sizing-AM3.json`, sha256 `a44d74f4ec20bf05487c30ac5f5448368d4eb8e4cf5b43ef7745230eb8118c42`). The binding forecast is
  50.508 GPU-job h, over the 49.5 h planning bound by 1.008 h (expected 40.439 h; evaluation × 1.25 45.695 h). Requested
  is 32,945,057 ≤ 36,000,000. Both are within the hard ceilings of 55 h and 40,000,000. An independent recomputation
  (`evidence/am3/sizing-independent.json`) gives 69/69 equal figures. By the brief (§5, §7) no campaign job runs: no Plan
  B/C, no raised limit, no rule change. The alternatives A1–A6 are quantified for the owner in `continuation-o1/NEXT.md`
  (recommended A1: planning bound 51.0 h).
- **§4.1 verification** (CPU, purpose diagnostic): 32/32 synthetic fixture tests. A real-data fixture on the 4 sealed
  pilot-D24 slice items gives detail-hash identity 4/4 and slice semantics OK (`evidence/am3/replay-fixture.json`).
  Envelope reconciliation on real rows is pending (the pilot rows carry no envelope).
- **Storage:** the 16 timing archives are zstd-compressed, verified and restore-tested (`storage/JOB_ACTIONS.jsonl`). One
  pre-existing dataset was removed before the timing pilot (`storage/DATASET_ACTIONS.jsonl`). 2.0 GB of rebuildable
  superset datasets stay git-ignored in `cache/datasets/`. Free disk is 234 GiB.
- **Incidents:** none.

## AM4 — 2026-12-12T21:36:02Z — owner-authorized planning bound 53.0 h (PROTOCOL 1.2.0; code amendment A3)

- **Authorization.** The owner reviewed the AM3 STOP handoff (`continuation-o1/`, ZIP `0baf14e5…`) and the recommendation
  to keep O1, raise the GPU-job planning threshold to 53 hours, keep the 55-hour hard ceiling and proceed without further
  timing pilots, and stated: **“I’m not concerned about the time. Please proceed with creating and providing a
  downloadable prompt for Claude.”** The resulting brief `brief/CONTINUATION_AM4.md` (50 lines, 13,799 bytes, sha256
  `c531d6a8923f5dcf1901a7afcafeb14928151c1c381a98f2aed71738ca23969b`) authorizes alternative A1 of `continuation-o1/NEXT.md`
  **modified to 53.0 h** (A1 proposed 51.0 h).
- **Interpretation.** An administrative resource amendment, not a scientific change: the owner does not want time
  minimized at the expense of coverage, so the full O1 / Plan A screen proceeds (all 1,023 subsets, four cutoffs, every
  frozen bank member, census 4,621,056, K = 1, 256 diagnostic draws). Only the GPU-job planning bound changes, 49.5 → 53.0
  h. The hard ceilings (55 GPU-job h, 40,000,000 requested) and the 36,000,000 planning bound are unchanged; the original
  10 % time reserve is superseded (2 h remain between 53 and 55); the evaluation reserve is unchanged; no further increase
  is authorized. All figures stay cumulative from the start of SD04 (at AM4: 23 sessions, 144,491 requested, 0.1645 h;
  `results/ledger.jsonl` unchanged since `size-am3`). A wall-clock delay or an expected-time forecast alone is not a stop.
- **What changes** (`PROTOCOL-1.2.0.md`, a delta over 1.1.0): §2 the planning bound; §3 the AM4 sizing decision
  `size-am4` (the same sealed inputs as `sizing-AM3.json`, hash-checked; the identical model, refused unless equal; GO only
  at binding ≤ 53.0 h AND requested ≤ 36,000,000; expected figures 40.439 / 45.695 / binding 50.508 h, 32,945,057
  requested); §4 every official stage verifies the AM3 and AM4 chain links, and every campaign stage (rounds incl.
  `--resume`, plan-b, plan-c, select, reproject, the drift checks) also the sealed GO record bound to the AM4 freeze; the
  reprojection rule is unchanged and compares with 53.0 h / 36 M; §5 code amendment A3; §6 the real-data CPU/GPU risk
  reconciliation checkpoints the brief requires (R1a census whole-run metric values at the first round-A record of every
  cutoff; R1b detail identity and metric values of the first P2 centres in round B; R2 slice-level envelope and chain
  semantics at the first C21 round-A record; fail closed; ≤ 230 CPU subjects inside the 5,000-subject cap); §7 the
  commands and the controller order.
- **What does not change:** everything scientific (universe, banks with their emergency and hold-cap settings, economics,
  risk policy, enumeration, census, strata, quotas, instruments, Q1–Q6, band/runner-up/promotion, selection, slices,
  chains, diagnostics, CPU identity, causality, reporting), the sizing model, the reprojection mechanism, the storage rules.
  No Plan B/C, no scope reduction, no new engineering of the evaluation or GPU capability, no COPX, technology or Growth
  candidates, no cooldown. The AM3 timing records, both STOP sizings, the earlier freezes and amendments A1/A2 stay sealed
  history and are not rerun.
- **Code amendment A3** (`results/amendments/A3.json`, chained from A2's `600c3579…`): `PLAN_GPU_JOB_HOURS` 53 and the AM4
  identity, the AM4 chain link, the AM4 sizing reader and validator, the campaign guard, `freeze-am4`/`size-am4`, tests
  (PROTOCOL-1.2.0 §5). The AM4 freeze pins its digest and links from the AM3 freeze.
- **Operational effect disclosed in advance.** The R1a/R1b checkpoints split round A (and round B) of each cutoff into a
  one-job process and a process for the rest; each extra round process re-parses its first job's symbols (≤ 25 s per
  process under the sealed model), a few minutes over the campaign, inside the projections.
- **Budget effect:** none beyond the bound. The decision in force becomes `results/plan/sizing-AM4.json` once sealed.
- **Deviations** (standard-relevant; `STANDARD_ADOPTION.json` not rewritten; retained pinned standard 5.0.0): **DV5** the
  GPU-job planning bound 49.5 → 53.0 h by the owner's AM4 decision (the time reserve superseded), beside DV1–DV4.
- **Living head pointer.** The head paragraph at the top of this file now names AM4. It is the only rewritten text; the
  file is otherwise append-only. The AM3 freeze's `amendmentsLog.sha256AtFreeze` (`86fe8f50…`) is reproduced by restoring
  the AM3 head paragraph and hashing the file's first 8,660 bytes (through the AM3 entry, before "AM3 as-run"; checked
  2026-12-12, recorded in VERIFY.md).

### AM4 as-run (disclosures; no amendment) — recorded 2026-12-12T22:14:10Z

- **Campaign launched and stopped by the frozen reprojection rule after one job.** The controller
  (`tools/multi-security-d1-pool/sd04/campaign.sh`, unit `sd04-campaign`, 2026-12-12T22:05:15Z) ran PROTOCOL-1.2.0 §7
  step 1, `round --round A --limit 1 --drop-datasets` at C19. The job `sd04-C19-A-DE_GDX_IBB_XME_XLB` completed and was
  sealed: `results/C19/A/DE_GDX_IBB_XME_XLB.json.gz`, sha256 `280473d9…`, 3,750 census rows. It made 7,334 fresh
  evaluations in 16.7 s wall. The reprojection that `round` runs after every round process (1.1.0 §5) then gave
  **60.17 GPU-job h** against the 53.0 h bound. Requested was 32,921,598 ≤ 36,000,000. `round` therefore exited 3 and the
  controller stopped at that safe point **for the owner** (1.1.0 §5), at 2026-12-12T22:05:36Z.
- **Cause: a one-job drift sample that includes the cold symbol parse.** The drift is computed over completed campaign jobs
  (1.1.0 §5; `am3.ts` `driftOf`). After this one job:
  - **Evaluation:** 0.459 (4.624 s actual vs 10.078 s expected).
  - **Overhead:** 1.753 (12.076 s vs 6.890 s). The 12.076 s is the job's wall time minus its evaluation calls, so it
    includes the job's own **door phase of 4.955 s**: the cold parse of its five symbols. The sealed model does not count
    that parse in the per-job overhead (6.890 s = the maximum over the timing jobs, parse excluded). It charges the parse
    per round process instead (`parse D19` 10.19 s + `first D19` 0.303 s).
  - **Like for like:** with the parse removed, the overhead drift is 1.034. Against the per-job overhead plus the
    first-job surplus it is 0.990.

  The multiplier max(1.25, 1.753) = 1.753 was applied to all 19.06 h of remaining modelled overhead. Under the same rule
  with the overhead multiplier at its 1.25 floor, the projection is **50.49 h** (fits; margin 2.51 h). The overhead
  multiplier that would just reach 53.0 h is 1.380.

  The one-job process exists because of the AM4 checkpoint design (PROTOCOL-1.2.0 §7 step 1, for R1a). Every later
  reprojection averages over hundreds of jobs, so the effect of a single cold parse is limited to this first sample. This
  interaction was not anticipated: the controller fixtures stub the reprojection. The figures are recomputed in
  `continuation-am4/NEXT.md`. No rule, model, bound or code is changed. The controller does not resume without the
  owner's decision (`continuation-am4/NEXT.md`).
- **R1a C19 reconciled** (PROTOCOL-1.2.0 §6; CPU, purpose `diagnostic`): 48/48 census rows of the sealed record (sizes 4
  and 5; the five-symbol door's record holds the subsets of DE+GDX+IBB+XME+XLB that the canonical door assignment gives it).
  1,095/1,095 compared fields are bit-identical, including the GPU whole-run envelope fields; the largest dollar difference
  is $0. It took 96 CPU engine runs in 15.5 s. Record `results/recon/R1a-C19-DE_GDX_IBB_XME_XLB.json`, sha256
  `b94852cb…`; CPU ledger `results/recon/cpu-ledger.jsonl`. 48 of the 5,000 CPU subjects are used. This is the first
  real-data CPU/GPU envelope parity evidence on an official scored record. It is whole-run only; R1b and R2 are pending.
- **Spend after the stop:** 24 job sessions (23 before AM4 + 1 campaign job), 151,854 requested (with gate charges),
  0.1691 GPU-job h (`results/ledger.jsonl` sha256 `657a517f…`).
- **Storage:** the job's 93,156,360-byte superset dataset was removed after sealing (`storage/DATASET_ACTIONS.jsonl`);
  free space is 233.9 GiB. The round was not closed, so no zstd archive was written; the job's raw state stays
  git-ignored.
- **Tooling correction:** the controller now commits each campaign job's GPU attestation
  (`results/gpu-attestations/sd04-*`, a directory shared with other studies; only `sd04-*` files). A fixture test was
  added (10/10). The C19 A1 attestation was committed by hand in `9d7ca316`. The controller is outside the code digest;
  no official stage was rerun.
- **Incidents:** none. No CPU fallback. No data after 2024-12-31 (this job and R1a read only the D19 prefixes, last row
  2019-12-31).

### AM4 owner decision S6-1 (D1: resume unchanged) — recorded 2026-12-13T06:30:33Z

- **The owner's words** (chat, 2026-12-13, after the AM4 stop handoff `continuation-am4/`): "Resume the SD04 AM4 campaign
  under D1. Complete the full O1 / Plan A campaign through Gate D3 without further routine approval requests. Preserve all
  scientific requirements, reconciliation checkpoints, sealed evidence and authorized hard resource ceilings. Execution
  time is not a primary concern. Prioritize correctness, research quality and completing the full campaign."
- **Effect:** the controller is relaunched with its original command (`RUN_COMMANDS.md`, "AM4 stop and resume"). The
  following are unchanged: the protocol (1.2.0), the code (A3 digest), the AM4 freeze, the sizing record
  `sizing-AM4.json`, the planning bounds (53.0 h, 36,000,000), the hard ceilings (55 h, 40,000,000), the reprojection
  and drift mechanism, the reconciliation checkpoints R1a/R1b/R2 and every scientific rule. Sealed steps are not rerun:
  the C19 A1 record and R1a are reused.
- **Live gates:** the reprojection still runs every 25 jobs, after every round process and at every cutoff boundary, with
  max(1.25, observed drift). A projection beyond 53.0 h or 36 M still stops the controller at a safe point (exit 3) for
  the owner. Only the exit-3 stop of 2026-12-12T22:05:36Z is resolved by this decision; any later exit 3 is a new stop.
- **Not a protocol amendment.** This is an owner decision under PROTOCOL-1.1.0 §5 ("the controller stops at that safe
  checkpoint for the owner"). No new freeze, no code amendment, no deviation.

### AM4 as-run: chains heap (operational; no amendment) — recorded 2026-12-14T16:17:37Z

- **What happened:** the controller completed C19, C21, C23 and C24 through "reproject C24" (2026-12-14T11:39:27Z,
  `55c9980d`). Its next step, `replay.ts chains` (CPU, purpose diagnostic, no evaluation), aborted at 11:51:25Z with
  "Ineffective mark-compacts near heap limit … JavaScript heap out of memory" (exit 134). The controller committed "stop
  at chains (exit 134)" (`c5358b60`) and ended. No chronology output was written
  (`evidence/am4/chains/chains-oom-excerpt.log.txt`).
- **Cause (measured):** `chains` keeps every parsed fold replay file in memory for the whole run: 12,133,197,605 bytes of
  JSON (C19 8.27 GB, C21 3.17 GB, C23 0.69 GB), parsed at about 1.04 bytes of heap per byte. That is about 12.6 GB,
  above the controller's fixed `--max-old-space-size=12288` (`evidence/am4/chains/memory-probe.txt`). Exit 134 is not a
  gate (3, 4, 6, 7, 8). Rerunning the identical controller command would have failed the same way.
- **Rerun:** the identical command, with `replay.ts` unchanged and only `--max-old-space-size=24576`, run once as unit
  `sd04-chains` inside `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0, the authorized ceilings) from
  2026-12-14T16:01:22Z to 16:16:51Z, Result=success. It sealed `results/chronology/chains.json.gz` (`4da7e75b…`,
  committed `18490881`). Counts: strict 8, legacy-only 12, unsupported 184, incomplete 819, blocked 0
  (`evidence/am4/chains/chains-rerun.log.txt`).
- **Not an amendment.** The following are unchanged: every rule, input, sealed record and selection; the protocol; the
  code digest (`replay.ts` is outside it); and every ceiling. The heap is an operational parameter of a diagnostic CPU
  step, set inside the authorized memory ceiling. The relaunched controller skips "chains" because the sealed file
  exists, and records "controller complete".
- **Incidents:** none beyond this stop. No CPU fallback (chains evaluates nothing). No data after 2024-12-31.
