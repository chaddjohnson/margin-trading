# WORK_RECOVERY — D1 emergency protection: CPU/CUDA integration, GPU acceptance (Phase 11), merge to main

## Top screen

- **Updated:** 2026-12-04T00:56Z (clock, UTC). **Status: INCOMPLETE** — pre-checks complete (all pass); protocol frozen 2026-12-03T21:48:20Z (`b88c41f5…`); the GPU Phase 11 campaign is running (steps 1–4 passed; amendment A1 on gate D1's tool); integration docs drafted (REPORT, CAPABILITY_MATRIX, TEST_COVERAGE, RUN_COMMANDS, scripts/bundle.sh).
- **Brief:** `BRIEF.md` in this directory (verbatim copy of the user's upload; sha256
  `0ad048a6bc5b9685f70cdac568b80a5af8b339da1e3a758ad08ef12ae8d21504`, 147 newline-terminated lines, read in full
  through §10).
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu` (temporary; removed at the end),
  branch `feature/d1-emergency-gpu` from `main` `9a73a4ec75891d73dcc61b55647b76cfc1f34d5d` (= `origin/main`, verified
  2026-12-03T20:38Z). The main checkout `/home/chad/projects/margin-trading` stays on
  `research/multi-security-d1-pool` (`e96ec5ca`, complete; its sealed files are 0444) and is never written.
- **Running:** `p11chain-final` (systemd user unit, `research/gpu-phase11/results/logs/final/chain.txt`), resumed `START=4` at 00:55Z.
- **Next step:** watch the chain (study checkpoint `research/gpu-phase11/RESEARCH_RECOVERY.md`); then `accept.ts`, commit
  the record, out-of-band pin, post-record checks, docs (REPORT §3–5, VERIFICATION, README/CLAUDE.md/ROADMAP status),
  merge to `main`, final-main verification, push, ZIP (`scripts/bundle.sh`), worktree removal.

## Environment

- Node v24.21.0 (fnm), every evaluating process `node --no-maglev`. GPU RTX 5090 `GPU-ae5f222c…`, idle at start
  (only the desktop's 0.7 GB). Disk: 159 GiB free after the worktree (4.3 GiB).
- Worktree inputs: `scripts/worktree-env.sh` (real node_modules copies, generated sources, `.cache` links, gb9, the
  0444 modes of 1,489 tracked files mirrored after a content check). Canonical data are NOT copied: every
  data-reading command runs in `tools/n-emergency/sandbox.sh` (live checkout and `data/*` bound read-only); the one
  writable local copy is `data/trailing-buy-entry` (marker `.nem-local-copy`; three golden-master tests write there).
- Accepted record in force: `config/gpu-backend/acceptance.json` sha256 `9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4`
  (GPU Phase 9, binary `research/gpu-phase9/build/gb9` `36dcc25109a9ffada8951ba02d7745fe242e8bf781d268b68f4b57ddf7ab36aa`);
  `verify-acceptance.sh --device` VERIFIED in the worktree (18 PASS) 2026-12-03T20:41Z.
- Protocol numbers already used on unmerged branches: v3 (Phase 8 staged stop, bits 36–37), v4 (Phase 10 RC 3, bits
  36–39, reasons 9–11, statuses 46–48). This work: **protocol v5, bit 40 `F_D1_EMERGENCY`, reasons 12–13, statuses 49+**.

## Authority and sealed inputs (never edited)

- Sealed study `research/d1-gdx-emergency-protection/` + `src/d1-gdx-emergency-protection/` (commit `d6d4a7cc`,
  evaluation-code digest `f84d59f7…`): the semantic reference (book.ts, level.ts, policy.ts).
- N/emergency overlay `src/gdx-emergency-overlay/` (configuration `gep1-8776bac1b9faf51a`, row
  `E-T0975-AND-n01-r0100`, effective hash `b0b75f91c315d1fa`).

## Design (decided 2026-12-03T21:05Z)

1. `src/d1-emergency/config.ts`: versioned per-book config `{version: 1, books: {'D1:GDX'?, 'D1:VGT'?}}`, fail closed,
   canonical (active parameters only; OFF books omitted; all-OFF = null = legacy), identity `em1-…` over the base id,
   Lab key suffix, lossless mapping from the overlay.
2. `src/d1-emergency/domain.ts`: per-book modes off / fixed / search (initial domain = the sealed grid), conditional
   genes, decode/canonical genes, sampling, mutation, crossover, neighbours, enumeration.
3. `src/d1-emergency/evaluate.ts`: CPU reference = RC 2's book/pool path with `runD1BookEmergency` (sealed, unchanged)
   for books with a policy; OFF delegates to the existing functions (identical objects). Record = existing record +
   `em` counters + `em1-` id. Unsupported combinations (whole shares, a policy on a disabled book) refused.
4. GPU: `Task.emergency`; gb.h / layout.ts (GbD1In + emergency fields, GbBookOut counters), encode.ts, gb_d1.cuh port,
   batch.ts record, pool.ts / lab.ts / official.ts / domain.ts plumbing, compat.ts cpuEntries, toolchain gb11.
5. Acceptance study `research/gpu-phase11/` (tools `tools/gpu-phase11/`, copied from Phase 9 with emergency subjects).
6. Vintage repair: the 2026-11-27 → 12-01 VGT/GDX append metadata from `68bf1273` into `config/market-data/vintages.json`.

## Stage table

| Stage | Status | Notes |
|---|---|---|
| 1 Baseline (brief, main, GPU, disk, worktree, acceptance verify, npm test) | complete | npm test 1,974 / 1,969 pass / 1 fail (the vintage check, pre-existing) / 4 skip (`evidence/baseline/`) |
| 2 CPU reference + config + domain | complete (5f6c6a83); unit tests pending | `src/d1-emergency/{config,domain,evaluate,overlay}.ts` |
| 3 CUDA port + encoder/layout/decoder + plumbing | complete (5f6c6a83) | gb.h v5, gb_d1.cuh, layout/encode/batch/pool/lab/official/domain/compat; scratch binary `scratch-d1em/gb11-wip` 46d963ce… |
| 4 Engineering parity (synthetic, real anchors) | WIP evidence | em-smoke: 640/640 synthetic (5 fixtures × mixed/both × base/slip25/nextopen/all, detail+risk) + 45/45 D24; `tools/gpu-phase11/anchors.ts` ALL ANCHORS VERIFIED on gb11-wip (DEV/VAL/FINAL figures = the brief's; sealed details 6/6; GPU = generic = production; 46 lots, 44 unchanged, lots 40/45; three events; open restriction at 2026-11-20) — rerun on the final binary in the campaign |
| 5 Vintage repair | complete (683aa38d) | 2 entries verbatim from 68bf1273; datasets.test.ts 17/17; prefix evidence 10/10 |
| 6 Acceptance campaign Phase 11 | tooling complete; pre-checks: negative 92/95 (3 tool defects fixed), tamper 27/27, sample parity 8 runs identical, generator dry-run S0/S1/S2/P1/P5 PASS, msd1 merge dry-run 0 conflicts / tsc 0 | `research/gpu-phase11/` |
| 7 Docs, merge, push, ZIP, cleanup | not started | |

## Guards

- Never write in the main checkout; never switch its branch; never touch the multi-security branch.
- Never edit sealed study files, frozen protocols, N/original or N/emergency identities.
- No new strategy optimization; the only optimization is the fixed-seed engineering mini schedule.
- Never hand-edit an acceptance record, pin, digest or test expectation.
