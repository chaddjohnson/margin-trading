# WORK_RECOVERY — D1 post-cap reentry cooldown: implementation, GPU Phase 14 acceptance, `main` integration (MSD1 A04D engineering)

## Top screen

- **Updated:** 2026-12-07T17:06:47Z (clock, UTC). **Status: INCOMPLETE** (the engineering part of MSD1 assignment 04D; brief
  `research/multi-security-d1-pool/assignment04d/brief/BRIEF.md` on the study branch, sha256 `b82dc63e…`, §3; contract
  `research/multi-security-d1-pool/assignment04d/FEATURE_CONTRACT.md` sha256 `b07dbc5c…`, frozen and pushed at `d59c8e34`
  before any implementation). The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on
  `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-post-cap-cooldown` from `main` `808c4690`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-cap-cooldown` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb13/gb12/gb9).
- **Data:** every data-reading command runs inside `tools/d1-cap-cooldown/sandbox.sh` (the live checkout read-only with its
  `data/` and `.cache/` hidden; only the SIX eligible MSD1 symbols' verified D24 byte-prefix cut files (no COPX) and Priority
  3's D19–D24 GDX/VGT cut files are visible; nothing after 2024-12-31).
- **Done (as of 2026-12-07T17:40:57Z):** E1 CPU reference `358cb5ae`; E2 CUDA/host/enforcement `6a778b3c`; E3 campaign tooling `266aeda8`,
  `d4a0ea4a`, `5bc0d8be` (tools/gpu-phase14, src/gpu-phase14, chains, protocol `research/gpu-phase14/PROTOCOL.md`, adoption,
  amendment log, generator gates, cooldown GPU-interface tests 5/5). Pre-check dev runs on a scratch build `gb14-dev` (outside
  `results/`): pool parity fixture 500/500 identical, 0 window violations; cooldown census 16/16 planted classes CPU = GPU,
  3,907 windows / 1,773 refusals / 0 violations; cooled mini GPU = CPU (132 evaluations); MO 112 A03 + 18 A01 + 4,832 A04 arms
  bit-identical (224 CPU). Pre-freeze preparation: integrity baseline at `808c4690` (36/36 preflights PASS), A3 archives
  restored (C21/C24 broad1, verified), edge subjects (= Phase 13's), POOL_DOOR_PINS for the six eligible symbols (33/33 = Phase
  13's), Phase 14 preflight PASS. The before-change gb13 throughput baseline is RUNNING (background) from the temporary sparse
  checkout `/home/chad/.local/share/margin-trading-worktrees/p13-baseline` (detached `808c4690`; removed after), outputs in the
  session scratchpad `baseline-gb13/`, to be copied to `research/gpu-phase14/results/baseline/bench-gb13-*.json`.
- **Next:** copy the baseline benches; pre-checks (scratch final build; negative; tamper; sandboxed npm test + classification;
  Strategy Lab typecheck/lint/vitest/build; sustained smoke; sanitizer smoke; accept --dry-run; integrity); fix; commit; freeze
  (`protocol-freeze.py`); the campaign chain; the record; post-record checks; merge into `main`.
