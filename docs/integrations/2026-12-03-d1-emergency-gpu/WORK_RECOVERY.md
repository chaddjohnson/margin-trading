# WORK_RECOVERY — D1 emergency protection: CPU/CUDA integration, GPU acceptance (Phase 11), merge to main

## Top screen

- **Updated:** 2026-12-04T04:33Z (clock, UTC). **Status: COMPLETE** — the per-D1-book emergency protection is an accepted,
  opt-in official GPU capability, merged into `main`.
- **Deliverables:** GPU Phase 11 record `config/gpu-backend/acceptance.json` sha256
  `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3` (ACCEPTED 2026-12-04T04:18:55Z, 53/53; binary gb11
  `2607f2bfa27d8abbf439d00c598341728a372fabc264712bec5822171c9c689c`, git-ignored, rebuilt by `verify-acceptance.sh
  --rebuild`); out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase11-475b224d.json`;
  merge `cd65f99028089ffe4b4786ae3dcd5486ba7ed2ba` into `main` (pushed; verified on the merged commit, VERIFICATION.md
  §3); handoff ZIP `/home/chad/Downloads/d1-emergency-gpu-integration-handoff.zip`, 7,008,384 bytes, sha256
  `7eee9d012062d58e15c9e61b892b006e4bbe3b35ba1e11a49996d2e347bd3241` (669 files; built from `d1ec80c1`; `unzip -t` and
  CHECKSUMS.sha256 verified on a fresh extraction).
- **Follow-up gate (needs the user):** any study that uses the capability needs its own protocol and the user's
  authorization; pools of three or more D1 books need N-slot GPU engineering with its own acceptance; the next
  multi-security assignment (`research/multi-security-d1-pool`, unmodified) needs authorization.
- **Brief:** `BRIEF.md` in this directory (verbatim copy of the user's upload; sha256
  `0ad048a6bc5b9685f70cdac568b80a5af8b339da1e3a758ad08ef12ae8d21504`, 147 newline-terminated lines, read in full
  through §10).
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu` (temporary; removed at the end),
  branch `feature/d1-emergency-gpu` from `main` `9a73a4ec75891d73dcc61b55647b76cfc1f34d5d` (= `origin/main`, verified
  2026-12-03T20:38Z). The main checkout `/home/chad/projects/margin-trading` stays on
  `research/multi-security-d1-pool` (`e96ec5ca`, complete; its sealed files are 0444) and is never written.
- **Running:** nothing.
- **Next step:** none. Right after this commit, `main` is pushed, the feature branch is fast-forwarded to it and
  pushed, and this worktree and `/home/chad/.local/share/margin-trading-worktrees/scratch-d1em/` are removed. The final
  report to the user confirms that; no further commit is made. The main checkout was never written and stays on
  `research/multi-security-d1-pool`.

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

## Disclosures (closing)

- Four amendments of the acceptance study (`research/gpu-phase11/AMENDMENTS.md` A1–A4). Each fixed a defect of a tool
  adapted from Phase 9, or followed from such a fix (A4), and preserved its failed attempt. None changed a criterion,
  a tolerance, the engine, the CUDA port or any data. A2 first quoted the wrong sha256 for its preserved census (the
  log's). That was corrected openly in the next commit.
- The chain's E10 integrity check found 6 sealed files of `research/d1-gdx-emergency-protection/` at mode 0664 in this
  worktree (content verified; unchanged since the checkout, before the baseline). They were not chmodded. Their mode is
  local to a checkout.
- gb11 is git-ignored. A checkout of `main` that runs official work first rebuilds it reproducibly
  (`tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 475b224d… --binary research/gpu-phase11/build/gb11
  --rebuild --device`).
- Strategy Lab's live service runs from the release checkout of `08b86cca`. No Strategy Lab code changed, so no
  deployment was needed or made. N/emergency there is unchanged.

