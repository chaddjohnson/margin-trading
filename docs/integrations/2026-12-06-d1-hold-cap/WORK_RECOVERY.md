# WORK_RECOVERY — D1 unconditional maximum hold: implementation, GPU Phase 13 acceptance, `main` integration (MSD1 A04 engineering)

## Top screen

- **Updated:** 2026-12-06T06:26:59Z (clock, UTC). **Status: INCOMPLETE.** Engineering part of MSD1 assignment 04 (brief
  `BRIEF.md` here = `research/multi-security-d1-pool/assignment04/brief/BRIEF.md`, sha256 `880864827ef2b0eb…`; §2, §3, §3.1).
  The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-unconditional-max-hold` from `main` `09629c17`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb12).
- **Data:** every data-reading command runs inside `tools/d1-hold-cap/sandbox.sh` — the live checkout read-only with its
  `data/` and `.cache/` hidden; only the seven MSD1 symbols' verified D24 byte-prefix cut files (through 2024-12-31) and
  Priority 3's D19–D24 GDX/VGT cut files are visible. Nothing after 2024-12-31 is readable inside.
- **Current stage:** E4 — attempt 1 of the campaign STOPPED at step 4 (2026-12-06T06:08:52Z, unit inactive): the CA check "decisions at a cap exit instant, refused" counted decisions at VIRTUAL cap exits too (10 decisions, 6 refused); every other PA/CA check true, 0 mismatches, 0 violations. Diagnosed (CPU replay `tools/gpu-phase13/cap-same-instant.ts`: the 2 decisions at FUNDED cap exits refused by the capped book; at virtual exits the slot may be free). Amendment A1 (census counts funded cap exits; virtual apart) being written in `research/gpu-phase13/AMENDMENTS.md`; pre-check of D24-c5-common with the fix in `research/gpu-phase13/cache/precheck/parity-a1/`; then: preserve attempt 1 in `results/superseded/parity-attempt-1/`, commit, relaunch with START=2 (whole parity campaign rerun, Phase 12 A1 precedent). History: the campaign `chains/final.sh` RAN since 2026-12-06T01:49:36Z (systemd user unit
  `p13chain-final.service`, log `research/gpu-phase13/results/logs/final/chain.txt`, step numbers in the log) on the frozen
  protocol (`results/protocol-freeze.json` sha256 `34428b15cbb9c219ee755c04f6c31621ec17077b0b2e7d59833e62ce928707b7`, commit
  `baa1a56d`; tree `45f54d4e`). Pre-checks before the freeze: negative 164/164, tamper 32/33 (T31's merge-gate miss = the known
  enforcement-test Maglev-probe flake under CPU contention — Strategy Lab Vitest ran concurrently; the campaign runs it alone),
  sandboxed npm test classified (0 unexpected, 0 changed-code failures), Strategy Lab typecheck/lint ok, Vitest failures all in 6
  predeclared data-bounded files, five-book reliability smoke 0 mismatches. Pre-check by-products were moved OUT of the evidence
  tree to the session scratchpad (never evidence). Do not start a second chain; on failure inspect the log, then resume with
  `START=<step>` under an amendment (RUN_COMMANDS.md).