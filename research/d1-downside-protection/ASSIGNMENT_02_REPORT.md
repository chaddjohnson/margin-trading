# D1 downside protection — Assignment 2 report: GPU acceptance, campaign protocol, engineering pilot

Branch `research/d1-downside-protection` (from `main` `ef0014bc`; Assignment 1 head `28a0a25a`). Brief
`brief/ASSIGNMENT_02.md` (sha256 `96b84de0…`, read in full). **Engineering only:** no genetic campaign, fold, qualification
of research candidates, validation or post-validation evaluation ran; no candidate was promoted, no domain, gate or
threshold was changed from any result; nothing was merged into `main` or deployed; N/original and New L0 are unchanged.

**Status: Assignment 2 COMPLETE.** Readiness for Assignment 3: **READY for the user's decision, not blocked.** The
full campaign, folds, qualification of research candidates, validation and holdout were not started.

| Deliverable | Result |
|---|---|
| Decisions U1–U5, D1–D5 | recorded (`DECISION_REGISTER.md`); no mechanism pruned; S1 fixed OFF; Growth VGT fixed `134e40dc8739b464` |
| T1V and the D1-only risk objective | CPU + CUDA (protocol v4), through `openOfficialGpuSession` → `GpuPool` → `EvalLab` |
| Official GPU acceptance (full §2) | **ACCEPTED**, record `9dbf0962…` (branch only); parity 217,021 subjects / 0 mismatches; every recovery arm identical; negative 82/82; tamper 23/23; `npm test` 0 failures after the record |
| Accepted-GPU screening replay | **7,125 / 7,125 identical** to the sealed CPU evidence; no reclassification |
| Campaign protocol | **frozen** 16:38:11Z (`0992427c…`); preflight PASS; tracks T0 ×3, T1, T1V, T3–T7, 45 strata; Q7, the 95 % rule, roles, Pareto sets |
| Engineering pilot (D19/D24) | 15 official jobs, all 45 strata reached; graceful stop, SIGTERM, unit kill, GPU-server kill and storage-guard stop each resumed identically; 932 / 489 requested/s; projections 21.7–29.8 h expected, 54.1 h at caps |
| Storage | 40 GiB guard implemented and tested; lossless compression procedure tested (ratio 0.044); first fold needs 185.3 GB of 260.8 GB free |
| Chronology / lot-45 diagnostic | designed only (`FINAL_EVALUATION_PLAN.md`, schema); no later price opened |

## 1. State verified at the start (2026-12-01 05:26Z)

| Item | Verified |
|---|---|
| Git | local = remote `28a0a25a`; `main` = `origin/main` `ef0014bc`; worktrees: the main checkout and the Strategy Lab release checkout (untouched); two untracked directories of unrelated work (`research/msft-d1-growth/`, `research/qqq-multi-hour-feasibility/`) never staged |
| Processes | no research job running; the Strategy Lab service (release checkout) left alone |
| Standard | 5.0.0, sha256 `68487de7…` (= registry); template `77761883…`; NL0 1.0.0 `9b387bb4…`; R1 `818be325…` |
| Assignment 1 seals | 9/9 re-hash to `results/seals.jsonl` (`verifySeals`), all 0444 |
| Baseline (sealed, not rerun) | N/original D24 $388,031.02, New L0 $382,721.46, both marked minute DD $19,459.83; N/original worst D1 **signed MAE −$8,046.67** (D1·GDX), **worst liquidation principal loss $8,092.81** (marked $8,046.67; D1·GDX), **worst realized D1 trade loss −$6,455.48** (D1·GDX); 32 lots |
| Prior later-window evidence (text only, not replayed) | N/original sealed research window $482,700.73 / DD $20,385.99 / 44 lots; committed manual run to 2026-11-25 $477,002.83 / $25,794.56 / 46 lots (BASELINE_AND_PRIOR_EVIDENCE.md §3) |
| Data | canonical files unchanged since 2026-11-27 (VGT 53,976,698 B, GDX 80,741,665 B, through 2026-11-25; metadata only); doors are R1 byte prefixes |
| GPU | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2 user-space toolkit; record in force Phase 9 `9ebb33ce…` — STALE on this branch by design (RC 3 port) |
| Resources | 309 GB free disk, 48 GB available RAM, 16 cores, GPU idle |

## 2. Decisions (U1–U5, D1–D5) and candidates

Recorded in `DECISION_REGISTER.md` (with the exact repository identities) and `AMENDMENTS.md` AM1. **No current supported
D1 mechanism is pruned.** Candidate statuses: endorsed (N/original, New L0, VG #2 Balanced, C4, C4-refined, VGT D1 primary),
previously considered (Priority 3 A/B), secondary benchmark (I1), not endorsed (RA1 variants, IJ1). The informed seed
library deduplicates the shared VG #2 / C4 / C4-refined pair (C4-refined dropped as a duplicate) and labels IJ1 and the 19
P5-NS Track N finalists "informed, not user-endorsed" (23 pairs). The VGT D1 primary has no GDX book and is not used as a
pair seed (a hybrid would be invented).

## 3. Mechanisms, the D1-only objective and their verification

### 3.1 RC 3 audit (A1, A3, B2–B4, existing A2 and B1)

Unchanged semantics (MECHANISM_SPEC.md): A1 evaluates completed minutes intraday from the session open (or from the fill
minute under entry-day activation), executes at the first permitted subsequent trade or carries to the next opening trade;
A3 is a resting stop on the early window; the restriction arms on the book's virtual severe loss (unfunded included, L0) and
its release is never a buy signal; A2 / B1 are RC 1 / RC 2's, retained. The frozen Appendix A domains are unchanged.

### 3.2 T1V — the volatility-normalized decline exit (decision D4)

`MECHANISM_SPEC_T1V.md`, written after the sealed development-only evidence `results/diagnostics/t1v-volatility.json`
(`623526d8…`, 05:33Z) and before any T1V variant was evaluated. Threshold `max((z × σ_d × √k)/10, 1 %)` replaces Q; σ_d from
completed sessions only (`ret`: close-return RMS; `atr`: true range ÷ prior close), warm-up without trigger; raw entry-loss
guard L kept; reference clamp; activation next-session / entry-day; execution identical to A1. Evidence: GDX `ret` n20 σ
median 1.95 % (2020 crash 2.96 %) — the threshold for a fixed z about doubles in a crash (the documented pro-cyclicality;
the protective stop remains the backstop); N/original's losing D1 paths reach ≈ 1.6–3.2σ, winners ≈ 0.8–2.2σ → domains z
0.5–5.0σ, n 10–60. Implementation: RC 3 config `scale`, `volEstimate`/`volThreshold`, CUDA `declVol*` (bit 39, status 48),
encoder; 12 synthetic tests (calm vs volatile, warm-up, floor, gaps, entry-day, carry, precedence, causality on 60 random
paths, canonicalization, identity, validation).

### 3.3 The D1-only risk objective (mandatory)

The device's risk envelope only carried the all-lot maximum, and compact records carry no per-lot rows, so a **minimal
device extension** was implemented: in risk mode the pool kernel also keeps the per-book maximum lot principal loss (marked,
liquidation) and funded-lot counts (`GbCandOut` 768 B). CPU reference `src/d1-risk-controls-rc3/risk.ts` (`riskOf3`: the
authoritative risk-metrics `toLedger` → `tradeRisk`, the same accounting, denominators and exit-cost treatment; marks over the
lot's life, partial exits, open lots at their terminal mark). `d1Risk = {fundedLots, principalLossMarked|Liquidation (null
when no funded D1 lot), byBook}`; delivered only on request (`risk: true, d1Risk: true`, Lab key `…|risk|d1risk`); a request
without it leaves every existing record, key and envelope byte-identical. `checkD1Risk` validates every delivery (fields,
nonnegative finite values, liquidation ≥ marked, no loss without a lot, funded count, D1 maximum, four-book maximum = the
all-lot envelope). Exposed through `openOfficialGpuSession` (precommitted RC 3 parity subjects with d1Risk at every session
start), `GpuPool` (delivery and mismatch refusal), `EvalLab`, the campaign fitness, qualification and selection — one
definition everywhere. Tests: RC 3 suite 65 (`book` 24, `config` 6, `pool` 3, `real` 3, `risk` 17, `t1v` 12) and campaign
suite 69 (`space` 49, `select` 7, `outcome` 8, `doors` 5): 134 pass, 0 fail (2026-12-01).

### 3.4 Development verification (non-official, binary `gb-a2dev`)

21,225 parity tasks, **0 mismatches** (records, envelopes, d1Risk): random RC 3 + T1V genomes on D19/D24 (risk and detail),
T1V-heavy sets incl. 8 adversarial fixture doors, the 7,125 screening configurations, RC 2-only regression; d1Risk coverage
includes no-funded-D1 and Growth-worst cases. The campaign mini-optimization: GPU = CPU (14,049 evaluations), host-worker exit
and GPU-server SIGKILL each resumed identically.

## 4. Official GPU acceptance (GPU Phase 10)

**ACCEPTED 2026-12-01T16:09:36Z.** Record `config/gpu-backend/acceptance.json` sha256
`9dbf0962b6219368888a63bced6f6d8676c1c1ab77731fd5788787f61915c86f` (study `research/gpu-phase10`, source commit `7090da28`,
record commit `8bb674a0`). It supersedes Phase 9's `9ebb33ce…` **on this branch only**; `main` keeps Phase 9 and refuses RC 3.
Binary `research/gpu-phase10/build/gb10` sha256 `1d517e6e89f79a86ee7bfe9a133dd1fe146adb380bce55dcf3ae938a4e874c26`
(git-ignored; the verifier rebuilt it reproducibly). Compatibility digest `441fa398ec8f7e92…`, protocol v4, RTX 5090
`GPU-ae5f222c…`, Node v24.21.0 `--no-maglev`. Out-of-band pin
`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase10-9dbf0962.json` (0444) plus a `pins.jsonl` line.
The checklist is `docs/gpu/PARITY_CHECKLIST.md` §2, a full cycle; the protocol is `research/gpu-phase10/PROTOCOL.md`, with
amendments AM1–AM6. The generator passed all 44 evidence gates.

| Gate | Evidence (attempt 2, gb10 `1d517e6e…`) |
|---|---|
| S0–S2 | superseded record = Phase 9 (out-of-band sha256); the change set is exactly the declared one (3 CUDA files; RC 3's 5 CPU files added; 7 host files incl. AM2's `client.ts`); 5 carried entries with their unchanged-file conditions |
| A0, B1, D1 | every run under `--no-maglev`; the final binary is reproducible and built from this tree's digest; dataset identity 41/41 real-data runs = Phase 7's datasets (development doors and windows only; no FULL, no 2025 window) |
| A1 parity | 57 runs, **217,021 subjects, 0 mismatches** (148,600 seeded random genomes; ≥ 40,000 campaign genomes over all 45 strata; ≥ 8,000 RC 3 / T1V limit genomes; ≥ 10,000 per-book d1Risk outputs; fixtures; determinism; 18 doors/windows, none after 2024) |
| A2, R1–R3 | Assignment 3's sealed finalists on D24: CPU = GPU = sealed; risk-delivery parity on 4 subject sets (values GPU = CPU; records unchanged by the request; decisions and rankings identical) |
| A3 | sealed search replays identical: Assignment 3 C19 broad1 (64 lanes, 1,242,714 fresh evaluations; speed-up ×10.0), the same with the envelope requested (×8.6), Assignment 2 C19 base (128 lanes, 2,196,920; ×6.5) |
| A4 | fixed-seed mini-optimization (16 lanes, 30,749 archived): CPU = GPU; host workers 1 = 0 = 8; stopped (exit 75) + resumed = uninterrupted; SIGKILLed + resumed = uninterrupted; risk requested CPU = GPU and = without; two concurrent jobs each = its isolated reference |
| A4c | **campaign** mini-optimization (T0–T7 strata, D1 objective; 8 lanes, 14,049 archived; every record, envelope and d1Risk): CPU = GPU; serial = 8 workers; graceful stop, unit SIGKILL, **GPU-server SIGKILL** and **host-worker exit**, each resumed = uninterrupted |
| Q1, Q2 | qualification and ranking parity on the risk mini archives (30,749 evaluations, 0 differing; both policies) and the campaign's decision inputs on the campaign mini (14,049, 0 differing: P0 plausibility and violations, the worst funded-D1 principal loss, the constrained order) |
| A5 | compute-sanitizer memcheck, racecheck, initcheck, synccheck: 0 errors (risk mode included) |
| A6 | two concurrent 32-minute reliability processes: no failure; CPU parity samples incl. envelopes 0 mismatches; repeatability |
| E3, E4 | negative suite **82/82** (job, runtime, risk-delivery and d1Risk-delivery cases); source-tamper suite **23/23** in a sandbox clone; both at the record's HEAD (rerun after AM6) |
| E7–E10 | Strategy Lab portfolio parity (every catalog candidate = its sealed records); `npm test` (2,068 tests: before the record only the 3 record-in-force tests failed, by design); root tsc 0 errors; ESLint 0 errors; Strategy Lab typecheck, lint, Vitest 334, build, Playwright 83 (one known flaky test, `candles.spec.ts:439`, failed in the first run and passed in the automatic rerun); historical research files, study preflights, sealed-file modes and the CPU/CUDA groups unchanged |
| P1, P5 | policy text unchanged (standard 5.0.0 registered); policy, enforcement, layout, host-pipeline, dataset, job and risk-envelope tests |

**Post-record checks** (`research/gpu-phase10/results/post-record/`, all PASS):
- `verify-acceptance.sh --rebuild --device --expect-record-sha256 9dbf0962…`: VERIFIED.
- The record-in-force tests pass.
- The live official gate is OPEN on D24.
- The gate refuses a non-official purpose and a process without `--no-maglev` (exit 3 each).
- All 35 study preflights PASS.
- `npm test` after the record: 2,068 tests, 2,064 pass, **0 fail**, 4 skipped.

`docs/gpu/FEATURE_MATRIX.md` now lists RC 3 A1/A3/re-entry, T1V and the per-book d1Risk delivery as accepted on this branch.

## 5. Accepted-GPU screening replay (decision D1)

**7,125 / 7,125 identical, 0 differing** (`results/screening-replay/replay.json` sha256
`ada7b3ca8ad546b1107a044b413e9d23fb8d7b4697ee02f368c1ad680736affc`, 0444, sealed; rows `5374077a…`).
- **What ran:** every configuration of Assignment 1's frozen screening design (design `11144224…`), on D24, on the accepted
  binary (record `9dbf0962…`), with the risk envelope and d1Risk requested.
- **What was compared, per configuration:**
  - the identity and record signature;
  - the screening summary, every field, rebuilt from the GPU's lots and record;
  - the D1 books' trade counts and RC 3 counters;
  - the envelope principal loss, and the d1Risk maximum against the sealed per-book worst loss;
  - for the 1,179 configurations of the committed ledger subset, every funded-lot row.
- **Coverage:** 9,135 RC 3 books, 21,760 decline exits, 2,020 early exits, 0 capacity retries.
- **Cost:** GPU time 6.3 s; CPU-side comparison 1,248 s (unit `d1dp-a2-replay`, 16:16–16:37Z).

This is verification only. The CPU screening, its classification and Assignment 1's conclusions are unchanged, and nothing
was reranked or reclassified.

## 6. The campaign: protocol, tracks, budgets, controls

`research/d1-downside-protection-campaign/PROTOCOL.md` (frozen 2026-12-01T16:38:11Z: `results/protocol-freeze.json` `0992427c…`, PROTOCOL.md `68ac8b33…`, code digest `f00f66d7…` over 203 files, design records sealed; commit `960eb6d2`), `STANDARD_ADOPTION.json` (optimization,
gpu-required, preflight PASS with the accepted record), `ENGINEERING.md`, `EXECUTION_PLAN.md`, `READINESS.md`. 45 protected strata (T0 3, T1 9,
T1V 8, T3 3, T4 3, T5 9, T6 3, T7 7 incl. the added A1+A3); every stratum evolves both books' existing genes; T0 matched ×3
with mirrored escalation; base plan 867 lanes ≤ 111.0 M requested at the deterministic caps, escalation ≤ +54.2 M; one
robust-net statistic; Q7; the 95 % dual-retention primary rule; the material-improvement label on the confirmation family;
both Pareto sets; participation and anti-avoidance diagnostics without a new numeric gate; the T1V combination rule
(fold-local, development-only). Chronology: conditional/retrospective given the fixed Growth; the reserved post-validation
window is previously examined manual post-validation evaluation, not pristine.

## 7. The bounded engineering pilot

**Complete, all PASS: engineering only.** The chain `research/d1-downside-protection-campaign/chains/pilot.sh` ran
16:38:32Z → 17:09:09Z, then the storage-guard arm `chains/guard-test.sh` ran 17:14:59Z → 17:16:05Z.
- **Jobs:** 15 OFFICIAL jobs, each through `officialRunner.ts` → `openOfficialGpuSession` → `GpuPool` → `EvalLab` on record
  `9dbf0962…`. Doors D19 and D24 only.
- **Integrity:** CPU-scored = 0 in every job. At every session start the live gate checked 29 parity subjects identical,
  including the 11 campaign subjects with d1Risk.
- **No outcome reported or used.** Pilot results are not selection evidence.
- **Details:** `research/d1-downside-protection-campaign/ENGINEERING.md` §4, `results/pilot/summary.json` and `summary.md`.

| Check | Result |
|---|---|
| Reachability (P-D19-all) | all **45 strata**, one lane each: every lane screened, promoted, ran its 3 islands and refinement, and produced a frontier |
| Lane paths | broad (P-D24-mix, 23 lanes), informed (seeded, C24), refinement, and the qualification instrument end to end (Q-D19: 3 shortlisted members + N/original, 2,620 evaluations; gates and D1 statistics computed) |
| Throughput, study broad schedule, 8 lanes | D19 **932** requested/s (95 % GPU), D24 **489**/s (94 %); cache hits 0.4 % |
| Mode A, two concurrent TP-D19 | 537 + 536 = 1,073/s (1.15 × one job); 11.5 GiB VRAM in total; each job = its isolated reference (238,334 rows) |
| Memory | ≤ 4.2 GiB RSS, ≤ 5.7 GiB unit peak per job; no swap (slice 44 G / 48 G) |
| Storage | 4,996–5,505 archive bytes per fresh evaluation; zstd 0.0436 with the full restoration test (`results/storage/ARCHIVE_MANIFEST.jsonl`) |
| Recovery (R-D19, 7,044 rows) | graceful stop (exit 75), SIGTERM via `systemctl stop`, unit SIGKILL, SIGKILL of the job's own GPU server, and the storage-watchdog stop: **each resumed = the uninterrupted reference, 0 rows differing**. Host-worker exit is the Phase 10 `cmini-wkexit` arm (official sessions refuse fault injection; workers are threads of the job process) |
| Storage guard (40 GiB) | implemented as `tools/d1dp-campaign/storage-guard.ts` + `guarded-launch.sh` (outside the frozen code closure; code digest unchanged). Admission admits and refuses as specified, and the live watchdog stop/resume matched the reference |
| Bundles | 15 per-job bundles (`cache/bundles/`, manifest `results/bundles/BUNDLES.jsonl`) |

**Projections** (`EXECUTION_PLAN.md` §3: requested cap ÷ measured rate; D21 and D23 interpolated):

| | Time, one job | Expected (40–55 % of caps) | Archive, uncompressed / compressed |
|---|---|---|---|
| Base caps (111.03 M) | **54.1 h** (Mode A ≈ 47 h) | **21.7–29.8 h** | 557.7 GB / 24.3 GB |
| Escalation ceiling (+54.2 M) | +26.4 h | only if triggered | +272.9 GB / +11.9 GB |

- **Per cutoff at caps:** C19 5.6 h, C21 7.7 h, C23 9.7 h, C24 31.2 h.
- **Storage:** compressing each completed job archive keeps the live peak at about 176 GB, against 260.8 GB free.
- **R9 for the first fold:** 185.3 GB needed ≤ 260.8 GB free, so it passes.
- **No dependence on cleanup:** neither the base plan nor the escalation depends on the pending
  `cleanup/storage-2026-11-30` package.

**Readiness** (`READINESS.md`): **READY for the user's Assignment 3 decision, not blocked.** The acceptance is current, all
tracks are complete, and R1–R10 and R12 are ✅. R11 (the slice, sequential, catalog and validation runners) is staged work
that gates the C19 slice, not C19 training. R13 is the user's decisions.

## 8. Final evaluation and the lot-45 diagnostic (design only)

`FINAL_EVALUATION_PLAN.md` and `schemas/lot45-episode.schema.json`: order of operations (catalog freeze → sealed
validation → one pinned vintage → continuous full runs of every member, ablation and control), the report-only episode
table and decision trace (alignment by decision provenance and time, never by lot number; earliest actionable trigger;
attribution classes; consequences elsewhere; differences vs N/original and matched ablations). No later price was opened.

## 9. Tests, integrity and disclosures

| Suite | Result |
|---|---|
| RC 3 + T1V + d1Risk unit tests (`src/d1-risk-controls-rc3/tests`) and the campaign tests (`src/d1dp-campaign/tests`: space, select, outcome sealed-form joins, door guards) | 134 / 134 pass (RC 3 65, campaign 69); part of every `npm test` below |
| `npm test` after the record (final code, `research/gpu-phase10/results/post-record/npm-test-after-record.txt`) | 2,068 tests: 2,064 pass, **0 fail**, 0 cancelled, 4 skipped (data-pinned) |
| `npm test` in the chain, before the record | 2,061 pass; 3 fail, exactly the record-in-force tests, by design (tests-record rule A4); the rerun after the record passes |
| Root TypeScript check; ESLint over the GPU, job, Phase 10 and risk-envelope sources | 0 errors; 0 errors (1 warning) |
| Strategy Lab typecheck, lint, Vitest, build, Playwright e2e | clean, clean, 334 pass, ok, 83 pass after the automatic rerun of the known flaky `candles.spec.ts:439`; the live state was byte-identical before and after; the live service's `dist` was untouched |
| Strategy Lab portfolio parity (E7) | every catalog candidate = its sealed records |
| Integrity (`research/gpu-phase10/results/integrity/integrity.json`) | **5/5**: 24,161 tracked research files outside the program's own directories unchanged since `ef0014bc`; 32 base-commit study preflights PASS (before the record, 5 showed only the expected stale-acceptance block); sealed-file protection as at baseline (1,477 other-study sealed files, 1,423 read-only exactly as at baseline, 0 content differences); the B4/B5 forward freeze unchanged (the base commit's 10 lines, nothing new); the GPU evaluation change is exactly the declared one |
| Assignment 1 seals | 9/9 re-verify (0444); Assignment 1's protocol and outcome records are unchanged |
| Accepted-GPU screening replay; pilot recovery comparisons | §5; §7 |

**Disclosures.**
- A stray `npm test` was started by a typing error at ~06:31Z and stopped within ~2 minutes (no result read; the suite reads
  other studies' sealed doors in their own regression tests); the deliberate suite runs are the acceptance chain's.
- Development runs of the campaign mini (`dev-cmini-*`) wrote into the Phase 10 namespace before its freeze; they were moved
  to `research/d1-downside-protection/cache/parity-a2/` (door log and raw outputs preserved) before the baseline and freeze.
- The host-worker-exit test terminates its (non-official) process through an unhandled worker error after the pool fails the
  batch (exit 1, 0 CPU-scored); the resumed job is identical. Recorded as observed behaviour, not changed.
- Assignment 1's disclosures stand (two pre-freeze mid-range smoke outcomes; the first capacity-overflow incident; other
  studies' sealed regression accesses).
- **GPU Phase 10 AM1.** The frozen acceptance chain's parity-summary step (step 3) failed at 08:51:48Z on one coverage
  check. The summary tool, copied from Phase 5, still required the FULL door and the 2025 episode, which this study must
  never read. The parity campaign itself was complete and clean: 57 runs, 217,021 subjects, 0 mismatches. The door list
  was corrected to protocol §4 and a stricter `noDoorAfter2024` check was added (`research/gpu-phase10/AMENDMENTS.md`,
  commit `93b00741`). The chain resumed at step 3 at 08:54:01Z; no parity run, subject, seed or binary was rerun or
  changed. The protocol freeze still records the tool's pre-amendment hash `04661450…`; AM1 records the new one.
- **GPU Phase 10 attempt 1 superseded (AM2–AM5).** Attempt 1 (06:34–10:13Z, gb10 `95dc8c7c…`) passed steps 1–34: parity
  217,021 subjects with 0 mismatches, every mini and campaign-mini comparison identical, Q1/Q2 qualification parity, and
  the sanitizer. Its negative suite then crashed. When a batch fails, `GpuPool` kills its server; if `GpuServer.close()`
  then ran before the child's exit event, it wrote to the dead child's stdin, and the resulting EPIPE ended the process.
  The outcome was fail-closed, but not a clean failure. This race predates the branch: it exists in `main` and in the
  Phase 9 record. Two expected messages were also stale. AM2 fixed `client.ts`. Because that is a host-path file, which
  requires a full §2 cycle, the chain reran in full as attempt 2 on gb10 `1d517e6e…`.
- **Pre-checks before attempt 2.** On scratch builds, with output outside `results/`, the steps attempt 1 never reached
  were pre-checked, and they found three more defects:
  - AM3: two assumptions copied from Phase 9, the integrity check's base-study count (31, not 32) and E9's
    "imports-only" state rule. The latter does not hold in the main checkout, which hosts the live service's state.
  - AM4: tamper case T22 targeted a line that protocol v4 had rewritten.
  - AM5: the Lab's refusal wording had changed, breaking a Phase 7 repository test.
  The campaign's draft adoption was also re-hashed after a pre-freeze protocol edit. Attempt 1 is preserved, not
  deleted: `research/gpu-phase10/results/attempt-1/MANIFEST.json` lists 752 files (26.8 GB) with sha256s.
- **Generator declaration (AM6).** Attempt 2 passed all 38 chain steps (10:43–15:10Z). The acceptance generator then
  passed every gate except S1, "the evaluation change is exactly the declared one". Its declared host-group list had
  been written before AM2 and lacked `client.ts`; the measured change set was exactly the declared one plus that file.
  AM6 (commit `7090da28`) added it. The generator is part of the record's pinned policy group, but not of the binary's
  digest, so the binary and all evaluation evidence stayed valid. The negative and tamper gates, however, require the
  suites to have run at the record's HEAD. So the chain resumed at step 35, rerunning the negative suite, the tamper
  suite, the reliability run and the tests step. The superseded step 35–38 outputs and the failed generator draft are
  preserved in `research/gpu-phase10/results/attempt-2-pre-am6/` (MANIFEST `d9462f27…`).
- **Repository regression suites in the acceptance (other studies' sealed regressions).** The checklist's E7–E10 steps
  ran in the main checkout, where the local canonical data files are present:
  - `npm test`: twice in the chain, once as a pre-check, and once after the record;
  - the Strategy Lab suites and portfolio parity;
  - the integrity check.
  Some of these tests re-verify other studies' already-sealed outcomes, or hash whole canonical files and their pinned
  prefixes. They may therefore read bars beyond D24 inside those studies' own regression paths. Their outputs were used
  only as pass/fail equality verdicts (the summaries quoted in §4 and §9). No price, performance figure or outcome of a
  window after 2024-12-31 was opened, printed for inspection or used for any design, domain, threshold, acceptance
  criterion or pilot decision. This is the authorized regression path the brief names; it is recorded here as required.
- **The storage guard was implemented after the campaign freeze.** Protocol §13 specifies the guard, but the runner
  frozen at 16:38Z did not enforce it; this was found while the pilot figures were being written up. Changing the runner
  would have changed the sealed code digest, which requires a code amendment. Instead the rule is enforced operationally:
  `tools/d1dp-campaign/storage-guard.ts` and `guarded-launch.sh` (commit `f29df096`) sit outside `main.ts`'s import
  closure. The code digest `f00f66d7…` was verified unchanged, and the protocol text, budgets and rules are unchanged.
  The guard was tested by an additional pilot arm, `pilot-R-D19-guard` on D19, which was not in the predeclared chain; its
  resume equalled the reference. The admission tests left three labelled rows (units `guard-test-*`) in
  `results/storage/admissions.jsonl`. One of them is an admission calculation for a C24 search job. It only computed the
  reservation and launched nothing.
- **Pilot compression removed one uncompressed copy.** It applied the approved D3 procedure to one completed pilot
  archive (pilot-P-D19-all) and removed the uncompressed copy only after the verified restoration test. The recovery
  command and both sha256s are in `results/storage/ARCHIVE_MANIFEST.jsonl`. No other archive, study or market data was
  compressed or deleted.
- **The screening replay is a non-official verification.** It ran with purpose `parity-test` on the accepted binary
  through its server directly, not through an official job. That path is correct for verifying already-sealed CPU
  evidence, and the replay is not search evidence.
- **The handoff builder embedded part of the committer's address.** As committed in `54c58746`, its personal-data
  scan held a pattern containing the local part of the committer's e-mail address, and its secret patterns matched the
  builder's own copy inside the ZIP. This made the first build fail closed. Commit `b4de94c7` assembles the patterns from
  parts and reads the address from `git config` at run time, so the current tree contains neither. The earlier commit
  remains in the pushed history; removing it would need a force-push, which is not authorized.
- **`CLAUDE.md` still names the Phase 9 record.** It belongs to the record's pinned policy text and describes `main`'s
  state. The Phase 10 record is valid on this branch only. `CLAUDE.md` is updated only at an authorized integration into
  `main`, as a §2a pass.

## 10. Git, ZIP and the next decision

- **Branch:** `research/d1-downside-protection`, from Assignment 1's head `28a0a25a`. `main` = `origin/main` = `ef0014bc`
  (untouched: nothing merged, no force-push, no deployment).
- **Never staged:** the unrelated untracked directories `research/msft-d1-growth/` and
  `research/qqq-multi-hour-feasibility/`.
- **Commits** (oldest first):

| Commit | What |
|---|---|
| `594fdb77` | T1V, the D1-only risk objective, protocol v4 CUDA port, campaign runner core, Phase 10 tooling |
| `85ae2a14`, `a099659e` | GPU Phase 10 integrity baseline; protocol freeze |
| `7102e741`, `54c58746` | decision register, amendments, final-evaluation / lot-45 plan; campaign protocol, stages, CLI, pilot chain, tools, bundles, ZIP builder |
| `93b00741`, `9339b450`, `2b02d89e`, `fe06771c`, `19b69cfc`, `7090da28` | GPU Phase 10 amendments AM1–AM6 |
| `dd4a4e74` | campaign draft adoption re-hashed (pre-freeze) |
| `8bb674a0`, `9b440579` | **GPU acceptance ACCEPTED** (record `9dbf0962…`) with evidence; post-record checks; feature matrix |
| `eb66e70f`, `6eb6aff4` | accepted-GPU screening replay (7,125 identical); door log |
| `960eb6d2` | campaign protocol **frozen** |
| `f29df096` | the storage guard (admission + watchdog), its live test chain, guarded launch commands |
| `02b54cd3` | pilot results, engineering / execution plan / readiness, reports, checkpoints (pushed; remote = local) |
| `b4de94c7` | handoff builder: secret patterns assembled from parts, email read from git at run time (pushed; remote = local; the ZIP's commit) |
| (follow-up) | this ZIP line and the final checkpoints |

- **Push:** verified with `git ls-remote origin research/d1-downside-protection` equal to the local HEAD. The
  verification is recorded in the program checkpoint.
- **Handoff ZIP:** built after the verified push by `tools/d1-downside-protection/build-handoff.sh 02 <pushed HEAD>` into
  `~/Downloads/` (never committed). Its path, size and sha256 are in the line below, which a follow-up commit adds.

ZIP: `/home/chad/Downloads/d1-downside-protection-assignment-02-handoff-2026-12-01.zip`, 6,633,970 bytes, sha256 `f95e41170d791c1e9cad212033211cc8a939d8eb5e6fcb993f8af2ba3a358ead`. It was built from the pushed commit `b4de94c7` (remote = local, verified). It holds 777 files, and `unzip -t`, `zip -T` and every sha256 passed after extraction. It contains no database, market data, binary, credential or personal address. Not committed.

**The next decision (the user's).**
- **Assignment 3:** authorize it, meaning the C19 → C21 → C23 → C24 campaign under the frozen protocol, with its compute
  (expected ≈ 22–30 GPU hours for the base plan, up to ≈ 54 h at the caps, plus escalation only if triggered). Launching
  requires committing `research/d1-downside-protection-campaign/results/authorization/campaign-launch.json`.
- **Optional:** a stricter participation gate. None is proposed.
- **Storage:** per-job compression suffices, so the pending `cleanup/storage-2026-11-30` package remains a separate
  decision.
- **R11 (the slice, sequential, catalog and validation runners):** built and tested on development doors before the C19
  slice.
- **The lot-45 diagnostic:** stays deferred to Assignment 4.

This assignment stops here.
