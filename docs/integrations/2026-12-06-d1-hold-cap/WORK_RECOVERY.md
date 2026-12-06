# WORK_RECOVERY — D1 unconditional maximum hold: implementation, GPU Phase 13 acceptance, `main` integration (MSD1 A04 engineering)

## Top screen

- **Updated:** 2026-12-06T10:58:49Z (clock, UTC). **Status: INCOMPLETE.** Engineering part of MSD1 assignment 04 (brief
  `BRIEF.md` here = `research/multi-security-d1-pool/assignment04/brief/BRIEF.md`, sha256 `880864827ef2b0eb…`; §2, §3, §3.1).
  The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-unconditional-max-hold` from `main` `09629c17`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb12).
- **Data:** every data-reading command runs inside `tools/d1-hold-cap/sandbox.sh` — the live checkout read-only with its
  `data/` and `.cache/` hidden; only the seven MSD1 symbols' verified D24 byte-prefix cut files (through 2024-12-31) and
  Priority 3's D19–D24 GDX/VGT cut files are visible. Nothing after 2024-12-31 is readable inside.
- **Current stage:** E4 — campaign ATTEMPT 3 = the resume from step 5 (`START=5`, systemd user unit `p13chain-final.service`, same log `research/gpu-phase13/results/logs/final/chain.txt` — attempt 3 starts at the LAST line "skip 1") on the commit of amendment A2 (`research/gpu-phase13/AMENDMENTS.md`: attempt 2 passed steps 2–4 — parity 408 runs 0 mismatches, A1/PA/CA summaries pass — and stopped at step 5, gate D1, on the identity tool's copied Phase 12 count 38; the protocol's and the generator's D1 is 31 + 29, no FULL; 31/31 and 29/29 identical, recomputed independently; failed record in `results/superseded/dataset-identity-attempt-1/`). Attempt 1 (amendment A1): stopped at step 4 on the CA same-instant census; its parity evidence in `results/superseded/parity-attempt-1/`. Steps 1–4 kept (step 1 gb13 `376a4dc5…`, `final-binary.json` `64dcdaf1…`; steps 2–4 = attempt 2 on `ba1234c0`). History: the campaign `chains/final.sh` RAN since 2026-12-06T01:49:36Z (systemd user unit
  `p13chain-final.service`, log `research/gpu-phase13/results/logs/final/chain.txt`, step numbers in the log) on the frozen
  protocol (`results/protocol-freeze.json` sha256 `34428b15cbb9c219ee755c04f6c31621ec17077b0b2e7d59833e62ce928707b7`, commit
  `baa1a56d`; tree `45f54d4e`). Pre-checks before the freeze: negative 164/164, tamper 32/33 (T31's merge-gate miss = the known
  enforcement-test Maglev-probe flake under CPU contention — Strategy Lab Vitest ran concurrently; the campaign runs it alone),
  sandboxed npm test classified (0 unexpected, 0 changed-code failures), Strategy Lab typecheck/lint ok, Vitest failures all in 6
  predeclared data-bounded files, five-book reliability smoke 0 mismatches. Pre-check by-products were moved OUT of the evidence
  tree to the session scratchpad (never evidence). Do not start a second chain; on failure inspect the log, then resume with
  `START=<step>` under an amendment (RUN_COMMANDS.md).