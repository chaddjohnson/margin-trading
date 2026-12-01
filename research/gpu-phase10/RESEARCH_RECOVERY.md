# RESEARCH_RECOVERY — GPU Phase 10: acceptance for the D1 downside-protection campaign evaluator (INCOMPLETE)

**Updated:** 2026-12-01T06:32:50Z (UTC, `date -u`). **INCOMPLETE — preparing the campaign.**

- Task: the D1 downside-protection program's Assignment 2 (`brief/BRIEF.md`); the program checkpoint that owns this study
  is `research/d1-downside-protection/RESEARCH_RECOVERY.md`.
- Branch: `research/d1-downside-protection` (main checkout). Record in force: Phase 9 `9ebb33ce…` (STALE on this branch).
- Protocol: `PROTOCOL.md`; adoption `STANDARD_ADOPTION.json` (preflight PASS, diagnostic).
- Running: nothing.
- Next: commit → `tools/gpu-phase10/baseline.ts` → restore + edge subjects → commit records → `protocol-freeze.py` →
  launch `chains/final.sh` (RUN_COMMANDS.md).

## Guards

- Do not read FULL or any door after 2024-12-31 (the door opener refuses).
- The chain's jobs refuse to be recreated (JOB_EXISTS); resume a broken chain with START=<step> after diagnosis.
- Never edit `chains/*.sh` while the chain runs; never edit the campaign lane files (`src/d1dp-campaign/{search,space,
  tracks,fitness,lanes,budget,stages}.ts`) while the campaign mini steps run.
