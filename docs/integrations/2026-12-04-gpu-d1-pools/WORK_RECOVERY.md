# WORK_RECOVERY — GPU D1-only pools of up to five books (GPU Phase 12)

## Top screen

- **Updated:** 2026-12-04T23:52:24Z (clock, UTC). **Status: INCOMPLETE** — **record ACCEPTED**: `config/gpu-backend/acceptance.json` sha256 `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d` (2026-12-04T23:33:06Z, source `7ab3df15`, record commit `4da50bfa`, 70 gates, 65 evidence files; poolCapability maxBooks 5), pinned out of band (`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json`, 0444, pins.jsonl). Post-record checks all as expected (`research/gpu-phase12/results/post-record/`). Protocol FROZEN (`results/protocol-freeze.json` `d6e5cbac…`, e24275ab); amendments A1–A3. **Merged into `main`** (`e3d12f17`, fast-forward push `53568e1e..e3d12f17`, VERIFIED on the merge and in a fresh GitHub clone). Archives preserved (`~/.local/share/margin-trading-gpu/evidence/gpu-phase12/`). Stage 10 remaining: ZIP, cache removal, closing checkpoint, worktree removal.
- **Brief:** `BRIEF.md` here = `research/gpu-phase12/brief/BRIEF.md` (sha256 `70438ffad737a208e2adbae1b5679926ab3c1c5723e744fdbe39916cdc2ad756`, 161 lines, read in full).
- **Design / engineering protocol:** `research/gpu-phase12/DESIGN.md` (sha256 `11135375d88648e0a98feb358ec959fa571996d4cd00f9da043751400a42511b`). Amendments: `research/gpu-phase12/AMENDMENTS.md` (pre-freeze notes N1–N6; post-freeze **A1**, **A2**, **A3**).
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/gpu-d1-pools-5`, branch `feature/gpu-d1-pools-5` from `origin/main` `53568e1e3d61a0a12e59629427c7459dfb958c31`. The main checkout `/home/chad/projects/margin-trading` stays on `research/multi-security-d1-pool` (`e96ec5ca`) and is NEVER written.
- **Running:** nothing (unit `p12chain-final` ended Result=success). Chain log `research/gpu-phase12/results/logs/final/chain.txt` (appended across attempts; force-added). Never edit `chains/*.sh`. Superseded: `results/superseded/parity-attempt-1/` (A1), `sustained-attempt-1/` (A2), `record-attempt-1/` (A3, the failed generator run), `steps-55-61-before-a3-pins/` (A3).
- **Resume semantics:** fail-fast; resume at the failed step n with `START=n` (RUN_COMMANDS.md step map; jobs refuse re-creation, JOB_EXISTS — a failed step's partial outputs are moved to `results/superseded/` under an amendment first).
- **Next step:** `scripts/build-handoff.sh <main head> ~/Downloads/gpu-phase12-d1-pools-handoff.zip ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json <scratchpad dir>` (worktree root), then remove `research/gpu-phase12/cache` and `results/raw-large` (preserved), closing checkpoint commit on `main`, push, `git worktree remove`.

## Environment

- Node v24.21.0 (fnm), every evaluating process `node --no-maglev`; RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, nvcc 13.2.86.
- Worktree inputs: `scripts/worktree-env.sh` (real node_modules copies, generated sources, .cache links, 0444 modes of 1,489 files mirrored, 0 differing). Data: only through `tools/n-emergency/sandbox.sh` (live data bound read-only); GPU steps through `tools/gpu-phase12/launch-slice.sh` (gpup12.slice, MemoryHigh 44G / MemoryMax 48G, swap 0, inside the sandbox).
- Disk: 155 GiB free after the worktree + env (7.8 GiB). Keep ≥ 40 GiB free.

## Baseline (stage 1, complete)

- Record in force: Phase 11 `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3`; `verify-acceptance.sh --rebuild --device` VERIFIED (evidence/baseline/verify-acceptance-phase11.log.txt); gb11 built at research/gpu-phase11/build/gb11 = `2607f2bf…` (VERIFIED with --binary).
- Legacy benchmark BEFORE edits (gb11, Phase 11 host path, D24 8,192 × 3, 8 workers): evidence/baseline/bench-legacy-before.json (joint OFF 1,423/s; d1-2book OFF 2,223/s; d1-1book OFF 2,425/s).
- Identifiers: GPU Phase 12, protocol v6, bit 41 F_D1_POOL, statuses 54–55, dataset v3 (checked on every branch).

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
| 9 Acceptance campaign, record | campaign complete: attempt 1 10:56:01Z → FAILED step 2 (A1); attempt 2 15:01:08Z steps 2–56 PASS → FAILED step 57 at 21:05:29Z (A2); attempt 3 `START=57` 21:14:32Z → steps 57–61 PASS, `chain final complete` 22:14:10Z. A6: p0 (legacy) 56 rounds, 1,835,008 evaluations, parity 2,688/0, repeat 5/0; p1 (five-book pool) 67 rounds, 1,097,723 evaluations, parity 3,216/0, repeat 13/0, screen 17 rounds / 278,528 tasks, 5 candidates refused by both engines set aside (all 'a profitable protective exit', D23/D24 all-options mix). Record attempt 1 (22:16Z) NOT_ACCEPTED: only P5 (A3). Attempt 4 `START=55` (commit 0f2deecb) 22:24:12Z → `chain final complete` 23:30:17Z: E3 negative 140/140, E4 tamper 31/31 (baseline ok), A6 p0 56 rounds / 1,835,008 evaluations, parity 2,688/0, repeat 5/0; p1 68 rounds / 1,114,107 evaluations, parity 3,264/0, repeat 13/0, screen 17 rounds / 278,528 tasks, 5 both-refused candidates set aside ('a profitable protective exit', D23/D24 all-options); P2 legacy / pool / sensitivity measured; E7 integrity 5/5; E8 npm test 2,018 tests, 2,011 pass, 3 fail = record-in-force before the new record (expected), 4 skipped; E9 Strategy Lab typecheck 0, lint 0, Vitest 339/339, e2e 84/0, live dist untouched | |
| 9b Record, pin, post-record | complete | generator 23:33:06Z ACCEPTED (log `results/logs/record/accept.log.txt`), commit 4da50bfa; pin 23:33:34Z; `.cache/gpu-backend` link replaced by a worktree-local dir; `scripts/post-record.sh` 23:33–23:41Z: record-in-force tests 60/60, verify-acceptance --rebuild --device VERIFIED, live gates legacy 18/18, emergency 33/33, pool5-search / pool5-fixed / pool4-search / pool3-off 28/28 each, refusals exit 3 ×2, preflights 35/35, npm test 2,018 / 0 fail / 4 skipped |
| 9c CPU evaluation-only throughput (idle machine) | complete | `evidence/bench/cpu-pool-throughput.json` (23:44Z): 12 processes 220.9 / 141.1 / 109.5 / 79.3 / 67.0 eval/s for 1–5 books |
| 10 Docs, merge, push, ZIP, cleanup | running | docs filled (REPORT, VERIFICATION, START_HERE, CLAUDE.md, README, ROADMAP G12, D1_POOLS); feature branch pushed `9e7dbc9b` (ls-remote equal); remote `main` rechecked = `53568e1e`, worktrees and units checked; `git merge --no-ff` → `e3d12f17` (tree = feature tree); `results/final-main/`: verify --rebuild --device VERIFIED, record-in-force 60/60, gates legacy 18/18, pool5 fixed 28/28, pool4 search 28/28, preflight PASS; pushed ff `53568e1e..e3d12f17` (ls-remote equal); trial `git merge-tree` into `research/multi-security-d1-pool`: clean, 0 conflicts, 0 study files (tree `0cf17b36`); fresh blob-less GitHub clone: VERIFIED, build command → gb12 `0b5828e7…` (`results/final-main/fresh-clone-verify.txt`, clone removed); `scripts/preserve-archives.sh` 23:49Z: 482 files 27.57 GB → 1.80 GB, restore check equal (jobs `56c7dc3b…`, raw-large `6c27205d…`), gb12 copy, README; lowest free space 111 GiB |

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
