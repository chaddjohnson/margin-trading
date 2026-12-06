# WORK_RECOVERY — D1 unconditional maximum hold: implementation, GPU Phase 13 acceptance, `main` integration (MSD1 A04 engineering)

## Top screen

- **Updated:** 2026-12-06T14:42:35Z (clock, UTC). **Status: INCOMPLETE.** Engineering part of MSD1 assignment 04 (brief
  `BRIEF.md` here = `research/multi-security-d1-pool/assignment04/brief/BRIEF.md`, sha256 `880864827ef2b0eb…`; §2, §3, §3.1).
  The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-unconditional-max-hold` from `main` `09629c17`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb12).
- **Data:** every data-reading command runs inside `tools/d1-hold-cap/sandbox.sh` — the live checkout read-only with its
  `data/` and `.cache/` hidden; only the seven MSD1 symbols' verified D24 byte-prefix cut files (through 2024-12-31) and
  Priority 3's D19–D24 GDX/VGT cut files are visible. Nothing after 2024-12-31 is readable inside.
- **Current stage:** E5 — `main` integration. E4 COMPLETE: record `config/gpu-backend/acceptance.json` sha256 `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361` ACCEPTED 2026-12-06T14:28:19Z (80 gates, 75 evidence files; source `351def41`, record commit `8530a48b`); out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase13-50f66897.json`; post-record checks (`research/gpu-phase13/results/post-record/`, tooling `99aae0f6`): VERIFIED --rebuild --device, record-in-force tests 96/96, 10 live gates open (4 with caps), 2 refusals, the sandboxed suite 0 unexpected. Docs: REPORT.md, VERIFICATION.md, RUN_COMMANDS.md here; CLAUDE.md, docs/gpu/README.md, D1_POOLS.md, FEATURE_MATRIX.md. Next: push this branch; `--no-ff` merge into `main` (origin/main `09629c17`) in this worktree; final-main checks (`research/gpu-phase13/results/final-main/`); fast-forward push; then R0 on the research branch. Amendments A1–A3 (AMENDMENTS.md). History: the campaign `chains/final.sh` RAN since 2026-12-06T01:49:36Z (systemd user unit
  `p13chain-final.service`, log `research/gpu-phase13/results/logs/final/chain.txt`, step numbers in the log) on the frozen
  protocol (`results/protocol-freeze.json` sha256 `34428b15cbb9c219ee755c04f6c31621ec17077b0b2e7d59833e62ce928707b7`, commit
  `baa1a56d`; tree `45f54d4e`). Pre-checks before the freeze: negative 164/164, tamper 32/33 (T31's merge-gate miss = the known
  enforcement-test Maglev-probe flake under CPU contention — Strategy Lab Vitest ran concurrently; the campaign runs it alone),
  sandboxed npm test classified (0 unexpected, 0 changed-code failures), Strategy Lab typecheck/lint ok, Vitest failures all in 6
  predeclared data-bounded files, five-book reliability smoke 0 mismatches. Pre-check by-products were moved OUT of the evidence
  tree to the session scratchpad (never evidence). Do not start a second chain; on failure inspect the log, then resume with
  `START=<step>` under an amendment (RUN_COMMANDS.md).