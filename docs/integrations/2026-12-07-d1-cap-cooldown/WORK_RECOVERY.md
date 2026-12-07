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
- **Done:** E1 CPU reference `358cb5ae` (src/d1-cap-cooldown/{config,evaluate,domain}.ts + tests 14 + 7; src/d1-pools pool/config/
  evaluate/genome; existing pool/cap/emergency suites 80/80 in the sandbox); E2 CUDA/host/enforcement `6a778b3c` (gb.h v8, poolCore
  rule, admission, encode/decode, domain bit derivation, acceptance `capCooldown`, official gate, toolchain gb14; layout and
  interface tests 14/14). Dev binary `gb14-dev` (scratch): first pool parity (fixture 1, 5 books, cap all, cooldown all, 5 option
  sets, detail + risk) 500/500 identical, 0 window violations, 520 cooldown refusals.
- **Next:** E3 the GPU Phase 14 campaign tooling (`tools/gpu-phase14/`, `src/gpu-phase14/` copied from Phase 13 and extended:
  pool parity done; cooldown census/planted scenarios, mini-optimization cooldown domains, MO identity incl. A04 COPX-free capped
  records, sanitizer, negative, tamper, bench, sustained, accept.ts gates, chains), protocol + freeze, pre-checks, campaign, record,
  post-record, merge into `main`.
