# RESEARCH_RECOVERY — MSD1 (multi-security D1 pool): **A05A OFFLINE ENGINEERING CONTINUATION COMPLETE (partial) at Gate A05A-ENG-READY-2** (2026-12-21; campaign `msd1-a05a-eng-ready2-h1` COMPLETE; partial handoff ZIP `2e3186f8…` attached and marked delivered; status **WAIT FOR PLATFORM EVALUATION**; spend 0 / 0 / 0 / no market data). Earlier: A05A ENGINEERING COMPLETE (partial) at Gate A05A-ENG-READY (2026-12-19, ZIP `d3d915e7…`).

## Top screen (A05A offline engineering continuation) — COMPLETE (partial handoff at Gate A05A-ENG-READY-2; waiting for the platform evaluation and the owner)
- **Final state (2026-12-21T02:06:27Z, clock):** Gate A05A-ENG-READY-2 reached by `msd1-a05a-eng-ready2-h1` (01:55:15–02:03:48Z; installed tool 6726b14b; manifest `assignment05a/engineering2/campaign/msd1-a05a-eng-ready2-h1.manifest.json` sha256 3636287b…, pinned 9b160a47…; every stage first attempt; 19 deliverables verified; storage clean; ledger 0/0). Verify 38/38. Source commit `8e8af49e486ea20faf183a2a302f0008aaf5c670` pushed ff onto `origin/research/multi-security-d1-pool` (`a6ec9dd6c..8e8af49e4`, never forced).
- **Handoff:** `assignment05a/bundle/multi-security-d1-pool-a05a-engineering-partial-handoff-2.zip`, 19,514,647 B, sha256 `2e3186f88060242b92496e3434cd486e63c34ff3f9f406abc9b9f700b1016d09`, 6,262 entries. **Attached in the conversation** 2026-12-21 (file id e01f8521-…, copy in the main checkout's git-ignored `.cache/handoff/`); SHA reconfirmed after attachment; `handoff mark-delivered` at 02:05:26.747Z. Delivery record `assignment05a/bundle/DELIVERY-engineering2.md`, campaign record `bundle/eng2-ready2-h1-record/`.
- **Deliverables:** `assignment05a/engineering2/` SUMMARY.md, MATRIX.md (+ MATRIX.json), NEXT.md, VERIFY.md, DECISIONS.v3.json, ENGINEERING_RESOLUTIONS.md (ER-19…ER-26), CHECKSUMS.sha256 (1,010 files), verify/eng2-verify.json, integrity/PINS.v3.json, parity/PARITY_BRANCH.final.{cumulative-main,since-prep}.json (neither §2 nor §2a), pilot/PILOT_SPEC.v3.json + FORECAST.v3.json, acceptance/EA_PROPOSAL.v2.json, hostguard/HOST_TESTS.md; regressions FREEZE.json (43/43) + AMENDMENTS T1–T4.
- **Campaigns (never resume or relaunch):** `msd1-a05a-eng-ready2-h1` COMPLETE. Earlier msd1-a05a-eng-ready (failed), -2 (failed), -3 / prep / sd05 / sm02 complete. Production watchdog 6726b14b unchanged; candidate tool 9dce154c… (HG-2, F1, W1, HG-2 teardown) NOT installed.
- **Next (owner, after the platform evaluation):** `assignment05a/engineering2/NEXT.md` A1 approve/amend/decline the inert EA proposal v2 (worst 7,562 requested; 13 GPU jobs; 90 s/try; 1,170 GPU-job s); R1 the candidate tool release. Nothing beyond the gate is authorized: no EA, G3b, full campaign, A05B onward or validation.
- **Delivery verified (2026-12-21T02:06:56Z, clock):** delivery commit `0dd698ddafc9e71eb317803dccf23d9e6a7007c6` pushed ff (`8e8af49e4..0dd698dda`, never forced); `git ls-remote origin refs/heads/research/multi-security-d1-pool` = `0dd698dd…` (this line is committed and pushed on top). The worktree `~/.local/share/margin-trading-worktrees/msd1-a05a-eng2` is removed after the push; the user's checkout stays at `b05367f0` (not switched or updated; it is behind the remote study branch). No unit running (only the empty mtca5f slices).

## Progress log (A05A offline engineering continuation, 2026-12-20/21) — superseded by the COMPLETE top screen above
- **Updated:** 2026-12-21T01:31:42Z (clock); before: 2026-12-21T01:25:10Z (clock; first written 2026-12-20T22:52:30Z). **Authority:** `assignment05a/brief/CONTINUATION_2026-12-20_OFFLINE_ENGINEERING_CONTINUATION.md` sha256 `c38245b84ae5b53000912e9f03dea0f13cfd503aee4a4ba15dfac77bb19b8d6c` (20,349 B, 93 lines, read in full through "END OF ASSIGNMENT"). Evidence (no authority): `assignment05a/engineering2/review/A05A_ENG_independent_review.zip` `7a943784…` (SHA256SUMS 11/11 OK). Decisions: `assignment05a/engineering2/DECISIONS.v3.json` (D1 EA deferred 0/0/0/no data; D2 ER-4/5/6/9/16 confirmed, matched ceilings; D3 option (b); D4 PA retired; D5 watchdog fix offline only; hard stop Gate A05A-ENG-READY-2). Amendments A2, A3, O3, O4 appended to `assignment05a/AMENDMENTS.md` (old file `aa55b547…` is its byte prefix).
- **Where:** isolated worktree `/home/chad/.local/share/margin-trading-worktrees/msd1-a05a-eng2`, local branch `work/msd1-a05a-eng2` from `a6ec9dd6c` (= origin/research/multi-security-d1-pool at start). node_modules and `src/four-family/generated` copied from the main checkout; data-less (no `data/<SYM>`). The user's checkout `/home/chad/projects/margin-trading` stays at `b05367f0` on `research/multi-security-d1-pool` (not switched, pulled or edited). Delivery: ff push of `work/msd1-a05a-eng2` onto `origin/research/multi-security-d1-pool`; never main, never force.
- **Verified at start (2026-12-20T22:4xZ):** remote study head `a6ec9dd6` (ancestor check of b05367f0 OK); campaigns msd1-a05a-eng-ready (failed), -2 (failed), -3 / prep / sd05 / sm02 complete; no `mtc*` service active (slices only); watchdog timer active; prior ZIP `bundle/multi-security-d1-pool-a05a-engineering-partial-handoff.zip` sha256 = `d3d915e7…` (exact); host MemAvailable ≈ 46 GiB, disk 432 GiB free.
- **Done:** brief saved verbatim; review ZIP + brief ZIP stored under `engineering2/review/`; review probes reproduced UNCHANGED against isolated copies of the reviewed ZIP: probes.py / resume.mjs / boundaries.mjs outputs byte-identical to the review's results.txt / resume.txt / boundaries.txt (`engineering2/review/repro/`; Node 24.21.0, Python 3.14.4 vs the review's 24.24.0 / 3.12). Seal modes restored (5,902 MSD1 + 1,673 gpu-phase5; 0 differ). Baseline: A05A TS 44/44, Python 50/50 (`engineering2/baseline/`; run from the repo root with TMPDIR=~/.cache/a05a-eng2-tmp).
- **Real spend this assignment: 0 requested, 0 GPU jobs, 0 GPU-job s, 0 market-data reads.**
- **Progress (2026-12-20T23:37:07Z, clock; after a context compaction at ≈23:0xZ recovered from this file, the commits and the files on disk; no campaign of ours active):** regressions frozen `fe75c2bbd` (FREEZE.json `e999e953…`: 43 scenarios, 11 controls PASS, 32 defects FAIL on old and pre-repair). Repairs committed `169401de0` (local): runner_v2 (MINI/full schedule bound by the approval and carried in the spec; EA namespace `a05a-ea-…[-cpuref]` labels; conservative charges `usage-missing;uncertain` / `usage-invalid;uncertain` / `usage-implausible;uncertain`; valid overrun charged as reported + `results/incidents.jsonl` + exit 3; live child deadline (process group, limit + 10 % grace 5–60 s); cumulative approval caps incl. remaining mandatory work, optional caps jobs/elapsedSeconds/byKind/byItem/maxTriesPerJob; semantic result validation; matrix vs SD05_FREEZE `cba0f002…`, DOOR_PINS `b3d62ac4…`, derived line items, duplicate memberships), selection.py/select.ts EvidenceError (detailIdentity required, books ≥1, 0≤funded≤books), confirm.ts (previous-fold substeps durable; pending-call integrity; ER-18 top episode from the pooled detail rows — no causal-detail call), main.ts (schedule from spec + plannedBound check; admission guard + cgroup admission before door/evaluator; identity {job, plan, schedule} without label; usage = submitted + 29 gate + usage-detail.json; `--backend cpu-reference` authority-first), guard.ts (effective MemoryHigh/Max over the cgroup chain; missing = lost telemetry; swap hold; cgroupAdmission), measure B exact-decimal rd + input validation (TS/Python 20,000/20,000 agree; 3 vectors changed at ties: `engineering2/measure-b/VECTOR_AMENDMENT.json`), watchdog F1 `failingSinceEpoch` + 1 µs legacy slack (worktree tool only; production 6726b14b untouched). Test amendments: `engineering2/regressions/AMENDMENTS.md` (T1 S42 → SD05-23 C21; harness now `e8a5e024…`). Status: A05A TS 44/44; A05A Python runner 20/20 (full suite: only the 2 pins tests pending the v3 records); regressions 43 run → all PASS except none (S42 amended PASS). Campaign suite running in the background (harness task brj6swfce, output ~/.cache/a05a-eng2-tmp/logs/campaign-suite.output.txt).
- **Progress (2026-12-21T00:11:01Z, clock; after a second compaction, recovered from this file and the commits):** commits b4e0c5d84 (EA mini, namespaces, cpuref, faults lose/exit 78, G2/G4/G5), 746e88dd9 (unit tests: TS eng2 6/6, Python eng2 18/18), cd964916d (EA mini G3/G6, separate counters; ea8 48/48 PASS with points 150/250/200), 62eb731aa (seeds: 240 manifests, 10,696 seeds = reported, 0 rejected, 208 SD04-first; parity v3 neither §2 nor §2a vs main merge-base 5e13b610 and vs b05367f0; verify-acceptance VERIFIED). Fixture chain (96 jobs, 4 cutoffs, 6 compositions) runs clean in 2 min: `tools/multi-security-d1-pool/a05a/eng2/fixture_chain.py`. All commits local, not pushed.
- **Progress (2026-12-21T00:29:33Z, clock):** f431404d6 accounting (engineering2/accounting, PASS; review-2 43/43 on 62eb731aa; review-1 38/39, Q02 = PILOT_SPEC.v2 pins the old AMENDMENTS prefix → resolved by v3 pins + recorded adapter amendment), 7e6b97b28 §4 (report.py, detail.ts, diag_b.py, test_report 32/32, compact sealed fixture campaign engineering2/report/fixture-campaign + example/). Local only.
- **Progress (2026-12-21T00:54:40Z, clock):** 427c6f61f §5: engineering2/acceptance/EA_PROPOSAL.v2 (inert; 90 s/try, 1,170 binding; 19 allowed sequences complete, 171 second-retry placements refused; v1 shape refused at reservation 1), runner plannedTries/caps.retries/retryPool (opt-in), engineering2/pilot/PILOT_SPEC.v3 + FORECAST.v3 (no PA; conservative 151,039 s fails §7.3 at prior 0: MODELED INFEASIBILITY flagged), engineering2/integrity/PINS.v3 (new all current), adapter_v3 + T2; Python suite 105/105; review-1 39/39 (v3 adapter), review-2 43/43 (dirty tree before commit). Local only.
- **Progress (2026-12-21T01:07:50Z, clock):** §3D pass 1 on the unrepaired candidate tool (worktree tools/campaign, digest 902fdb8d…; disposable mtcacc units; 00:55–01:07Z): acceptance 31/33 (s08 FAIL: W1 watchdog start race, pre-existing in installed 6726b14b; s32 FAIL: HG-2 teardown race, cgroup gone before the supervisor records the end), RF1 PASS 15/15, hostguard_scenario FAIL (same s32-B); no unit left. Evidence `assignment05a/engineering2/hostguard/evidence/pass1-unrepaired/`. Frozen regressions FAILED before repair (outputs in hostguard/evidence/*frozen-before-repair*), then repaired: supervisor.py teardown branch accepts only this attempt's verified exit.json; watchdog.py 'start-settling' window (fresh start, never-run supervisor, no heartbeat, < heartbeatStaleSeconds). HG-2 21/21, W1 3/3, campaign suite 264 OK (2 skips). EA mini 48/48 at 427c6f61f; pilot v3 generator fixed (P5c job id, canonical prior-fold pin) + regenerated + PINS.v3 regenerated; tests/test_pilot_v3.py 7/7. Pass 2 (repaired) finished (see next line): harness task bfper4iy9, evidence ~/.cache/a05a-eng2-tmp/r/hp2 (exits.txt). Uncommitted: these + docs (engineering2/MATRIX.md, ENGINEERING_RESOLUTIONS.md, NEXT.md).
- **Progress (2026-12-21T01:25:10Z, clock):** §3D pass 2 on the repaired candidate `9dce154c…` (01:07–01:19Z): acceptance 32/33 (s08 failed only its notification read, a 5 ms test read race → harness amendment T3, assertion unchanged), RF1 PASS 15/15, HG-2 s32 PASS 16/16; s08 rerun alone after T3 (01:19–01:23Z) PASS 14/14; no unit left. Evidence copied to engineering2/hostguard/evidence/pass2-repaired/ and pass2b-s08-after-T3/. Written: hostguard/HOST_TESTS.md, ER-26, NEXT.md R1 row, SUMMARY.md, VERIFY.md, MATRIX.json (matrix_json_v2.py), both roadmaps, eng2/eng2_stage.py (verify/checksums/commit/push/package + dry-package), eng2/eng2_manifest.py (campaign `msd1-a05a-eng-ready2-h1`, units mtca5f, Gate A05A-ENG-READY-2; dry manifest preflight 0 errors with installed 6726b14b), engineering2/campaign/storage-estimate.json. Dry verify stage RUNNING (harness task b8ejbyi0b, log ~/.cache/a05a-eng2-tmp/r/verify-dry.output.txt; writes verify/eng2-verify.json and parity/PARITY_BRANCH.final.* which the campaign regenerates). Next: dry verify PASS → commit → dry-package → manifest → init/preflight/start (installed tool) → gate → attach ZIP → mark-delivered → delivery push.
- **Progress (2026-12-21T01:31:42Z, clock):** dry verify 1 FAILED 35/37 (exit 4): selection.py self-test fixture lacked detailIdentity (review-2 repair made it mandatory) and tsc 3× TS2345 in main.ts (backend string|undefined). Repaired + amendment T4 (fixture + 2 refusal checks, 14/14; `!backend ||` narrowing, tsc 0); PINS.v3 regenerated e635e1af…; regenerations byte-identical; recursive pins clean; MATRIX updated. Dry verify 2 RUNNING (harness task bab1y95cd, log ~/.cache/a05a-eng2-tmp/r/verify-dry2.output.txt).
- **Progress (2026-12-21T01:46:10Z, clock):** dry verify 2 PASS 37/37 → commit de82cfa3e (475 files; evidence 447). Dry package 1 found the extraction closure gaps (apps/strategy-lab/shared + runner/growth-params.ts, tools/multi-security-d1-pool/sd04, SD03 seals+selection, SD04 seals + C*/selection.json, AGENTS.md, CONTRIBUTING.md); added to PACKAGE_PATHS; policy.test.ts and tsc need the full checkout (verified by verify at the source commit); the one environment-only Python failure (exit 3 preflight instead of exit 6 authority) is accepted exactly. Committed; dry package 2 RUNNING (task bwemz56dk, log ~/.cache/a05a-eng2-tmp/r/dry-package2.output.txt).
- **Progress (2026-12-21T01:55:07Z, clock):** dry package 3 identical (6,257 entries; sealed files kept 0444 in the ZIP, commit c4a043a4a). Manifest `assignment05a/engineering2/campaign/msd1-a05a-eng-ready2-h1.manifest.json` sha256 `3636287bea85a97079cf7b50fb1f1a2dce90f59a60be6d71b2a76f1eb9174e61`; launching campaign `msd1-a05a-eng-ready2-h1` with the INSTALLED tool `~/.local/state/margin-trading/campaigns/.tools/6726b14b0120aa4c/campaign.py` (init → preflight → start; units mtca5f*). Do not relaunch: read `campaign.py status msd1-a05a-eng-ready2-h1` first.
- **Next:** campaign `msd1-a05a-eng-ready2-h1` to Gate A05A-ENG-READY-2 (status first) → attach ZIP → mark-delivered → delivery push. Was: §3D harness/RF1/HG-2 on disposable units → docs (resolutions, matrix, NEXT, SUMMARY, roadmaps, evidence matrix) → zero-budget campaign → ZIP → push. Was: §5 inert specs (EA v2, pilot v3 no PA, all-60 forecast) + v3 pins → §3D harness/RF1/HG-2 on disposable units → docs → campaign → ZIP → push. Was: accounting reconciliation → harness rerun → report generator + option (b) diagnostic → inert specs (EA v2, pilot v3 no PA, all-60 forecast) + v3 pins → docs/roadmap → acceptance harness / RF1 / HG-2 on disposable units → zero-budget handoff campaign → ZIP `…-engineering-partial-handoff-2.zip` → push.

## Earlier top line (2026-12-19)
# RESEARCH_RECOVERY — MSD1 (multi-security D1 pool): **A05A ENGINEERING COMPLETE (partial) at Gate A05A-ENG-READY** (2026-12-19; campaign `msd1-a05a-eng-ready-3` COMPLETE; partial handoff ZIP `d3d915e7…` attached and marked delivered; EA real acceptance requested, NOT approved: allowance 0 / 0 / no market data). Earlier: A05A preparation COMPLETE at Gate A05A-PREP (2026-12-18, ZIP `5ea4e9a4…`).

## Top screen (A05A engineering completion) — COMPLETE (partial handoff at Gate A05A-ENG-READY; waiting for the owner)
- **Final state (2026-12-19T13:36:54Z, clock):** Gate A05A-ENG-READY reached by `msd1-a05a-eng-ready-3` (13:31:31–13:35:53Z; every stage first attempt; 15 deliverables verified; storage clean; ledger 0/0). Source commit `7bb4d6d4b30d2d9482ee33ab09d4e63fde234fd2` pushed ff onto `origin/research/multi-security-d1-pool` (ls-remote equal). ZIP `assignment05a/bundle/multi-security-d1-pool-a05a-engineering-partial-handoff.zip` 6,652,129 B sha256 `d3d915e77d1b18cf10b040ba61eb69d6d2d51183a1049e3a35dfab0eaca65d62` (3,189 files; offline reproduction 9/9) **attached in the conversation** (SendUserFile file id `0d0856df-60d8-4f87-bec2-918af84c3c01`; sha recomputed 13:36:11Z equal; `handoff mark-delivered` 13:36:15Z). Delivery record `assignment05a/bundle/DELIVERY-engineering.md`; campaign records `bundle/eng-ready-{1,2,3}-record/`.
- **Deliverables:** `assignment05a/engineering/` SUMMARY.md, MATRIX.md (+ MATRIX.json), NEXT.md, DECISIONS.v2.json, ENGINEERING_RESOLUTIONS.md, verify/eng-verify.json (30/30), parity/PARITY_BRANCH.v2.json (neither §2 nor §2a), integrity/PINS.v2.json, pilot/PILOT_SPEC.v2.json, acceptance/ACCEPTANCE_REQUEST.json (`73c686f3…`, unchanged) + DECISION_REQUEST.md (`8be50af2…`), CHECKSUMS.sha256.
- **Campaigns (never resume or relaunch):** `msd1-a05a-eng-ready` FAILED (package a1: standard not packaged), `msd1-a05a-eng-ready-2` FAILED (gate: handoff name), both superseded, inventoried; `msd1-a05a-eng-ready-3` COMPLETE. Earlier: msd1-a05a-prep, msd1-sd05, sm02-cleanup complete. Production watchdog unchanged (`6726b14b0120aa4c`); HG-2 NOT installed.
- **Next (owner):** `assignment05a/engineering/NEXT.md` — D1 approve/amend/decline EA as itemized (7,968 requested = GPU 5,613 + CPU 2,355; 13 GPU jobs; 1,170 GPU-job s; 120 s/job; CPU 90 min; total 4 h; 3 GiB; 8 SD03 prefix files) incl. the first production use of HG-2; D2 confirm ER-4/5/6/9/16; D3 measure-B path retention ((b) recommended); D5 optional F1 onset-rounding tool fix; D4 pilot later (G3b). **Nothing is authorized beyond the gate; no EA item may run without an explicit approval quoted in a decision record.** If approved: decision record + dispatch authority, then a separate acceptance-only campaign ending at Gate A05A-ENG.
- **Delivery verified (2026-12-19T13:37:24Z):** delivery commit `a57a798bb7bcadd627a9e57ec872dd3071b033b4` pushed ff (`7bb4d6d4..a57a798b`, never forced); `git ls-remote origin refs/heads/research/multi-security-d1-pool` = `a57a798b…` (this checkpoint line is committed and pushed on top). The worktree `~/.local/share/margin-trading-worktrees/msd1-a05a-eng` is removed after this push (local branch `work/msd1-a05a-eng` kept). The user's checkout `/home/chad/projects/margin-trading` stays on `research/multi-security-d1-pool` at `b05367f0` (behind origin; not switched or pulled). Rejected, never-delivered ZIPs of campaigns 1 and 2 kept outside the repository in `~/.cache/a05a-eng-tmp/rejected/` (hashes in the incident notes).

- **Updated:** 2026-12-19T13:09:06Z (clock; rehearsal attempt 4 PASS at `c49a14339`; launching the handoff campaign). Before: 2026-12-19T12:38:02Z (clock; a fourth compaction before this update was recovered from this file, the commits and the files on disk; no campaign of ours active, `campaign.py status` checked). Earlier update 2026-12-19T12:19:58Z after a third compaction. Earlier recovery after a context compaction at ≈11:15Z (checkpoint, campaigns, worktree re-verified); a second compaction at ≈11:30Z was recovered from this file and the commits below. **Authority:**
  `assignment05a/brief/CONTINUATION_2026-12-19_ENGINEERING_COMPLETION.md` sha256
  `8918f8fde6894692a331e794c7ee24de95b1470932ba13da5de900f2d0118f19` (23,339 B, 92 lines, read in full through "END OF
  ASSIGNMENT"). Evidence (no authority): `assignment05a/engineering/review/A05A_PREP_independent_review.zip` sha256
  `3a2841709631ba25491313399492ebe0e304aae7cd3c25b0afa4eb00b33ecf3f` (SHA256SUMS 8/8 OK).
- **Authorization:** E1+E2+E3 implementation and all OFFLINE acceptance. **Real acceptance: 0 requested evaluations, 0
  GPU-job s, no market-data reads** until the owner approves itemized limits in this session. G3b deferred (no pilot,
  paired run, full A05A, A05B–D, validation; nothing queued or reserved). Stop at **Gate A05A-ENG-READY** (partial, with
  exact proposed limits) or, only after an explicit approval and the bounded acceptance, **Gate A05A-ENG**.
- **Where:** isolated D1 worktree `/home/chad/.local/share/margin-trading-worktrees/msd1-a05a-eng` (full checkout,
  9.1 GiB; real `node_modules` copy; ignored `src/four-family/generated` copied), local branch `work/msd1-a05a-eng` from
  `b05367f0`. The user's checkout `/home/chad/projects/margin-trading` (branch `research/multi-security-d1-pool` at
  `b05367f0`) is NOT switched or edited. Delivery: push `work/msd1-a05a-eng` fast-forward onto
  `origin/research/multi-security-d1-pool` (study-branch permission only); never main.
- **Verified at start (2026-12-19):** remote study branch = `b05367f0`; main `5e13b610` untouched; campaigns msd1-a05a-prep,
  msd1-sd05, sm02-cleanup complete (terminal); watchdog timer active, snapshot `6726b14b0120aa4c`; MemAvailable ≈ 39 GiB
  at 10:55Z (below the 46.5 GiB baseline-2: another workload; passive observation only).
- **Rehearsal (complete, not running):** `tools/multi-security-d1-pool/a05a/e2e_v2.py` attempt 4 (13:07–13:08Z) **PASS**: t1 the whole flow to the gate, t2 SIGKILL → worker-lost → verified resume, identical seals, killed try charged in full; 12 checks, 0 failed, 0 `mtcacc*` units left (`assignment05a/engineering/evidence/e2e-v2/e2e-v2-matrix.json`). Attempts 1–3 preserved under `evidence/e2e-v2/attempt-*`: (1) manifest refused at init; (2) runner_v2 refused a fresh start with MT_CHECKPOINT_EXPECT_DONE=0 (fixed `176529f2f`); (3) t2: runner_v2 lacked v1's MT_CHECKPOINT_DIR pointer, supervisor failed closed (fixed `50298b7b9`). Runner v2 20/20, regressions 39/39, integration 7/7 after both fixes. Parity v2 (`engineering/parity/PARITY_BRANCH.v2.json`): neither §2 nor §2a, 293 changed files, 0 evaluation-manifest / 0 enforcement. Verify dry run (13:02Z, eng_stage.py): 28/29, only the then-stale rehearsal failed.
- **Historical (campaign 1, launched 2026-12-19T13:09:19Z; FAILED, superseded — see the top screen):** `msd1-a05a-eng-ready` (manifest pinned sha256 `d86d37d682071b6c…`, tool snapshot `6726b14b0120aa4c`, units `mtca5e*`). Check with `python3 ~/.local/state/margin-trading/campaigns/.tools/6726b14b0120aa4c/campaign.py status msd1-a05a-eng-ready`; never start it again; never kill its units.
- **Campaign `msd1-a05a-eng-ready-2` FAILED at its gate (13:30Z), superseded (2026-12-19T13:31:28Z):** all stages through storage complete (commit `c5c29855` pushed + ls-remote equal; package 9/9); gate refused the handoff name (policy §16 partial = `<task>-partial-handoff.zip`; the installed tool checks it only at the gate). Renamed to `multi-security-d1-pool-a05a-engineering-partial-handoff.zip` (eng_stage ZIP_NAME/ZIP_TOP, eng_manifest asserts); tool verify_zip + name check pre-run OK. Wrong-name ZIP 8637f1e5… moved to ~/.cache/a05a-eng-tmp/rejected/. Record `bundle/eng-ready-2-record/`, `engineering/evidence/campaign-eng-ready-2/INCIDENT.md`; inventory taken. NEVER resume msd1-a05a-eng-ready-2. Next: `msd1-a05a-eng-ready-3` (manifest `engineering/campaign/msd1-a05a-eng-ready-3.manifest.json`).
- **Campaign `msd1-a05a-eng-ready` FAILED at package a1 (13:23Z), superseded (2026-12-19T13:25:45Z):** verify a2 PASS (30), checksums, commit `d31cb8cd`, push VERIFIED (origin/research/multi-security-d1-pool = d31cb8cd, ff from b05367f0); package a1 failed closed: `docs/research/OPTIMIZATION_STANDARD.md` (pinned by STANDARD_ADOPTION) not packaged → fix in eng_stage.py PACKAGE_PATHS (a pinned input, so no resume) dry-run OK (3,185 files, 9/9 reproduction). Rejected ZIP e2104212… moved to ~/.cache/a05a-eng-tmp/rejected/ (never delivered). Record `bundle/eng-ready-1-record/` + `engineering/evidence/campaign-eng-ready-1/INCIDENT.md`; inventory taken. NEVER resume msd1-a05a-eng-ready. Next: successor `msd1-a05a-eng-ready-2` (manifest `engineering/campaign/msd1-a05a-eng-ready-2.manifest.json`, `eng_manifest.py --cid msd1-a05a-eng-ready-2`).
- **Campaign incident (2026-12-19T13:19:08Z):** verify attempt 1 FAILED closed (integrity, 13:12Z) on `test_sd05_f1f3 … escalates_at_the_first_pass_at_or_after_the_bound` (escalation one pass late). Diagnosed as a PRE-EXISTING F1 watchdog defect (`util.iso_of` µs rounding stores the onset < 1 µs late; identical in installed 6726b14b): deterministic repro `engineering/evidence/f1-onset-rounding/repro.py` (+ `repro.output.json`, failing record `eng-verify.attempt1-failed.json`); suite 5/5 OK in stage conditions. Repair: test-only (exact-ms onset in `tools/campaign/tests/test_sd05_f1f3.py`; tests are outside the tool digest; tool unchanged; fix proposed as NEXT.md D5). Next: `campaign.py resume msd1-a05a-eng-ready --note …` with the installed tool.
- **Plan as launched:** zero-budget handoff campaign `msd1-a05a-eng-ready` with the INSTALLED tool `~/.local/state/margin-trading/campaigns/.tools/6726b14b0120aa4c/campaign.py` (never the worktree HG-2 tool): manifest `engineering/campaign/msd1-a05a-eng-ready.manifest.json` from `tools/multi-security-d1-pool/a05a/eng_manifest.py --repo <worktree>`; `init`, `preflight`, `start`. Stages verify → checksums → commit → push (`work/msd1-a05a-eng:refs/heads/research/multi-security-d1-pool`, ff only, ls-remote) → package (`bundle/multi-security-d1-pool-a05a-engineering-ready-handoff.zip`) → storage → **Gate A05A-ENG-READY**. Then attach the ZIP, `handoff mark-delivered`, delivery commit + push, remove the worktree.
- **Done (commit `d6b13bb49`, local only):** brief saved verbatim; review ZIP verified; probes reproduced unchanged
  (`engineering/review/REPRO.md`; all outputs identical except one glob-order line); **regressions frozen before repair**
  (`engineering/regressions/FREEZE.json` `be389686…`: 39 scenarios, old snapshot 9e098b6e and pre-repair worktree both
  10 PASS / 29 FAIL, identical verdicts, controls pass); attribution successor v2 (`engineering/integrity/
  verify_gate_sd05.attribution.v2.json` `271e6ff9…`: 39/39 PASS pre, 34 PASS/5 FAIL post; v1 key collapsed 4 ancestor checks).
- **Done (commits, local only, branch `work/msd1-a05a-eng`):** `dc8c6b686` TS core (context incl. MINI schedule
  `msd1-a05a-mini/1`, domain, instrument, fitness, authority, evaluator, officialEvaluator, journal/state, search with
  resume equivalence); `db7441655` confirmation job (394 per centre; segregated arm-leader supplement; slice rows;
  §5.9 neighbourhood; causal reruns, ER-12 disabled book drops its own emergency/cap), TS selection port + Python
  `arm_leader_supplement` (self-test 12/12), calm synthetic fixture, end-to-end C19→C21 fixture flow; `002b660e0` job
  matrix validation (720/240/60, derived seeds, negative mutations), seed manifests (SD04 selection first, SD03 bank
  combinations by index sum, ≤64; all 240 seeded jobs: 10,696 seeds, 3–64 per job, 0 rejected, 44 with an SD04
  selection), doors (SD03 pins reused, never cut into SD03's cache; synthetic wrong/truncated/later/prefix-invariance
  tests), `tools/multi-security-d1-pool/a05a/restore_seal_modes.py` (5,872 SD03/SD04 sealed records restored to 0444
  in this worktree, 0 differ; `engineering/seeds/seal-mode-restore.json`; gpu-phase5 seal-protect --apply restored
  1,673, 0 differ); `32cfcdb99` mocked official-path tests, CPU reference requires authority, latinOffsets identity.
  **A05A tests 20/20 pass.** Parity: `engineering/parity/verify-acceptance.output.txt` VERIFIED (record sha256 =
  out-of-band pin `76ff80fd…`; binary skipped, data-less worktree); `engineering/parity/policy-test.output.txt` 11/11.
  **Parity branch: neither §2 nor §2a** (no evaluation-manifest, enforcement or job-module file changed; A05A only
  consumes accepted capabilities).
- **Decision request SENT 2026-12-19T11:52:50Z** (attached in the conversation): `assignment05a/engineering/acceptance/
  DECISION_REQUEST.md` sha256 `8be50af21afd36a8f5c368422bf704a50c71429d1e3e0ec36153b14699efcbeb`, `ACCEPTANCE_REQUEST.json` sha256 `73c686f398d9fac036ae6e3e2ea44e1ee4cde8b568074af2ac38327e195df00b` (generator
  `tools/multi-security-d1-pool/a05a/acceptance_package.py`). Maxima: requested 7,968 (GPU 5,613 + CPU 2,355), 13 GPU
  jobs, 1,170 GPU-job s (120 s hard stop per job), CPU wall 90 min, total 4 h, 3 GiB, 8 prefix files (D19 DE GDX IBB
  XME SLV KBE XLB; D21 DE). **Awaiting the owner's answer; allowance still 0/0/no data. Do NOT run any EA item without
  an explicit approval quoted in a decision record.**
- **Also done:** `299271f6f` HG-2 host guard (258/258 campaign tests; frozen H00–H10 PASS via adapter_v2), SD04 '+'
  subset naming fix (208/240 seeded jobs now start with their SD04 selection); `4577d02f9` acceptance package,
  decision request, `engineering/hostguard/HG2_UPGRADE.md`, `regressions/adapter_v2.py` (Q01, Q03 PASS; runner/matrix,
  Q00, Q02 pending their components).
- **Done since 11:52Z (local commits):** `a6208f8ac`/`a3e8d4eec` runner v2 (`tools/multi-security-d1-pool/a05a/runner_v2.py`:
  hash-chained journal, both units reserved, bijective reservation↔settlement↔completion binding, failed/abandoned
  attempts charged in full, rechecks pre-recovery/resume/final, exact-once recovery; `tests/test_runner_v2.py` 16/16
  incl. 11 crash boundaries × 2 jobs); `b9a3dd300` measure B + independent single-pass event ledger (`measure_b.py`
  self-test 3,000 chains; `tests/test_measure_b.py` 14/14; TS twin `src/multi-security-d1-pool-a05a/measureB.ts` 3/3 on
  100 shared vectors); `eb3e36675` C23 37 empty paths explained (`engineering/risk/c23-empty-paths.json`), ALT6
  reconciled 6/6, 0 disagreements (`engineering/alt6/alt6-reconciliation.json`); `622bcb030` §3.4/§8: inert
  `engineering/pilot/PILOT_SPEC.v2.json` (0659309c1e135ef6…, timing-only after EA; matched PA sequence n=5 ≥ 375 s) and
  job-boundary `FORECAST.v2.json` (3493fae0f50a3397…; 38,865,156 = matrix exactly; GPU central 55,271.4 / conservative 140,403.6 s =
  v1 model; §7.3 margin at prior 0: central +83,201.46 s, conservative −10,443.96 s), recursive pin checker
  `tools/multi-security-d1-pool/a05a/pins.py` (`tests/test_pins.py` 9/9 incl. a real-chain negative), successor
  `engineering/integrity/PINS.v2.json` (c82257533ae7127b…) + `nested-pins.v2.json` (581edcbeeeb66e7a…; old PINS 3 stale, old PILOT_SPEC 1 =
  2,250-of-3,166-byte prefix; new all current; selection.py change additive).
- **Frozen regressions on the repaired implementation (HEAD 622bcb03, clean): 39/39 PASS**
  (`engineering/regressions/repaired-622bcb03.json` bce9ed43bbd1a40f…; `COMPARISON.json`: 10 controls, 29 defects demonstrated on
  the old snapshot and repaired, 0 attention). Suites: campaign 258 OK (2 skipped = SM02 opt-in real-systemd runs, run
  separately with MT_CAMPAIGN_E2E=1 on an isolated root: 2/2 OK, no unit left), storage helpers 40/40
  (`engineering/tests/*.output.txt`).
- **Done since 12:20Z (local commit `aa128d4c5`):** `src/multi-security-d1-pool-a05a/main.ts` job CLI (one control flow,
  `--backend fixture|official`; official needs the owner's authority BEFORE any write or open, and is reached through
  `npm run msd1-a05a` → `src/gpu-backend/officialRunner.ts`; entry detection fixed so the runner's import is never a silent
  no-op), `guard.ts` E3 in-job guard (frozen THRESHOLDS-v2; per-file cgroup reads; most severe of concurrent conditions
  wins, others reported; latched hold/critical; `clear-guard` by the owner), runner v2 seam (ranked pool, previous fold,
  guard exits 75/76/77 → stop/safety, latch pre-check before any reservation, TS primary must equal the Python primary),
  ER-16 analytic one-book causal removal. Tests: tsc 0 errors; A05A TS 44/44 (guard 20/20); integrated runner-v2 + TS
  fixture 7/7 (`tools/multi-security-d1-pool/a05a/tests/test_ts_integration.py`: control, byte-identical rerun, worker
  kill resume with the failed attempt charged, dispatch stop, interference hold + refused retry + clear, missing
  memory.peak fail-closed, official refused without authority incl. through npm); runner v2 16/16; policy 11/11; frozen
  regressions 39/39 at `aa128d4c`.
- **Next:** docs (MEASURE_B.md, ENGINEERING_RESOLUTIONS.md, matrix, roadmap, DECISIONS successor) →
  final verification → zero-budget handoff campaign to Gate A05A-ENG-READY → ZIP (new unique name) → push → remove
  worktree. Decision request still unanswered: allowance 0/0/no data.

## Top screen (A05A preparation) — COMPLETE at Gate A05A-PREP; nothing of ours running (history)

- **Updated:** 2026-12-18T19:12:19Z (clock). **Authority:** `assignment05a/brief/CONTINUATION_2026-12-18_PREPARATION_AUTHORIZATION.md`
  sha256 `36816b0f98aaa47840e519bc13a542b4e570c31f1442f63e71b049b798dd3d4d` (39,090 B, read in full through its end
  marker). Decisions in `assignment05a/preparation/DECISIONS.json`: SD05-G1 accepted (the frozen 60, conditional
  membership); G2 RF1 fix approved; G3a preparation authorized; **G3b deferred (no pilot; allowance 0 / 0)**; G4 strict
  three-cap chronology kept, continuous risk supplementary and mandatory; C1 main → study branch + standard 6.0.0 /
  policy 2.2.0 adoption; C2 controlled D1 watchdog upgrade. Never launch, schedule or reserve the pilot or A05A.
- **Work dir:** preparation outputs under `assignment05a/preparation/`; tools under `tools/multi-security-d1-pool/a05a/`
  (untracked until committed). The blocked-stage files at `assignment05a/` top level are history, not edited.
- **Done:**
  1. instruction saved verbatim; historical verification on pre-integration HEAD `bdd1b6f8` with the unchanged
     `evidence/verify_gate_sd05.sh`: 39 PASS (`preparation/evidence/historical/`); seals 1,673 protected / 0 differ /
     11 absent / 43 untracked (`seal-protect-check.pre-integration.json`, the baseline for the post-integration check).
  2. Host: thresholds v1 frozen before any measurement (`preparation/host/THRESHOLDS-v1.json` `7a09e849…`); baseline-1
     (17:37:35–17:43:40Z, 74 samples) **contaminated by this session's own survey-agent scans** (two MemAvailable dips
     to 27.5 / 34.8 GiB with swap-out; QEMU unchanged; `evidence/host/baseline-1.attribution.json`); clean baseline-2
     (17:46:02–17:51:32Z, 67 samples: paging 0, PSI 0, MemAvailable 46.5–47.0 GiB); **THRESHOLDS-v2 frozen**
     (`preparation/host/THRESHOLDS-v2.json` `bd04a374…`; tightening only: per trigger the stricter of the two
     baselines; paging 256 p/s, majfault 200/s, mem PSI 5/2, io PSI 10, cpu PSI 25, disk await 40.16 ms). GPU
     ownership **verified separate** (`evidence/host/gpu-ownership-1.json`).
  3. Surveys (agents; pointer maps only, to be re-derived): `evidence/survey/SD03_SD04_MECHANICS_SURVEY.md`,
     `evidence/survey/SD04_REPLAY_RECORDS_SURVEY.md`. **Substantive discrepancy found:** SD04 legacy replay records
     DO retain slice `path`/`end` (`security-discovery04/results/replay/C19|C21|C23/*.json.gz`), contrary to SD05's
     "not retained"; the survey reproduced 204/204 sealed continuous values; the A04D continuous rule ignores the
     boundary gap g (phantom DD for carried profitable lots, e.g. DE+XBI). Independent reconstruction pending (risk/).
  4. **C1 merge** (isolated sparse worktree, now removed): merge commit `1f0680368ffdf2375a34bd245b8a9eee122efb14`
     (tree `88f48b1a` = the reviewed trial merge; no conflict; nothing under src/ or config/ changes; `package.json`
     changed on both sides and equals the reviewed merge blob).
  5. **RF1** (SD05-G2): frozen reproducer `tools/campaign/acceptance/rf1_regression.py` `dae714e5…`: affected tool
     `73927f42…` **FAIL 6/15**, fixed **PASS 15/15**; `tests/test_rf1.py` `283ef6ce…` (6 FAIL affected / 10 OK fixed);
     campaign unit tests 200 OK, storage 40 OK; **full acceptance matrix 32/32 PASS, 215 checks, no unit left**
     (`evidence/rf1/acceptance/acceptance-matrix.json`, 17:56:23–18:00:59Z, repoHead 1f068036, tool `057762ca…`).
     Commit **`8c86fdfc69a162f7f3882faee6c3d34aab2b06e2`** (tool digest
     `057762ca76071f6a0aef54773a78e2afbd0a1541de89c01291d6909b41408c75`).
  6. **Study branch fast-forwarded** in the main checkout: `bdd1b6f8 → 1f068036 → 8c86fdfc` (not pushed yet).
     GPU policy test 11/11 pass (merge gate; `evidence/integration/policy-test.output.txt`).
     **Integration verifier** `tools/multi-security-d1-pool/a05a/verify_integration.py` (self-test PASS; fixtures
     extended after run-1/run-2 verifier defects: node path, merged-both-sides files, slices counted as units,
     seal record compared per file — kept as `…post-integration.run1-verifier-defects.json`/`run2-verifier-defect.json`):
     **post-integration PASS 13/13** on `1f068036` (tool `73927f42`), **post-fixes PASS 13/13** on `8c86fdfc` (tool
     `057762ca`); seals per-file identical to the baseline; `verify-acceptance.sh` VERIFIED (record `76ff80fd…`
     ACCEPTED). Approved differences: `preparation/verify/approved-differences.json`.
     Historical SD05 verifier run informationally on the new tree: 34 PASS / 5 FAIL, every difference attributed to
     C1/SD05-G2 (`evidence/historical/verify_gate_sd05.post-integration.attribution.json`; not the gate, §2.3).
     Worktree `a05a-c1` and scratch `a05a-prep-scratch` removed (`git worktree list`: main + Strategy Lab releases).
  7. **Risk reconstruction** (`tools/multi-security-d1-pool/a05a/risk_reconstruct.py`, self-test PASS 14 fixtures; run
     18:06:22Z, niced/bounded, reads only SD04 sealed replay records, verified against SD04 CHECKSUMS): 204/204 sealed
     continuous values to the cent; legacy paths retained 1,709/1,709, flat none; strict 8 compositions; continuous
     all-three passes (A04D rule) EWA, IBB+KBE; **discrepancy D-R1** (A04D rule ignores boundary gap; gap-aware
     changes 116 chains; DE+XBI 54,510.86 → 32,124.03) escalated to the owner; 22 C24 nominal exceedances listed
     (`evidence/risk/c24-nominal-exceedances.json`); six alternatives NOT identifiable in the repository (owner list
     needed). `preparation/risk/RISK_RECONSTRUCTION.md`; outputs `evidence/risk/continuous-risk-reconstruction.json`
     `7539f98d9de9c968…`.
  8. **Plan** (`tools/multi-security-d1-pool/a05a/plan.py`, self-test PASS; `preparation/plan/`): 720 search + 240
     confirmation jobs; requested subtotal 38,865,156, +1% = **39,253,808** (≤ 50 M; selection families 1,843,200
     proven outside E=50,000 and priced separately; gates, slice rows, §5.9, §2.6 reruns priced); GPU MODEL central
     15.35 h / conservative 39.0 h (≤ 40 h; NSGA-II fixed at 8×128×30 before any timing — disclose); pilot proposal
     **734,569 requested / 3,240 GPU-job s** (worst ordinary + worst paired). plan.json `b8950c3cd8959b9a…`.
  9. **PROTOCOL.md 1.0.0** `28fbf047e5686387…` and **STANDARD_ADOPTION.json** `25491142730652f4…`
     (6.0.0 continuation; SD03 D24 door pins copied from SD04, not re-hashed). Preflight in a data-less sparse
     worktree (no market data read; pins "not present here"): **A05A PASS**; 12 prior MSD1 studies PASS on their 5.0.0
     pins (`preparation/evidence/preflight/`; run 1 failed only because the sparse pattern omitted the GPU acceptance
     evidence — kept). Worktree removed.
  10. **Runner** (`runner.py`, `selection.py`; self-tests PASS), **AMENDMENTS** A1/O1/O2, inert **pilot spec**
      (`preparation/pilot/`; proposed allowance **767,529 requested / 3,410 GPU-job s**), `e2e_runner.py`,
      `c2_watchdog.py` (precheck dry run ok: idle boundary, prior snapshot ad6d5ffc intact, rollback reproduces the
      installed units byte for byte), `prep_stage.py`, storage estimate (plan OK on the root fs; /tmp tmpfs refused).
      Commits `400fc759` (protocol/adoption/risk/plan), `e08851ad` (runner/pilot/C2 tooling).
  11. **Host guard** (agent ac91bfbc, finished): committed `1924a0e9` (tool digest **6726b14b0120aa4c…**); unit tests
      240 OK (2 skipped), storage 40 OK (`evidence/tool/unit/`); agent s32 runs 15/16 (own final-unit check race) then
      16/16 (`evidence/tool/s32-agent/`); rf1_regression.py unchanged `dae714e5…`.
  12. **Full acceptance on `1924a0e9`** (tool 6726b14b…): **33/33 PASS, 231 checks**, no unit left; **RF1 15/15 PASS**
      (2026-12-18T18:41:38Z → 18:49:44Z; `evidence/tool/{acceptance,rf1}`, `exits.txt`). Approved-differences extended
      (2026-12-18T18:50Z: A05A PROTOCOL/AMENDMENTS/ADOPTION, campaign.py scoped fix, classify.py, hostguard_scenario.py; reasons in
      the file's `additions`). Drafts: preparation SUMMARY/REPORT/VERIFY/NEXT; roadmaps updated (uncommitted);
      `prep_manifest.py`, `prep_stage.py` (pins/verify/checksums/commit/push/package), storage estimate.
  13. **E2E trials (scratchpad, not evidence)** found and fixed: (a) harness storage merge kept the fixture opt-out
      (e2e_runner `init_storage`); (b) stage diskPeakGiB above the storage estimate's peak (fractional peaks; also in
      `prep_manifest.py`); (c) **runner defect**: the cutoff seal read `confirmList` from the plan job (KeyError) —
      `confirm_list_of` now derives it from the sealed search results for dispatch and seal alike; (d) **runner defect**:
      final verify built the ledger reader with empty caps (LedgerCorrupt) — now `Budget.for_campaign`; (e) post-gate
      unit check raced the supervisor's exit (waits ≤ 30 s). r1 passes 9/9 except (e) before its fix. Full trial 6: r1 PASS; r2/r3/r4 FAIL → (f) **runner defect**: no file in MT_CHECKPOINT_DIR, so every continuation failed closed ('checkpoint missing') — the runner now writes a one-time pointer `runner-checkpoint.ref.json` (results root + plan) there and checks it in run/verify; (g) E2E expectation fixes to the tool's documented stricter behaviour: corrupt-checkpoint uses owner stop (pause only withholds the next attempt), overrun = ledger budget incident → blocked, disk peak = start preflight refusal. Disclose (c), (d), (f).
  14. Trial 7: r1, r2, r4 PASS; r3 retry-exhaustion expectation wrong for identical failures (tool escalates early,
      `escalateIdenticalNoProgress` 2) → split into early-escalation and progressing-loss exhaustion; trial 8 r3 7/7 PASS.
      Committed **`b11e3870`** (runner fixes, E2E script, prep helpers, tool evidence, approved-differences).
  15. Recorded **E2E PASS** (4 groups, 26 checks; repo head b11e3870, tool 6726b14b, runner 206afc8c…), committed
      **`5ba87f67`** with the C2 hardening (install uses the unit's own PATH; ok only if the snapshot path is the only
      change).
  16. **C2 executed (production change):** precheck ok (idle boundary; ad6d5ffc intact; rollback reproduces units
      exactly) → compat ok (old/new identical idle actions, every campaign read) → rehearse ok (new / rollback-old /
      new-again, 2 natural passes each, no unit left) → precheck.2 ok → **install ok at ~19:04Z** (`install-watchdog` from
      `tools/campaign` @ 5ba87f67; only ExecStart's snapshot path changed ad6d5ffc513907ab → 6726b14b0120aa4c; prior
      snapshots kept: 2ea226df, ad6d5ffc, e566dae3, efc24c83) → verify ok (digest 6726b14b…, one active enabled timer).
      **Rollback if needed:** `python3 -I -B tools/multi-security-d1-pool/a05a/c2_watchdog.py rollback --old
      ad6d5ffc513907ab --evidence research/multi-security-d1-pool/assignment05a/preparation/evidence/c2`.
  17. **C2 complete:** observe ok — 3 natural passes after the 19:04:10Z install (19:04:53, 19:05:54, 19:06:55; 61 s
      gaps; all idle); one production timer. **Integration verifier final: 13/13 PASS** at 5ba87f67 with tool and
      watchdog 6726b14b (run 1 failed C12 only by counting its own transient scope; kept; both gzipped,
      uncompressed hashes in `uncompressed.sha256`). REPORT §2/§7/§9/§10 and SUMMARY filled; prep_stage temp dirs →
      `~/.cache/a05a-prep-tmp` (TMPDIR for children); PINS no longer covers the manifest (circular pin removed).
  18. Dry runs (outside any campaign, outputs removed): verify stage 23/23 PASS (the ledger check needs a campaign); checksums 2,835 files; package
      logic on a scratch bundle (5.9 MB, 2,885 entries, fresh-extraction verified, offline reproduction identical).
      `PINS.json` (44 files, tool digest 6726b14b…), manifest
      `preparation/campaign/msd1-a05a-prep.manifest.json` sha256 **b28a01cf…** (caps requestedEvaluations 0 /
      gpuJobSeconds 0; host guard THRESHOLDS-v2; storage roots preparation + bundle, keep-only; stages verify →
      checksums → commit → push → package → storage → **Gate A05A-PREP**; no pilot or full stage); preflight 0 errors,
      0 warnings.
  19. **Campaign `msd1-a05a-prep` COMPLETE at Gate A05A-PREP** (2026-12-18T19:09:06Z → 19:10:23Z; tool 6726b14b;
      stored manifest c6f30d34…): verify 24/24 PASS, checksums, commit **`9e098b6e`**, push (verified, remote =
      9e098b6e), package, storage (clean, 0 actions), gate (12 deliverables); every stage 1 attempt, 0 retries; ledger
      0 / 0 spent and reserved; host guard ok throughout (MemAvailable ≈ 46.8 GiB). No unit running (only the empty
      `mtca5p` slices).
  20. **Handoff:** `assignment05a/bundle/multi-security-d1-pool-a05a-preparation-handoff.zip`, **5,831,355 B, sha256
      `5ea4e9a4b5c39d8d5c9c3aba75f260c22a1c03d64fed8ce2746f5f7377abfd03`**, 2,885 files + IDENTITY (2,887 entries),
      fresh-extraction verified, offline reproduction identical; **attached in the conversation** (SendUserFile
      `93b58809-…`), SHA-256 re-confirmed after attachment; `handoff mark-delivered` at 19:10:56Z; record
      `bundle/DELIVERY-preparation.md` + `bundle/prep-campaign-record/` (57 files, INDEX.tsv). The blocked handoff
      `d11e2f7d…` and its DELIVERY.md unchanged.
- **Deliverables:** `assignment05a/preparation/` SUMMARY, REPORT, VERIFY, NEXT, PINS.json (44 pins), CHECKSUMS.sha256,
  verify/prep-verify.json, plan/, pilot/, risk/, host/, evidence/; `../PROTOCOL.md` 1.0.0, `../AMENDMENTS.md`,
  `../STANDARD_ADOPTION.json`.
- **Do not rerun:** the campaign (complete; `start`/`resume` refused past the gate), C2 (installed and observed), the
  acceptance/E2E/integration runs (sealed evidence). Never launch, schedule or reserve the pilot or A05A.
- **Next (owner):** decisions in `assignment05a/preparation/NEXT.md` §2 — P-E1 (official search core), G3b (pilot
  767,529 requested AND 3,410 GPU-job s), D-R1, ALT6. A full A05A needs another separate approval after the pilot
  review.
- **Delivery commit:** `a8029ee17e3c6c2d2d8d89e16107bd3058fd5888` (the ZIP, DELIVERY-preparation.md, the campaign
  record, this checkpoint), pushed; `git ls-remote origin refs/heads/research/multi-security-d1-pool` =
  `a8029ee1…` (verified 2026-12-18T19:12:19Z). This line is recorded by a follow-up checkpoint-only commit, also pushed and verified.
- **Other workload (never touched):** one QEMU process (cgroup `app.slice/app-com.anthropic.Claude-646008.scope`),
  observed by host PID/cgroup counters only.

## Top screen (A05A stage 0) — BLOCKED at Gate SD05; nothing running; nothing prepared (history)

- **Updated:** 2026-12-18T16:49:15Z (clock, UTC). **Stage:** A05A stage 0 (Gate SD05 check) **complete → blocked**.
  Brief `assignment05a/brief/BRIEF.md` sha256 `c5134c799364c5aef0c7a4e19a1bc2b5452806aa819babff2d4db3a6077dc227`
  ("owner review draft", 18 Dec 2026; read in full through its end marker; 32,132 B).
- **Why blocked:** brief §1.2 makes Gate SD05 first. The four items (SD05-G1 frozen 60, G2 RF1, G3 preparation and
  pilot scope, G4 continuous risk supplementary) are "proposed decisions awaiting confirmation". No later owner
  decision exists in any searched source (`assignment05a/DECISIONS.json`), and §1.1 forbids inferring one from the
  draft. **Highest authorized milestone: SD05 complete at Gate SD05.**
- **Done (read-only):** `assignment05a/evidence/verify_gate_sd05.sh` → `verify_gate_sd05.output.txt` 39 PASS / 0 FAIL
  (SD05 commits, ZIP `c0f25469…` fresh extraction, freeze `cba0f002…`/content `ea06a208…`, the 60, nine inputs, 988
  C24 records, checksums, tool `ad6d5ffc…` on the branch and deployed). Seal check 1,673 / 0 differ
  (`evidence/seal-protect-check.json`). F1–F3/R1–R7 patch recovered (`evidence/sd05-f1f3-r1r7.patch` `0165c94d…` =
  `aad74708` diff). RF1 unfixed (`supervisor.py:866`). **Conflict C1:** `main` `5e13b610` has standard 6.0.0 /
  policy 2.2.0 (tool `73927f42…`, not deployed); the branch has 5.0.0 / 2.1.1.
- **Not done (needs G3):** RF1 work, the A05A protocol, the runner, SD04 path reconstruction, host baseline, Multica
  observation, pilot design and costing. Multica VM never inspected or touched. Spend 0 requested / 0 GPU-job s; no
  campaign, no unit, no market data.
- **Handoff:** `assignment05a/bundle/multi-security-d1-pool-a05a-blocked-handoff.zip` `d11e2f7d…` **attached in the
  conversation** (§ A05A delivery below). **Task state: COMPLETE (blocked handoff delivered); A05A INCOMPLETE pending Gate SD05.**
- **Next authorized step: none.** Owner decisions SD05-G1 to G4 (`assignment05a/NEXT.md` §1). Never queue A05A; never
  relaunch `msd1-sd05` or the SD04 controller.

### A05A delivery

- Source commit `3ec731c37b27aae0701d0132436bd73f3ae5747d` pushed (ls-remote equal).
- ZIP `assignment05a/bundle/multi-security-d1-pool-a05a-blocked-handoff.zip`: 250,086 B, sha256
  `d11e2f7d989fa60496b77bb6dcf148922b6114c1b1182c19c54b318d29cddd3a`; `verify_zip` True (21 files, fresh extraction);
  **attached in the conversation** (SendUserFile, file id `e10da492-307b-4488-bc6b-ccb2f416a3d5`; SHA-256 recomputed
  after attachment equal, 2026-12-18T16:52:30Z). Detached record `assignment05a/bundle/DELIVERY.md`. No campaign, so
  no `handoff mark-delivered`.
- Delivery commit (ZIP, DELIVERY.md, this checkpoint): pushed and verified by ls-remote; its hash is reported in the
  conversation (a commit cannot quote its own hash).

## Top screen (SD05) — COMPLETE at Gate SD05; nothing running; A05A not begun

- **Updated:** 2026-12-17T01:27:27Z (clock, UTC). **Stage:** SD05 **COMPLETE**. The supervised campaign `msd1-sd05` reached **Gate SD05** at 2026-12-17T01:24:50Z (state `complete`; root `~/.local/state/margin-trading/campaigns/msd1-sd05/`; manifest `security-discovery05/campaign/msd1-sd05.manifest.json` `ecab92a0…`, stored `df950d98…`; tool `ad6d5ffc513907ab`). **Nothing is running; no `mtcsd-*` unit is active. Never relaunch or `start` `msd1-sd05`.** The handoff ZIP is **attached in the conversation** and marked delivered (§ S5). **Stop: owner review at Gate SD05; do not begin A05A.**
- **Brief:** `security-discovery05/brief/BRIEF.md` sha256 `cf3d7ed889bbea2a1b62ff2958a8cfe81335235a50b3535db2ab227a0077d874`
  (owner authorization 17 Dec 2026; read in full through the end marker). It resolves Gate OPS01B (OPS01B accepted
  conditionally), authorizes F1–F3 + tests + focused `main` integration + safe watchdog deployment + research-branch
  integration, then SD05 through a directly downloadable handoff, **auto-proceed** if the preliminary checks pass.
  Stop at **Gate SD05**; never begin A05A.
- **Observed state at start** (23:21Z 2026-12-16): no campaigns; watchdog timer enabled+active, installed snapshot
  `e566dae3817bd59c` (OPS01A `efc24c8304ad1f1d` and OPS01 `2ea226df9112d422` kept); free disk 218 GiB on `/`;
  `origin/main` = `b0129ece` (local `main` ref stale at `f6500133`, an ancestor; not touched); study branch
  `8ec0c924` = remote; OPS01B task branch `68667295` (= `9e04a653` + one later re-send record; preserved);
  separate storage maintenance worktree `~/.local/share/margin-trading-worktrees/storage-maint-02` (branch
  `engineering/storage-maintenance-02` at `b0129ece`, uncommitted `docs/storage-cleanup/2026-12-16/` and
  `tools/storage/storage_maintenance.py`; no process running) — **not ours, never touched**.
- **P1 baseline (done):** OPS01B ZIP exported read-only from blob `affdb70e` → 2,983,826 B, sha256 `f6e60432…` ✓;
  fresh extraction: CRC ok, 2,608/2,608 MANIFEST rows ok, SHA256SUMS ok, tool digest `e566dae3…` ✓.
  Appendix A extracted from the brief: `ops01b_observations.py` sha256 `149bf643…` ✓; run against the snapshot
  (`python3 -IB … <snapshot>/tools/campaign`) exit 0; output byte-identical to Appendix B (`8f3bf090…`).
  Evidence `security-discovery05/preliminary/baseline/`. Scratch (outside Git):
  `~/.local/share/margin-trading-worktrees/sd05-work/` (remove at the end).
- **P2 (done so far):** frozen regression tests `security-discovery05/preliminary/tests-frozen/` v1 `78be2350…`, v2
  `260a37e2…` (test-only fixes: queued-notification counting, tmpfs disk-reserve patch for two launch tests), v3
  `620b7e72…` (synthetic identity gains `toolDigest`/`git`; no assertion weakened). Baseline `e566dae3` with v3:
  7 ok, 32 F, 6 E (`trials/t4…` `dcaf2429…`); candidate 1 with v3: 31/31 OK (`trials/t3…` `fcbfd97d…`); full unit
  suite on candidate: 146/146 OK (`acceptance/unit-suite-candidate1.output.txt` `f692abdd…`).
  Patch worktree `~/.local/share/margin-trading-worktrees/sd05-f1f3` branch `engineering/campaign-operations-sd05-f1f3`
  (from `b0129ece`, uncommitted: systemd.py, supervisor.py, watchdog.py, campaign.py, attempt.py, new
  tests/test_sd05_f1f3.py).
- **Other workload observed** 2026-12-16T23:38:15Z: campaign `sm02-cleanup` RUNNING (storage maintenance 02, another session's,
  worktree `storage-maint-02`, prefix `mtcsm`). Never touched. Watchdog deployment waits until no campaign is active.
- **P3 (so far, 2026-12-16T23:48:09Z):** engineering branch `engineering/campaign-operations-sd05-f1f3` commits `0ab215ad` (F1–F3,
  policy 2.1.1, s29/s30, fault points `watchdog-check`/`list-units`, in-process admission refusal in `budget.py`) and
  `a71da3e6` (OPS01B version assertion → 2.1.1); tool digest at `0ab215ad` = `117500ccdfd2fa15…`. Not pushed yet.
  Evidence `security-discovery05/preliminary/`: acceptance run1 (candidate ≈ `0ab215ad`; README edited mid-run) 31/31
  PASS, 199 checks (183 + 16), no units left; unit suite 146/146 at `a71da3e6`; example campaign complete, 0 `mtcex`
  units; an informal Appendix A run on the candidate (guard-disabled copy): all F1–F3
  observations corrected — NOT evidence: that copy disabled the digest guard, which BRIEF §3.1 forbids as evidence; it was
  moved out of the evidence tree to the scratch dir `sd05-work/discarded/` and is disclosed only (the frozen repository
  tests are the evidence); compat probe (trial1): OPS01 39 raw manifests 35/4 (1.0.0 manifests, expected), OPS01A 80 →
  79 accepted + 1 oversized, OPS01B 99 → 97/2, ledgers 6 / 28 / 69 (incl. p1; 46 closed), 0 differences 2.1.0 vs 2.1.1;
  GPU compat digest `21bd4272…` unchanged; policy test 11/11 (needed linked `node_modules` + copied generated
  four-family sources in the worktree); pinned files identical to `origin/main`; static check: only the 2 known
  findings in frozen `test_ops01b.py`.
- **Independent review (2026-12-16T23:57:17Z):** read-only subagent review of `0ab215ad` returned 3 material + 4 smaller findings (R1 gate/launch/stage writes can overwrite a watchdog critical; R2 startup `reconcile()` returns before `reconcile_units()` when the current attempt read fails; R3 `read_usage` drops an unterminated final record and ignores later usage records without `amounts`; R4 `reconcile_pending` skips monitoring of an adopted worker; R5 an enumeration critical resolves once the supervisor exits, though listings still fail; R6 a failed read inside a relaunch counts as a relaunch attempt; R7 unreadable status/manifest gives only `recordError`; minor: disk-admit vs unreadable status, `refreshing`/`maintenance` states, prefix collision `x`/`x-y` pre-existing). Probes preserved in `security-discovery05/preliminary/review/`. Disposition: fix with new frozen regression tests (v4), then rerun every check.
- **Review fixes (2026-12-17T00:10:10Z):** regression tests `tests/test_sd05_review.py` frozen before the corrections: v4 `8fd9554b…` (21 of 23 tests fail on `a71da3e6`, `trials/t5…` `e32cdd51…`), v5 `05430451…` (test-only: the R4 fixture gains `startedAt`; v5 on an export of `a71da3e6`: 20 F + 1 E, `trials/t6…`), v6 `90d89d5d…` (two unused imports removed). Corrections committed `8bc06fc3` (R1–R7 + minor, policy §15.8 "Review", acceptance s30d, fault point `list-units` where=critical) and `11bfd5f3` (import cleanup); tool digest `ad6d5ffc513907ab2e117a35d4d05f7538c9bbd0d46e3932ce2b326724daf4aa`. Unit suite 169/169; compat probe final 0 differences (`checks/compat-probe.final-8bc06fc3.output.txt`); GPU compat digest `21bd4272…` unchanged; policy test 11/11; pinned files unchanged (`checks/pinned-files-final.txt`); static check only the 2 known frozen findings. Acceptance run2 WAITING: another session (storage-maint-02) is running `--only s10` acceptance reruns with the same `mtcacc` prefix and campaign id `s10-pause` — a concurrent full run would collide; never touched.
- **Preliminary PASS (2026-12-17T00:25:25Z):** acceptance run2 on `11bfd5f3` 31/31, 200 checks, no unit left (`acceptance/run2/`); unit suite 169/169; example campaign complete on the final tree; compat probe 0 differences; policy 11/11; engineering branch pushed (`11bfd5f3`); `main` integration `aad74708` (single-parent, tree = `11bfd5f3`, pushed, ls-remote equal); research-branch merge `f2dcc438` (checks identical before/after: seals 1,673/0/0, SD04 5,616, study 1,253, AM4 53/66 with the 13 known lines incl. `stop_check.py`, code digest `c7cb2a5c…`, compat `21bd4272…`; `preliminary/integration/`); watchdog deployed 00:21:39Z: snapshot `ad6d5ffc513907ab`, service diff = ExecStart path only, one enabled active timer, passes #1824–#1826 at 60–61 s, no campaign error (`preliminary/deployment/`). Rollback: `docs/engineering/campaign-operations-sd05-f1f3/ROLLBACK.md`.
- **SD05 S1 (protocol freeze):** `security-discovery05/PROTOCOL.md` 1.0.0 sha256 `da42126fb1f53591bf6a5a85797c169a6417327d93314df1dbe8a064d73c0a3c`, `RULES.json` 1.0.0 `c7c1163054f8745048156c99efb241678df8d658990730f8ea5e0fe060f63270`, frozen 2026-12-17T00:22:16Z at head `f2dcc438` (before any addition is computed; selection code not yet written); `STANDARD_ADOPTION.json` (5.0.0, diagnostic, non-official-cpu, budget 0/0, DP1 §2.1 re-40-25-25, AD1–AD3); preflight PASS (`freeze/preflight.output.txt`). Pinned SD04 inputs verified against SD04 CHECKSUMS (9 files).
- **SD05 S2 (code + dry runs, 2026-12-17T01:06:58Z):** `tools/multi-security-d1-pool/sd05/`: `sd05common.py`, `sd05_select.py`, `risk.py`, `verify_independent.py` (no sd05 imports), `determinism.py`, `tables.py` (T1–T12, T10 = activity/cost stress/stability added after dry run 3; no figure changed), `campaign_stage.py` (stages boundary · preflight · select · risk · verify · report · seal · storage · commit · push · package; exits 0/3/4/6/75/77), `make_manifest.py` (one stage definition for production and rehearsal), `rehearsal.py`, `tests/{fixture,test_sd05}.py` (39 tests OK, `-W error::ResourceWarning`). Dry runs in `~/.local/share/margin-trading-worktrees/sd05-work/dry3`, `dry4` (current code): freeze content `ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7`, registry `384dacf238279f5d7233f4ab9f311eabe6761e072688806991e8e71da04f41f0`, continuous risk `0fdc23ccfb32e39fb33960344062019e4526ff3a1ac87ee45478171b5eb3fcbd`, reconstruction `eb3a25c63012f2cc01ebfeec1c6f8987ec2547fd66098aeae7c67874cfd7b917`; verifier 59/59 over 988 raw files; determinism identical over 5 seeds; dry4 byte-identical to dry3 (freeze, registry, risk).
- **Rehearsal findings (synthetic fixtures):** RF1 — a stage-level `budget.reserve` of `gpuJobSeconds: 0` becomes `RuntimeMaxSec = max(1, 0) = 1` (supervisor launch guard), killing a CPU-only stage after 1 s (run 1: verify blocked `budget`; evidence scratch `rf1/`). Disposition: no stage reservation; caps {evaluations 0, gpuJobSeconds 0} stay (any evaluating job would have to reserve against 0 and be refused); usage {0, 0} still reported by every stage. Tool unchanged; proposed follow-up in NEXT. RF2 — the boundary precondition lacked the rehearsal flags, so its production guard refused `SD05_REHEARSAL_DELAY` (run 2: R2/R3 failed `data-boundary` — the guard worked; manifest builder fixed; evidence `rf2/`). Run 3: R1–R4 PASS, R5 FAIL only on a harness expectation (a disk refusal before any work correctly has no milestone; check fixed). Final run on the final code pending. Package stage now also encloses the 9 pinned SD04 inputs + SD04 CHECKSUMS and reruns the selection + risk from a fresh extraction (offline reproduction).
- **SD05 S3 (reports + final rehearsal, 2026-12-17T01:18:22Z):**
  - Reports in `security-discovery05/`: `SUMMARY.md`, `REPORT.md`, `VERIFY.md`, `NEXT.md`, quoting the dry-run hashes. All 60 `required_tokens` of `campaign_stage.py` are present (pre-checked against dry4: 23/25/5/7, none missing).
  - `AMENDMENTS.md` D1 records the implementation decisions with no rule change: dry runs, T10, seal sidecars, handoff contents, RF1, RF2. dry1/dry2 had the same 60 and the same registry; they differ only in descriptive fields.
  - Unit tests 39/39 OK after the seal-sidecar edit.
  - Run 4 (01:12:42Z → 01:15:40Z) passed R1–R5, then was superseded: the study `ROADMAP.md` was added to `COMMIT_PATHS`/`PACKAGE_PATHS` and R1 gained a ZIP-contents check (`AMENDMENTS.md` D1).
  - **Final rehearsal (run 5) PASS** 01:19:01Z → 01:21:58Z: R1 13/13, R2 10/10, R3 7/7, R4 6/6, R5 6/6; no unit left; the matrix's `codeSha256` equals the current files.
  - Evidence in `security-discovery05/rehearsal/` (`final/`, `run4/`, `run3/`, `rf1/`, `rf2/`, `HISTORY.md`; 4.4 MB, no ignored file). The run-3 base `~/.cache/mt-sd05-rehearsal/20261217T010339Z` was removed; the final run removed its own.
  - Roadmaps updated (`docs/research/ROADMAP.md` rows OPS01B/MSD1 plus a 2026-12-17 decision block; the study `ROADMAP.md` row 2026-12-17, OPS01B/SD05/A05A rows, open Gate SD05). They are left **unstaged** on purpose: the campaign's commit stage commits them with the results.
- **SD05 S4 (launch, 2026-12-17T01:23:07Z):** pre-launch commit `4040bdfc`; `init` (snapshot `ad6d5ffc513907ab`), `preflight` 0 errors / 0 warnings (watchdog last pass 19 s), `start` 01:22:53Z; preflight stage complete 01:22:58Z. The roadmaps are deliberately unstaged; the commit stage commits them with the results and this checkpoint.
- **SD05 S5 (gate and delivery, 2026-12-17T01:27:27Z):**
  - **Campaign.** Every stage succeeded on its first attempt, with no retry, failure or quarantine: preflight 01:22:58Z, select, risk, verify, report, seal, storage, commit, push, package 01:24:44Z, gate 01:24:50Z. The budget closed at 0 / 0 with no incident. Both local notifications (start, complete) were closed; no off-host sink.
  - **Results equal the dry run:** freeze `ea06a208…`, registry `384dacf2…`, risk `0fdc23cc…`; verifier 59/59; determinism identical.
  - **Source commit `abe4c5e04ba1bd50ba5220eb8fd35e59fb972257`,** written by the commit stage (35 files: results, `TABLES.md`, seals, `CHECKSUMS.sha256`, the manifest, this checkpoint, both roadmaps). The push stage pushed it (`ls-remote` equal, 01:24:24Z).
  - **ZIP** `security-discovery05/bundle/multi-security-d1-pool-sd05-handoff.zip`:
    - 8,639,644 B, sha256 `c0f25469f3bf3d50788097c6fa91b4120875becb497595a90d31c12b45c4b80d`, blob `c031ecfc293cacbf…`, 4,659 entries / 4,657 files.
    - Verified by the package stage, the gate and independently after the gate (a fresh extraction; every `MANIFEST.tsv` and `SHA256SUMS` row; safe paths; no `data/`).
    - The offline reproduction was repeated by hand: all four canonical files byte-identical.
  - **Conversation delivery.** Attached with SendUserFile (file id `b16771f0-f417-4bed-ab12-927a7c13df9a`); the SHA-256 recomputed after attachment matched; `handoff mark-delivered` at 01:25:44.580Z, state `attached`.
  - **Detached record** `security-discovery05/bundle/DELIVERY.md`, with `bundle/campaign-record/` (72 files, `INDEX.tsv`) and `bundle/collect_campaign_record.py`. It is committed in the delivery commit; its hash and the push verification are recorded below, after the push.
- **SD05 S6 (delivery commit and cleanup, 2026-12-17T01:28:38Z):**
  - **Delivery commit `be7aa9ecbb495a1e4a74833139ebbc3c0d11cf4b`** (ZIP, `DELIVERY.md`, `campaign-record/`, this checkpoint) pushed; `ls-remote` equal. After `git fetch`, the ZIP blob at `origin/research/multi-security-d1-pool` is `c031ecfc…`, 8,639,644 B, sha256 `c0f25469…`, which equals the delivered file. It is not on `origin/main`.
  - `DELIVERY.md` was also attached in the conversation (file id `0c681c3e-592e-40fe-ac94-eee8496d3d4c`).
  - **Cleanup:** the `sd05-f1f3` worktree was removed (its `node_modules` symlink unlinked first; branch `engineering/campaign-operations-sd05-f1f3` kept, = remote `11bfd5f3`). The scratch `~/.local/share/margin-trading-worktrees/sd05-work/` and both rehearsal bases are removed. Session scratch under `/tmp/claude-1000/…/scratchpad/` was left (the evidence copies are in the study).
  - This checkpoint-only commit follows. Its push is verified by `ls-remote` and reported in the conversation.
- **Follow-up gate: Gate SD05** (owner), `security-discovery05/NEXT.md` §1:
  1. accept the 60-composition freeze;
  2. the RF1 campaign-tool follow-up;
  3. whether to authorize an A05A brief (proposal §2: 37,336,145 requested; ceilings 50 M / 40 GPU-job h; a pilot and sizing gate first);
  4. the role of continuous risk in A05A.
  Nothing starts automatically. **Do not begin A05A** without its own brief.
- **Steps (all done):**
  1. Pre-launch commit: code `tools/multi-security-d1-pool/sd05/`, the reports, `AMENDMENTS.md`, `rehearsal/`, this checkpoint. Nothing may remain staged; the roadmaps stay unstaged.
  2. `python3 -I -B tools/multi-security-d1-pool/sd05/make_manifest.py --mode production --repo /home/chad/projects/margin-trading --out research/multi-security-d1-pool/security-discovery05/campaign/msd1-sd05.manifest.json`
  3. `campaign.py init <manifest>`, then `preflight msd1-sd05`, then `start msd1-sd05`. Record the launch here.
  4. Monitor with `status`/`events` to Gate SD05.
  5. Attach the ZIP (SendUserFile), confirm its SHA-256, then `handoff mark-delivered`.
  6. `bundle/DELIVERY.md` plus the detached campaign evidence; checkpoint COMPLETE; delivery commit and push.
  7. Remove the `sd05-work` scratch and the `sd05-f1f3` worktree. (Earlier plan: commit the preliminary evidence and the freeze → selection code `tools/multi-security-d1-pool/sd05/` (select, risk, independent verifier, tables, package) + synthetic-fixture tests → scratch dry run → reports → rehearsal campaign on synthetic fixtures (prefix distinct from production) → the real campaign `msd1-sd05` through Gate SD05 → attach the ZIP, `handoff mark-delivered`.)
- **Guards:** do not relaunch the SD04 controller or rerun any SD04 stage; no market data, no GPU, no evaluation; never
  touch the storage-maintenance worktree; never reset/switch the owner's checkout.


## Top screen (after OPS01B) — nothing running; SD05 not started

- **Updated:** 2026-12-16T18:26:26Z (clock, UTC), by OPS01B (an engineering assignment; no MSD1 research stage ran, no market data, no
  GPU evaluation).
- **Gate OPS01A resolved** by the OPS01B brief (`ROADMAP.md` owner-decision row 2026-12-16): OPS01A accepted
  conditionally; OPS01B closed B1–B8 and stops at **Gate OPS01B** (owner review). The SD05 and A05A plan is unchanged.
- **OPS01B:** `main` (`b0129ece`) merged into this branch (`22a6e687`), bringing campaign operations policy **2.1.0** and
  `tools/campaign/` with tool digest `e566dae3817bd59c…`. For SD05/A05A manifests and adapters (policy §15.7): a
  `continue` stage's checkpoint verifier receives `MT_CHECKPOINT_EXPECT_DONE` and must print its verified count
  `{"done": N}`; per job: reserve → work → durable record bound to that reservation → settle → progress; `helper
  disk-admit` exits 2 on invalid input (only 0 permits the next job); the gate closes the budget ledger and refuses open
  reservations, open incidents or a cap breach. Reports, evidence and the handoff ZIP are on branch
  `engineering/campaign-operations-ops01b`.
- **Checked after the merge** (`22a6e687`; evidence on the OPS01B task branch, `evidence/research-integration/`):
  - no file under `research/`, `src/`, `config/` or `package*.json` changed; merge tree = the dry run's;
  - `seal-protect.ts --check`: identical before and after the merge — restored 0, content differs 0,
    matches-an-earlier-seal-only 0, 1,673 protected, 11 absent (none tracked), 43 untracked-or-modified (git-ignored
    `.cache`);
  - `security-discovery04/CHECKSUMS.sha256` (run from its directory): 5,616/5,616 OK; the study's `CHECKSUMS.sha256`:
    1,253/1,253 OK; `CHECKSUMS.external.sha256` lists market-data files and was not read;
  - `security-discovery04/continuation-am4/CHECKSUMS.sha256` is the point-in-time record of the AM4 stop
    (2026-12-12): 53/66 OK, the same 13 lines (this `ROADMAP.md` and append-only ledgers) already failed at `d7cf580c`;
    unchanged by OPS01B;
  - SD04 code digest `c7cb2a5c…` = AM4 freeze = A3, `ok: true`; GPU compat digest `21bd4272…` unchanged.
- **Next authorized step: none.** SD05 needs its own brief after Gate OPS01B. Do not relaunch the SD04 controller or
  rerun any SD04 stage.

## Top screen (after OPS01A) — nothing running; SD05 not started

- **Updated:** 2026-12-16T09:48:02Z (clock, UTC), by OPS01A (an engineering assignment; no MSD1 research stage ran, no market data, no
  GPU evaluation).
- **Gate OPS01 resolved** by the OPS01A brief (`ROADMAP.md` owner-decision row 2026-12-16). OPS01 was accepted subject
  to the corrections F1–F6. No reboot test: actual host-reboot recovery is unverified. Off-host notifications are
  deferred. Every handoff ZIP is attached in the conversation (`docs/research/CAMPAIGN_OPERATIONS.md` §16). The SD05 and
  A05A plan is unchanged.
- **OPS01A:** `main` (`12cc9711`) merged into this branch (`d7dc04b2`), bringing campaign operations policy **2.0.0**
  and the hardened `tools/campaign/` (tool digest `efc24c8304ad1f1d…`). SD05 and A05A manifests must declare
  `checkpoint.verify`, `progress.milestoneSeconds` and `timeouts.maxSeconds` (policy §15, §17). Job adapters must
  integrate with the budget CLI's exit codes and `helper disk-admit`, each with its own integration test before its
  campaign starts. Gate **OPS01A** (owner review) is open; its reports and handoff ZIP are on branch
  `engineering/campaign-operations-hardening`.
- **Checked after the merge** (`d7dc04b2`):
  - no file under `research/`, `src/`, `config/` or `package.json` changed;
  - `seal-protect.ts --check`: restored 0, content differs 0, matches-an-earlier-seal-only 0, 1,673 protected; 43
    untracked-or-modified entries are git-ignored `.cache` files at mode 0444; 11 absent, none of them a tracked file;
  - `security-discovery04/CHECKSUMS.sha256`: 5,616/5,616 OK;
  - the study's `CHECKSUMS.sha256`: 1,253/1,253 OK. `CHECKSUMS.external.sha256` lists market-data files and was not
    read;
  - SD04 code digest `c7cb2a5c…` = AM4 freeze = A3, `ok: true`;
  - GPU compat digest `21bd4272…` unchanged.
- **Next authorized step: none.** SD05 needs its own brief after Gate OPS01A. Do not relaunch the SD04 controller or
  rerun any SD04 stage.

## Top screen (after Gate D3) — nothing running; SD05 not started

- **Updated:** 2026-12-15T17:31:36Z (clock, UTC), by OPS01 (an engineering assignment on `main`; no MSD1 research stage ran).
- **Gate D3 resolved** by the OPS01 brief (`ROADMAP.md` owner-decision row 2026-12-15): SD04 accepted (conditional,
  discovery-informed development screening only); OPS01 before SD05/A05; SD05 = a modified broad shortlist of 60
  compositions; A05A direction (720 search jobs, ≈ 37.3 M requested, ceilings 50 M / 40 GPU-job h) recorded, not run.
- **OPS01:** `main` (`eff9eb95`) merged into this branch: `tools/campaign/` and
  `docs/research/CAMPAIGN_OPERATIONS.md` are available here. Long-running MSD1 work (SD05, A05A) must run as a supervised
  campaign: a manifest covering every authorized stage up to its gate, recorded in this checkpoint before `start`
  (`python3 tools/campaign/campaign.py status` is the execution state). Gate OPS01 (owner review) is open.
- **Next authorized step: none.** SD05 needs its own brief. Do not relaunch the SD04 controller or rerun any SD04 stage;
  SD04's sealed records, checksums and handoff ZIP (`f15ad520…`) are unchanged. Checked after the merge (`fcc719e0`):
  no file under `research/`, `src/`, `config/` or `package.json` changed; `seal-protect.ts --check` restored 0, content
  differs 0 (1,673 protected; the 43 untracked entries are git-ignored `.cache` files with matching content, mode 0444);
  `security-discovery04/CHECKSUMS.sha256` 5,616/5,616 OK; SD04 code digest `c7cb2a5c…` = AM4 freeze = A3
  (`tools/multi-security-d1-pool/sd04/digest_check.ts`).

## Top screen (SD04 AM4 continuation — full O1 / Plan A campaign) — COMPLETE, stopped at Gate D3

- **Updated:** 2026-12-14T16:45:21Z (clock, UTC). **Stage: COMPLETE — SD04 delivered; STOP at Gate D3 (owner review). Nothing is running; nothing
  further is authorized (no SD05, A05, A06, validation or deployment).**
  - **Deliverables** (study root `security-discovery04/`, committed `e3ef09a4`, checksums `c6d9fc81`): SUMMARY, REPORT
    (+ TABLES `5d220970…`), RANKINGS `7c1e15fc…`, POOL_BANKS `7a112c57…`, VERIFY, NEXT, DATA_BOUNDARY_AUDIT, RUN_COMMANDS;
    `analysis/` (rankings `3694e9c1…`, exports `830ed188…`, slices `8fd77d30…`); study `CHECKSUMS.sha256` `a61ec0df…`
    (5,616 files); `ROADMAP.md` (S6-1 row, Gate D3 open). Earlier STOP reports preserved (`stop-original/`,
    `continuation-o1/`, `continuation-am4/`).
  - **Handoff ZIP** `security-discovery04/bundle/multi-security-d1-pool-sd04-am4-handoff.zip`: 26,492,072 bytes, sha256
    `f15ad520a792e70a256c56da29b0279f1a727c0a777f7a4fe811147516777fe6`, built from `61f0463c` (pushed, remote verified
    before the build); 4,297 files, 5,393 sealed pointers (0 mismatches); verified on four fresh extractions; record
    `bundle/DELIVERY_AM4_FINAL.md`. Earlier ZIPs unchanged (`118d7e13…`, `0baf14e5…`, `7bd4adb0…`).
  - **Delivery commit** (ZIP, delivery record, this checkpoint) follows; its push is verified with
    `git ls-remote origin research/multi-security-d1-pool` and reported in the final chat report. `main` `256b8d3f…` unchanged.
  - **Follow-up gate:** Gate D3 (`security-discovery04/NEXT.md` §7): accept SD04; SD05 shortlist A / B (recommended) / C;
    A05A authorization and budget (recommended A05A-M, 50,000 per job, ceilings 30 M / 20 h after a pilot). **Do not
    relaunch the controller or rerun any SD04 stage.**
  - **History of this stage** (kept below for recovery):
  - **Controller complete** 2026-12-14T16:17:42Z (relaunch invocation `33c959b5c4d24c2dba96054278b259e8`: every cutoff
    skipped as sealed, chains present; `02b3738a` "controller complete"). **No official GPU work remains.** Never relaunch
    it for SD04 work again (it would only record another "complete").
  - **Chains sealed** 16:16:44Z by the hand rerun (`18490881`; `results/chronology/chains.json.gz` `4da7e75b…`): strict 8,
    legacy-only 12, unsupported 184, incomplete 819, blocked 0. Disclosure: AMENDMENTS "AM4 as-run: chains heap" (`2281eba0`);
    evidence `security-discovery04/evidence/am4/chains/`.
  - **Final analysis** (`analysis.ts final`, diagnostic) committed `94f57060`: `analysis/rankings.json` `3694e9c1…` (1,023
    ranked; status qualified 8, nominal-only 44, unsupported 196, incomplete 775, not evaluated 0), `analysis/exports.json`
    `830ed188…` (93 export subjects, 0 omitted). Cutoff analyses C19/C21/C23/C24 all reproduce their sealed selections.
  - **C24 export replays sealed** (`df6515eb`; unit `sd04-exports` 16:18:41–16:20:13Z, Result=success):
    `results/exports/C24.json` `edc97768…`: **93/93 identical** (detail hash and 3,069/3,069 fields bit-identical, max $0;
    465 engine runs). CPU subjects against the cap: 2,009 of 5,000 (PROTOCOL-1.2.0 count; the tools' guard 2,011).
  - **Generated reports committed** (`942951c9`): `RANKINGS.md` `7c1e15fc…`, `POOL_BANKS.md` `7a112c57…`, `TABLES.md`
    `e93b6787…` (`report.ts rankings|banks|tables --out <study root>`; reviewed in scratch first; the renderer fix for the
    fold summaries' blocked list is `e033cae6`, tests 26/26).
  - **Findings to carry into the prose** (verified on the records): every census row is positive (bank members are
    profitable standalone); member ids never repeat across cutoffs (banks re-derived per cutoff → "identical members 0"
    by construction); for 6 of the 8 strict chains the C23 slice (2024) is EMPTY (no lots, 0 of 252 sessions held; e.g.
    DE: whole-run net = boundary equity $187,456.38) — their strict support rests on the 2020–2021 and 2022–2023 slices;
    zero-lot slice counts per fold are being computed (`slicelots.py`, scratch) for REPORT.
  - **Report tooling after the generated reports** (all report-only, outside the code digest): `90b0e479` TABLES §7 leader
    detail (32 C24 centres from the sealed round-B/C P2 records); `e2724cc2` TABLES §3 now lists the four R1b records (file
    pattern fix; counts unchanged); `3b1dbd12` `slice_report.py` → `analysis/slices.json` `8fd77d30…` (fold slice rows and the
    §9.3 slice diagnostics, seal-verified); `f646a40c` `final_checks.sh` extended (targeted SD04 tests, policy gate, full
    tsc, entrypoint audit). TABLES.md now `5d220970…` (regenerated by `report.ts tables`).
  - **Final checks done** (task bgckf5lc6; 16:31:21–16:32:04Z at `f646a40c`; logs `security-discovery04/evidence/am4/final/`, committed `7c70a591`):
    all pass — seals 5,414/5,414 (rerun after the `stop_check.py` division-by-zero guard), AMENDMENTS append-only, code
    digest = AM4 freeze `c7cb2a5c…` (`digest_check.ts`, added to the script), restore 46/46 and the full restore 4,005/4,005,
    door openings 5,482/5,482 ≤ 2024-12-31, tests 68/11/109, tsc/eslint clean, preflight PASS, acceptance VERIFIED,
    entrypoints clean, seal-protect 0 differences, no units, main unchanged `256b8d3f`, 226 GiB free.
  - **Reports committed** `e3ef09a4`: SUMMARY, REPORT, NEXT (SD05 shortlists A/B/C, A05/A06 budget alternatives —
    proposals only), VERIFY, DATA_BOUNDARY_AUDIT, RUN_COMMANDS (AM4 section appended), `ROADMAP.md` (S6-1 row; SD04 complete;
    Gate D3 open). Study `CHECKSUMS.sha256` `c6d9fc81`.
  - **Done (was next):** push (unsandboxed, `timeout 900`, retries; verify `git ls-remote`); then
    `tools/multi-security-d1-pool/sd04/bundle_sd04_final.sh <empty scratch dir> <HEAD>` (unsandboxed so its remote line
    resolves) → copy to `security-discovery04/bundle/multi-security-d1-pool-sd04-am4-handoff.zip` (never over an existing
    ZIP); write `bundle/DELIVERY_AM4_FINAL.md`; verify from a fresh extraction; final checkpoint COMPLETE; commit; push; Gate D3.
  - **Recovery 2026-12-14 (new session):** the controller (`sd04-campaign`) ran C23 and C24 through "reproject C24"
    (11:39:27Z, `55c9980d`), then `replay.ts chains` aborted 11:51:25Z ("Ineffective mark-compacts near heap limit"; log
    `security-discovery04/logs/campaign.log`); the controller committed "stop at chains (exit 134)" (`c5358b60`) and
    ended. No `results/chronology/` output was written. Cause measured: `chains` caches every parsed fold replay file
    (12.13 GB of JSON: C19 8.27, C21 3.17, C23 0.69 GB; parsed heap ≈ 1.04 × JSON, probe on the 8 largest files) — more
    than the controller's fixed 12,288 MB heap. Exit 134 is not a gate (3, 4, 6, 7, 8); rerunning the identical controller
    command would fail the same way.
  - **Chains rerun (done, see above):** the identical command and unchanged code with only `--max-old-space-size=24576`, inside
    `msd1.slice` (44G/48G, swap 0) via `launch.sh`, unit **`sd04-chains`** started 2026-12-14T16:01:22Z, invocation
    `a7d6a305822241c68de14c12f8e244bb`, main PID 290764, log `security-discovery04/logs/chains-rerun.log` (git-ignored):
    `tools/multi-security-d1-pool/launch.sh sd04-chains $PWD/research/multi-security-d1-pool/security-discovery04/logs/chains-rerun.log -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic <node> --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=24576 tools/multi-security-d1-pool/sd04/replay.ts chains`.
    Finished cleanly when the unit is inactive, the log ends with "chains: strict …" and `results/chronology/chains.json.gz`
    is sealed. **Next:** commit the chains record (only that path and `results/seals.jsonl`), append the as-run note to
    AMENDMENTS (operational, heap only), then relaunch the controller with its usual command — it skips "chains" (the
    file exists) and records "controller complete".
  - **Unit:** controller **`sd04-campaign`** (systemd --user, `msd1.slice`), relaunched 2026-12-13T06:30:37Z from
    `ef14325a` (the owner decision S6-1 commit), invocation `d006484b2b244d7ba9a3d3830c763642`, main PID 2121788 — **ended** after the exit-134 stop at "chains"
    (2026-12-14T11:51:26Z); inactive.
  - **Status and log:** status `security-discovery04/evidence/am4/campaign-status.jsonl` (committed by the controller after
    every step); log `security-discovery04/logs/campaign.log` (git-ignored; appended).
  - **Check first:** `systemctl --user is-active sd04-campaign`, then `tail -n 5 <status>`. **Never start a second
    controller while the unit is active.**
- **Owner decision S6-1 = D1** (2026-12-13; words in `security-discovery04/AMENDMENTS.md`, "AM4 owner decision S6-1"):
  - Resume unchanged and complete the full O1 / Plan A campaign through Gate D3 without routine approval requests.
  - Preserve every scientific requirement, every reconciliation checkpoint, all sealed evidence and the hard ceilings.
  - Correctness first; time is secondary.
  - Only the 2026-12-12 exit-3 stop is resolved. **Any later exit 3 is a new stop for the owner.**
- **Resume after an operational stop or a session loss** (exit other than 3, 4, 6, 7 or 8; the unit not active):
  1. Inspect the log tail and the status file.
  2. Rerun the same command (unsandboxed). The controller skips sealed steps and resumes an interrupted job with
     `--resume`:
     `tools/multi-security-d1-pool/launch.sh sd04-campaign $PWD/research/multi-security-d1-pool/security-discovery04/logs/campaign.log -- /bin/bash tools/multi-security-d1-pool/sd04/campaign.sh`

  Exits 3, 4, 6, 7 and 8 are genuine gates: deliver a verified partial handoff instead.
- **Earlier AM4 stop** (resolved by S6-1). The stop handoff is in `security-discovery04/continuation-am4/`, with its ZIP
  `bundle/multi-security-d1-pool-sd04-am4-stop-handoff.zip` (`7bd4adb0…`).
- **What happened.**
  - **Launch:** the controller started 2026-12-12T22:05:15Z from `775e080c`.
  - **First job:** step 1 `round --cutoff C19 --round A --limit 1 --resume --drop-datasets` sealed
    `results/C19/A/DE_GDX_IBB_XME_XLB.json.gz` (`280473d9…`; 3,750 census rows, 7,334 evaluations, 16.7 s).
  - **Stop:** the post-round reprojection (PROTOCOL-1.1.0 §5) gave **60.17 h > 53.0 h**, with requested 32,921,598 ≤ 36 M.
    `round` exited 3, and the controller stopped at "A1 C19" (`3c823ce2`).
  - **Cause:** a one-job drift sample whose overhead (wall − evaluation, 12.076 s vs model 6.890 s → 1.753) includes the
    job's cold symbol parse (door phase 4.955 s). The model charges that parse per round process, not per job. On the
    model's basis the drift is 1.034 → floor 1.25 → **50.49 h, which fits** (break-even overhead multiplier 1.380).
    Independently recomputed: `tools/multi-security-d1-pool/sd04/stop_check.py` → `evidence/am4/stop/stop-check.log.txt`.
  - **Disclosure:** AMENDMENTS "AM4 as-run".
- **R1a C19 sealed** (after the stop, by the controller's own command):
  - `results/recon/R1a-C19-DE_GDX_IBB_XME_XLB.json` (`b94852cb…`).
  - 48/48 rows; 1,095/1,095 fields bit-identical, including the GPU envelope; max dollar difference $0.
  - 96 CPU engine runs; 48 of the 5,000 subjects used.
- **Commits after the launch:**
  - `3c823ce2`: controller stop.
  - `370a696a`: stale RUNNING checkpoint, superseded by this screen.
  - `9d7ca316`: R1a, the C19 A1 attestation, and the controller fix that commits `sd04-*` GPU attestations
    (controller test 10/10).
  - `d35da0b8`: seal row.
  - The stop-handoff commit, recorded in DELIVERY.md.
- **Delivered and pushed:** the stop handoff `bc417614` and its ZIP plus delivery record `dc705853`. Branch
  `research/multi-security-d1-pool` was pushed and verified with `git ls-remote` at 2026-12-12T22:19:30Z (remote = local
  `dc705853…`). The commit of this line follows. ZIP: `bundle/multi-security-d1-pool-sd04-am4-stop-handoff.zip`,
  1,322,193 bytes, `7bd4adb069450e7c…`. `main` is unchanged (`256b8d3f…`).
- **D1 resume done** 2026-12-13T06:30:37Z (see the top).
- **Progress of the resumed run** (status file; each line clock UTC):
  - R1a C19 (already sealed) exit 0 at 06:30:38Z (`5974c649`); round A C19 started 06:30:38Z.
  - First in-round drift check (after 25/461 jobs, 26 campaign jobs): **50.435 h, 32,919,388 requested — fits**
    (drift evaluation 0.498, overhead 1.084; both floored at 1.25). Warm per-job wall 10.7–19 s.
  - Analysis tooling committed `7c0c0003`: `analysis_build.ts` (pure; 11/11 fixture tests), `analysis.ts`
    (`cutoff --cutoff C` after each sealed selection, fail closed unless it reproduces the sealed selection; `final`
    after the chains), `export_replay.ts` (`run`, after `analysis/exports.json` is committed). All three run with
    `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types
    --disable-warning=ExperimentalWarning --max-old-space-size=12288 tools/multi-security-d1-pool/sd04/<file> <cmd>`.
  - Report and verification tooling (all outside the code digest; tests in `tests/analysis_build.test.ts`, 17/17):
    - `analysis_build.ts rankingsDocOf` (`56a8bcb7`): fails closed unless every chain chains the sealed fold selections.
    - `report.ts rankings|banks --out <dir>` with `report_render.ts` (`f78b0aba`, `89ac870e`): RANKINGS.md,
      POOL_BANKS.md (bank rows identical to `listings.ts`; exact pool-book settings) and the per-cutoff TABLES section.
      Render into a scratch dir first; the root files only after the earlier STOP reports are preserved.
    - `restore_check.py`, `boundary_check.py`, `final_checks.sh <abs out dir>` (`ef263e87`): independent zstd restore
      (22/22 pre-campaign archives OK), door-log boundary (112/112 openings ≤ 2024-12-31), the final check runner
      (run only after the controller completes; `git fetch` needs the unsandboxed shell).
  - **Round A C19 complete** 2026-12-13T08:15:52Z, exit 0 (462/462 doors, 461 this process; `20b05ffd`): post-round
    reprojection **49.329 h, 32,872,477 requested — fits** (drift evaluation 0.506, overhead 0.965 → floors 1.25); 18
    in-round drift checks 49.35–50.43 h, none failing. Round close: zstd 08:15:54–08:20:51Z, `2930bf1d` "C19 round A
    closed"; independent restore check 24/24 OK (23 groups, 484 archives; `restore_check.py`).
  - **plan-B C19 sealed** 08:23:51Z (`0631fe7e`; `results/C19/plan-B.json`): 16,506 global-strata P1 centres, 585 already
    assessed, 15,921 remaining over 414 doors; superset identity 53/53 single-symbol census rows equal SD03's; cuts
    size 3/4/5 at $126,421.48 / $192,291.58 / $224,888.69 (top 5,000 + rescue 500 each).
  - **R1b C19 sealed** 08:25:13Z (`9ff73cdc`; `results/recon/R1b-C19.json`): after one B1 job (`d5663468`,
    `results/C19/B/DE_GDX_IBB_XME_XLB.json.gz` `fc03f298…`) the first record held **3 P2 centres** — PROTOCOL-1.2.0 R1b
    takes "up to the first 6" — all 3 identical (detail hash and 84/84 fields bit-identical, max $0; 18 engine runs).
    Round B C19 (the rest) started 08:25:13Z; reprojection after B1 49.203 h / 32,717,171, fits.
  - **Round B C19 complete** 2026-12-13T10:45:03Z, exit 0 (462/462 doors: B1 + 461 this process; controller commit
    `fa4075f4` "C19 round B"): post-round reprojection **46.34 h, 32,387,076 requested — fits** (drift evaluation 0.439,
    overhead 0.962 → floors 1.25; 947 campaign jobs, 3.525 GPU-job h so far); in-round drift checks all fit. Round close
    (zstd) started 10:45:04Z.
  - **C19 complete** (controller commits, clock UTC): round B closed 10:51:38Z (`cc18371c`); plan-C 10:51:52Z (`cef36d7e`);
    round C 10:51:53–11:07:16Z, exit 0 (`8c5e60b7`), closed 11:07:56Z (`5ce7ed86`; 64 jobs, job-records `7dcd9e80…`);
    datasets D19; **selection sealed 11:08:08Z** (`b05c21ac`; `results/C19/selection.json`): **854 selected, 169
    abstained** (all "no tested centre passed Q1–Q6"), 1,447 qualified of 2,213 tested P2 centres (22,187 P1 centres;
    1,388,649 census rows); reproject 11:08:10Z (`40fdb7d7`): **44.865 h, 32,344,918 requested — fits**.
  - **C19 analysis** (diagnostic, `analysis.ts cutoff --cutoff C19`, run in a `systemd-run --user --scope` with
    MemoryMax=16G beside the campaign): **reproduces the sealed selection**; `analysis/C19.json` `990cc612…`,
    `analysis/C19-tested.json.gz` `b5a8d5b3…`, committed `3b3e6550` (with a tables heading/robust-order note fix,
    tests 26/26, tools typecheck clean). Real-data trial render of TABLES: scratch only.
  - **C21 start:** A1 C21 11:08:10–11:08:42Z (`066a3b08`); **R1a C21 sealed** 11:09:05Z (`3b630d2b`;
    `results/recon/R1a-C21-DE_GDX_IBB_XME_XLB.json`: 48 rows, 1,093/1,093 fields bit-identical, max $0, 96 engine runs);
    **R2 sealed** 11:09:15Z (`0dc0068a`; replay `results/replay/C19/DE_GDX_IBB_XME_XLB.json.gz` `2e2475d8…` and
    `results/recon/R2-C21-DE_GDX_IBB_XME_XLB.json`): the record held **2 C19 slice rows** — PROTOCOL-1.2.0 R2 replays
    "every slice row of that record" — both ok (id equal, envelope within $0.01, §4.1 semantics OK; 6 engine runs in the
    replay ledger). Round A C21 started 11:09:15Z.
  - **Round A C21 complete** 2026-12-13T13:50:36Z, exit 0 (462/462 doors; `46c3b3a5`): post-round reprojection
    **44.085 h, 32,302,284 requested — fits** (drift evaluation 0.510, overhead 0.969 → floors 1.25; 1,450 campaign
    jobs); in-round drift checks all fit. Round close (zstd) started 13:50:37Z.
  - **C21 rounds A close → B** (clock UTC): round A closed 13:55:31Z (`8f2ed1c1`; 462 job records `21d02c1f…`);
    **C19 fold replay** (`replay-all C19`, 13:55:31–14:11:45Z, `b81cf3d8`; `results/replay/C19.json`): 462 doors, **854
    subjects reconciled, 0 blocked, 0 semantics failures**, 2,562 CPU engine runs; plan-B C21 14:14:10Z (`d76bc13c`);
    R1b C21 pending (exit 5) → B1 C21 (`ddc56079`) → **R1b C21 sealed** 14:15:28Z (`93c89800`; 4 P2 centres, 120/120
    fields bit-identical, max $0, 24 engine runs); **round B C21 complete** 17:42:58Z, exit 0 (`10374ec6`): reprojection
    **42.077 h, 31,957,211 requested — fits** (1,912 campaign jobs); close (zstd) started 17:42:59Z.
  - **C21 complete** (clock UTC): round B closed 17:49:49Z (`1bb86e50`; 462 job records `594fe241…`); plan-C 17:49:59Z
    (`feb9cb9d`); round C 17:50:00–18:15:51Z, exit 0 (`c3bc6851`), closed 18:16:36Z (`f1f75f3b`; 85 jobs `f851cca6…`);
    datasets D21; **selection sealed 18:16:45Z** (`237e44f6`): **370 selected, 653 abstained** (all "no tested centre
    passed Q1–Q6"), 466 qualified of 2,577 tested (21,231 P1 centres; 936,209 census rows, 573,165 risk-passing);
    reproject 18:16:47Z (`137a76de`): **39.702 h, 31,891,044 requested — fits**. **C21 analysis** reproduces the sealed
    selection (`analysis/C21.json` `2c355771…`, `analysis/C21-tested.json.gz` `973b94de…`; committed). A1 C23 started
    18:16:47Z.
  - **C23 round A** (clock UTC): A1 C23 18:16:47–18:17:21Z (`6996f7af`); **R1a C23 sealed** 18:17:48Z (`0dba4ba2`; 48 rows,
    1,093/1,093 fields bit-identical, max $0, 96 engine runs); **round A C23 complete** 21:34:47Z, exit 0 (`2bd68227`):
    reprojection **38.614 h, 31,844,864 requested — fits** (2,459 campaign jobs); free space 222 GiB (df); close (zstd)
    started 21:34:48Z.
  - **C23 complete** (controller): round A closed 21:39:35Z (`c6c35f0e`); C21 fold replay 21:39:35–21:44:12Z (`67a8f091`;
    **370/370 reconciled, 0 blocked, 0 semantics failures**, 1,110 engine runs); plan-B (`19ffed63`); R1b pending → B1
    (`0ca09db8`) → **R1b C23 sealed** 21:48:20Z (`7bd2ae23`; 4 centres, 128/128 bit-identical, max $0); round B ended
    2026-12-14T02:05:35Z (closed `86688e86`); plan-C (`febf8d0a`); round C (closed `d8d61662`); **selection sealed 02:44:34Z**
    (`9c4939be`): **485 selected, 538 abstained, 784 qualified**; reproject (`d2ed604b`), fits.
  - **C24 complete** (controller): **R1a C24 sealed** 02:45:44Z (`0a21c7b5`; 48 rows, 1,093/1,093, max $0); round A ended
    06:15:27Z (closed `4c722cbb`); C23 fold replay 06:19:45–06:22:07Z (`09e15b11`; **485/485 reconciled, 0 blocked, 0
    semantics failures**, 1,455 engine runs); plan-B (`bd6d0271`); R1b pending → B1 (`9627ae25`) → **R1b C24 sealed**
    06:26:13Z (`91febf66`; 4 centres, 132/132 bit-identical, max $0); round B ended 11:04:37Z (closed `831ee26f`); plan-C
    (`b346fbc6`); round C 11:11:35–11:38:36Z (closed `42b2bdd2`); **selection sealed 11:39:25Z** (`261ce7a9`): **606
    selected, 417 abstained, 895 qualified**; reproject 11:39:27Z (`55c9980d`): **23.223 h, 30,892,582 requested —
    fits** (3,983 campaign jobs; drift evaluation 0.536, overhead 0.953).
  - **Final bundle script** `13a545fd`: `tools/multi-security-d1-pool/sd04/bundle_sd04_final.sh <empty dir> <commit>` →
    `multi-security-d1-pool-sd04-am4-handoff.zip` (refuses an existing bundle/<name>.zip; per-door round records, round
    job-record tarballs and per-door replay files by SEALED POINTER (§14), checked against seals.jsonl; ZIP < 95 MB
    guard). Dry run in a scratch shared sparse clone at `13a545fd`: 3.1 MB, 704 files, 465 pointers (463 sealed, 0
    mismatches), checksums verified on two fresh extractions (not a deliverable).
  - Cap accounting in TABLES: PROTOCOL-1.2.0 counts R2 once; `export_replay.ts`'s guard counts it again (stricter) —
    both shown.
  - **Original stop reports preserved** `ec4d1d4e`: `security-discovery04/stop-original/` (8 reports + the stop's
    CHECKSUMS, byte-identical to `cde42143`; README with the verify command). The study-root reports may now be replaced
    at the final delivery.
  - **Tables tooling** `c2e829a4` (pushed, remote verified): `tables_build.ts` (pure; `tests/tables_build.test.ts` 9/9) and
    `report.ts tables --out <dir>` → TABLES.md: per-cutoff tables, chains and fold stability, reconciliation (both CPU
    ledgers, sealed R1a/R1b/R2/export records, fold summaries, cap accounting as `export_replay.ts`), spend (job ledger)
    with controller-step wall time, reprojections, storage, comparators (N parsed from VERIFICATION.md's A1 row and the
    2024-12-31 endpoint row, 32 lots; SD03 C24 robust leaders; SD04 C24 best robust and best nominal selections).
    Trial render on the real logs: scratch only. `final_checks.sh` now runs the tables tests too.
  - Comparator source for the report: `docs/integrations/2026-12-03-n-emergency/VERIFICATION.md` line 91
    (sha256 `0b95ec0f3b335f6e…`): N/original = N/emergency $388,031.02 net, interest $61,479.45, costs $3,424.87,
    marked DD $19,459.83, banked DD $10,335.73, principal loss $8,092.81 (A1 development, continuous).
- **Exit codes:**
  - 3: reprojection beyond 53 h / 36 M (owner).
  - 4: reconciliation mismatch.
  - 6: checkpoint without subjects.
  - 7: disk below 100 GiB.
  - 8: commit did not verify.
  - Other: operational (inspect the log, then rerun).
- **Status file:** `security-discovery04/evidence/am4/campaign-status.jsonl`. Log: `security-discovery04/logs/campaign.log`
  (git-ignored).
- **Remaining work:**
  - Post-campaign: the C24 export replays (running), then the reports, the final checks and the ZIP (see the top).
  - Reconciliation: R1a at three cutoffs, R1b at four, R2 at C21.
  - Replays: fold replays, chains, the C24 export replays.
  - Tooling: built (`7c0c0003`); validate `analysis.ts cutoff` on the real C19 records once C19 is selected.
  - Delivery: reports, the final ZIP `bundle/multi-security-d1-pool-sd04-am4-handoff.zip` (name reserved for the completed
    SD04), Gate D3.
- **Tooling (outside the code digest; `tools/multi-security-d1-pool/sd04/`):**
  - Controller: `campaign.sh`.
  - Reconciliation: `recon.ts` + `recon_core.ts` (R1a/R1b/R2).
  - Helpers: `pending.ts`, `dataset_close.py`.
  - Analysis: `analysis_core.ts`.
  - Replays: `replay.ts` (cap + 230).
  - Stop handoff: `stop_check.py`, `bundle_sd04_am4.sh`.
  - Tool tests: 81/81 (`evidence/am4/stop/`).
  - Real-data recon fixture: `evidence/am4/recon-fixture.json` `d260d643e8432e81…`.
- **Pre-campaign gates (`evidence/am4/gates/`):**
  - Tests: SD04 68/68, tools 80/80, policy 11/11.
  - Static checks: tsc 0, eslint 0, preflight PASS.
  - Acceptance and entrypoints: acceptance VERIFIED (gb14), entrypoints `[]`.
  - Seal-protect exit 0; free 234 GiB.
- **Stop checks:** `evidence/am4/stop/`, summarized in `continuation-am4/VERIFY.md`.
- **Brief:** owner upload `a3188798-D1_Multi_Security_Study_Prompt_SD04_AM4_Continuation.md`, 13,799 bytes, 50 lines, sha256
  `c531d6a8923f5dcf1901a7afcafeb14928151c1c381a98f2aed71738ca23969b`, read in full to §5 "Stop at Gate D3"; copy
  `security-discovery04/brief/CONTINUATION_AM4.md`. Owner words: "I’m not concerned about the time. Please proceed with
  creating and providing a downloadable prompt for Claude." AM4 = A1 modified: planning bound **53.0 GPU-job h** (hard 55 h,
  36 M / 40 M unchanged); full campaign C19 → C21 → C23 → C24 without routine approval; stop at Gate D3.
- **Authority (sealed/committed):**

  | item | commit | sha256 |
  |---|---|---|
  | AM4 + PROTOCOL-1.2.0.md + code A3 + tests | `5e0daf21` | PROTOCOL-1.2.0 `83d88f33038b952c…` |
  | code amendment A3 (`600c3579` → `c7cb2a5c…`) | `4012937f` | `results/amendments/A3.json` `ab1846e3…` |
  | AM4 freeze | `f58b5bc2` | `results/protocol-freeze-AM4.json` `397f71082d879e0a…` |
  | AM4 sizing **GO** | `2b739199` | `results/plan/sizing-AM4.json` `87048b793337f951…` |

  sizing-AM4: expected 40.439 h, evaluation × 1.25 45.695 h, **binding 50.508 h ≤ 53.0** (margin 2.49 h; 4.49 h to 55 h),
  requested 32,945,057 ≤ 36 M; inputs/measurements/model/counts/spend identical to sizing-AM3 (ledger `3135f88c…`
  unchanged). Independent check `evidence/am4/sizing-independent.json`: 90/90 OK (`sizing_check.py --record AM4`).
- **Gates passed at A3 (pre-freeze):** SD04 tests am3+am4 36/36, sd04+reporting 32/32, policy 11/11, tsc 0, eslint 0,
  preflight PASS (5.0.0 continuation), acceptance VERIFIED (gb14 `3bdfc8bd…`).
- **Campaign order (PROTOCOL-1.2.0 §7):** per cutoff: A `--limit 1` → R1a (C21: + R2) → A rest → zstd → (C21+: replay-all of
  the previous fold) → plan-b → B `--limit 1` until R1b subjects → R1b → B rest → zstd → plan-c → C → zstd → select →
  reproject (exit 3 stop); commit after each step. Then chains, C24 export replays, analysis, reports, Gate D3.
- **Spend:** 24 sessions, 151,854 requested, 0.1691 GPU-job h (ledger `657a517f…`). Free disk 233.9 GiB.
- **Do-not-rerun:** every sealed SD04 record (pilot, AM3 timing, size, size-am3, size-am4, freezes incl. AM4, A1/A2/A3);
  never edit PROTOCOL.md 1.0.0, PROTOCOL-1.1.0.md or PROTOCOL-1.2.0.md; AMENDMENTS.md append-only below its living head
  paragraph. Do not edit `src/multi-security-d1-pool-sd04/*` or the study docs while the campaign runs (the dirty-code
  guard fails the next job); commit any AMENDMENTS append immediately.

## Top screen (SD04 O1 continuation, AM3 — full exhaustive progressive screening) — INCOMPLETE: STOPPED at the AM3 sizing gate for owner review (binding 50.51 h > 49.5 h)

- **Updated:** 2026-12-12T20:03:20Z (clock, UTC). **Status: INCOMPLETE by the amended (AM3) sizing rule — SD04 stopped before its
  campaign (continuation brief §5/§7). Nothing is running; nothing may resume without the owner's decision S5-1**
  (`security-discovery04/continuation-o1/NEXT.md`; recommended **A1**: planning bound 51.0 h, hard limits, scope and model
  unchanged).
- **Decision record:** `security-discovery04/results/plan/sizing-AM3.json` sha256 `a44d74f4ec20bf05…` (sealed): expected
  40.439 h, evaluation × 1.25 45.695 h, **binding 50.508 h > 49.5 h** (over by 1.008 h); requested 32,945,057 ≤ 36,000,000;
  within the hard 55 h / 40 M. Independent recomputation 69/69 (`evidence/am3/sizing-independent.json`).
- **Stages:**

  | stage | state | record |
  |---|---|---|
  | AM3 + PROTOCOL 1.1.0 | complete | `24b7de00` |
  | code amendment A2 | complete | `5527e874`, `600c3579…` |
  | AM3 freeze | complete | `e5261c6a`, `72b10227…` |
  | timing confirmation (unit `sd04-am3-timing`, 19:40:27Z → 19:48:20Z) | complete | 4 sealed timing records, 16 jobs, 131,532 requested, 0.1258 h |
  | `size-am3` | **STOP** | sealed |
  | §4.1 verification | complete | 32/32 fixtures; real-data pilot fixture 4/4 identity, semantics OK (`evidence/am3/replay-fixture.json`) |
  | archives | compressed and restore-tested | 16 archives |
  | partial reports | complete | `security-discovery04/continuation-o1/` (SUMMARY, NEXT, REPORT, TABLES, VERIFY, DATA_BOUNDARY_AUDIT, RUN_COMMANDS) |
  | final verification | complete, all green | 20:00:46Z → 20:01:22Z; `evidence/am3/final/`, details below |
  | campaign C19–C24, chains, rankings | **not started** (blocked) | — |

  Final verification detail: SD04 tests 57/57, fixtures 32/32, policy 11/11, tsc 0, eslint 0, preflight PASS, acceptance
  VERIFIED, seals 16/16, seal-protect 0 differences.
- **Spend (SD04 cumulative):** 23 sessions (all paired), 144,491 requested, 0.1645 GPU-job h. CPU diagnostic: 6 engine runs.
- **Storage:** free 234 GiB. Timing archives `.zst` (restore: `zstd -d -o <archive> <archive>.zst`). 2.0 GB of rebuildable
  superset datasets in `cache/datasets/` (git-ignored).
- **Tools (outside the code digest):**
  - `tools/multi-security-d1-pool/sd04/replay.ts` and `replay_core.ts` (CPU replay/chains; core and pilot fixture tested;
    the fold commands are untested because no round-A records exist);
  - `sizing_check.py`, `am3_tables.py`, `timing_chain.sh`, `bundle_sd04_o1.sh`.

  Not built: the campaign controller and the analysis/export/ranking tools.
- **Delivery:** continuation ZIP `security-discovery04/bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip`,
  988,536 bytes, sha256 `0baf14e508dccf4119a897933f24c72030dca6010dae3aee3445d9e208fea57a`, built from `aed76110`, 158 files
  (manifest verified on three fresh extractions; `continuation-o1/DELIVERY.md`). The original ZIP `118d7e13…` (766,833
  bytes) is preserved unchanged. Push: see the line below (verified with `git ls-remote`).
- **Pushed:** `8fa5274b` (ZIP + delivery record; deliverables `aed76110`) to `origin/research/multi-security-d1-pool`,
  verified 2026-12-12T20:04:38Z with `git ls-remote` (remote = local `8fa5274ba3c39ce5…`); this checkpoint line is a later commit on the same
  branch. `main` was not touched (no merge, no force-push).
- **Brief:** owner upload `4efe8d6b-D1_Multi_Security_Study_Prompt_SD04_O1_Continuation.md`, 29,717 bytes, sha256
  `b6f7ab012ffeb3fe58a68af1643afd0ab3e80336d17731766a53e07ec2e4736c`, read in full through §7; copy
  `security-discovery04/brief/CONTINUATION_O1_AM3.md`.
- **Authority:**
  - PROTOCOL.md 1.0.0 `69983a64…` (never edited) and the original freeze `c9430f05…`;
  - PROTOCOL-1.1.0.md `ba078f75…` and the AM3 freeze `72b10227…`;
  - A1 `db9669ba…`, A2 `d1e2a617…` (code `600c3579…`);
  - AMENDMENTS head AM3 (plus the AM3 as-run disclosures);
  - the original sizing STOP `425f0a18…` and the AM3 sizing STOP `a44d74f4…`.
- **Do-not-rerun:**
  - every sealed SD04 pilot step and the AM3 timing pilot (sealed);
  - `size` and `size-am3` (both sealed STOP);
  - the original and AM3 freezes;
  - the errata audit.

  Never edit PROTOCOL.md 1.0.0 or PROTOCOL-1.1.0.md. `round` refuses to run on the STOP record.
- **Next authorized step:** none. After the owner's S5-1 decision: AM4 + PROTOCOL-1.2.0 delta, code amendment A3, a new
  freeze link and sizing record from the same sealed timing data, the remaining campaign tools with their tests, then the
  campaign (`continuation-o1/NEXT.md`).

## Top screen (SD04 — exhaustive progressive shared-capital screening) — INCOMPLETE: STOPPED at the sizing decision for owner review (delivery complete)

- **Updated:** 2026-12-12T16:34:52Z (clock, UTC). **Status: INCOMPLETE by the frozen sizing rule — SD04 stopped before its campaign
  (brief §6/G4); the verified partial handoff is delivered; the study waits for the owner's decision S4-1 to S4-5
  (`security-discovery04/NEXT.md` §4; recommendation O6). Nothing is running; nothing may be resumed without that
  decision.** Preparation `edf49df5`; freeze `e2f13d76` (`results/protocol-freeze.json` `c9430f05…`; PROTOCOL
  `69983a64…`); AM1 / A1 (`7b1a5544`, `cb2f47c3`; A1 `db9669ba…`; code digest `c75e7e0d…`); pilot + sizing STOP
  `629dd932`; deliverables `1a2308c5`; data-boundary note `3d1d7650` (pushed; `git ls-remote` equal); AMENDMENTS head AM2.
- **Handoff ZIP:** `security-discovery04/bundle/multi-security-d1-pool-sd04-handoff.zip`, 766,833 bytes, sha256
  `118d7e13fbbc79cf6c99a973259f4624f04abbc1a825ce06885491e48640f6ea`, from `3d1d7650`, 90-file manifest verified on
  three fresh extractions. Free disk 236G. No running job, unit or watcher.
- **Do-not-rerun:** the freeze, every pilot step (sealed), `size` (sealed STOP), the errata audit. Never launch
  `round` under PROTOCOL 1.0.0's sizing (STOP). A resumption needs the owner's approval of a scope amendment (AM3),
  an amended sizing rule, a new freeze record (beside the original) and the chain/replay/analysis tools first.
- **Pilot COMPLETE** (units `sd04-pilot` 16:05:29Z → failed at pilot-D19-stop, incident I1; `sd04-pilot2` 16:09:50Z →
  16:10:18Z, PILOT-CHAIN COMPLETE). Sealed: pilot-negative (9/9 checks), pilot-D19, pilot-D24 (superset identity 5/5
  each), pilot-D19-rerun and pilot-D24-rerun (identical), pilot-D19-stop (job `sd04-pilot-D19-stop-r2`: stopped after
  192 fresh, duplicate launch refused JOB_EXISTS, resume 89 fresh + 192 hits, identical). Pilot spend: 7 job sessions
  (6 job names, the failed first stop test I1 included), ledger `results/ledger.jsonl`.
- **Sizing:** `results/plan/sizing.json` sha256 `425f0a180c918546…`: **STOP** — Plan A 32.81 M / 114.8 h, B 31.19 M / 113.3 h,
  C 31.17 M / 113.2 h (plan bound 36 M AND 21.6 h). Per-job overhead (gate + door) 11.5–25 s × 5,544 jobs ≈ 28.7 h alone.
- **Diagnostics (no evaluation, purpose diagnostic):** `tools/multi-security-d1-pool/sd04/options.ts` →
  `security-discovery04/analysis/options.json` (quantified options O1–O9, E2, E2-C); `door_timing.ts` → `analysis/door-timing.json`
  (5-symbol door parse 4.7 s D19 / 10.6 s D24 in a fresh process; ~0 s memoized). Both opened D19/D24 only (doors.jsonl).
- **Nothing is running** (`systemctl --user list-units 'sd04*'` empty after 16:10:18Z).
- **Committed:** `629dd932` (pilot, sizing STOP, options, door timing, archives compressed: 6 pilot archives zstd,
  restore-tested, `storage/JOB_ACTIONS.jsonl`). Live code digest `c75e7e0d…` (199 files) = A1 `to`; `verify` 9/9 seals.
  Spend: 7 job sessions (6 names), 12,959 requested, 0.0387 GPU-job h, 0 CPU replays. Disk free 236 GiB.
- **Deliverables (committed `1a2308c5`):** SUMMARY, REPORT, RANKINGS (no ranking; enumeration), POOL_BANKS, NEXT,
  VERIFY, DATA_BOUNDARY_AUDIT, RUN_COMMANDS (as run), AMENDMENTS AM2, analysis, evidence/final (tests 32/32, tsc 0,
  eslint 0, preflight PASS, acceptance VERIFIED, entrypoints [], seal-protect 0 differences, SD03 458/458 + SD04 9/9
  seals 0444), CHECKSUMS.sha256; ROADMAP owner-decision row (Gate D2 resolved; SD04 stopped).
- **E1/E2 errata audit COMPLETE (read-only):** helper `src/multi-security-d1-pool-sd04/reporting.ts` (msd1-occupancy@1.0.0,
  msd1-exits@1.0.0; tests 12/12); audit `tools/multi-security-d1-pool/sd04/errata_audit.ts` → `security-discovery04/errata/`
  (A04C 896/896 rows reconciled, cap exits 896/896 agree; SD03 241/241 reconciled, AM2 occupancy exact, nps rounding ≤ $1.72;
  E2 regex matches 0 reasons); `security-discovery04/REPORTING_ERRATA.md` written. Reporting-only: no selection impact
  (no stop). 0 CPU replays used.
- **Preparation (`edf49df5`):** code `src/multi-security-d1-pool-sd04/` (context, banks, enumerate, candidate, records,
  doors, reporting, jobs, evidence, strata, plan, stages, pilot, main); tests 32/32 (`tests/*.test.ts`); tsc 0 errors and
  eslint clean in SD04; PROTOCOL.md 1.0.0 sha256 `69983a643924d72f…`; STANDARD_ADOPTION.json `9ff856d179dc2e65…` (standard 5.0.0, preflight PASS);
  AMENDMENTS (head: none); RUN_COMMANDS; evidence/freeze (entrypoints `[]`, verify-acceptance VERIFIED, seal-protect 0
  content differences). Worst case 32,475,807 requested (Plan A), 5,544 jobs. P2 list includes the 250-centre
  centre-profit promotion guard (standard §2.4).
- **Brief:** owner upload `709fd971-D1_Multi_Security_Study_Prompt_SD04.md` (outside the repository; a copy goes to
  `security-discovery04/brief/BRIEF.md` at the first SD04 commit): **114 lines, 30,846 bytes, sha256
  `9ada27a6df63c7e212861b06c324a343dd6a6edeb6dd01348edb45dc7396ef12`**, read in full to its final stop rule
  ("complete SD04 only, deliver the verified handoff and stop at owner review…").
- **Authorized:** SD04 only + reporting errata E1/E2 audit (brief §3). Not SD05, A05, A06, validation, deployment.
- **Prerequisites verified (2026-12-12, before compaction):** study branch `61cd034f` = origin; origin/main `256b8d3f`
  already an ancestor (no merge needed); SD03 seals 458/458; seal-protect 0 differences; SD03 CHECKSUMS 1,083 OK;
  SD03 continuation ZIP sha256 `31321add…` matches; Phase 14 acceptance `76ff80fd` VERIFIED; standard 5.0.0 read in full
  2026-12-12T15:09:57Z.
- **Census recomputed from sealed banks:** C19 1,388,649; C21 936,209; C23 1,148,099; C24 1,148,099; total 4,621,056
  (equal to the brief). C24 by size 51 / 1,181 / 16,391 / 151,491 / 978,985.
- **Guards:** never rerun or edit SD03 (or earlier) records; no row after 2024-12-31; no validation; no SD05/A05/A06;
  never merge into main; never force-push.

## Top screen (SD03 continuation — owner approved P1; AM1) — COMPLETE (stopped at Gate D2)

- **Updated:** 2026-12-11T23:04:14Z (clock, UTC). **Status: COMPLETE.** All official stages ran: C19, C21, C23, chains and C24.
  Reporting is verified. **Nothing is running.** The study stops at **Gate D2** (owner).
  - Continuation brief `security-discovery03/brief/CONTINUATION_P1_AM1.md` (sha256 `9ec7387d…`, 114 lines, read in full).
  - The owner's words "I’ll go with your recommendations" mean P1 only.
- **Authority:**
  - PROTOCOL.md 1.0.0 `e40d0fb8…`, unchanged; freeze `22674214…`;
  - AMENDMENTS head **AM2** (reporting errata E1/E2 and as-run disclosures D-a–D-d), with AM1 and incident I1;
  - code amendment A1 `eae79878…` (code `a3a3baa4…`, the current digest);
  - sizing in force `results/plan/sizing-AM1.json` `bc4aacb3…`; original `sizing.json` `e0544074…` (STOP) unchanged;
  - standard 5.0.0 retained.
- **Results:**
  - **Sealed:** selections C19 `7360400d…`, C21 `4406861d…`, C23 `9929a76d…`, C24 `48d52bae…`; slices C19 `8ed56301…`,
    C21 `867eaf9d…`, C23 `c7bd3cea…`; chains `58521edc…`.
  - **Integrity:** `verify` 458/458 seals.
  - **Totals:** 81 jobs, **13.6142 GPU-job hours, 87,390,346 requested** (ceilings 40 h / 220 M).
  - **Analysis:** `analyze.ts exports` 84 replays with 0 mismatches; `report_data.ts` 0 problems.
  - **Gate D2:** 1,148,099 configurations (b = 4–5).
- **Final checks (2026-12-11/12; `security-discovery03/evidence/final/`):**
  - tests (am1 + sd03): 23/23;
  - tsc: 0 errors;
  - eslint: 0 errors in `src` and in the new tools (2 pre-existing `any` errors in `analyze.ts` disclosed);
  - preflight: PASS;
  - verify-acceptance: VERIFIED;
  - entrypoints: `[]`;
  - seal-protect: 0 content differences;
  - data boundary: no read after 2024-12-31.
- **Deliverables** (`security-discovery03/`):
  - SUMMARY, REPORT, RANKINGS, VERIFY, NEXT (Gate D2), DATA_BOUNDARY_AUDIT, AMENDMENTS (AM1, AM2), RUN_COMMANDS (as run);
  - `analysis/`: rankings, c24-metrics, exports (84 trade + 84 yearly CSVs, phenotypes.json), report-data, tables.md,
    errata E1/E2;
  - `evidence/budget/REPROJECTIONS.md`;
  - the study ROADMAP (owner decision row 2026-12-10; Gate D2 next).
- **Delivery (verified 2026-12-11T23:05:21Z):**
  - Deliverables commit `8fa12eda6b1c5213097397637bdad1ed7bc74b1e` on `research/multi-security-d1-pool`, pushed
    fast-forward `65f75031..8fa12eda`; `git ls-remote` equal.
  - Handoff ZIP `security-discovery03/bundle/multi-security-d1-pool-sd03-continuation-p1-handoff.zip`: 51,279,370 bytes,
    sha256 `31321addba95ffcaeec228a2e5af774eeef7f9ead516c7ef7826aa4095b05653`. It is built from `8fa12eda` by
    `tools/multi-security-d1-pool/sd03/bundle.sh` (now taking a versioned name and status).
    - 1,193 files in its CHECKSUMS.sha256, verified on two fresh extractions by the script, then on a third extraction
      of the placed copy.
    - `EXCLUSIONS.txt` (130 lines): door prefixes with pins, the 81 compressed job archives (`.zst`, bytes and sha256),
      `cache/`, credentials, and recovery steps.
    - Committed in a follow-up delivery commit, as earlier handoff ZIPs were. It is above GitHub's 50 MB advisory size.
  - The earlier stop ZIP `multi-security-d1-pool-sd03-handoff.zip` (`1a19800d…`, 284,193 bytes) is preserved unchanged.
- **Next (needs the owner):** Gate D2 decisions G1–G6 (`security-discovery03/NEXT.md` §6). **SD04 is not authorized**;
  the 24–48 h figure is not authorization.
- **Guards:**
  - never rerun any SD03 stage (all sealed);
  - no row after 2024-12-31; no validation;
  - no P2/P3, SD04, SD05, A05 or A06;
  - never merge into main; never force-push;
  - never edit sealed records;
  - `analyze.ts` stays as run (errata are corrected in reporting).
- **Disclosures:**
  - AM2 D-a: `chains` + C24 ran in one unit;
  - AM2 D-b: a 19 h idle gap after C23, when the watcher was lost with its session (recovered 2026-12-11T15:16Z);
  - E1: slice-replay occupancy is the flat share (also possible in A04C/A04D; G6);
  - E2: `analyze.ts` capExits is always 0;
  - `secondary35Qualified` can exceed `qualified`, by design (the nl0-control verdict is not a subset of DP1).

## Top screen (SD03 — comparable standalone D1 optimization, non-technology universe)

- **Updated:** 2026-12-09T14:55:43Z (clock, UTC). **Status: STOPPED at the frozen sizing gate with a proposal** (brief §4; `AMENDMENTS.md`
  I1). The task is complete as a stop: deliverables written, committed and pushed (delivery below). **Nothing is running.**
  Brief `security-discovery03/brief/BRIEF.md` sha256 `60291f6b…` (76 lines, read in full). Branch `research/multi-security-d1-pool`.
- **Authority:** `PROTOCOL.md` 1.0.0 sha256 `e40d0fb87e8c74f6653953a5afc5e127feebfbcd1c4a7a9e6be185d8641654e9`;
  `STANDARD_ADOPTION.json` `b11e7ff8…` (standard 5.0.0 read 2026-12-09T14:29:40Z, adopted 14:35:11Z; continuation); freeze
  `results/protocol-freeze.json` `226742144bda4f55785b549ab089926d48b946d17cfa95172ea036bdf3677820` (code digest 260d2156…);
  AMENDMENTS: none; incident I1 (the stop). Preflight PASS; acceptance Phase 14 `76ff80fd…` VERIFIED; entrypoints [];
  seal-protect 0 differences; tests 13/13.
- **Stages:** R0 readiness/data ✔ (EWA import `f3a339f0…`; door pins 88/88 `b3d62ac4…`; liquidity 11/11 CLEAR PASS `3e6e39a8…`);
  R1 code ✔ (`3aa68d9d`); R2 freeze ✔ (`0eed4471`); R3 pilot ✔ (DE/ITB × D19/D24 R901, `321525d7`) + sizing ✔ (`720f3885`,
  `results/plan/sizing.json` `e0544074…`: L=8 56.4 h … L=3 34.4 h / 104.8 M; none ≤ 165 M AND 30 h → **STOP**); R4–R7 not
  started (no fold job, no selection, no slice, no chain). Accounting: 4 jobs, 0.2136 GPU-job hours, 648,031 requested
  (643,742 fresh, 4,289 hits); 0 failed; archives zstd-compressed with full restore checks (`storage/JOB_ACTIONS.jsonl`).
- **Deliverables:** SUMMARY, REPORT, NEXT (proposal P1 recommended: 6 broad replicates, L=3, 29.8–32.1 h; P2 L=3 34.4–36.7 h;
  P3 50 h ceiling L=4; P4 stop), RANKINGS (universe, SD02 ranks, eligibility; D1 ranks pending), VERIFY, DATA_BOUNDARY_AUDIT,
  RUN_COMMANDS (+ as run), AMENDMENTS (I1); study ROADMAP updated (owner decision row 2026-12-09 SD03; Gate D1 resolved; SD03
  stopped); tools `tools/multi-security-d1-pool/sd03/` (data, replay, analyze [prepared, never run], write_adoption, jobzstd,
  bundle).
- **Delivery (2026-12-09T14:56:14Z):** stop-deliverables commit `dcc5e16e80f9e61e4307e2371df8b50921f3c6b2`, pushed (`git ls-remote`
  equal). **Handoff ZIP** `/home/chad/projects/margin-trading/research/multi-security-d1-pool/security-discovery03/bundle/multi-security-d1-pool-sd03-handoff.zip`,
  284,193 bytes, sha256 `1a19800d2a8419ffb254239b724098ffb696d65717179aeeae911ab75f10e308`, built 2026-12-09T14:56:05Z from
  `dcc5e16e` by `tools/multi-security-d1-pool/sd03/bundle.sh` (119 files; IDENTITY/EXCLUSIONS/CHECKSUMS; `unzip -t` clean;
  checksums verified on two fresh extractions). Free disk 251 GiB (never below the 120 GiB warning). No unit running.
- **Next (needs the owner):** choose P1/P2/P3/P4 (`security-discovery03/NEXT.md` §2–§3). On approval: AM1 (allocation
  constants, quoting the owner), sealed code amendment, a new sizing record, then `chains/sd03.sh fold C19` (RUN_COMMANDS.md).
- **Guards:** do not rerun the freeze, pilot or sizing (sealed); no read of prices after 2024-12-31; never write canonical
  files; never modify SD02 or earlier sealed records; no SD04/A05; never merge into main; one book per configuration.

## Top screen (SD02 — expanded security discovery and recurring-recovery detection)

- **Updated:** 2026-12-09T13:00:18Z (clock, UTC). **Status: COMPLETE** — SD02A–C (three frozen detectors R-H/HYS/APR with the
  initial-crossing rule; 108 analyzed names over 2016-01-04 → 2026-12-08; complete rankings; Gate D1 proposal; handoff).
  Brief `security-discovery02/brief/BRIEF.md` (sha256 `cae5bb3a96d3423dbac6b1150be3b9656109f4f412976fc73feb717038be2e6c`,
  149 lines, read in full). **Nothing is running.** Free disk 254 GiB (start 255; never below the warning).
- **Delivery:** deliverables commit `8ab3f8c99d5b6c9f7eabea8073718b31b0d6dbdc` + bundle-script fix `ae8c0e15179e152a3e3ac544f5d6a30807ffc234`
  (both pushed; `git ls-remote` equal). **Handoff ZIP**
  `/home/chad/projects/margin-trading/research/multi-security-d1-pool/security-discovery02/bundle/multi-security-d1-pool-sd02-handoff.zip`,
  37,247,646 bytes, sha256 `dc5ff5d16e9d6f742109f07078d2b5e156d5434b45fadf129bdf5099fa6bc86e`, built 2026-12-09T12:59:46Z from
  `ae8c0e15` (IDENTITY remote = `ae8c0e15`) by `tools/multi-security-d1-pool/sd02/bundle.sh`: 401 files (51.5 MB unpacked),
  IDENTITY/EXCLUSIONS/CHECKSUMS; `unzip -t` clean; checksums verified on two fresh extractions (the six L20/L120 grids are
  omitted from the ZIP for size, listed in EXCLUSIONS, committed in Git). The bundle commit (ZIP + this checkpoint) follows.
- **Freezes:** freeze 1 `security-discovery02/results/protocol-freeze.json` `890a2e28bb06a09d81012799a0dbb6be934367845a15575d76c1719a2e49d6e3`
  (commit `1dd13b15`, before any SD02 acquisition/scoring); freeze 2 `results/data-freeze.json`
  `cf728f051d3508515d2310de16cf718ab4df32e62d771038cb45e06892c8b2dd` (commit `bd51680c`, before numerical scoring). PROTOCOL 1.0.0;
  adoption 5.0.0 diagnostic (DP1 charts, DP2 full-history discovery, DP3 risk policy, DP4 no dataPins); AMENDMENTS AM1
  (SD01 evidence file rewritten by a start check, restored), AM2 (post-freeze presentation tools), AM3 (exploratory
  QUAL/MTUM split).
- **Deliverables (security-discovery02/):** SUMMARY, REPORT, RANKINGS, CANDIDATES, NEXT (Gate D1), VERIFY,
  DATA_BOUNDARY_AUDIT, RUN_COMMANDS, PROTOCOL, AMENDMENTS, STANDARD_ADOPTION, MANIFEST.json, CHECKSUMS.sha256, inputs/
  (UNIVERSE, calendar, DATA_MANIFEST, DATA_MANIFEST_MINUTECHECK, staging pins), results/, charts/ (41 SVG + INDEX),
  report-src/, evidence/. Tools `tools/multi-security-d1-pool/sd02/`. Study `ROADMAP.md` updated (SD02 decisions).
- **Headline:** MAIN 102 / SHORT 4 / NONCOMPARABLE 2. Consolidated top: DE, CIBR (liquidity FAIL), EWT, SMH, GDX, NVDA, SOXX,
  IBB, AMD, EWA. Proposed Tier A-core DE EWT SMH GDX NVDA SOXX IBB AMD EWA XLB QQQ XME; A-ext VGT EWU VIG; B IGV XLK SLV XLV
  GOOGL; reserve 10; review IYT IHI SCHG VPU (+ divergent CIBR EZA KIE PICK XLF EWW IYT IHI MSFT). References: DE #1, GDX #5,
  VGT #17, IYT #34 REVIEW, ITB #60, DIS #90. R-H most productive per occupied day; APR most total proxy net and successful
  recurring entries; HYS decay-driven rearms weak. 2025–2026 now discovery-informed.
- **Final evidence:** final checks 24/24; bridge gate PASS; prefix identity 67/67; causality 81/81 (601,248 outcomes);
  determinism 89/89; tests 31/31; tsc 0; eslint 0; preflight PASS; acceptance VERIFIED; seal-protect 0 differences.
  0 official GPU evaluations; 0 strategy backtests; CPU ≈ 8.3 min.
- **Next command:** none (complete). Re-verify: `sha256sum -c research/multi-security-d1-pool/security-discovery02/CHECKSUMS.sha256`;
  `python3 -I -B tools/multi-security-d1-pool/sd02/final_checks.py $PWD`. **Stop here:** Gate D1 (owner) → SD03 needs a
  brief; decisions in `security-discovery02/NEXT.md` §2.
- **Guards:** never re-freeze SD02 (freeze.py refuses); never modify SD01 or earlier sealed records; never write canonical
  `data/<SYM>/data.csv`; the 2025–2026 window is discovery-informed (no pristine-holdout claim); no SD03/A05 without a brief;
  never merge into `main`. Git-ignored SD02 data: `security-discovery02/cache/` (discovery vintage v20261209, daily tables,
  scratch) — hashes in `inputs/DATA_MANIFEST*.json` and `MANIFEST.json`.

## Top screen (SD01 — security discovery 01: systematic local raw-price recovery discovery)

- **Updated:** 2026-12-08T22:01:19Z (clock, UTC). **Status: COMPLETE** — SD01 (systematic local security discovery: inventory,
  frozen raw-price pullback/recovery analysis of 67 securities, liquidity gate, complete numbered ranking, charts, handoff).
  Brief `security-discovery01/brief/BRIEF.md` (sha256 `0b56bd6c5f4802264264803858a99f62690cdf92c9048db55ba840bf10dfb8ed`,
  99 lines, read in full). **Nothing is running.** Free disk 254.55 GiB (start 254.64; never below the warning).
- **Delivery:** deliverables commit `65bf596bfb7c3961acac0fb4aeea8c09a62c7549`, pushed fast-forward `7046aebf..65bf596b`
  (`git ls-remote` equal). **Handoff ZIP** `/home/chad/projects/margin-trading/research/multi-security-d1-pool/security-discovery01/bundle/multi-security-d1-pool-sd01-handoff.zip`,
  13,084,712 bytes, sha256 `873051cf5371c004ad887a997d71eccdba86bf0629f2eb7afa94b1adcd98a206`, built 2026-12-08T22:00:55Z from
  `65bf596b` by `tools/multi-security-d1-pool/sd01/bundle.sh` (IDENTITY remote = `65bf596b`): 229 files (35.9 MB unpacked)
  incl. RANKINGS.md and 26 charts, IDENTITY.txt, EXCLUSIONS.txt (door files and derived daily tables with bytes/sha256 and
  recovery), CHECKSUMS.sha256; `unzip -t` clean; both checksum lists verified on two fresh extractions. The bundle commit
  (ZIP + this checkpoint) follows `65bf596b`. The determinism scratch `cache/determinism/` was removed after verification
  (regenerable); `cache/daily/` kept (git-ignored, 67 derived tables, hashes in MANIFEST.json and EXCLUSIONS.txt).
- **Next command:** none (complete). Re-verify: `python3 -I -B tools/multi-security-d1-pool/sd01/final_checks.py $PWD`;
  `sha256sum -c research/multi-security-d1-pool/security-discovery01/CHECKSUMS.sha256`. **Stop here:** SD02, Gate D1,
  SD03 and later need the owner's briefs; decisions in `security-discovery01/NEXT.md` §2.
- **Freeze:** `security-discovery01/results/protocol-freeze.json` sha256 `2388ddeb43592884150a727f20821ae6b9398fa1523f5286d871ac8547533af2`
  (0444, `results/seals.jsonl`), code digest `3acb79d0…`; PROTOCOL.md 1.0.0, adoption (standard 5.0.0, scope diagnostic,
  preflight PASS), inputs/DOORS.json (67 doors), inventory (67 ANALYZE / 2 EXCLUDED / 14 BLOCKED / 10 DUPLICATE). Tests 7/7 TS +
  25/25 Python; tsc 0; storage plan PASS (attempt 1 REFUSE on /tmp preserved). Amendments after the freeze: AM1–AM3 (append-only).
- **Scope:** SD01 only: metadata inventory, training-only (2016-01-04 → 2024-12-31) raw-price recovery analysis, liquidity
  screen, ranking, report, charts (brief-authorized departure from standard §7.7), handoff. **Zero official GPU evaluations;
  no D1/pool backtests; no downloads; no SD02.** COPX metadata-only exclusion. Cooldown OFF/excluded. A04E cancelled.
- **Environment (at the start):** branch `research/multi-security-d1-pool`, HEAD `7046aebf` (= origin; `origin/main` `1081c4d4` already an
  ancestor: no merge needed); acceptance record `76ff80fd…` VERIFIED (no rebuild/device; evidence/start/verify-acceptance.txt);
  seal-protect exit 0 (1,673 protected, 0 content differences). Disk 254.64 GiB free at start (reserve 100, warn 120).
- **Data doors (physically bounded D24 files only; never `data/<SYM>/data.csv` beyond a verified prefix; never
  `dataset-report.json`):** 61 ETFs `data/vintages/study9-train-2024/<SYM>/data.csv` (pins = growth-etf-screening DOORS.json
  D24 = study9 projection); DE/DIS/ITB `cache/doors/<SYM>-D24.csv` (A01 DOOR_PINS); MSFT/QQQ/TSLA their studies'
  `cache/doors/<SYM>-D24.csv` (branch DOOR_PINS). Blocked (no bounded view): GDXJ, OIH, XLRE; Stooq-only names. COPX excluded.
- **Stages:** S0 preflight/inventory complete; S1 freeze complete (`7fb78ee0`, bytecode cleanup `c9975a13`); S2 pilot
  (AGG, DBC, DE: extraction 6.2 s, analysis 0.45 s) complete; S3 extraction 67 doors complete (149 s; door log 70 + 3 rerun
  openings, last New York date 2024-12-31, latest row 2025-01-01T00:59Z = 2024-12-31 19:59 ET; COPX 0); S4 analysis complete
  (10.9 s; results/ 30 MB; candidates proposed 20, reserve 4, review 1); checks: results/checks/causality.json (5 symbols,
  9,645 outcomes, 0 mismatches), determinism.json (33 identical), extraction-determinism.txt. S5 reports/charts complete; S6
  delivery complete (`65bf596b` pushed; ZIP verified; bundle commit follows).
- **Deliverables (security-discovery01/):** SUMMARY, REPORT, RANKINGS (complete numbered list of 67), PROTOCOL (frozen),
  AMENDMENTS (AM1 first-session events disclosure + exploratory sensitivity; AM2 post-freeze presentation tools; AM3 process
  disclosures), VERIFY, NEXT (owner decisions D1–D9, SD02 scope), RUN_COMMANDS, DATA_BOUNDARY_AUDIT, MANIFEST.json,
  CHECKSUMS.sha256, STANDARD_ADOPTION, inputs/DOORS.json, results/ (inventory, data, grid, events, streams, liquidity,
  complementarity, scores, annual, analysis, pools, checks), charts/ (26 SVG + INDEX.md), evidence/ (start, runlogs, final).
  Tools `tools/multi-security-d1-pool/sd01/` (build_inputs, extract.ts, sd01, run, report, charts, manifest, final_checks,
  freeze, write_adoption, bundle.sh; tests). Study `ROADMAP.md` updated with the SD01 brief's decisions.
- **Headline:** proposed for SD02/SD03 review (20): IBB, IGV, DE, MSFT, QQQ, XLY, GDX, SMH, XME, XLB, XHB, IJR, VGT, XBI, IWF,
  XLV, KRE, KBE, XLK, TSLA; reserve ITB, MTUM, XRT, XLP; liquidity review IYT (#1 by score). Reference six: DE 4, GDX 9,
  VGT 16, ITB 27, DIS 35, IYT 1 (REVIEW). Liquidity 52/12/3 (CLEAR FAIL KIE, VOOG, EDV). Sparse events (median 10 baseline
  episodes), synchronized pullbacks, 2020/2022 loss years, median rank range 24.
- **Final evidence:** tests 7/7 + 25/25, tsc 0, eslint 0, preflight PASS, seal-protect 0 differences, acceptance VERIFIED,
  final_checks 17/17, storage monitor OK. 0 official GPU evaluations; CPU ≈ 4 min.
- **Guards:** validation 2025-01-01 → 2026-10-23 sealed; no FULL door files (MSFT-FULL/TSLA-FULL never opened); no row after a
  pin; do not rerun or modify any A01–A04D sealed record; never re-freeze SD01 (freeze.py refuses); never merge into `main`;
  no SD02/SD03/A05 without a new owner brief.

## Top screen (assignment 04D)

- **Updated:** 2026-12-08T15:49:31Z (clock, UTC). **Status: COMPLETE** — assignment 04D (optional
  per-book post-cap reentry cooldown: CPU/CUDA implementation, GPU Phase 14 acceptance, `main` integration, matched
  fixed-phenotype pilot over the 56 COPX-free pools). Brief `assignment04d/brief/BRIEF.md` (sha256
  `b82dc63e45ac6e04dc593f01577be1954af9de16bbbb92580a3f7d53f056bb89`, 92 lines + a final line, read in full to "**Stop after
  A04D handoff.**"). COPX excluded; A04E cancelled. **Nothing is running** (`msd1a04d-*` units inactive).
- **Engineering COMPLETE:** GPU Phase 14 ACCEPTED 2026-12-08T02:39:11Z (92 gates, one attempt; record `76ff80fd…`, pin
  `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json`; gb14 `3bdfc8bd…`); `main`
  `9b97ae1b` + evidence `1081c4d4` (= `origin/main`); merged here `d607926e`; checkpoint
  `docs/integrations/2026-12-07-d1-cap-cooldown/WORK_RECOVERY.md` (COMPLETE).
- **Authority:** `assignment04d/PROTOCOL.md` `acbadda2…`; freeze `results/protocol-freeze.json` `03fbcd51…` (`31b8ac59`; code
  `a6656b46…`); amendments AM1 (sealed code amendment `results/amendments/AM1.json` `8ebd547d…`, code `e3c9b70b…`) and AM2
  (disclosure: S1-SEL reserve, evaluations outside the ledger, post-chain tools); adoption `03169996…` (standard 5.0.0).
- **Stages (all sealed and committed):** pilot (first check FAIL preserved `408b7a5c…`; AM1 check PASS 14/14 `42e86524…`);
  S1 56, F19/F21/F23/F24 4 × 56, P0-DET 3, S1-SEL 8 (selection sealed), chronology (8,520 chains), CPU diagnostic (traces
  400, chains 1,482; 0 mismatches). 354 seals verify. Ledger **1,543,973** (1,544,462 incl. interrupted attempts) of
  2,000,000; 291 jobs, 0 failed, CPU-scored 0; CPU replays 1,882 of 5,000. Chain 04:06:34Z → 15:32:01Z.
- **Headline:** C vs B (9,440 pairs) median $0, mean negative at every cooldown; 1-session never fires; short caps hurt,
  long caps help slightly; 83 % of refusals leave capital idle; 2020 helped, 2022 not; chronology: common:5 + cooldown
  raises fold-primary support 11 → 14–24/56 (2020-driven); stronger criterion 77/8,520. Recommendation **defer**.
- **Deliverables (assignment04d/):** SUMMARY, REPORT, VERIFY, NEXT (owner decision table), RUN_COMMANDS, PROTOCOL,
  AMENDMENTS, STANDARD_ADOPTION, FEATURE_CONTRACT, analysis/ (arms, paired, chains, distributions, cooldown, episodes,
  instrument, traces, trade-traces, throughput-storage, seeds, tables.md), diagnostics/, evidence/ (start, integration,
  pilot-check-attempt-1, pilot-check-am1, runlogs, final), storage/, results/, CHECKSUMS.sha256; study `ROADMAP.md` updated.
- **Final checks:** `final_checks.py` all clean; tests 22/22 (A04D 11 + policy 11); tsc 0; eslint 0 errors (98 Prettier
  warnings, frozen code); study preflight PASS; verify-acceptance VERIFIED; seal-protect exit 0 (0 differences); archives
  291/291 compressed; disk lowest 254.72 GiB in the study (191.6 GiB in the Phase 14 campaign), start 261.6 GiB.
- **Delivery:** deliverables commit `16ad13ce136f6e876239957d0e53c60275716aec`, pushed `5957b469..16ad13ce` (`git ls-remote`
  equal). **Handoff ZIP** `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment04d/bundle/multi-security-d1-pool-assignment04d-handoff.zip`,
  4,807,605 bytes, sha256 `d727d537ed6ede461aa22ba45e4468e8f91bbd006911ea53131c7f0a522da454`, built 2026-12-08T15:49:13Z from
  `16ad13ce` (IDENTITY remote = `16ad13ce`); 606 entries, 561 files (559 in its CHECKSUMS.sha256 + the bundle's and the assignment's CHECKSUMS.sha256 files themselves; IDENTITY, EXCLUSIONS with the 1,747 sealed per-job
  records kept in Git (1,757,366,889 bytes, path + sha256) and the archives / datasets / gb14 / Phase 14 archives with
  recovery, CHECKSUMS); `unzip -t` clean; checksums verified on two fresh extractions. `main` = `1081c4d4` (unchanged);
  acceptance record = pin `76ff80fd…`. Free disk final 254.64 GiB (start 261.6; lowest 191.6 in Phase 14, 254.72 in the study).
  The bundle commit (ZIP + this checkpoint) follows `16ad13ce`.
- **Next command:** none (complete). Re-verify: `python3 -I tools/multi-security-d1-pool/a04d/final_checks.py $PWD`;
  `GPU_POLICY_PURPOSE=official-optimization $OFF verify` (RUN_COMMANDS.md). **Stop here:** SD01 and later need the owner's
  briefs; decisions in `assignment04d/NEXT.md` §2.
- **Guards:** validation 2025-01-01 → 2026-10-23 sealed (doors D19–D24 only); ≤ 5 books; COPX never in a new run; never
  force-push; no SD01+, A05, A04E; do not rerun any sealed stage.

## Top screen (assignment 04C)

- **Updated:** 2026-12-07T12:46:52Z (clock, UTC). **Status: COMPLETE** — assignment 04C (chronological failure diagnosis and causal
  pooled selection). Brief `assignment04c/brief/BRIEF.md` (sha256
  `3c7b75afcf7ead319cd9d677b83087f76f7735c97f548cc58334d4d6a891ce6a`, 178 lines + final line, read in full to "Complete A04C
  only, hand off the verified evidence, and stop."). NON-OFFICIAL CPU diagnostic; 0 official evaluations; COPX denylisted;
  A04E cancelled; no search. **Nothing is running** (`msd1a04c-*` units inactive).
- **Authority:** `assignment04c/PROTOCOL.md` `fb5342c65e6999e23c53d73ebbb1eac92192f499170fc3e657f4ca34e830fd46`, `MANIFEST.json`
  `475382a122829a458172fbda3a08cf7322fdba98456e40395d241abfe4559391`; FROZEN 2026-12-07T12:20:19Z (`results/protocol-freeze.json`
  `deb157229100e87c04dfeefd43d4d95f2b4dab81e2b94ff135102a002a0b18d2`, commit `e6eaa200`; code digest `62cad34d…`); adoption
  standard 5.0.0 scope diagnostic (preflight PASS); amendments none.
- **Stages (complete, sealed, committed):** pilot 18; B0 198 (0 mismatches vs A03/A04; `72bb4627`); T 2,686 (`c777a34b`);
  selections (`4cafa470`); O 560, F 168, N10 180, R 30 (30/30 identical), chains, audit (`643d1103`); attribution 224 incl.
  one failed attempt counted (`18713958`). Total **4,064 replays, 522 s** of 5,000 / 8 h. 29 A04C seals OK.
- **Headline:** 56 COPX-free chains: S0 0, S0G 0, S1 1, S2 3, S3 0, S4 4, U 0 supported (legacy label); 1 chain meets the
  proposed three-cap criterion; failures = the 2020 crash through one slot (56/56) and 2022 long holds (48/56); selection
  noise among near-equivalents; plain D1 lowers the chained DD in 55/56 pools.
- **Deliverables (assignment04c/):** SUMMARY, REPORT, CAUSAL_SELECTION_DESIGN, VERIFY, NEXT, RUN_COMMANDS, PROTOCOL,
  MANIFEST, STANDARD_ADOPTION, AMENDMENTS, analysis/, results/, evidence/, CHECKSUMS.sha256; study `ROADMAP.md` (new).
  Code `src/multi-security-d1-pool-a04c/` (7 tests), tools `tools/multi-security-d1-pool/a04c/`.
- **Final checks:** `final_checks.py` all OK; tests 7/7; policy 11/11; tsc 0; eslint 0; preflight PASS; seal-protect exit 0
  (1,670 protected, 0 differences); Phase 13 VERIFIED (binary, device; record = pin `50f66897…`); 260.5 GiB free.
- **Delivery:** deliverables commit `6fa2b5e218e91785e5a2946967775bb3c2899545`, pushed fast-forward `0606b694..6fa2b5e2`
  (`git ls-remote` equal). **Handoff ZIP** `assignment04c/bundle/multi-security-d1-pool-assignment04c-handoff.zip` (absolute
  path `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment04c/bundle/multi-security-d1-pool-assignment04c-handoff.zip`),
  9,313,411 bytes, sha256 `3c890736b313a84e963a3165a3da8f63feb8469f96025d5cf0b8d609618f7f63`, built 2026-12-07T12:46:29Z from
  `6fa2b5e2` by `tools/multi-security-d1-pool/a04c/bundle.sh`: IDENTITY.txt, CHECKSUMS.sha256 (113 files), EXCLUSIONS.txt (the
  411 read-only inputs (DOOR_PINS.json is included) and 24 door files with bytes and sha256; licensed data; gb13; run logs); `unzip -t` clean; both
  checksum lists verified on two fresh extractions. The bundle commit (ZIP + this checkpoint) follows `6fa2b5e2`.
- **Next command:** none (complete). Re-verify: `python3 -I tools/multi-security-d1-pool/a04c/final_checks.py $PWD`;
  `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types src/multi-security-d1-pool-a04c/main.ts verify`.
  **Stop here:** A04D, SD01–SD05, A05 and later need the owner's briefs; decisions D1–D7 in `assignment04c/NEXT.md` §2.
- **Guards:** validation 2025-01-01 → 2026-10-23 sealed (doors D19/D21/D23/D24 only); ≤ 5 books; COPX refused before any
  data access; never rerun or modify sealed A01–A04C records; never merge into `main`; stop after the A04C handoff (no
  A04D/SD/A05).

## Assignment 04B record (COMPLETE)

## Top screen (assignment 04B)

- **Updated:** 2026-12-06T23:53:11Z (clock, UTC). **Status: COMPLETE** — assignment 04B (COPX execution feasibility and comparative
  capacity; NON-OFFICIAL CPU diagnostic; research-only causal execution adapter, unaccepted). Brief
  `assignment04b/brief/BRIEF.md` (sha256 `d5df24b7730c55a44086518399b11a2ec9720b6a320a6b2b641e29bd28fe5bff`, 156 lines, read
  in full). **Nothing is running** (`msd1a04b-*` units inactive). **Stop here:** A04C, A04D, SD01–SD05, A05 and later need
  the owner's separate briefs; decisions D1–D5 in `assignment04b/NEXT.md` §2.
- **Handoff:** `assignment04b/bundle/multi-security-d1-pool-assignment04b-handoff.zip` (absolute path
  `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment04b/bundle/multi-security-d1-pool-assignment04b-handoff.zip`),
  6,916,070 bytes, sha256 `894a0717a02a815d0ab4a6ca881c6483a8c4d9edd756c2cafa3ab9fdb9de0748`, built 2026-12-06T23:52:45Z from
  `fa4411ed` (pushed; `git ls-remote` equal) by `tools/multi-security-d1-pool/a04b/bundle.sh`: IDENTITY.txt, CHECKSUMS.sha256
  (342 files), EXCLUSIONS.txt (canonical data, door files with bytes/sha256, gb13, run logs); `unzip -t` clean; both checksum
  lists verified on two fresh extractions.
- **Authority:** `assignment04b/PROTOCOL.md` `69da67e24b886609732fdf9916b48fbc41ea1a13b7425cec2787685ecf7a7ffb`,
  `MANIFEST.json` `2ef4ce46df58b6fa24aa289fbabbfc78e27354a3aa9c17a1ad5019c1ce893530`; FROZEN 2026-12-06T23:10:27Z
  (`results/protocol-freeze.json` `2c3d9c4afda705d314f0e3ab21bddc5166337342ea2938e7ef8bae02a04eb46f`, commit `00d4d324`);
  AM1 sealed code amendment (`results/amendments/AM1.json`, digest `43d8f9ab…`, commits `4ef9cee7`, `652ad6a4`).
- **Stages (all complete, sealed):** B0 100/100 + 72/72; pilot + main 100 subjects (1,908 replays); stress 9 (273); fold 72
  (252); liquidity 7 symbols; audit 4,887 lots (after AM1; attempt 1 failed, preserved); explanatory 2 and reproduction 74
  replays (74/74 identical); total 2,509 replays, 364.3 s; 0 official evaluations. 251 A04B seals OK; A01/A03/A04 seals and
  checksums unchanged; Phase 13 VERIFIED; seal-protect clean; free 260.6 GiB.
- **Deliverables (assignment04b/):** SUMMARY, REPORT, PROTOCOL, MANIFEST, AMENDMENTS (AM1), STANDARD_ADOPTION,
  RUN_COMMANDS, VERIFY, NEXT, run_chain.sh, analysis/, results/, evidence/, storage/, CHECKSUMS.sha256. Code
  `src/multi-security-d1-pool-a04b/` (15 tests), tools `tools/multi-security-d1-pool/a04b/`.
- **Headline:** COPX fills ≈ half of a $100k order within an hour at 5–10 % participation (no size "supported"); the five
  liquid books fill in 1–2 minutes, IYT borderline; the best COPX pool's canonical $68.7k lead over the best COPX-free pool
  shrinks to $1.8k (central) / −$0.7k (conservative); smaller COPX sizes lower net; COPX liquidity changed in 2021
  (2017–2020 unexecutable at $100k). Recommendation (owner decides): no COPX-dependent official A05 search on canonical
  fills; COPX research-eligible but segregated; COPX-free/liquid track leads; canonical execution integration + fresh
  acceptance if COPX is to be optimized (`assignment04b/NEXT.md` §2).
- **Next command:** none (complete). Re-verify: `python3 -I tools/multi-security-d1-pool/a04b/final_checks.py $PWD`,
  `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types src/multi-security-d1-pool-a04b/main.ts verify`.
- **Guards:** validation 2025-01-01 → 2026-10-23 sealed; ≤ 5 books everywhere; never rerun or modify sealed A01–A04B
  records (the A04B runner refuses sealed subjects); keep A03's 35.1 GB datasets; never merge the study branch or the
  research-only adapter into `main`.
- **Code:** `src/multi-security-d1-pool-a04b/` (clock, exec, identity, metrics, liquidity, subjects, scenarios, doors,
  records, context, main, tests); tools `tools/multi-security-d1-pool/a04b/` (analyze.ts, final_checks.py, bundle.sh,
  write_adoption.py). Commands: `assignment04b/RUN_COMMANDS.md`.
- **S0 evidence** (`assignment04b/evidence/start/`): verify-acceptance VERIFIED with binary + device (record = pin
  `50f66897…`); seal-protect exit 0 (1,670 protected, 0 content differences); A04 final checks: 617/617 seals OK and 0444,
  ledger 3,268,515 + 3,219 = 3,271,734; arms.csv 9,709 rows (208 starting rows, 9,478 pooled + 231 references), 9,709
  reconciled; 119 diagnostic files, 0 mismatches; Phase 13 "80 gates" per docs/integrations REPORT, 75 evidence files verified.
- **Guards:** validation 2025-01-01 → 2026-10-23 sealed (D21/D23/D24 door files only; never `data/<SYM>/data.csv` rows or
  `dataset-report.json`); ≤ 5 books everywhere; never rerun or modify A01–A04 sealed jobs; keep A03's 35.1 GB datasets;
  never merge the study branch into `main`; no GPU process; stop after the A04B handoff (no A04C/A04D/SD/A05).

## Assignment 04 record (COMPLETE)

## Top screen (assignment 04)

- **Updated:** 2026-12-06T20:16:23Z (clock, UTC). **Status: COMPLETE** — assignment 04 (optional unconditional maximum hold per book:
  implementation, fresh GPU acceptance, `main` integration, matched fixed-phenotype pilot over all 112 pools). Brief
  `assignment04/brief/BRIEF.md` (sha256 `880864827ef2b0eb7866e1b0adef83669b5b83e176d07c191d6d7e3991cdfac7`, 124 lines + final
  line without newline, 31,456 bytes, read in full including "Stop conditions"). **Nothing is running** (`msd1a04-*` units
  inactive). **Stop here: A04B, A04C, A05 and later need the owner's separate brief** (`assignment04/NEXT.md`).
- **Deliverables (assignment04/):** `SUMMARY.md`, `REPORT.md`, `VERIFY.md`, `NEXT.md`, `RUN_COMMANDS.md`, `PROTOCOL.md`
  (`e490e8cd…`), `STANDARD_ADOPTION.json`, `AMENDMENTS.md` (AM1–AM3), `CHECKSUMS.sha256`, `analysis/` (tables and
  machine-readable results), `diagnostics/` (non-official, reconciled), `results/` (sealed), `storage/`, `evidence/`
  (integration, freeze, final checks, state snapshots, logs). Handoff ZIP: see "Handoff" below.
- **Results (sealed, committed):** freeze `results/protocol-freeze.json` `ecce1ed0…` (`bb3106f5`); pilot check PASS
  `0b99af26…` (`71d32e0f`); S1 112, S1-REF 7, S2-CH 336, S2-RM 36, P0-DET 3 job records; AM3 `results/amendments/AM3.json`
  `5fe7dd17…` (`26587375`); chronology `results/chronology/chronology.json` (`9b8145e8`); 119 diagnostic records (`4eae049f`);
  617 A04 seals OK. Ledger 3,268,515 + the failed S2-RM attempt 3,219 = 3,271,734 of 4,000,000; CPU-scored 0.
- **Headline:** a common cap is rarely better than OFF (median Δ centre net negative at every N; least damaging 60 days);
  single-book caps are book-specific (VGT 5–90 d, GDX 60 d, COPX 30 d, IYT 5 d positive medians); 25 primary rows qualify only
  when capped (mostly by losing net); chronology under fixed caps 9–19 of 112 supported (OFF 0), VGT pools only at N ≥ 30 d.
- **Final checks (`assignment04/evidence/final/`):** status all sealed; seals 617/617; code digest `acc8bd6b…` (= AM3);
  A04 tests 8/8; `verify-acceptance.sh --rebuild --device` VERIFIED 19/19; seal-protect exit 0 (1,670 protected, 0
  differences); A01 242/242 and A03 659/659 seals and A01–A03 checksums OK (`evidence/state/final/`); 9,709/9,709 arms
  reconciled by the CPU diagnostic; no FULL/validation door (latest row read 2024-12-31 19:56 New York).
- **Authority:** the brief; standard 5.0.0 (`68487de7…`); GPU Phase 13 record `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361`
  (pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase13-50f66897.json`; gb13 `376a4dc5…`, git-ignored
  copy in `research/gpu-phase13/build/`, preserved in `~/.local/share/margin-trading-gpu/evidence/gpu-phase13/`); `main` =
  `808c4690`; engineering checkpoint `docs/integrations/2026-12-06-d1-hold-cap/WORK_RECOVERY.md` (COMPLETE).
- **Handoff:** `assignment04/bundle/multi-security-d1-pool-assignment04-handoff.zip` (absolute path `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment04/bundle/multi-security-d1-pool-assignment04-handoff.zip`), 7,780,016 bytes, sha256 `e081fb2a9cd222ccd82d82f529e91b91993ccdebdce7d6a3811b098c8f9b349a`, built 2026-12-06T20:18:25Z from `c445e9e9` (pushed; `git ls-remote` equal) by `tools/multi-security-d1-pool/a04/bundle.sh`: IDENTITY.txt, top-level CHECKSUMS.sha256 (913 files), EXCLUSIONS.txt (archives, datasets, door files, canonical data, gb13, run logs, the raw sealed per-job records with path/bytes/sha256); `unzip -t` clean and every checksum verified on extraction. Checkpoint closed 2026-12-06T20:18:49Z.
- **Next command:** none (complete). To re-verify: `GPU_POLICY_PURPOSE=official-optimization $OFF verify` and
  `python3 -I tools/multi-security-d1-pool/a04/final_checks.py $PWD` (`assignment04/RUN_COMMANDS.md`).

### A04 staged plan (final)

| Stage | Content | Status |
|---|---|---|
| S0 | recovery, preflight, start snapshot | complete (2026-12-06T00:22:10Z; `assignment04/evidence/state/start/`) |
| E1–E5 | the cap (CPU, CUDA, enforcement), GPU Phase 13 acceptance, merge into `main` | complete: record `50f66897…` ACCEPTED 14:28:19Z; `main` `293be719` → `808c4690`; feature branch `5ff3358f` pushed; temporary worktree removed |
| R0 | merge `main` into the study; seal-protect; re-verify | complete: `fb6ec410`, `ddb1261a`; VERIFIED; tests 16/16 |
| R1 | protocol, adoption, manifest, budget, storage plan, freeze | complete: FROZEN `ecce1ed0…` (14:55:34Z, `bb3106f5`) |
| R2 | pilot + pilot check | complete: PASS `0b99af26…` (`71d32e0f`); AM1, AM2 |
| R3–R5 | S1, S1-REF, S2-CH, S2-RM, chronology | complete: S1 `abcc72da` `287b4ca6` `cd805b17` `ede9096e`; S1-REF `6d877393`; S2-CH `86919e5b` `13a27dab` `c751f98d` `71c1c641`; AM3 `26587375`; S2-RM `52a08919`; chronology `9b8145e8` |
| R6 | diagnostic, COPX liquidity, exports, analysis, reports, final checks, checksums, push, ZIP | complete: diagnostic `4eae049f`; close `c445e9e9` (pushed); ZIP `e081fb2a…` (see Handoff) |

### Guards (assignment 04)

- Validation 2025-01-01 → 2026-10-23 stays sealed: no FULL door, no validation-price parsing, no date-tail parsing, training-only
  fixtures even for acceptance/tests/vintage checks (A03's disclosed vintage-check access must not recur). At most five books in
  everything. Never rerun sealed A01–A03 jobs; never delete their `.zst` archives or the 35 GB A03 datasets. No official
  evaluation of a cap before the new acceptance record is ACCEPTED and merged. Never force-push; never merge the study branch
  into `main`. Do not start A04B, A04C or A05.


## Assignment 03 record (COMPLETE)

### Top screen (assignment 03)

- **Updated:** 2026-12-05T20:16:11Z (clock, UTC). **Status: COMPLETE** — assignment 03 (official frozen-phenotype shared-capital screen of the
  112 supported pools). Brief `assignment03/brief/BRIEF.md` (sha256 `827f9c41…`). Nothing is running.
- **Authority:** `assignment03/PROTOCOL.md` (MSD1-A03 1.0.0, `c7212ad6…`), FROZEN 2026-12-05T16:04:26Z
  (`assignment03/results/protocol-freeze.json` `e46c06f9192f07c3c85cdd0643b91e210a119b38a09cdbe5cfc82ec673e8e712`, commit
  `241c1524`); adoption `assignment03/STANDARD_ADOPTION.json` (standard 5.0.0, scope continuation, GPU Phase 12 `16ca0f29…`;
  preflight PASS). Amendments: none. Code digest at the end = frozen `4ddef046fda31ad0…`.
- **Outcome:** 735/9,072 configurations qualified (primary-only 9/112); 96/112 pools with a qualified configuration (all
  96 selections hold an alternate); provisional shortlist of 12 (3 per category; COPX in all 12): see
  `assignment03/SUMMARY.md`. Chronology 0/112 supported. Every configuration is not deployment-qualified.
- **Sealed records:** `assignment03/results/` (659 A03 seals, `results/seals.jsonl`); selection `results/selection/selection.json`
  (commit `d408ad72`); chronology `results/chronology/chronology.json` (commit `71857c75`); ledger `results/ledger.jsonl`
  (6,012,270 of 18,000,000).
- **Deliverables:** `assignment03/{SUMMARY,REPORT,VERIFY,RUN_COMMANDS,NEXT}.md`, `results/analysis/`, `results/exports/`,
  `storage/` (plans, `JOB_ACTIONS.jsonl`), `evidence/`, `CHECKSUMS.sha256`; code `src/multi-security-d1-pool-a03/` (16 tests),
  tools `tools/multi-security-d1-pool/a03/`, chain `chains/a03.sh`; on `main`: `tools/storage/`, `docs/research/STORAGE_POLICY.md`,
  vintages (`09629c17`, pushed). Commit/push/ZIP: see "A03 delivery" below.
- **Next authorised step:** none. A04 needs the owner's brief; decisions in `assignment03/NEXT.md` §2. Do NOT start A04.

### A03 delivery

- **Deliverables commit:** `3e6e49f6a94972bf4a528869983145f019fa6c9b`, pushed fast-forward `552e4460..3e6e49f6`; bundle-script
  commits `daea8646`, `3a8f15e2` (pushed; `git ls-remote` = `3a8f15e2` at the time); bundle commit `23d91f9a` (the ZIP)
  and this checkpoint's commit follow (see `git log`; push verified below).
- **main:** `09629c17` (storage policy/helper + vintages), pushed fast-forward `b047017c..09629c17`; maintenance records
  branch `cleanup/storage-2026-12-05` pushed (`0a495763`).
- **Handoff ZIP** (built from `3a8f15e2` by `tools/multi-security-d1-pool/a03/bundle.sh`; `unzip -t` clean; a fresh
  extraction passes the ZIP's `CHECKSUMS.sha256` (298 files) and `assignment03/CHECKSUMS.sha256` for every included file, the
  missing ones being exactly the 3,930 raw sealed per-job records kept in Git and listed with sha256 in `EXCLUSIONS.txt`):
  - path `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment03/bundle/multi-security-d1-pool-assignment03-handoff.zip`
  - 2,766,518 bytes; sha256 `8778b12a7f8492bbb603fdc269db29c5d0800ac4a887077acd4aa53d79bdc1f6`
  - excluded (with sizes, hashes, recovery): licensed canonical data, A01 door files, A03 job archives (655 `.zst`,
    2,479,913,684 bytes; restore manifest `storage/JOB_ACTIONS.jsonl`), 343 pool datasets (35,147,271,328 bytes), gb12, run logs.

### Guards (assignment 03)

- Never open a door after 2024-12-31; validation 2025-01-01 → 2026-10-23 stays sealed. At most five books per pool in
  everything (CPU included). Never rerun a sealed A03 job (the runner refuses); never delete the `.zst` archives (restore:
  `assignment03/RUN_COMMANDS.md` §4). Do not rerun A01/A02 stages. Never force-push or rewrite history. Do not merge the
  study branch into `main`.

### Disclosures (assignment 03)

- S0.4: `verifyVintages` read the timestamp of the row after each of 8 earlier VGT/GDX vintages (2 rows dated 2026-10-14
  in the sealed window); nothing printed or used (`assignment03/results/data-access-disclosures.jsonl`). The full `npm test`
  and `datasets.test.ts` were therefore not run.
- Drafting corrections of REPORT ranges (VERIFY §8 D3); the intended interruption logs (D4); the duplicate COPX 20 bps arm (D5).

### Stage table (assignment 03)

| Stage | Status | Output |
|---|---|---|
| S0.1 state snapshot | complete | `assignment03/evidence/state/start/` |
| S0.2 push maintenance records branch | complete | origin `cleanup/storage-2026-12-05` = `0a495763` |
| S0.3 storage helper/policy onto `main` | complete | `236e918f` → main `acfe49aa` → `09629c17` pushed |
| S0.4 vintages for COPX/DE/DIS/ITB/IYT on `main` | complete | `a0954345` → main `09629c17`; `assignment03/evidence/main-integration/` |
| S0.5 permission repair of 12 sealed files | complete | `assignment03/evidence/seal-repair/` |
| S0.6 merge `main` into the study branch | complete | `1779cb6c`; `assignment03/evidence/state/after-merge/`, `evidence/phase12/` |
| S1 protocol, adoption, preflight, freeze | complete | freeze `e46c06f9…` (commit `241c1524`) |
| S2 pilot (P0-EQ, P0-PL, P0-DET, pilot-check) | complete (PASS) | `assignment03/results/{P0-EQ,P0-PL,P0-DET,P0}/`; commits `99f83389`…`db4e87d4` |
| S3 primary-only screen (112) + S3-REF | complete | `assignment03/results/{S3,S3-REF}/` (commits `c6f500aa`, `cf0daac7`; 9/112 primary-only qualified) |
| S4 full screen (8,960 more) | complete (commits `138d4d17`, `7f3ff21c`, `eaabf8df`, `be2218c9`) | `assignment03/results/S4/` |
| Selection (sealed) | complete: `results/selection/selection.json` (commit `d408ad72`): 735/9,072 qualified; 96/112 pools; shortlist of 12 (3 per category; COPX in all 12) | — |
| S5 chronology, tie-order, removal, COPX cost | complete (S5-CH 336, S5-RM 36, S5-TIE 24, S5-SENS 13; chronology commit `71857c75`) | `assignment03/results/S5-*/`, `results/chronology/` |
| Report-only exports (CPU, non-official) | complete: 37/37 reconciled with the sealed GPU centres | `assignment03/results/exports/` |
| S6 analysis, reports, tests, commit/push, ZIP | complete (see A03 delivery) | `assignment03/results/analysis/`, reports, `assignment03/bundle/` |

---

## Assignment 02 record (COMPLETE; unchanged below)

## Top screen (assignment 02)

- **Updated:** 2026-12-05T11:41:53Z (clock, UTC). **Status: COMPLETE** (assignment 02 only; brief `assignment02/brief/BRIEF.md`,
  sha256 `770cd43f…`, revision 2026-12-05). Nothing is running.
- **Authority:** `assignment02/PROTOCOL.md` + `assignment02/STANDARD_ADOPTION.json` (scope diagnostic, standard 5.0.0
  `68487de7…`; preflight PASS); amendments: none. A01's protocol, freeze and sealed records are unchanged (seals 242/242,
  `CHECKSUMS.sha256` 1,253/1,253 after the merge).
- **Git:** merge of `main` `b047017c` = `79c8b170`; deliverables `e490059a` (pushed; `git ls-remote` = local); bundle
  commit follows (see Delivery).
- **Deliverables:** `assignment02/` (SUMMARY, REPORT, VERIFY, NEXT, GPU_READINESS, HOLD_AND_EMERGENCY_DESIGN, RUN_COMMANDS,
  SCHEMA, amendment/, results/, evidence/, CHECKSUMS.sha256 120 files), code `src/multi-security-d1-pool-a02/` (+ 24 tests),
  tools `tools/multi-security-d1-pool/a02/`.
- **Outcome:** baseline 21/21 identical (no migration needed); Phase 12 verified and applicable but NOT adopted (draft
  amendment ready; the official gate was never opened); trace sweeps, holds, chronology, execution and the 112-pool
  manifest are in REPORT.md.
- **Next authorised step:** none. A03 (the 112-pool official screen) needs the user's authorization and the adoption of
  `assignment02/amendment/AMENDMENT_A03_DRAFT.md` (decisions listed in `assignment02/NEXT.md` §2). Do NOT start A03.

### A02 delivery

- **Deliverables commit:** `e490059a4499dd609661841251e2d9e2a39a0c94`, pushed fast-forward `e96ec5ca..e490059a`;
  `git ls-remote origin research/multi-security-d1-pool` = `e490059a…` = local HEAD (verified 2026-12-05).
- **Handoff ZIP** (built from `e490059a` by `tools/multi-security-d1-pool/a02/bundle.sh`; `unzip -t` clean; a fresh
  extraction passes the ZIP's `CHECKSUMS.sha256` (125 files) and `assignment02/CHECKSUMS.sha256` (120 files)):
  - path `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment02/bundle/multi-security-d1-pool-assignment02-handoff.zip`
  - 679,020 bytes; sha256 `3f023711699577929202d2ccee49db8fadeaf5eb14d903ebd5f9b13c45d31bdb`
  - contents: assignment02/ (minus bundle/), the A02 code and tools, this checkpoint (as of `e490059a`), A01's
    `frozen_candidates.json` and `data/DOOR_PINS.json`, `IDENTITY.txt`, `EXCLUSIONS.txt` (canonical data, doors, A01
    evidence and ZIP, job archives, gb12, run logs — with sha256 and recovery instructions).
- **Bundle commit:** the ZIP plus this checkpoint, committed and pushed after the deliverables commit (see `git log`).

### Guards (assignment 02)

- Do not rerun A01 stages; do not open any door beyond 2024-12-31; never open the validation window (2025-01-01 →
  2026-10-23) without a separately authorized assignment.
- At most five books per pool in everything (no 6/7-book configuration even on CPU).
- Do not open an official gate for MSD1 pools before the A03 amendment is authorized and adopted.
- The A02 tools are deterministic and rerunnable (`assignment02/RUN_COMMANDS.md` §4); their outputs are not sealed.

### Disclosures (assignment 02)

- The first `verify-acceptance.sh` run SKIPPED the binary (gb12 not built in this checkout). It was built with the
  verifier's own command and the second run VERIFIED 19/19.
- The first adoption manifest had a typed `readAt` after `adoptedAt` (preflight FAIL). It was corrected to the mtime of the
  first evidence file written after the standard was read (`11:03:51Z`), and the preflight then passed.
- The first root `tsc` run found 2 type errors in an A02 test. They were fixed by widening a parameter type (no behaviour
  change; all outputs rerun identical). One unused import (eslint) was removed.
- Narrative claims in the report were checked against the outputs before publication. Three were corrected in drafting
  (category statements, an execution range, a breach-share range).
- The full `npm test` reads other studies' whole data files (as in A01 E7). Only pass/fail counts are used.

## Stage table (assignment 02)

| Stage | Status | Output |
|---|---|---|
| S0 recovery + A01 identity | complete | this checkpoint |
| S1 merge main | complete | merge `79c8b170` |
| S2 Phase 12 verification (record, pin, gb12 rebuild, device, preflight) | complete | `assignment02/evidence/phase12/` |
| S3 data vintages / datasets.test.ts:501 | complete (resolved) | `assignment02/evidence/data/` |
| S4 disabled-mode baseline replay vs A01 | complete (21/21 identical) | `assignment02/results/baseline/` |
| S5 complementarity analysis | complete | `assignment02/results/complementarity/`, `folds/` |
| S6 hold diagnostics | complete | `assignment02/results/hold/` |
| S7 chronology / execution | complete | `assignment02/results/{chronology,execution}/` |
| S8 candidate manifest + amendment draft + guardrail tests | complete | `assignment02/amendment/` |
| S9 reports, tests, checksums, commit/push, ZIP | complete | `e490059a`; `assignment02/bundle/` |

---

## Assignment 01 record (COMPLETE; unchanged below) — MSD1-A01: multi-security D1 comparable standalone baseline (assignment 01)

### A01 top screen

- **Updated:** 2026-12-03T02:28:09Z (clock, UTC). **Status: COMPLETE** (assignment 01 only). Every research stage is complete and sealed;
  deliverables are written, verified, committed and pushed, and the handoff ZIP is built and verified (Delivery).
- **Protocol FROZEN** 2026-12-02T18:11:06Z:
  - `results/protocol-freeze.json` sha256 `57e134d6a2154ea8830aa64ba0040998659924582016a2f9b4eaef9a91d3dbb4` (commit
    `068b7d10`).
  - PROTOCOL.md sha256 `a2554e6d…` (full value in the freeze); code digest `6a72f7ac9de766d7…`; acceptance `9ebb33ce…`;
    door pins `8ef0ccdb…`.
  - Gates `results/engineering/gates.json` sha256 `d28dfb1fa892d6f9…`, all pass (commit `af127b06`).
  - Amendment head: none.
- **Running:** nothing. Unit `msd1-chain` is inactive; chain log `cache/logs/chain.log` ends `CHAIN COMPLETE`.
- **Sealed chain outputs:**
  - `frozen_candidates.json` `1ada4ff84b65f359a4288cda1eaa196482d570f86014c235a6a5c27c911dee0e` (commit `7de3f899`).
  - `results/sequential.json` `f84b2651d49e0996…`.
  - Selections (commit `9e04b1af`): C19 `53be01b6…`, C21 `417f1b5d…`, C23 `aa804705…`, C24 `0807cd3c…`.
  - Slices: C19 `23a2eeda…`, C21 `46e2c6a4…`, C23 `b2445997…`.
  - `npm run msd1 -- verify`: 242/242 seals ok.
- **Outcome:** all 7 symbols are QUALIFIED_PRIMARY with P, A1 and A2. 0 of 7 are chronologically supported. See
  `REPORT.md`.
- **Next authorised step:** none. Assignment 02 needs the user's separate authorization (`NEXT.md`). Do NOT continue.

### A01 stage table

| Stage | Status | Command (repo root) | Output / record | Resume semantics |
|---|---|---|---|---|
| Data acquisition, import, pins, audit | complete | `RUN_COMMANDS.md` Phase 1 | `DATA_AUDIT.*`, `data/DOOR_PINS.json` | verified; do not redo |
| Engineering gates E1–E9 | complete (sealed 18:11:00Z) | `RUN_COMMANDS.md` Phase 2 | `results/engineering/gates.json` | sealed; never rerun |
| Protocol freeze | complete 18:11:06Z | `npm run msd1 -- freeze` | `results/protocol-freeze.json` | sealed |
| Official chain C19 → C21 → C23 → C24 | complete 2026-12-02T18:11:12Z → 2026-12-03T02:12:46Z | `MSD1_PARALLEL=2 /bin/bash research/multi-security-d1-pool/chains/chain.sh C19 C21 C23 C24` (unit `msd1-chain`) | `results/{search,rounds,qualification,refine-plan,selection,slices}/`, `results/sequential.json`, `frozen_candidates.json` | idempotent: sealed stages refuse to rerun |
| Report-only exports, references, tail stress | complete 02:14Z; exports rerun byte-identical | `GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports / references / tail` (pre-2016 Yahoo fetch first, `RUN_COMMANDS.md` Phase 5) | `trades/`, `annual/`, `signals/`, `results/diagnostics/` | deterministic; rerunnable |
| Analysis tables | complete | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/analyze.ts` | `robustness/`, `standalone_summary.csv` | rerunnable (reads sealed records) |
| Reports | complete | `python3 -I tools/multi-security-d1-pool/report_tables.py tools/multi-security-d1-pool/REPORT.template.md research/multi-security-d1-pool/REPORT.md`; `python3 -I tools/multi-security-d1-pool/reproduce.py`; `python3 -I tools/multi-security-d1-pool/manifest.py` | `REPORT.md`, `VERIFY.md`, `NEXT.md`, `SCHEMA.md`, `frozen_candidates_reproduce.json`, `manifest.json`, `CHECKSUMS.sha256` | rerunnable |
| Commit, push, ZIP | see Delivery | `git push origin research/multi-security-d1-pool` (unsandboxed); `tools/multi-security-d1-pool/bundle.sh <empty dir> <commit>` | `bundle/multi-security-d1-pool-assignment01-handoff.zip` | — |

### A01 delivery

- **Deliverables commit:** `bcea8e5a876ff522c3c4b2106f1f41d2b48435bb`, pushed to `origin research/multi-security-d1-pool` (a new
  branch). Verified: `git ls-remote origin research/multi-security-d1-pool` = `bcea8e5a…` = local HEAD.
- **Handoff ZIP:** built from `bcea8e5a` with `tools/multi-security-d1-pool/bundle.sh`. `unzip -t` is clean, and a full
  extract passes `sha256sum -c` on the ZIP's own top-level `CHECKSUMS.sha256`.
  - Path: `/home/chad/projects/margin-trading/research/multi-security-d1-pool/bundle/multi-security-d1-pool-assignment01-handoff.zip`
  - Size: 5,264,928 bytes; 1,356 files (28.6 MB unpacked).
  - sha256: `eaf8acc57fafed359be879a6411cb7eb3937a585a5adc1b8e54ece0199658e46`
  - Contents: `IDENTITY.txt` (commit, remote), `EXCLUSIONS.txt` (data files, doors and archives with sizes and sha256;
    the sealed search and qualification JSON, ~440 MB, are listed per file and stay in Git), and `CHECKSUMS.sha256`.
  - The study's inner `CHECKSUMS.sha256` also lists those excluded files: verify them in the repository, not in the ZIP.
- **Bundle commit:** the ZIP plus this checkpoint, committed and pushed after the deliverables commit (see `git log`).
  Recorded at 2026-12-03T02:28:09Z.

### A01 progress log

- 2026-12-02T18:33:04Z: C19 COPX pipeline complete: 3.73 M requested, converged by the frozen rules, 504/521 qualified,
  primary `rc1-de26ba2a2c8092f1` D.A1. Its 4 archives were preserved with zstd. Tool tests `analyze.ts --partial` and
  `MSD1_DIAG_TEST=C19 … exports` passed; outputs went to `cache/diag-test`, never to a report.
- 2026-12-02T19:50:50Z: **C19 COMPLETE** (18:11 → 19:50Z). All 7 symbols converged by the frozen rules, each with a
  qualified C19 primary. `results/selection/C19.json` `53be01b69b2b7b6e…` was committed (03f0e77a) before D21 opened.
- 2026-12-03T02:13:39Z: **CHAIN COMPLETE**: C21; C23 including sequential; C24 including freeze-candidates.
  - Recovery after a context compaction was verified: the unit is inactive, `chain.log` ends `CHAIN COMPLETE`, and the
    hashes above were recomputed.
- 2026-12-03T02:14Z–02:26Z: post-chain work.
  - Pre-2016 Yahoo daily data fetched (AD9).
  - Exports run: 21/21 reconciled; references and tail stress run.
  - `analyze.ts` (full).
  - Seals verified (242 ok); ledger used 113,447,538.
  - Final checks: study tests 20/20, preflight PASS, eslint 0 errors, tsc 0.
  - Exports rerun byte-identical.
  - Reports written.

### A01 environment

- Node via fnm (`.node-version`); every evaluating process runs `node --no-maglev`. Credentials are read from `.env`
  (git-ignored; never printed).
- Untracked directories that are NOT ours and must never be staged:
  - `research/d1-downside-protection/`, `research/d1-downside-protection-campaign/` and `research/gpu-phase10/` (ignored
    caches of the d1dp branch, whose `.gitignore` lives on that branch);
  - `research/msft-d1-growth/`;
  - `research/qqq-multi-hour-feasibility/`.

### A01 data (canonical files; git-ignored)

Per-symbol paths, sha256 and coverage for all seven are in `DATA_AUDIT.json`, and the door byte prefixes are in
`data/DOOR_PINS.json`. The four new files are listed below.

| Symbol | Rows | sha256 | First → last row (UTC) |
|---|---:|---|---|
| COPX | 572,425 | 2ed2187f3daeeaa5a04e87680ff3cfbb9aaaa29ee7f56c1fa6fe1318e75999a3 | 2016-01-04T14:30Z → 2026-10-30T20:38Z |
| ITB | 1,056,672 | 79f3d1efcdcd5b9c15f23c07bc726cc46d6a099fa1b512c713bd608854cf2354 | 2016-01-04T09:00Z → 2026-10-30T20:46Z |
| DE | 1,056,071 | 2bb5c10ee6467d07f1e9f626975392bd3b506247b55a03c4d7749ef63341afd8 | 2016-01-04T10:59Z → 2026-10-30T20:00Z |
| DIS | 1,283,882 | 26c1490790e72df6ab08738f6b40f0f5f470a65f0b607f4c2e959c8bd232b01e | 2016-01-04T09:00Z → 2026-10-30T23:53Z |

### A01 guards

- **Do not rerun:** every sealed stage (all of them); the imports; the engineering gates. The sealed records are 0444.
- **Never** open a door beyond 2024-12-31, and never compute validation-period returns. The validation window
  2025-01-01 → 2026-10-23 is reserved for a separately authorized assignment, and the user should confirm the 2026-10-23
  versus 2026-10-30 end first (AD7).
- **Do not continue into assignment 02.**

### A01 disclosures (in REPORT §9–§10 and VERIFY)

- E5 attempt 1 failed because of timing; the failed record is kept, and the gate passed as `r2`.
- E7 has 1 environmental npm-test failure: VGT/GDX vintages from branch `research/d1-downside-protection`.
- E2's closing-print disclosure.
- The 2-slot pool engine blocks assignment 03.
- The validation-end conflict (AD7).
