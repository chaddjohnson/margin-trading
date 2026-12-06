# WORK_RECOVERY — D1 unconditional maximum hold: implementation, GPU Phase 13 acceptance, `main` integration (MSD1 A04 engineering)

## Top screen

- **Updated:** 2026-12-06T01:41:05Z (clock, UTC). **Status: INCOMPLETE.** Engineering part of MSD1 assignment 04 (brief
  `BRIEF.md` here = `research/multi-security-d1-pool/assignment04/brief/BRIEF.md`, sha256 `880864827ef2b0eb…`; §2, §3, §3.1).
  The study's own checkpoint is `research/multi-security-d1-pool/RESEARCH_RECOVERY.md` on `research/multi-security-d1-pool`.
- **Where:** branch `feature/d1-unconditional-max-hold` from `main` `09629c17`, TEMPORARY worktree
  `/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (removed at the end; the main checkout stays on the study
  branch). Environment: `scripts/worktree-env.sh` (node_modules copies, generated sources, 0444 mode mirror, gb12).
- **Data:** every data-reading command runs inside `tools/d1-hold-cap/sandbox.sh` — the live checkout read-only with its
  `data/` and `.cache/` hidden; only the seven MSD1 symbols' verified D24 byte-prefix cut files (through 2024-12-31) and
  Priority 3's D19–D24 GDX/VGT cut files are visible. Nothing after 2024-12-31 is readable inside.
- **Current stage:** E1–E3 complete; E4 (GPU Phase 13) tooling written and committed, PRE-CHECKS running (negative 164/164 PASS on the committed tree; tamper and the sandboxed suite running); next: finish the pre-checks, commit, freeze (`python3 -I tools/gpu-phase13/protocol-freeze.py`), launch `chains/final.sh` (RUN_COMMANDS.md).

## Stages

| Stage | Content | Status |
|---|---|---|
| E1 | worktree, environment, training-only sandbox | complete |
| E2 | CPU reference: `src/d1-hold-cap/{config,book,evaluate,domain}.ts`; `src/d1-pools/{config,evaluate,genome}.ts` (optional `cap`, OFF never serialized); tests `src/d1-hold-cap/tests/` (book 24, pool 7, domain 5) | complete |
| E3 | CUDA `gb_d1.cuh` `d1Book`, `gb.h` (v7, `F_D1_HOLD_CAP` bit 42, `RS_CAP` 14, `GbD1In.capDays` in the former pad), server, layout, encoder, domain, gate, acceptance capability (commit `1018c7bf`); quick parity 716/716 synthetic subjects | complete |
| E4 | GPU Phase 13 acceptance (`research/gpu-phase13/`, tools `tools/gpu-phase13/`): protocol + adoption (preflight PASS), tooling (commits `76d628a4`, `a260c529`, `169b7520`); pre-checks: CA pool parity with caps (synthetic + real D24, 0 mismatches), CB census 27/27 planted + 8,830 census exits, MO 83/83, CM GPU = CPU (108 and 85 evaluations), integrity 5/5, negative 164/164, generator dry run S0/S1/S2/P1/P5 PASS | in progress |
| E5 | merge into `main`, push, post-record checks | not started |

## Disclosures

- 2026-12-06: a tooling commit (`e103a51d`, never pushed) accidentally contained pre-check outputs under `research/gpu-phase13/cache`
  and `results/`, including GPU dataset exports derived from real development data (D24 pool doors). It was redone before any
  push (`git reset --soft 1018c7bf`, the artifacts untracked and deleted, ignore rules added for `research/gpu-phase13/{build,cache}`,
  recommitted as `76d628a4`); the orphaned local commit is unreachable from every branch and was never published.
- The compact record keeps only the FUNDED cap exits: a first design also counted virtual cap exits from the books' trades,
  which the official search path does not decode (the CM pre-check showed GPU ≠ CPU on that field); fixed before any freeze.
