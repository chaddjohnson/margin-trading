# RESEARCH_RECOVERY — D1 downside-protection campaign (D1DP-C)

**Updated:** 2026-12-01T17:18:27Z (UTC, `date -u`). **Assignment 2 part COMPLETE — protocol FROZEN; engineering pilot complete (all PASS); the campaign itself NOT started (awaits the user's Assignment 3 authorization).**

- Program checkpoint (authoritative for Assignment 2): `research/d1-downside-protection/RESEARCH_RECOVERY.md`.
- Protocol `PROTOCOL.md` sha256 `68ac8b336ec9d68ac731c08d5dd89fbc68d6e6700102b17a903744c5e68d8278` **FROZEN 2026-12-01T16:38:11Z** — `results/protocol-freeze.json` sha256 `0992427cd03984f67c116ccdec858b97f6aaa1089d42a636142720dff5dc7996` (commit 960eb6d2; adoption `ad5c9dca…`, code digest `f00f66d7…` over 203 files — re-verified after the storage-guard tools; design records sealed). Preflight PASS with GPU Phase 10 record `9dbf0962…`. Amendments: none.
- **Pilot** (`chains/pilot.sh`, unit d1dpc-pilot-chain, 16:38:32Z → 17:09:09Z; then `chains/guard-test.sh`, unit d1dp-a2-guard-test, 17:14:59Z → 17:16:05Z): 15 official jobs `results/jobs/pilot-*` (D19/D24), all PASS — 45/45 strata; recovery arms stop/term/kill/srv/guard each resumed = reference (7,044 rows); Mode A 1.15× (each = isolated reference, 238,334 rows); compression pilot-P-D19-all 0.0436 with restoration test; 15 bundles; `results/pilot/summary.json`/`summary.md`; ENGINEERING.md §4, EXECUTION_PLAN.md §3–4, READINESS.md (READY for the user's decision).
- **Storage guard**: `tools/d1dp-campaign/storage-guard.ts` + `guarded-launch.sh` (commit f29df096; outside the code closure); records `results/storage/admissions.jsonl`, `guard.jsonl`; every Assignment 3 job launches through `guarded-launch.sh` (RUN_COMMANDS.md).
- Running: nothing (d1dpc-storage-watch exited 17:17:00Z, until-idle).
- Do-not-rerun: the freeze (once); the pilot jobs (JOB_EXISTS); the guard test.
- Next: the user's Assignment 3 authorization (`results/authorization/campaign-launch.json`, committed) → C19 training via RUN_COMMANDS.md; R11 runners before the C19 slice.
- Guards: no search/qualify/select job without `results/authorization/campaign-launch.json` (Assignment 3); the pilot reads
  D19 / D24 only; never FULL or later data.
