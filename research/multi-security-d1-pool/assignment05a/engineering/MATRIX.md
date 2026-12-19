# MSD1-A05A engineering — completed / partial / blocked / pending matrix

Against `../brief/CONTINUATION_2026-12-19_ENGINEERING_COMPLETION.md` (sha256 `8918f8fd…`) and the independent review
(`review/A05A_PREP_independent_review.zip`, `3a284170…`). Machine-readable twin: `MATRIX.json`.

**Status words**
- **completed**: done and verified offline.
- **partial**: done offline; a real-data or owner step remains.
- **blocked**: cannot proceed without something outside this session's authority.
- **pending**: awaits the owner's decision.

**Evidence kinds**
- **R**: independently reproduced here.
- **A**: recorded Apollo evidence (real systemd units, real cgroups, disposable roots).
- **M**: mock or fixture test.
- **D**: model or document.

**Spend in this assignment: 0 requested evaluations, 0 GPU-job seconds, 0 market-data reads.**

## The brief

| § | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Accept the verified preparation work and leave its campaign terminal | completed | `msd1-a05a-prep` complete and untouched (`campaign.py status`) |
| 1 | P-E1 amended: E1+E2+E3 together (TS backend, seed importer, worker safeguards, acceptance harness); all offline acceptance | completed offline | `src/multi-security-d1-pool-a05a/` (TS 44/44); `runner_v2.py` (20/20); integration 7/7; `e2e_v2.py` (A); regressions 39/39 [M, A, R] |
| 1 | Real acceptance: 0 / 0 / no data until an itemized approval; one concise decision request | **pending** | request sent 2026-12-19T11:52:50Z (`acceptance/DECISION_REQUEST.md` `8be50af2…`, `ACCEPTANCE_REQUEST.json` `73c686f3…`). No answer, so nothing ran |
| 1 | G3b deferred; revise and price the pilot only | completed | `pilot/PILOT_SPEC.v2.json`, `FORECAST.v2.json`, `PILOT_V2.md` [D]; inert, nothing queued or reserved |
| 1 | D-R1: A04D preserved, corrected measure added, no replay of 612 subjects | completed (library) / **pending** (path retention, see §5) | `risk/MEASURE_B.md` [M] |
| 1 | ALT6 resolved by the CSV; arm-leader confirmation approved within the limits | completed | `alt6/alt6-reconciliation.json` (6/6, 0 disagreements) [R]; ER-14, priced 283,680 [M] |
| 2 | Isolated D1 worktree and focused commits; user's checkout and main untouched; no force push | completed | worktree branch `work/msd1-a05a-eng`; the user's checkout stays at `b05367f0` |
| 2 | Watchdog left protecting existing work; changed tooling tested on disposable roots; a new snapshot documented for approval | completed / **pending** (install) | `6726b14b0120aa4c` unchanged; HG-2 not installed (`hostguard/HG2_UPGRADE.md`); the handoff campaign runs from `6726b14b` |
| 2 | Verify `9e098b6e`, `a8029ee1`, `b05367f0`, the prior ZIP `5ea4e9a4…`, ledger closure, watchdog identity; never overwrite handoffs | completed | checkpoint "Verified at start"; the new ZIP has a new unique name |
| 2 | Review ZIP sha256 and SHA256SUMS; scripts inspected; probes reproduced unchanged on the pinned version; SD05 inputs verified; outputs preserved | completed | `review/REPRO.md`, `review/repro/outputs/` [R] |
| 2 | Component (mocked) vs integrated findings distinguished; disagreements documented | completed | `review/REPRO.md` |
| 2 | Regressions frozen before repair; run on old and new | completed | `regressions/FREEZE.json` (39); old 10 PASS / 29 FAIL; repaired 39/39 (`repaired-622bcb03.json`; rerun at `aa128d4c`: 39/39) [R] |
| 3.1 | Accounting: complete schemas, bijective binding (attempt ↔ reservation ↔ usage ↔ settlement ↔ result ↔ inputs), rejections, abandoned and failed attempts charged, rechecks, seals at use, matrix validation | completed offline | `runner_v2.py`; `tests/test_runner_v2.py`; R01–R16 regressions; e2e t1 (campaign ledger) [M, A] |
| 3.2 | Crash safety at every boundary; exactly once or block; exact search continuation; no double billing; holds survive restart; no gate crossing | completed offline | 11 boundaries × 2 jobs; torn journal; double crash; holds survive restart; owner gate closes the ledger; worker kill (integration); stage-unit SIGKILL (e2e t2) [M, A] |
| 3.3 | Host guard: essential cgroup files fresh and valid; each omission alone and together; stale and invalid values; races; lifecycle evidence; fail closed; E3 at job and batch boundaries | completed offline / **pending** (HG-2 install) | campaign HG-2: 18 tests; TS E3: `tests/guard.test.ts` 20/20, integration (missing `memory.peak` fails closed, holds latched), e2e t1 (real cgroup v2 files of disposable units) [M, A] |
| 3.4 | Integrity: successor records, recursive nested pins with negatives, attribution 39/0 and 34/5, skipped tests distinguished, storage helpers in the handoff | completed | `integrity/PINS.v2.json`, `nested-pins.v2.json`, `pins.py` (9 tests), `verify_gate_sd05.attribution.v2.json`; `tests/*.output.txt` (258 OK, 2 skipped and run separately 2/2); ZIP includes `tools/storage/` [R, M] |
| 4 | TS core through officialRunner → openOfficialGpuSession → GpuPool → EvalLab → openJob; dispatch disabled by default; fail closed without authority or attestation | completed offline / **partial** (device) | `npm run msd1-a05a`; runner_v2's official child = that script (test); refusals before any write (integration) [M]; the official device path is unexercised (EA) |
| 4 | Whole flow: search, confirmation, causal replay, diagnosis, storage, sealed analysis | completed offline | search (Sobol, rungs, NSGA-II, refinement, selection), confirmation (394 per centre, stresses, families), causal reruns (ER-12, ER-16), slice rows, §5.9 neighbourhoods, sealed selections, analysis [M, A] |
| 4 | Reporting: the study report generator (chains C19→C24, strict/legacy/flat, continuous risk with both measures, concentration, per-arm, like-for-like benchmark) | **partial** | per-arm report (`armLeaderReport`), analysis summary and measure-B library exist; the integrated report generator is still to be built **before the campaign's analysis** (not needed for EA or the pilot) |
| 4 | Scope: 60 compositions, universe, ≤ 5 books, $100k / 11 % / 5 bps, joint genes, hold cap, emergency OFF/ON and 975/1/100; 720 + 240 jobs; 50,000 core | completed | job matrix validated (720/240/60, seeds, negative mutations); `context.ts` schedule = PROTOCOL §7.1 |
| 4 | Underspecified choices resolved prospectively; material changes escalated | completed / **pending** (confirm) | `ENGINEERING_RESOLUTIONS.md` ER-1…ER-17; ER-4, ER-5, ER-6, ER-9, ER-16 flagged for confirmation |
| 4 | Data: pinned SD03 prefixes only; wrong, truncated or later inputs, prefix invariance and future-seed rejection tested offline; cutoff-specific seed manifests | completed offline | `doors.ts` and tests (synthetic); seed manifests (10,696 seeds, 0 rejected); later-cutoff refusal [M] |
| 5 | A1, Q1–Q6, pooled ten, plain protection and composition primary unchanged and reproducible | completed | TS `select.ts` = Python `selection.py` (12/12); the runner checks primaries agree; the supplement leaves the pooled result unchanged (test) [M] |
| 5 | Supplementary within-arm leaders: segregated, report-only, no backfill, statuses distinguished, priced | completed | ER-14; `armLeaderReport` statuses (qualified, failed, unconfirmed, abstained, in-pooled-*) [M] |
| 5 | re-40-25-25@1.0.0 unchanged | completed | `fitness.ts` LIMITS (unchanged constants) |
| 5 | Measure B: definitions, +80/+60/+100 → 0/0, independent single-pass ledger, all cases, rounding inversion, 37 empty C23 paths, no "independent recovery" label | completed | `risk/MEASURE_B.md`; `test_measure_b.py` 14/14; 3,000 random chains; TS twin 3/3; `c23-empty-paths.json` [M, R] |
| 5 | Retain boundary state, paths and prefix results for both bases **in future runs** | **pending** | Per-session paths are produced inside the accepted evaluation path (`src/d1-pools/evaluate.ts` → `src/vg-l0-risk-metrics/metrics.ts` `portfolioPath`, evaluation-manifest files) and are not returned. Option (a): return them, a §2 full parity cycle. Option (b), recommended: a report-only CPU diagnostic replay (purpose `diagnostic`) of each sealed composition primary's slices, after each seal, on the same pinned doors; it needs the owner's approval and its own limits |
| 6 | Apollo safeguards (passive observation, D1-owned paths, low priority, ≤ 8 workers, 44/48 GiB, zero swap, admission, holds, reserves, no second watchdog, no automatic retry of safety failures) | completed for this work | every helper ran in `d1eng.slice` scopes with nice 10, idle I/O and MemorySwapMax 0; no VM or guest inspected; the watchdog unchanged; E3 + HG-2 implement the runtime rules [A] |
| 7 | Offline tests: regressions, RF1, release compatibility, faults, restart, reconciliation, fixture rehearsal through reports, packaging and gate; ambiguous launches, enumeration failure, corrupt tails, stale supervision, exhausted retries, overrun, invalid usage | completed offline | campaign suite 258 (e.g. `test_idempotent_retry_of_an_ambiguous_settlement`, `test_reconcile_unknown_enumeration_prevents_work`, `test_probe_missing_tail_stops_before_duplicate_work`, `test_stale_missing_and_oom_are_critical`, `test_original_five_attempt_exhaustion_unchanged`, `test_overrun_recorded_truthfully_with_incident`, `test_snapshot_carries_engine_and_old_snapshots_verify`); runner `test_usage_faults_fail_closed_and_charge`; e2e t1/t2 [M, A]. RF1 and the real-systemd acceptance harness were run at preparation on `6726b14b`; they were **not rerun** for HG-2 (disclosed) |
| 7 | Parity branch from the actual diff | completed | `parity/PARITY_BRANCH.v2.json`: **neither §2 nor §2a** (0 evaluation-manifest, 0 enforcement files) [R] |
| 7 | Line-item acceptance request: subjects, data, CPU-reference mini-optimization, coverage, charges, maxima, CPU and wall time, storage, retries, stops; P-E1 vs P4/G7 resolved | completed | `acceptance/ACCEPTANCE_REQUEST.json` (EA-0…EA-5: 7,968 requested, 13 GPU jobs, 1,170 GPU-job s, 8 prefix files) |
| 7 | Acceptance only after express approval, as a separate acceptance-only manifest with a hard gate | **pending** | nothing launched, queued or reserved |
| 8 | Inert pilot v2 with regenerating code; P0–P7 and PA mapped; P3/P4/P5 resolved; matched PA sequence ≥ 300 s; forecast from job boundaries; 38,865,156 / 39,253,808 reconciled; §7.3 margins | completed | `pilot/` [D] (central +83,201.46 s; conservative −10,443.96 s at prior 0) |
| 9 | Roadmap, recovery and decision records; this matrix; storage lifecycle; one uniquely named verified ZIP attached; stop at the gate | completed at handoff | `DECISIONS.v2.json`; study ROADMAP; checkpoint; zero-budget handoff campaign with `storage-maintenance` → Gate A05A-ENG-READY |

## The independent review

| Review finding | Reproduced | Status | Where |
|---|---|---|---|
| §1 the pilot's amendments pin matches only 2,250 bytes before O2 | yes (Q02) | repaired (successor + recursive checker) | `integrity/`, `pins.py` |
| §1 attribution undercount by 3 | yes (Q03) | repaired; root cause: the v1 key truncated at `:` | `integrity/verify_gate_sd05.attribution.v2.json` |
| §2 runner accepts empty, duplicate, wrong and changed records | yes (R01–R16) | repaired (runner v2) | `runner_v2.py`, regressions |
| §3 missing cgroup files leave the verdict ok | yes (H01–H07) | repaired (HG-2, not installed; E3 TS guard) | `tools/campaign`, `guard.ts` |
| §3 the ≈ 46.5 GiB baseline cannot admit a 44 GiB stage + 8 GiB | yes | sizing constraint, kept in the request and the pilot | `ACCEPTANCE_REQUEST.json`, `PILOT_V2.md` |
| §4 plain protection p1 vs within-plain winner p2 | yes (Q01) | supplementary confirmation implemented as directed | ER-14 |
| §5 GapAware split 20 vs unsplit 0 | yes (Q00) | corrected measure B gives 0 / 0 | `risk/MEASURE_B.md` |
| §6 pilot sizing items (retries, P4, P5, PA overlap) | n/a (no probe) | repriced | `pilot/PILOT_V2.md` |
| The archive lacks both storage helpers | yes | included in the engineering ZIP | `tools/storage/` |

## Disclosures

- **Corrected before commit:** a THRESHOLDS sha256 typed from memory into `main.ts` (replaced by the file's real hash,
  `bd04a374…`), and an estimated time in the checkpoint (replaced by clock times).
- **Corrected after commit:** `runner_v2.py`'s official child had started `main.ts` directly rather than through
  `src/gpu-backend/officialRunner.ts` (fixed in `721b0f08`, test added). No official run has ever happened.
- **Rehearsal attempt 1** was refused by the campaign tool's manifest validation before any stage ran (storage root
  outside `research/`; no checkpoint verifier for `continue`). Its evidence is preserved in
  `evidence/e2e-v2/attempt-1-manifest-refused/`, and the fix is in `f116bdf1b`.
- **Rehearsal attempt 2** (2026-12-19 12:48Z) found a real `runner_v2.py` defect. The supervisor passes
  `MT_CHECKPOINT_EXPECT_DONE=0` on a fresh first launch, and the runner refused it as a lost checkpoint tail, because
  "no checkpoint" short-circuited the comparison. The unit tests had passed the expected count only after a
  checkpoint existed. It is fixed, and the regression test `ExpectedCountFreshStart` covers it. The evidence is
  preserved in `evidence/e2e-v2/attempt-2-fresh-start-refused/`.
- **Rehearsal attempt 3** (13:02Z) passed t1, which runs the whole flow to the gate. It failed t2 on a second real
  defect. Runner v2 no longer wrote runner v1's campaign-side checkpoint pointer (`MT_CHECKPOINT_DIR/
  runner-checkpoint.ref.json`), so after the SIGKILL the supervisor found an empty checkpoint directory despite
  reported progress, and it correctly failed closed. The pointer is ported and checked by `run` and `verify`, and a
  tampered pointer fails closed. The regression test is `CampaignCheckpointPointer` (runner v2: 20/20). Evidence is in
  `evidence/e2e-v2/attempt-3-resume-pointer-missing/`.
- **Rehearsal attempt 4** (13:07Z) passed both scenarios: 12 checks, 0 failed, and no unit left. Both defects were
  invisible to the mocked-ledger unit tests. They are the reason for the real-supervisor rehearsal, and the reason
  EA runs under a real campaign.
- **Handoff campaign verify attempt 1** (13:12Z) failed closed (integrity) on one campaign-suite test,
  `test_sd05_f1f3 … escalates_at_the_first_pass_at_or_after_the_bound`, which escalated one pass late. It is not a
  regression. It is a **pre-existing defect in the SD05 F1 watchdog code**, identical in the installed snapshot
  `6726b14b`: `iso_of` rounds microseconds and can store a failure onset up to 1 µs after the true onset, so an
  escalation due exactly at the bound comes one 60 s pass late (Monte Carlo rate 2.95e-4). The reproduction is
  deterministic: `evidence/f1-onset-rounding/repro.py`, output `repro.output.json`. Only the test was changed, to use
  an exact-millisecond onset. The tool is unchanged, because a tool fix needs its own tested and approved release; the
  fix is proposed in `NEXT.md` D5. The campaign then resumed with a note.
- **Handoff campaign package attempt 1** (13:23Z) failed closed. The ZIP's offline reproduction could not verify the
  recursive pins, because `docs/research/OPTIMIZATION_STANDARD.md` (pinned by `STANDARD_ADOPTION.json`) was not
  packaged. Verify, checksums, commit `d31cb8cd` and the verified push had completed. The fix changes a pinned input
  (`eng_stage.py`), so the campaign stays FAILED, and the successor `msd1-a05a-eng-ready-2` delivers the handoff
  (`evidence/campaign-eng-ready-1/INCIDENT.md`; record `bundle/eng-ready-1-record/`). The rejected ZIP was never
  delivered; its hash `e2104212…` is recorded there.
- **Successor campaign `msd1-a05a-eng-ready-2`** (13:25–13:30Z) completed every stage through storage maintenance:
  commit `c5c29855`, push verified, package 9/9. Its **gate** refused the handoff name `…-engineering-ready-handoff.zip`,
  because a partial handoff must be named `<task>-partial-handoff.zip` (policy §16). The installed tool checks this
  only at the gate. The name is now `multi-security-d1-pool-a05a-engineering-partial-handoff.zip`, the manifest
  generator asserts it, and the tool's own `verify_zip` and name check were run before the third campaign,
  `msd1-a05a-eng-ready-3` (`evidence/campaign-eng-ready-2/INCIDENT.md`).
- **The handoff campaign runs with the installed tool snapshot `6726b14b`.** That snapshot does not have the HG-2
  host-guard repairs (H01–H07). This is acceptable for a zero-budget verification campaign, and it is required so
  that HG-2 is not put into production without approval.
- **ENGINEERING_RESOLUTIONS.md** was written at close-out. The choices it records were fixed in code earlier, before
  any real evaluation.
- **Untested on real hardware:** the official GPU path, real doors, and VRAM telemetry (`nvidia-smi`). The declared VRAM
  peak of 12,288 MiB is a placeholder until EA measures it.
