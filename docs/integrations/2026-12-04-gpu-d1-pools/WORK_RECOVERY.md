# WORK_RECOVERY — GPU D1-only pools of up to five books (GPU Phase 12)

## Top screen

- **Updated:** 2026-12-04T15:01:39Z (clock, UTC). **Status: INCOMPLETE** — protocol FROZEN (`research/gpu-phase12/results/protocol-freeze.json` sha256 `d6e5cbacbaced3534f0e3e0d07ae2056b2c243ffaacf307f0ef93aa995184a34`, commit 707758de; freeze commit e24275ab). Campaign attempt 1 failed at step 2 (A1, a pool reference-worker defect, fixed in 625db75b); the pool-section pre-check passed (139/139, PA summary pass); the chain was RELAUNCHED with `START=2` at 2026-12-04T15:01:08Z at commit 3151bd15.
- **Brief:** `BRIEF.md` here = `research/gpu-phase12/brief/BRIEF.md` (sha256 `70438ffad737a208e2adbae1b5679926ab3c1c5723e744fdbe39916cdc2ad756`, 161 lines, read in full).
- **Design / engineering protocol:** `research/gpu-phase12/DESIGN.md` (sha256 `11135375d88648e0a98feb358ec959fa571996d4cd00f9da043751400a42511b`). Amendments: `research/gpu-phase12/AMENDMENTS.md` (pre-freeze notes N1–N6; post-freeze **A1**).
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/gpu-d1-pools-5`, branch `feature/gpu-d1-pools-5` from `origin/main` `53568e1e3d61a0a12e59629427c7459dfb958c31`. The main checkout `/home/chad/projects/margin-trading` stays on `research/multi-security-d1-pool` (`e96ec5ca`) and is NEVER written.
- **Running:** systemd user unit `p12chain-final` (attempt 2, `START=2`, started 2026-12-04T15:01:08Z; harness watcher br6nc5msf is not authoritative), log `research/gpu-phase12/results/logs/final/chain.txt` (appended after attempt 1's lines); each step in its own `gpup12-*` sub-unit, logs in `results/logs/final/` (parity runs in `results/logs/final/parity/`). Finished cleanly iff the chain log ends with `chain final complete`; a failure prints `FAILED: <step>`. NEVER relaunch while it is active; never edit `chains/*.sh`. Attempt 1's outputs: `research/gpu-phase12/results/superseded/parity-attempt-1/` (112 legacy runs 209,773 identical / 0 mismatches; `PF0-n1-off` 0/400 on lot excursion fields only).
- **Resume semantics:** fail-fast; resume at the failed step n with `START=n` (RUN_COMMANDS.md step map; jobs refuse re-creation, JOB_EXISTS — a failed step's partial outputs are moved to `results/superseded/` under an amendment first).
- **Next step:** when the chain completes: `tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase12/accept.ts`, commit the record, pin it out of band, post-record checks (RUN_COMMANDS.md). On a failure: preserve the failed step's outputs under `results/superseded/`, amend, resume `START=n`.

## Environment

- Node v24.21.0 (fnm), every evaluating process `node --no-maglev`; RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, nvcc 13.2.86.
- Worktree inputs: `scripts/worktree-env.sh` (real node_modules copies, generated sources, .cache links, 0444 modes of 1,489 files mirrored, 0 differing). Data: only through `tools/n-emergency/sandbox.sh` (live data bound read-only); GPU steps through `tools/gpu-phase12/launch-slice.sh` (gpup12.slice, MemoryHigh 44G / MemoryMax 48G, swap 0, inside the sandbox).
- Disk: 155 GiB free after the worktree + env (7.8 GiB). Keep ≥ 40 GiB free.

## Baseline (stage 1, complete)

- Record in force: Phase 11 `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3`; `verify-acceptance.sh --rebuild --device` VERIFIED (evidence/baseline/verify-acceptance-phase11.log.txt); gb11 built at research/gpu-phase11/build/gb11 = `2607f2bf…` (VERIFIED with --binary).
- Legacy benchmark BEFORE edits (gb11, Phase 11 host path, D24 8,192 × 3, 8 workers): evidence/baseline/bench-legacy-before.json (joint OFF 1,423/s; d1-2book OFF 2,223/s; d1-1book OFF 2,425/s).
- Identifiers: GPU Phase 12, protocol v6, bit 41 F_D1_POOL, statuses 54–56, dataset v3 (checked on every branch).

## Stage table

| Stage | Status | Notes |
|---|---|---|
| 1 Baseline audit, worktree, verify, legacy benchmark | complete | above |
| 2 CPU N-book reference (src/d1-pools) + tests | complete (b04e82a2) | runPoolN = runPool bit for bit; GDX/VGT pool = legacy D1-only path; 40/40 tests incl. Phase 11's |
| 3 CUDA refactor (shared d1Book, poolCore template) + v6 ABI + host path | complete (582edc7a) | gb12-wip `38202a1a…` (scratch, digest 'dev') |
| 4 Early GPU gate (legacy = CPU; pool N=1–5 = CPU) | complete (synthetic) | tools/gpu-phase12/smoke.ts --n 20: 2,720/2,720 identical, 11 refused by both |
| 5 N = 3, 4, 5 end to end + emergency | complete (engineering, gb12-wip) | real D19 five books 480/480 + determinism; synthetic N=3/4/5 3,600/3,600; poolmini GPU=CPU |
| 6 Benchmarks + capacity decision | complete | research/gpu-phase12/CAPACITY_DECISION.md: five accepted target, bounded kernel; legacy -1.3..+0.3 % |
| 7 Official integration (Lab, gate, domain, capability) + engineering runner | integration complete (38644446); runner = poolmini jobs + post-record live gate `tools/gpu-phase12/live-gate-pool.ts` | |
| 8 Acceptance tooling, pre-checks, protocol freeze | complete: tooling 32f496f5 + 707758de; pre-checks (below); freeze e24275ab (`d6e5cbac…`) | baseline captured (`results/baseline/`, base 53568e1e, 34 studies); archives restored (`results/restore/restore-record.json`); edge subjects D21 `1130d8b0…`, D24 `401b0000…`; adoption manifest + preflight PASS |
| 9 Acceptance campaign, record | attempt 1 10:56:01Z → FAILED step 2 at 14:02:23Z (A1); step 1 kept; pool pre-check 139/139 pass; attempt 2 `START=2` running since 15:01:08Z | |
| 10 Docs, merge, push, ZIP, cleanup | not started | |

## Pre-check results (never evidence; outputs under research/gpu-phase12/cache/precheck/, git-ignored)

| Check | Result |
|---|---|
| sanitizer (`--pool 24`, memcheck + initcheck) | 0 errors, legacy 37/37, pool 24/24 identical |
| pool-sustained smoke (3 min, round 4,096) | PASS: 15 rounds, 61,440 evaluations, parity 720/0, repeat 2,048/0 |
| v3 dataset publication tests | 4/4 |
| integrity (5 checks) | 5/5 (29 preflights PASS, 5 stale-blocked by design before the record) |
| tamper (T1–T31) | 30/31: T1–T13, T15–T31 pass (T28–T31 the pool cases); T14's only failed check is the merge-gate control test "the probe detects Maglev", run while the PM pre-check loaded every core; 3/3 passes on the idle machine — load-induced flake of a pre-existing Phase 6 test, the campaign runs E4 alone |
| PM sequence (pop 16, 3 gens) | GPU w8 = CPU = w0 = stopped+resumed = killed+resumed = concurrent 5- and 4-book = each reference (108 archived); fixed GPU = CPU (93); Q3 pass |
| generator dry run | S0, S1, S2, P1 pass; P5 found `src/d1-emergency/tests/gpu-interface.test.ts` asserting protocol v5 → updated to v6 (test file only) |

## Guards

- Never write in the main checkout; never switch its branch; never touch research/multi-security-d1-pool (read-only via git show).
- Never edit sealed study files, frozen protocols, N/original or N/emergency identities, Phase 11's record/evidence.
- `src/vg-d1-growth-joint/pool.ts` (Strategy Lab's portfolio closure) stays byte-identical.
- No new strategy optimization; only fixed-seed acceptance mini-optimizations.

## Disclosures

- worktree-env.sh's first draft (a failed sed) still copied gb9 into research/gpu-phase9/build/ of the worktree (harmless; git-ignored; removed with the worktree).
