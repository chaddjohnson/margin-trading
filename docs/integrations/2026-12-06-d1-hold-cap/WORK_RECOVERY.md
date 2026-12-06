# WORK_RECOVERY — D1 unconditional maximum hold: implementation, GPU Phase 13 acceptance, `main` integration (MSD1 A04 engineering)

## Top screen

- **Updated:** 2026-12-06T00:36:43Z (clock, UTC). **Status: INCOMPLETE.** Engineering part of MSD1 assignment 04 (brief
  `BRIEF.md` here = `research/multi-security-d1-pool/assignment04/brief/BRIEF.md`, sha256 `880864827ef2b0eb…`; §2, §3, §3.1).
  The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-unconditional-max-hold` from `main` `09629c17`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb12).
- **Data:** every data-reading command runs inside `tools/d1-hold-cap/sandbox.sh` — the live checkout read-only with its
  `data/` and `.cache/` hidden; only the seven MSD1 symbols' verified D24 byte-prefix cut files (through 2024-12-31) and
  Priority 3's D19–D24 GDX/VGT cut files are visible. Nothing after 2024-12-31 is readable inside.
- **Current stage:** E2 (CPU reference) complete; next E3 (CUDA port and host path).

## Stages

| Stage | Content | Status |
|---|---|---|
| E1 | worktree, environment, training-only sandbox | complete |
| E2 | CPU reference: `src/d1-hold-cap/{config,book,evaluate,domain}.ts`; `src/d1-pools/{config,evaluate,genome}.ts` (optional `cap`, OFF never serialized); tests `src/d1-hold-cap/tests/` (book 24, pool 7, domain 5) | complete |
| E3 | CUDA `gb_d1.cuh` `d1Book`, `gb.h` (v7, `F_D1_HOLD_CAP` bit 42, `RS_CAP` 14, `GbD1In.capDays` in the former pad), server, layout, encoder, decoder, domain, gate, acceptance capability, compat | not started |
| E4 | GPU Phase 13 acceptance (`research/gpu-phase13/`, tools `tools/gpu-phase13/`) | not started |
| E5 | merge into `main`, push, post-record checks | not started |
