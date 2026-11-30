# GPU_PARITY_AND_ACCEPTANCE — P9-MSFT (brief Phase 4 and Phase 8)

**Result: every official evaluation of this study ran on the accepted GPU evaluator and was attested.** That is 73 official
jobs and 111,547,331 evaluations, every one returned by the GPU, with **0 CPU-scored**, 0 failed and no fallback.
- Each job passed all 16 checks of the official gate before its first evaluation (1,168 / 1,168). Each job's live parity
  mini-set was GPU = CPU, record for record (1,314 / 1,314 configurations).
- The engineering gates E1–E9 passed before the freeze. The negative and tamper cases fail closed. Strategy Lab is unchanged.
- The independent outcome reconciliation passes 473/473 checks and 20/20 mutation cases.
- The one code change after the freeze (amendment A1, `src/msft-d1-growth/outcome.ts`) is outside every evaluation and
  enforcement manifest. It did not touch the evaluator, and no acceptance renewal was required.

## 1. The evaluator in force (no change by this study)

| Item | Value |
|---|---|
| Acceptance record | `config/gpu-backend/acceptance.json`: GPU Phase 9 (`research/gpu-phase9`), ACCEPTED 2026-11-28, sha256 **`9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4`**, equal to the out-of-band pin (`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json`, `pins.jsonl`) |
| Binary | `research/gpu-phase9/build/gb9`, sha256 `36dcc25109a9ffada8951ba02d7745fe242e8bf781d268b68f4b57ddf7ab36aa` (git-ignored; a reproducible rebuild from the pinned sources was verified) |
| Device | NVIDIA GeForce RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4` |
| Changes to the evaluation manifest, the enforcement group, CUDA, the host path or the job module | **none**. The study lives in `src/msft-d1-growth/` (an official entrypoint because it imports the official gate; nothing registered in `config/gpu-backend/entrypoints.json`, which is pinned), its non-official tools in `tools/msft-d1-growth/`, its data under `research/msft-d1-growth/`; the only shared file touched is `package.json` (three npm scripts; outside every pinned group). No acceptance renewal was required |
| Identity join | `src/research-outcome/identityJoin.ts` was already on `main` (the P6-TSLA fix lineage); not cherry-picked again; outside every evaluation and enforcement manifest |
| Runtime | every Node process runs `node --no-maglev`; the official runner and the legacy runner refuse otherwise |

## 2. Gates (sealed in `results/engineering/gates.json` before the freeze)

| Gate | Result | Evidence |
|---|---|---|
| **E1** acceptance and entrypoints | `tools/gpu-backend/verify-acceptance.sh --rebuild --device --expect-record-sha256 9ebb33ce…`: **VERIFIED** (19 checks: the record equals the out-of-band pin; schema 2, ACCEPTED; 96 CPU, 7 CUDA, 12 host and 29 policy files hash to their pins; the evaluation digest recomputed; 43 evidence files intact; the source revision `a63baf40` is an ancestor of HEAD; the pinned files committed and unmodified; the binary's sha256 and a reproducible rebuild; the device). The entrypoint audit of `src/` is clean | `E1-acceptance.json` |
| **E2** the MSFT doors | Every door (D19 1,006, D21 1,511, D23 2,012, D24 2,264, FULL 2,723 sessions) **equals the canonical partition load session by session and bar by bar**; each shorter door is an exact prefix of the next; **no split** (0 central-ledger MSFT events, 0 split-sized raw gaps, the adjustment the identity); **regular-session semantics**: 0 bars outside the regular minutes, a closing-print proxy on all 2,723 sessions, the 21 early closes end at 13:00; both engine slots hold one MSFT SymDoor | `E2-data.json` |
| **E3** frozen references (nonregression) | New L0 and N/original on their OWN VGT/GDX data (Priority 3's D24 and FULL known-target doors): **GPU = CPU (0 differences) = their sealed figures**: N/original D24 $388,031.02 / DD $19,459.83 / 32 lots, FULL $482,700.73 / $20,385.99 / 44 lots / signature `54d1c2e07c2dbbfd`; New L0 D24 $382,721.46 / $19,459.83 / 34, FULL $479,605.18 / $20,385.99 / 46 / `7b17578108747911`. Their sealed records were not touched | `E3-references.json` |
| **E4** CPU/GPU parity on the MSFT domain | 576 configurations per door: arm D 98 (8 cells, coarse and fine), G 74 (6 cells incl. the unrestricted `G.h0.s0`), J 338 (48 cells), S 42 (a hash-selected frozen D1), C 24 pairs, the 6 external controls, and the **box-extreme genomes** (all-minimum, all-maximum, alternating) of every cell; 72 distinct cells. Per configuration: the detailed and compact records with the risk envelope, a stress (one of the 8, rotating), a causal removal (C, J, S), a cutoff boundary, and a 16-boundary session-close series for every fourth (144 per door). **0 of 2,852 record comparisons differ on each of D19, D21, D23 and D24** (every decision-relevant field: lots, fills, funding, interest, envelopes, marks) | `E4-parity.json`, `E4/*-receipts.jsonl` |
| **E5** determinism and recoverability | A fixed-seed mini lane set of every arm on D19 with the frozen two-tier rule (a fixed-seed mini-optimization: candidate ordering, shortlists, thresholds). GPU run A; run B gracefully stopped after 300 fresh evaluations and resumed; run C whose process was SIGKILLed and resumed; run D whose GPU server was SIGKILLed (the job **failed closed**, exit 1) and resumed; the CPU reference. **All identical: 0 differences** | `E5-determinism.json` |
| **E6** identities on the GPU | (a) single-family: 48 joint configurations with Growth·MSFT disabled equal their D1 book in arm D, and with D1·MSFT disabled their Growth book in arm G: 0 differ; (b) the disabled slot is inert (another vector in it changes nothing): 0 differ; (c) causal data access: 136 configurations across D19 → D21 → D23 → D24 have the same boundary equity and funded lots up to each cutoff: 0 differ; (d) accounting: Σ lot nets = net, net = realized + unrealized, peak principal ≤ $100,000: 0 violations | `E6-identities.json` |
| **E7** the study's tests | `chains/tests.sh`: the study's unit tests (the identity join by (arm, id) and its fail-closed modes, the P6-TSLA `validation: null` regression, ES1–ES3, the genome, controls and identities) and the reused modules' suites (Priority 5 N-successor, Assignment 3 full-joint, the pilot's lane, Stage B, the GPU policy tests): **182 / 182 pass**, 0 fail, 0 skipped | `E7-tests.json`, `tests/e7-suites.txt` |
| **E8** regression | the full `npm test` **1,974 tests: 1,970 pass, 0 fail, 4 skipped** (the data-pinned skips; 0 known pre-existing failures on `main`); root `tsc`; eslint of the study code (0 errors); the preflight of every study (PASS; frozen studies keep their pinned standards); Strategy Lab: portfolio parity ALL VERIFIED (N/original FULL $482,700.73 = target, 44 positions), typecheck, lint, Vitest, a scratch build (the live `dist` never replaced), Playwright e2e **83 passed** on the first attempt (exit 0; the record's disclosure text names the known timing races in case a rerun had been needed — none was); `state/strategy-lab` unchanged (before/after listings equal); `apps/` unchanged on the branch. The full `npm test` reads whole data files, as in every earlier study: it feeds no decision | `E8-regression.json`, `tests/*.txt` |
| **E9** pilot | The study's schedules on D21 (68 broad lanes + 4 J refinement lanes, BENCH seeds never used by the study): 1,168,221 requested in 1,140 s (**1,025 requested/s**), 4,128 bytes per fresh evaluation, cgroup peak 9.5 GB; every lane stopped on *triggers not met*. Its planning summary (no evaluation) was re-run before the freeze after correcting arithmetic that used P6-TSLA's lane counts (disclosed) | `pilot.json`, `pilot/lanes.json` |

## 3. Official runs (every evaluating stage)

Each official job opens the gate itself (`openOfficialGpuSession`, `src/gpu-backend/official.ts`) and runs 16 checks
before its first evaluation:

- the purpose (`official-optimization`), the runtime (no Maglev), the acceptance record and its pinned files, and an
  independent re-hash of the committed source;
- the job (`openJob`: an isolated job directory), the binary, the compatibility digest, the device, the absence of test
  hooks, and the accepted device;
- capability coverage of the study's domain, a smoke kernel, free VRAM and the 8-worker parallel host path;
- a **live parity mini-set of 18 configurations** (the 4 reference incumbents NL0, IJ1, C4, C4R and 14 seeded Assignment 3
  genomes, fixed in advance and never chosen by outcome) on the job's own MSFT door:
  GPU = CPU, record for record.

It then writes an attestation to `results/gpu-attestations/`. The first official job, `C19-D-broad`
(2026-11-28T09:32:24Z), passed **all 16 checks** with 18 of 18 identical parity configurations. Every batch carries a
device receipt. The conservation invariant (CPU-scored = 0) is checked per batch and at the end of each job.

## 4. Totals of the official jobs (`tools/msft-d1-growth/gpu-jobs.py` → `reports/tables/gpu-jobs.json`, `GPU_JOBS.md`)

| Item | Value |
|---|---|
| Official jobs (complete) | 73 (73): 16 broad, 1 replicate round, 16 refinement, 36 qualification, 3 fold slices, 1 validation |
| Attestations / checks failed | 73 / **0 of 1,168** |
| Live parity mini-set | **1,314 / 1,314 identical** (18 per job) |
| Batches (all official, each with a device receipt) | 16,721 |
| Evaluations submitted / GPU-returned | 111,547,331 / 111,547,331 |
| CPU-scored (the conservation invariant) / failed / capacity retries | **0** / 0 / 0 |
| GPU kernel / job wall time | 14.56 h / 20.77 h |
| Devices / binaries / acceptance records seen | `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4` / `36dcc25109a9ffad…` / `9ebb33ce8620dead…` (one each) |
| Every job attested; Maglev disabled everywhere | yes; yes |

The validation job (`C24-validation`, the only official evaluation on FULL) was attested at 2026-11-30T05:15:54.318Z with
16 / 16 checks and 18 / 18 parity configurations on its own FULL door.

**Amendment A1 and the evaluator.** A1 changed `src/msft-d1-growth/outcome.ts`, the outcome's finalist computation. That
file is not an evaluation dependency: it is outside the CPU closure, CUDA, the host path, the enforcement group and the job
module. The acceptance record therefore stayed ACCEPTED and matching. The study's own code digest moved by a sealed,
chained amendment record (`results/amendments/A1.json`), which every later official stage accepted
(`officialGuards` → `allowedCodeDigests`). The stages after A1 are freeze-selection, authorize-full, validate and outcome;
only the validation evaluates.

## 5. Negative and tamper evidence (each must fail closed)

| What is forged, missing or broken | Expected | Observed | Evidence |
|---|---|---|---|
| The acceptance record missing, forged, stale, with changed evidence, a wrong binary or a wrong device | the official gate refuses | refused, in every case | E7: `src/gpu-backend/tests/policy.test.ts` ("acceptance record: missing, forged, stale, changed evidence and wrong binary/device all fail closed") |
| An official run without a purpose, with a non-official purpose, a non-optimization study, or a module without the gate; a CPU runner asked for official optimization | refused before the runner is imported | refused | E7: the policy tests (runner wrappers and the purpose gate) |
| The GPU server SIGKILLed during a job | the job fails closed (no CPU fallback) and resumes identically | exit 1; the resumed run = the reference, 0 differences | E5 run D, `E5-determinism.json` |
| A process SIGKILLed or gracefully stopped mid-job | resumes from its archive identically | 0 differences (runs B, C) | E5 |
| A finalist with no validation row, a duplicate or cross-arm identity, a conflicting label, a row without `kind`, a control sharing a finalist's identity, malformed V1–V3, the P6-TSLA label-change path | the outcome join refuses (no `validation: null`) | all refused | E7: `src/msft-d1-growth/tests/` ("outcomeOf joins by (arm, id) and fails closed" and its failure-mode tests) |
| A door opened out of order: a training door before the previous fold's slice, D24 before the sequential record, a slice door before the committed selection or twice, FULL before the frozen selection and its authorization, FULL twice, FULL for diagnostics before the sealed validation | the door guard refuses | all refused | E7: the door-guard tests (`doors.ts`) |
| ES1–ES3 at their boundaries (9 lots, 4 episodes or 3 entry years, a top-episode share above 50 % or undefined) | the sufficiency label fails | fails | E7 |
| Qualification limits one ulp above their value | fails (no rounding) | fails | E7 |
| Forged copies of the sealed outcome, validation, frozen selection, arm selection and sequential records, and of A1's lot rows (embedded and cached) | the independent reconciler exits 1 on the named semantic check | **20 / 20 cases pass** (19 forgeries + the unmodified copy) | `OUTCOME_IDENTITY_RECONCILIATION.md`, `reports/tables/outcome-reconciliation-mutations.json` |
| A finalist's evidence without per-lot rows (A1) | `sufficiencyOf` refuses; the join fails closed on any disagreement with the sealed evidence | refused (the live defect stopped `freeze-selection` fail-fast before FULL; then 4 new unit tests with 11 fail-closed assertions) | `src/msft-d1-growth/tests/outcome.test.ts`, `AMENDMENTS.md` A1 |

## 6. Strategy Lab nonregression (E8)

Strategy Lab was checked on this branch, without touching its live state (`state/strategy-lab` listing equal before and
after) or its live build (a scratch `dist`). Checks: portfolio parity ALL VERIFIED, with N/original FULL $482,700.73 equal
to its target, 44 positions and 10 of 10 record checks; typecheck, lint and Vitest; a scratch build; Playwright e2e,
83 passed on the first attempt. `apps/` is unchanged on the branch: `git diff main HEAD -- apps/` was empty at E8 and again after the outcome
(2026-11-30T05:24Z; re-checked before the final push).

## 7. Outcome-identity reconciliation and the non-official evaluations after the outcome

- **Reconciliation** (`tools/msft-d1-growth/reconcile.py`, a separate Python implementation that never imports the
  study code). It re-derives the finalist set by (arm, id), (a), (b), (d) from the sealed centre and the per-lot rows,
  V1–V3, (c) and the three outcome sets, and re-hashes every quoted record. **473 / 473 checks pass.** The 19 finalists'
  lot rows were read from the cache, matched to the rows embedded in `FROZEN_SELECTION.json`, and their source files hash
  to the quoted sha256 (95 checks). Details: `OUTCOME_IDENTITY_RECONCILIATION.md`.
- **Non-official evaluations after the sealed outcome** (report-only, never selection or validation evidence):
  - the buy-and-hold control and the lot-level replays of the frozen subjects on FULL, on the canonical CPU engine under
    `GPU_POLICY_PURPOSE=diagnostic` (gate E4 established CPU = GPU on every record field);
  - the small (0.5×) and wide (1.5×) neighbourhood families on D24, on the GPU, non-official;
  - the D1 maximum-hold-window tail stress on daily data.
  They are logged in `results/doors.jsonl` (two FULL entries at 05:17:29Z and 05:17:37Z, after the outcome at 05:16:13Z)
  and written to `reports/diagnostics/` (`tools/msft-d1-growth/diag.sh`; `DIAG COMPLETE` 05:18:43Z).
