# WORK_RECOVERY — D1 unconditional maximum hold: implementation, GPU Phase 13 acceptance, `main` integration (MSD1 A04 engineering)

## Top screen

- **Updated:** 2026-12-06T14:49:48Z (clock, UTC). **Status: COMPLETE** (the engineering part of MSD1 A04). Engineering part of MSD1 assignment 04 (brief
  `BRIEF.md` here = `research/multi-security-d1-pool/assignment04/brief/BRIEF.md`, sha256 `880864827ef2b0eb…`; §2, §3, §3.1).
  The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-unconditional-max-hold` from `main` `09629c17`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb12).
- **Data:** every data-reading command runs inside `tools/d1-hold-cap/sandbox.sh` — the live checkout read-only with its
  `data/` and `.cache/` hidden; only the seven MSD1 symbols' verified D24 byte-prefix cut files (through 2024-12-31) and
  Priority 3's D19–D24 GDX/VGT cut files are visible. Nothing after 2024-12-31 is readable inside.
- **Current stage:** COMPLETE. E5: `main` = `293be719` (`--no-ff` merge, fast-forward push from `09629c17`) + `385caca9` (final-main evidence, docs) + this closing checkpoint; feature branch `5ff3358f` pushed. Record `50f66897…` ACCEPTED (80 gates); pin `acceptance-gpu-phase13-50f66897.json`; archives preserved and restore-verified (`~/.local/share/margin-trading-gpu/evidence/gpu-phase13/`). R0 done on the study branch: `research/multi-security-d1-pool` merged `main` (`fb6ec410`, parents `8a852470` and `385caca9`; no study file changed); seal-protect: 3 merged Phase 13 seals restored to 0444, 1,670 protected, 0 content differences; gb13 copied to the main checkout (`research/gpu-phase13/build/gb13`, ignored); `verify-acceptance.sh --rebuild --device` VERIFIED there; policy + enforcement tests 16/16. This temporary worktree is removed right after this commit (everything needed is committed, pushed or preserved); the free space after the removal and everything that follows (the A04 freeze and pilot) are recorded in `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on the study branch. Follow-up gate: none for the engineering; the A04 pilot runs under its own protocol. History: the campaign `chains/final.sh` RAN since 2026-12-06T01:49:36Z (systemd user unit
  `p13chain-final.service`, log `research/gpu-phase13/results/logs/final/chain.txt`, step numbers in the log) on the frozen
  protocol (`results/protocol-freeze.json` sha256 `34428b15cbb9c219ee755c04f6c31621ec17077b0b2e7d59833e62ce928707b7`, commit
  `baa1a56d`; tree `45f54d4e`). Pre-checks before the freeze: negative 164/164, tamper 32/33 (T31's merge-gate miss = the known
  enforcement-test Maglev-probe flake under CPU contention — Strategy Lab Vitest ran concurrently; the campaign runs it alone),
  sandboxed npm test classified (0 unexpected, 0 changed-code failures), Strategy Lab typecheck/lint ok, Vitest failures all in 6
  predeclared data-bounded files, five-book reliability smoke 0 mismatches. Pre-check by-products were moved OUT of the evidence
  tree to the session scratchpad (never evidence). Do not start a second chain; on failure inspect the log, then resume with
  `START=<step>` under an amendment (RUN_COMMANDS.md).