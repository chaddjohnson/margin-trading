# AMENDMENTS — D1 downside-protection campaign (append-only)

None. (Any change to the frozen protocol, its code closure, budgets or rules after `results/protocol-freeze.json` is
recorded here with its reason, the evidence that existed and the user's agreement where required.)

## AM1 (2026-12-01T18:29:42Z) — revision 2 of the campaign protocol: corrections A (T0) and B (T7V), R11 runners, the freeze chain

- **Authority.** The user's Assignment 3 brief `research/d1-downside-protection/brief/ASSIGNMENT_03.md` (sha256
  `8d59ba3f8f5a461472f59c7b340c54ff3533050fef507808804b5f05dd3b8436`), §3–§6: mandatory **pre-campaign** corrections,
  explicitly approved, with the additional control and T7V compute.
- **Which results existed.** None of the campaign: no campaign search, round, qualification, trigger, selection, slice or
  verdict ever ran. Only Assignment 2's bounded engineering pilot (15 official jobs on D19 / D24, engineering-only, no
  outcome reported) and its records exist; they are unchanged and are not relabelled.
- **Superseded records, kept byte-identical (never edited, re-sealed or deleted):** `PROTOCOL.md` (revision 1) sha256
  `68ac8b336ec9d68ac731c08d5dd89fbc68d6e6700102b17a903744c5e68d8278`; `results/protocol-freeze.json` sha256
  `0992427cd03984f67c116ccdec858b97f6aaa1089d42a636142720dff5dc7996` (code digest
  `f00f66d7198476c18ed722cd2668aadd0eea2676fd20670f70e4ee136b837fa3` over 203 files); `results/design/*.json`; the
  revision-1 adoption manifest (sha256 `ad5c9dcaf5fffe718c7e4c2d8ea472684c1a1e93f035263798ae6a245af5ad7b`, kept verbatim as
  `history/STANDARD_ADOPTION.r1.json`).
- **Defect A (T0).** Revision 1's three T0 strata — (a) both books family A, (b) both books a stop family B/C/D, (c)
  families free with a decline gate ON on at least one book — omitted the legal asymmetric stop architectures with both
  decline gates OFF (VGT-only stop, GDX-only stop: 12 architectures) and overlapped elsewhere (e.g. (A, A) with a gate ON
  was in (a) and (c)), while challenger tracks could reach them: an unfair, incomplete control for the comparisons and for
  Q7 / the 95 % retention reference. **Resolution:** four mutually exclusive, collectively exhaustive stop-presence strata
  `T0/r2-neither`, `T0/r2-VGT-stop`, `T0/r2-GDX-stop`, `T0/r2-both-stops` with both decline gates free and protected,
  every stop book's family and activation protected, RC 3 / T1V OFF, only truly inactive family-A controls pinned; the
  multiplier 3 kept on every count (12 stratum-equivalents vs 9); proof `src/d1dp-campaign/tests/t0coverage.test.ts`.
- **Defect B (T7V).** Revision 1 §5 precommitted a conditional T7V track, but the code had only a decision hook computed
  inside the (already sealed) selection, no track, budget, lanes, qualification or ordering. **Resolution:** an executable
  conditional track (`T7V/V`, `T7V/V+B`, `T7V/V+A3`, `T7V/V+A3+B`; T7's per-stratum budgets, escalation, informed lanes
  at C24), the trigger as its own sealed, committed, fold-local record before any T7V work and before the selection, the
  pre-trigger T0 reference frozen in it, T0 matching rounds for T7V rounds T0 had not run, and the final T0 reference
  (main ∪ matching) in the selection, both references recorded, no retroactive cancellation (PROTOCOL_R2.md §5, §8, §10).
- **R11.** The slice, sequential-verdict and catalog runners and the validation interface (Assignment 4 only; refuses
  without a FULL authorization) implemented and tested before the launch; the stage planner and orchestrator; sealed
  search records (`results/search/<job>.json`); round decisions (`results/rounds/`).
- **The freeze chain.** Revision 1 cannot be superseded by `main.ts freeze` (write-once). The explicit transition
  `main.ts freeze-revision --supersedes <rev-1 freeze sha256> --old-protocol <rev-1 protocol sha256> --old-code <rev-1 code
  digest> --authority <brief> --authority-sha <its sha256> --entry AM1` seals `results/protocol-freeze-r2.json` and the
  revision-2 design records `results/design-r2/`; every campaign stage requires the verified revision-2 freeze and the
  launch authorization `results/authorization/campaign-launch.json` (schema 1, bound to revision 2; never FULL,
  post-validation data or Assignment 4).
- **Budgets.** Unconditional base 111,027,000 (867 lanes) → **117,558,000** requested at the caps (918 lanes; T0 26,124,000, was
  19,593,000 over three strata); conditional T7V base 8,708,000 (68 lanes); escalation 57,348,000 (540 lanes) + T7V
  4,248,000 (40 lanes); worst-case search ceiling 187,862,000; the adoption's hard ceiling 170 M → **200 M** requested.
  Challenger budgets, lane caps, schedules, the 2 % union trigger, the two-round limit, objectives, gates, Q7, the 95 %
  rule, roles, the material label, Pareto sets, the verdict rule and every window are unchanged.
- **Affected files.** `src/d1dp-campaign/`: tracks.ts, space.ts (asymmetric2), budget.ts, informed.ts, fold.ts, stages.ts,
  doors.ts, design.ts, main.ts, pilot.ts, qualify.ts (exports), context.ts (cutoff specs); new freeze.ts, rounds.ts,
  t7v.ts, plan.ts, slice.ts, sequential.ts, catalog.ts, validation.ts, pilotSlice.ts; tests (doors, space updated; new
  t0coverage, t7v, rounds, orchestration, freeze, fixtures). `tools/d1dp-campaign/`: storage-guard.ts (revision-2 job
  sizing), stage-bundle.py (records), orchestrate.ts (new). No file of the GPU acceptance record's pins changed.
- **Effect.** The campaign runs under PROTOCOL_R2.md only. Revision 1's T0 strata stay in `structures()` for the
  reproducibility of Assignment 2's pilot and GPU Phase 10's sealed subject sets and are never run by the campaign.

## AM2 (2026-12-02T15:42:17Z) — Assignment 4 engineering and reporting only (no decision-bearing change)

- **Authority.** The user's Assignment 4 brief `research/d1-downside-protection/brief/ASSIGNMENT_04.md` (sha256
  `8479e9da625ff626cdb034ed2e9d29d595cb784a7527986b1bc37470d098f03d`) §2.3–§2.5: the bounded reporting and execution
  machinery of the frozen final evaluation, strictly engineering / reporting only.
- **Which results existed.** All of Assignment 3 (sealed, unchanged). No FULL, validation-window or post-validation data
  had been read for this assignment; no FULL authorization existed.
- **Changed (operational, outside the code closure):** `tools/d1dp-campaign/storage-guard.ts` sha256
  `95ec6c01a621b41834f57bb43dfb940d93548de3d69c1ddb7d302ed11a96549c` → `4ae5c5802e1d2c760536a82679dc02f12d778ff91434a06267bcd93d3c79b0a4`:
  the `validate` command, refused before ("Assignment 4 only"), is admitted ONLY when
  `results/doors/FULL-authorization.json` exists (job `C24-validation`, fixed 3 GiB reserve); every other branch unchanged.
- **Added (operational / reporting, outside the code closure):** `tools/d1dp-campaign/authorize-full.ts` (`be0e5322…`: seals
  the exact `validation.ts` `FullAuthorization` schema with the campaign's `seal()`; validated by the frozen
  `fullAuthorizationErrors`), `tools/d1dp-campaign/final/{lib,door,replay,episode,assemble}.ts` (`15b84ab0…`, `551573c0…`,
  `8a61b611…`, `4401f612…`, `905e2269…`: the report-only continuous-run analysis, the guarded pinned-vintage door, the
  runner, the lot-45 matcher, the tables / reconciliation), `tools/d1dp-campaign/final/tests/final.test.ts` (`eb7a0bb6…`),
  and the execution / reporting design `FINAL_EVALUATION_EXECUTION.md` (conventions the frozen plan leaves open, fixed
  before any later-window read).
- **Unchanged:** every file of the code closure (code digest `9fbde500d6cb75791be687e780e29bbcbc0090aaf12860826d8d1a0ab50849fb`
  over 213 files = the revision-2 freeze's), `validation.ts`, `doors.ts`, `slice.ts`, `main.ts`, PROTOCOL_R2.md,
  STANDARD_ADOPTION.json, FROZEN_CATALOG.json, FINAL_EVALUATION_PLAN.md, the lot-45 schema, every sealed record, the T7V
  trigger and every gate, rule, ranking and selection.
- **Acceptance impact:** none — no file of the GPU acceptance record's cpu / cuda / host / policy pins changed
  (`tools/gpu-backend/verify-acceptance.sh`: VERIFIED; record `9dbf0962…`, gb10 `1d517e6e…`).
- **Non-regression:** campaign + RC 3 tests 204/204; Assignment 4 tests 21/21 (synthetic chronologies and the D24
  development door only: instrumentation neutrality, money identities, independent minute-bar MAE recomputation, the
  C23-slice reconciliation analogue, determinism, every guard); tsc 0 errors over `src/` and the new tools; study
  preflight PASS.

## AM3 (2026-12-02T15:48:51Z) — code amendment A1: the FULL door pin of the official job wrapper (engineering only)

- **What happened.** The first launch of the single formal validation (unit `d1dpc-C24-validation`, job
  `C24-validation`, 2026-12-02T15:43:11Z, command `guarded-launch.sh … -- $OFF validate`, authorized by
  `results/doors/FULL-authorization.json` `28caf795…`) opened the FULL door (15:43:18Z, `doors.jsonl`), passed the official
  gate (attestation `results/gpu-attestations/C24-validation-2026-12-02T15-43-40-020Z.json`: the precommitted gate parity
  subjects on FULL — engineering booleans, never read for outcomes), then failed at `src/d1dp-campaign/stages.ts:230`
  (`TypeError: Cannot read properties of undefined (reading 'pins')`) and was released `failed` at 15:43:40Z. The
  process stayed alive on its open GPU session and was stopped (`systemctl --user stop`, 15:45Z).
- **What did NOT happen.** No EvalLab was opened, no validation evaluation was requested, no archive or result exists, no
  validation record was sealed; no validation outcome exists or was read. The single outcome-bearing validation pass is
  therefore still the next run.
- **Cause.** The revision-2 campaign copy of P5-NS's `withOfficialJob` dropped the FULL branch of the Lab door pin:
  it looked FULL up in Priority 3's prefix-door table `doorSpecs` (D19–D24 only). P5-NS's reference
  (`src/vg-l0-n-successor/stages.ts:311`) uses the opened door's own verified data sha256 for FULL. Assignment 3 tested
  the validation machinery on D24 (`pilot-SL-D24`) and its pure functions; the FULL pin line was never exercised.
- **Change (code closure).** `src/d1dp-campaign/stages.ts` `ce8aa4ae…` → `7fefa51b66a7a06a284aaacf5d3ad0b1c9c4a1727c9cba4030b92b9de725bea2`:
  exported `doorPinOf(name, door)` = P5-NS's expression (prefix doors: unchanged string; FULL: the door's data sha256);
  `src/d1dp-campaign/validation.ts` `9438764f…` → `7e51397e59974f8e37fea118a4fdff62beba3ab7ac512239f6c8a3c6f15a69d4`: the job
  name `C24-validation` → `C24-validation-2` (the failed job's records are kept unchanged; `openJob` refuses a reused
  name, `JOB_EXISTS`, and a resume across a code change, `JOB_IDENTITY_CONFLICT` — results are never overwritten). Code
  digest `9fbde500d6cb75791be687e780e29bbcbc0090aaf12860826d8d1a0ab50849fb` → `2486829abdcc6ef1eb38fe15cb03acaf6076c813793e08e90514f89b16bf165d`,
  sealed as the chained code amendment `results/amendments/A1.json` (sha256
  `35dbfa857defc26998764c1d088a78e276202ac36b3f26c3791fc7089fe3d430`; `from` = the revision-2 freeze's digest; `head`
  `a7c92660`), by `tools/d1dp-campaign/code-amendment.ts` (P5-NS's record schema). Operational:
  `tools/d1dp-campaign/storage-guard.ts` admits `validate` as job `C24-validation-2`.
- **Unchanged.** Every trading, fill, cost, interest, allocator, identity, gate, threshold, ranking, selection and
  catalog rule; `slicePlan` / `sliceRowOf`, the subjects (the catalog's 418 members in catalog order), the stresses, the
  selection families, V1–V3; the frozen catalog, the C24 selection, the FULL authorization, every sealed record; the
  FULL window (Priority 3's verified byte prefix 2016-01-04 → 2026-10-30).
- **Acceptance impact.** None: neither file is in the GPU acceptance record's pins (cpu / cuda / host / policy) or
  `config/gpu-backend/entrypoints.json`; `tools/gpu-backend/verify-acceptance.sh`: VERIFIED after the change.
- **Non-regression.** Campaign + RC 3 tests 204/204; Assignment 4 tests 22/22 (new: `doorPinOf` keeps D24's registered pin
  string and takes FULL's from the door); tsc 0 errors.
- **Authority.** The user's Assignment 4 brief §2.5 ("If the code closure requires a sanctioned amendment, use the
  repository's existing mechanism and retain original pins") and §3 ("an interruption may resume the same authorized job
  under existing guards, not start a new outcome-bearing evaluation": attempt 1 produced no evaluation; this is the one).

## AM4 (2026-12-02T16:16:35Z) — Assignment 4 reporting tools after the sealed validation (operational / reporting only)

- **Context.** After `results/validation/validation.json` (`d37f7594…`) and `results/final/vintage.json` (`9ff74a2a…`) were
  sealed and committed. Nothing here touches the code closure (digest `2486829a…` = AM3's), a sealed record, a rule or a
  classification; no GPU acceptance pin.
- `tools/d1dp-campaign/stage-bundle.py` `c8cb32c6…` → `0c75c16d…`: maps the job `C24-validation-2` to its sealed record.
- `tools/d1dp-campaign/final/assemble.ts` `905e2269…` → `6750c6c9…`: the episode table gains DESCRIPTIVE context beside the
  predeclared classification (which is unchanged — identical counts before and after): every funded D1·GDX lot whose holding
  intersects the window, the same-provenance funded lots before it, the window's marked D1·GDX contribution and which
  restriction refused armings (existing decline gate vs RC 3). Reason: the first matched lot alone understates a subject that
  re-entered the same decline inside the window.
- `tools/d1dp-campaign/final/report.py` `d4ecee6c…` → `5e515208…` (those columns; a validation-only mode for the stage
  handoff); new `tools/d1dp-campaign/final/stage-handoff.sh` (`a5d4c725…`).
- `tools/d1-downside-protection/build-handoff.sh` `d7c71c02…` → `852795aa…`: the validation record and the final tables /
  runs (`results/validation/`, `results/final/`) in the 40 MB class (otherwise the ZIP would omit them), the Assignment 4
  logs, FINAL_EVALUATION_EXECUTION.md and the validation / vintage identity lines.

## AM5 (2026-12-02T16:18:57Z) — test isolation of `src/d1dp-campaign/tests/freeze.test.ts` (tests only)

- **Found by** the full `npm test` after AM3 (2,138 tests: 2,129 pass, **5 fail**, 4 skipped; log
  `results/logs/a4-npm-test.txt`): the five freeze-chain / launch-authorization tests run on a virtual file state, but
  `freeze.ts allowedCodeDigests` lists the REAL `results/amendments/` directory with the real `fs`; once the sealed
  code amendment `A1.json` existed there, the virtual state could not find it and the chain failed closed. Not a code
  regression: the same tests passed (204/204) at `a7c92660`, before A1 was sealed, and the real chain verifies.
- **Change (tests only; not in the code closure, digest unchanged `2486829a…`):** `freeze.test.ts`
  `4f8287df…` → `f44ce8bf9903c912282285fe4f1e176a16ad09cd43c30ca1c9654dd61669781f`: a `node:test` mock hides the real
  amendments directory from this file's virtual world (`fs.existsSync(amendmentsDir)` → false), as its header intends
  ("no repository file is read"). `tools/d1dp-campaign/final/tests/final.test.ts` adds the real-chain check (the active
  freeze verifies with A1: 9fbde500 → 2486829a).
- **Result:** campaign + RC 3 204/204; Assignment 4 23/23; the full suite is rerun on the committed tree (checkpoint).

- **AM4 addendum (2026-12-02T16:25:22Z):** `tools/d1-downside-protection/build-handoff.sh` → `451012ce767710e85abe4cd1a5ebfb3c13e2dbec0af472bbebbcf57b44e71247` (also packs the passing full-suite log `results/logs/a4-npm-test-2.txt`).
