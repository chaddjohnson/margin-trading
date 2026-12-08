# WORK_RECOVERY — D1 post-cap reentry cooldown: implementation, GPU Phase 14 acceptance, `main` integration (MSD1 A04D engineering)

## Top screen

- **Updated:** 2026-12-08T02:57:02Z (clock, UTC). **Status: COMPLETE** (engineering; the worktree removal and the merge of `main` into the study branch are recorded in the study checkpoint) (the engineering part of MSD1 assignment 04D; brief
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
- **Pre-checks (as of 2026-12-07T18:06:28Z; scratch build `/tmp/claude-1000/-home-chad-projects-margin-trading/59832925-9f8c-4852-903b-8653d988ab3e/scratchpad/pre/build/gb14` `3bdfc8bd…` from b3958639, reproducible, kernels differ from
  Phase 13; outputs in the session scratchpad `pre/`, by-products moved out of `results/`):** baseline gb13 benches copied
  (`3b856408`); negative 197/197; tamper 36/36 + baseline ok (a first tamper attempt against an older scratch build failed
  T31's baseline as STALE — compat digest `9caa103e` ≠ tree `21bd4272` — preserved in `pre/attempt1/`; the rebuild fixed it,
  no code change). Sandboxed `chains/tests.sh`: npm test 2,063 tests, 0 unexpected (only the predeclared classes), tsc 0,
  ESLint 0, Strategy Lab typecheck/lint/build OK, vitest data-bounded only; integrity 4/5 because `EXPECTED_STUDIES` was
  Phase 13's copied 35 (base `808c4690` has 36) → fixed to 36, re-run 5/5 PASS (pre-freeze note in AMENDMENTS.md). PD pool
  dataset identity PASS; sanitizer memcheck smoke 0 errors (33 + 32 pool subjects, 16 cooled, identical). Every pre-check
  output is in the session scratchpad (`pre/`, `precheck-byproducts/`), none in `results/`.
- **FROZEN** 2026-12-07T18:17:26Z: `research/gpu-phase14/results/protocol-freeze.json` sha256
  `e89088309f9d33707c59efee6cef4c9ac01aec80fe8c2c6568becc9c7c869899` (source commit `13311eea`; freeze commit `05330f03`).
- **Campaign COMPLETE** 2026-12-08T02:36:56Z (unit `p14chain-final`, 84 steps, one attempt, no amendment after the freeze;
  log copied to `research/gpu-phase14/results/logs/final/chain.txt`).
- **RECORD ACCEPTED** 2026-12-08T02:39:11Z: `tools/gpu-phase14/accept.ts` (inside the sandbox) 92/92 gates PASS, 87 evidence
  files; `config/gpu-backend/acceptance.json` sha256 `76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87`
  (source commit `7f2e5649`, record commit `e3f2cdfc`); out-of-band pin
  `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json` (0444, pins.jsonl entry
  2026-12-08T02:40:28Z). Post-record tooling `68c7c6e5` (live gate `--cooldown`).
- **Post-record checks** (`scripts/post-record.sh`, 02:40Z–02:53Z, `research/gpu-phase14/results/post-record/`): record-in-force
  tests 122/122; verify-acceptance --rebuild --device VERIFIED; 13 live gates OPEN (5 with cooldown domains, eligible symbols
  only); 2 refusals exit 3; the sandboxed suite 2,063 tests, 0 unexpected (not a full-suite pass). Docs commit `5d8fd7c0`.
- **Archives preserved** 2026-12-08T02:54Z: `~/.local/share/margin-trading-gpu/evidence/gpu-phase14/` (jobs `e308624b…`,
  raw-large `a2565250…`, 539 files restore-verified, gb14, README; read-only).
- **Merged:** feature pushed `5d8fd7c0`; `--no-ff` merge `9b97ae1b` on `main` (tree = the feature tree), verified there
  (`results/final-main/`: VERIFIED, 122/122, 3 gates open, preflight PASS), pushed fast-forward `808c4690..9b97ae1b`
  (ls-remote equal). Trial merge into the study branch clean (0 study files changed).
- **Next (on the study branch):** merge `main` into `research/multi-security-d1-pool`, `seal-protect --check`, copy gb14 into
  the main checkout's `research/gpu-phase14/build/`, remove this worktree (`git worktree remove`), record it in
  `research/multi-security-d1-pool/RESEARCH_RECOVERY.md`.
