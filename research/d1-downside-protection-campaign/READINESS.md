# READINESS — D1 downside-protection campaign, for Assignment 3 (the folds)

Every item must be ✅ before `results/authorization/campaign-launch.json` (the user's launch authorization, committed) lets
the runner start a search job. Status at the end of Assignment 2: {{READY_STATE}}.

| # | Item | Status | Evidence |
|---|---|---|---|
| R1 | GPU acceptance ACCEPTED for the campaign code (protocol v4: RC 3 + T1V + per-book risk), record matching the tree | {{R1}} | `config/gpu-backend/acceptance.json` (study research/gpu-phase10), out-of-band pin, `verify-acceptance.sh` VERIFIED |
| R2 | The campaign protocol frozen; the adoption manifest passes the preflight (optimization, gpu-required) | {{R2}} | `results/protocol-freeze.json`, `npm run research-preflight -- --study research/d1-downside-protection-campaign` |
| R3 | The official runner refuses: no acceptance, a stale record, a wrong purpose, Maglev, an unauthorized search, an out-of-order door, FULL, the pilot outside D19/D24 | ✅ | `tests/doors.test.ts`; the CLI refused before the record; the official gate's own negative suite (Phase 10 E3) |
| R4 | Reachable domain covered by the server (every RC 3 / T1V structure) and precommitted RC 3 parity subjects at every session start | {{R4}} | `domain.ts d1dpCampaignDomain` (39 bits); `stages.ts campaignParitySubjects` (11 subjects with d1Risk) |
| R5 | The campaign mini-optimization GPU = CPU, deterministic, resumable after stop / unit kill / server kill / worker exit | {{R5}} | Phase 10 A4c, Q2 |
| R6 | Accepted-GPU replay of the 7,125 screening configurations = the sealed CPU evidence | {{R6}} | `research/d1-downside-protection/results/screening-replay/replay.json` |
| R7 | Pilot: every stratum reachable (45), informed and refinement paths, the qualification instrument end to end, recovery arms identical (graceful stop, SIGTERM, unit SIGKILL, GPU-server SIGKILL), Mode A concurrency measured, compression with restoration test, per-job bundles | {{R7}} | `results/pilot/summary.json`, `compare-*.json`, `results/storage/ARCHIVE_MANIFEST.jsonl`, `results/bundles/BUNDLES.jsonl` |
| R7a | Host-worker kill and resume | {{R7a}} | an official session refuses fault injection by design and host workers are threads of the job process (an OS kill of one is the process kill, arm `kill`); the worker-exit arm runs in GPU Phase 10 on the same campaign lane code (`cmini-wkexit`, resumed = uninterrupted reference) |
| R8 | Budgets, time and storage projections from measured pilot rates (base, expected, escalation; requested vs unique vs cached vs device) | {{R8}} | `EXECUTION_PLAN.md` |
| R9 | Storage: free disk ≥ the first fold's projected archive bytes × 1.5 + 40 GB guard + compression headroom; the compression procedure tested | {{R9}} | `EXECUTION_PLAN.md` §3 |
| R10 | Stage commands: search (broad / refine / informed), refine-plan, qualify, select; seeds per lane kind; sealed write-once records | ✅ (code; refine-plan/select/qualify on real fold records first run in Assignment 3) | `main.ts`, `fold.ts`, `select.test.ts`, `outcome.test.ts`; pilot Q-D19 |
| R11 | Fold slice evaluation, the sequential verdict, the catalog freeze, validation and the final evaluation runners | ⏳ later | to be implemented and tested on development doors before their stage (slice/sequential before C21 training; catalog/validation before Assignment 4); the door guard already enforces their order |
| R12 | The lot-45 diagnostic report schema frozen before launch | ✅ | `research/d1-downside-protection/FINAL_EVALUATION_PLAN.md`, `schemas/lot45-episode.schema.json` |
| R13 | User decisions before launch | ⏳ | (a) authorize Assignment 3 and its compute; (b) optional stricter participation gate — none proposed; (c) storage: per-job compression (D3) suffices for the projected peak — the pending `cleanup/storage-2026-11-30` package stays the user's separate decision |
