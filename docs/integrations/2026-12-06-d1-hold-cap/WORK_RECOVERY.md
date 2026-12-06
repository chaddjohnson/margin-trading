# WORK_RECOVERY — D1 unconditional maximum hold: implementation, GPU Phase 13 acceptance, `main` integration (MSD1 A04 engineering)

## Top screen

- **Updated:** 2026-12-06T13:59:14Z (clock, UTC). **Status: INCOMPLETE.** Engineering part of MSD1 assignment 04 (brief
  `BRIEF.md` here = `research/multi-security-d1-pool/assignment04/brief/BRIEF.md`, sha256 `880864827ef2b0eb…`; §2, §3, §3.1).
  The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-unconditional-max-hold` from `main` `09629c17`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb12).
- **Data:** every data-reading command runs inside `tools/d1-hold-cap/sandbox.sh` — the live checkout read-only with its
  `data/` and `.cache/` hidden; only the seven MSD1 symbols' verified D24 byte-prefix cut files (through 2024-12-31) and
  Priority 3's D19–D24 GDX/VGT cut files are visible. Nothing after 2024-12-31 is readable inside.
- **Current stage:** E4 — campaign ATTEMPT 4 = resume from step 70 (`START=70`, systemd user unit `p13chain-final.service`, log `research/gpu-phase13/results/logs/final/chain.txt` from the LAST line "skip 1"), then the generator again (`tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase13/accept.ts > results/logs/record/accept.txt`). Amendment A3 (`research/gpu-phase13/AMENDMENTS.md`): attempt 3 passed steps 5–73; the generator passed 79/80 gates; the blocker was P2's capped benchmark counting 10 GPU 'trade capacity' statuses (which GpuPool re-evaluates on the GPU) as failures; diagnosis: the 10 re-evaluated through GpuPool = CPU (280/280 records and envelopes); `bench-pool.ts` now escalates capacity like GpuPool; evidence in `results/superseded/p2-attempt-1/`. Earlier: A1 (attempt 1, step 4, CA census), A2 (attempt 2, step 5, the identity tool's copied count). Kept: step 1 (gb13 `376a4dc5…`), attempt 2's steps 2–4 (on `ba1234c0`), attempt 3's steps 5–69 (on `593e4d82`). History: the campaign `chains/final.sh` RAN since 2026-12-06T01:49:36Z (systemd user unit
  `p13chain-final.service`, log `research/gpu-phase13/results/logs/final/chain.txt`, step numbers in the log) on the frozen
  protocol (`results/protocol-freeze.json` sha256 `34428b15cbb9c219ee755c04f6c31621ec17077b0b2e7d59833e62ce928707b7`, commit
  `baa1a56d`; tree `45f54d4e`). Pre-checks before the freeze: negative 164/164, tamper 32/33 (T31's merge-gate miss = the known
  enforcement-test Maglev-probe flake under CPU contention — Strategy Lab Vitest ran concurrently; the campaign runs it alone),
  sandboxed npm test classified (0 unexpected, 0 changed-code failures), Strategy Lab typecheck/lint ok, Vitest failures all in 6
  predeclared data-bounded files, five-book reliability smoke 0 mismatches. Pre-check by-products were moved OUT of the evidence
  tree to the session scratchpad (never evidence). Do not start a second chain; on failure inspect the log, then resume with
  `START=<step>` under an amendment (RUN_COMMANDS.md).