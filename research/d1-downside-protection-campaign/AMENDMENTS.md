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
