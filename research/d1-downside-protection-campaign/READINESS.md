# READINESS — D1 downside-protection campaign, Assignment 3 (revision 2)

Every item must be ✅ before `results/authorization/campaign-launch.json` (the user's Assignment 3 authorization, schema 1,
bound to the revision-2 freeze, sealed and committed) lets any campaign stage run. Status (2026-12-01, after the
revision-2 freeze): **READY — every mandatory pre-launch gate passed** (full `npm test`: 2,138 tests, 2,134 pass, 0 fail, 4 skipped). R11 is now satisfied BEFORE any campaign job (the revision-1 record allowed C19 training without it).

| # | Item | Status | Evidence |
|---|---|---|---|
| R1 | GPU acceptance ACCEPTED and matching the tree | ✅ record `9dbf0962…` VERIFIED; no pinned file changed by revision 2 (no renewal needed); out-of-band pin = record; binary gb10 `1d517e6e…` | `verify-acceptance.sh`; ENGINEERING.md §5 |
| R2 | Revision-2 protocol frozen; adoption re-pinned; preflight PASS | ✅ `results/protocol-freeze-r2.json` `c7ae5054…` supersedes `0992427c…` (revision 1 unchanged); PROTOCOL_R2.md `fe182493…`; adoption (rev 1 kept in `history/`); 35/35 study preflights PASS | AMENDMENTS.md AM1 |
| R3 | Refusals: no acceptance / stale / purpose / Maglev / unauthorized / out-of-order door / FULL / pilot outside D19, D24; revision-1-only freeze; authorization not bound to revision 2 or covering FULL | ✅ | `tests/doors.test.ts`, `tests/freeze.test.ts`, the official gate |
| R4 | Reachable domain covered; precommitted parity subjects | ✅ every T0 r2 / T7V configuration's feature bits ⊆ the accepted domain (tests); the gate's 37 subjects incl. one of each new stratum identical at every session start | `tests/t0coverage.test.ts`, `tests/t7v.test.ts`; pilot attestations |
| R5 | Targeted CPU/GPU parity of the new strata | ✅ D19 384/384, D24 768/768 identical (trades, pool, record, envelope, d1Risk) | `results/parity-r2/` |
| R6 | Correction A (T0) complete and matched | ✅ four disjoint stop-presence strata; exact partition proved; ×3 every count (26,124,000 base) | `tests/t0coverage.test.ts` |
| R7 | Correction B (T7V) executable, budgeted, ordered | ✅ strata, trigger, rounds, matching, selection order; mock end to end | `tests/t7v.test.ts`, `rounds.test.ts`, `orchestration.test.ts` |
| R8 | Budgets, time, storage | ✅ base 117,558,000; T7V 8,708,000; escalation 61,596,000; ceiling 200 M; ≈ 23–32 h expected base; worst-case storage ≈ 165 GB ≤ 260 GB free | EXECUTION_PLAN.md (revision 2) |
| R9 | Storage guard and compression for every revision-2 job kind | ✅ admission sizes search parts from sealed records, qualification 4 GiB, slices 1 GiB; watchdog; compression with restoration test | `tools/d1dp-campaign/storage-guard.ts`, `compress-archive.py` |
| R10 | Stage commands, sealed write-once records, deterministic job ids | ✅ search / round / refine-plan / qualify / t7v-trigger / select / slice / sequential / catalog; parts read from sealed records | `main.ts`, `plan.ts` |
| R11 | Slice, sequential, catalog runners; validation interface; orchestration | ✅ implemented and tested (synthetic end to end; SL-D24 on real GPU rows); validation refuses without an Assignment 4 FULL authorization | `slice.ts`, `sequential.ts`, `catalog.ts`, `validation.ts`, `orchestrate.ts`; `results/pilot/slice-engineering.json` |
| R12 | The lot-45 report schema frozen | ✅ unchanged | `FINAL_EVALUATION_PLAN.md`, `schemas/lot45-episode.schema.json` |
| R13 | The user's authorization | ✅ Assignment 3 brief §0, §6 ("explicitly authorizes Assignment 3 under these conditions") → `results/authorization/campaign-launch.json` after these checks | the brief |

---

# Assignment 2 readiness (preserved)

# READINESS — D1 downside-protection campaign, for Assignment 3 (the folds)

Every item must be ✅ before `results/authorization/campaign-launch.json` (the user's launch authorization, committed) lets
the runner start a search job. Status at the end of Assignment 2: **READY FOR THE USER'S ASSIGNMENT 3 DECISION — not blocked.** The acceptance is current (record `9dbf0962…` matches the tree) and every track (45 strata) is complete and reachable. R1–R10 and R12 are ✅. R11 (the fold-slice, sequential, catalog and validation runners) is staged engineering: it gates the C19 slice (stage 3), not C19 training. R13 is the user's decisions.

| # | Item | Status | Evidence |
|---|---|---|---|
| R1 | GPU acceptance ACCEPTED for the campaign code (protocol v4: RC 3 + T1V + per-book risk), record matching the tree | ✅ ACCEPTED 2026-12-01T16:09:36Z, record `9dbf0962…`, binary gb10 `1d517e6e…`; verifier with rebuild and device VERIFIED; out-of-band pin; live gate OPEN | `config/gpu-backend/acceptance.json` (study research/gpu-phase10), out-of-band pin, `verify-acceptance.sh` VERIFIED |
| R2 | The campaign protocol frozen; the adoption manifest passes the preflight (optimization, gpu-required) | ✅ frozen 2026-12-01T16:38:11Z (`protocol-freeze.json` `0992427c…`, PROTOCOL.md `68ac8b33…`, code digest `f00f66d7…`); preflight PASS | `results/protocol-freeze.json`, `npm run research-preflight -- --study research/d1-downside-protection-campaign` |
| R3 | The official runner refuses: no acceptance, a stale record, a wrong purpose, Maglev, an unauthorized search, an out-of-order door, FULL, the pilot outside D19/D24 | ✅ | `tests/doors.test.ts`; the CLI refused before the record; the official gate's own negative suite (Phase 10 E3) |
| R4 | Reachable domain covered by the server (every RC 3 / T1V structure) and precommitted RC 3 parity subjects at every session start | ✅ Phase 10 A1: ≥ 40,000 campaign genomes over every stratum, 0 mismatches; the live gate ran 29 parity subjects identical at every pilot session start, including the 11 campaign subjects | `domain.ts d1dpCampaignDomain` (39 bits); `stages.ts campaignParitySubjects` (11 subjects with d1Risk) |
| R5 | The campaign mini-optimization GPU = CPU, deterministic, resumable after stop / unit kill / server kill / worker exit | ✅ A4c: GPU = CPU on 14,049 evaluations; serial = 8 workers; stop, unit kill, server kill and worker exit each resumed = uninterrupted; Q2 0 differing | Phase 10 A4c, Q2 |
| R6 | Accepted-GPU replay of the 7,125 screening configurations = the sealed CPU evidence | ✅ 7,125 / 7,125 identical, 0 differing (`replay.json` `ada7b3ca…`) | `research/d1-downside-protection/results/screening-replay/replay.json` |
| R7 | Pilot: every stratum reachable (45), informed and refinement paths, the qualification instrument end to end, recovery arms identical (graceful stop, SIGTERM, unit SIGKILL, GPU-server SIGKILL), Mode A concurrency measured, compression with restoration test, per-job bundles | ✅ 45/45 strata reached; informed, refinement and qualification paths ran; stop, SIGTERM, unit SIGKILL, GPU-server SIGKILL and the **storage-guard stop** each resumed = reference (7,044 rows); Mode A 1.15 ×, each job = its isolated reference; compression ratio 0.0436 with the restoration test; 15 bundles | `results/pilot/summary.json`, `compare-*.json`, `results/storage/ARCHIVE_MANIFEST.jsonl`, `results/bundles/BUNDLES.jsonl` |
| R7a | Host-worker kill and resume | ✅ by design (see evidence) | an official session refuses fault injection by design and host workers are threads of the job process (an OS kill of one is the process kill, arm `kill`); the worker-exit arm runs in GPU Phase 10 on the same campaign lane code (`cmini-wkexit`, resumed = uninterrupted reference) |
| R8 | Budgets, time and storage projections from measured pilot rates (base, expected, escalation; requested vs unique vs cached vs device) | ✅ `EXECUTION_PLAN.md` §3: base caps 54.1 h single job (≈ 47 h in Mode A), expected 21.7–29.8 h, escalation +26.4 h; storage 557.7 GB uncompressed / 24.3 GB compressed at caps; cache hits 0.4 % | `EXECUTION_PLAN.md` |
| R9 | Storage: free disk ≥ the first fold's projected archive bytes × 1.5 + 40 GB guard + compression headroom; the compression procedure tested | ✅ C19 at caps 93.5 GB × 1.5 + 40 GiB + 2.1 GB = 185.3 GB ≤ 260.8 GB free (17:09Z). The guard is implemented (`tools/d1dp-campaign/storage-guard.ts`, `guarded-launch.sh`) and tested live (`chains/guard-test.sh`): admission admit/refuse, watchdog stop and resume = reference | `EXECUTION_PLAN.md` §3 |
| R10 | Stage commands: search (broad / refine / informed), refine-plan, qualify, select; seeds per lane kind; sealed write-once records | ✅ (code; refine-plan/select/qualify on real fold records first run in Assignment 3) | `main.ts`, `fold.ts`, `select.test.ts`, `outcome.test.ts`; pilot Q-D19 |
| R11 | Fold slice evaluation, the sequential verdict, the catalog freeze, validation and the final evaluation runners | ⏳ later | to be implemented and tested on development doors before their stage (slice/sequential before C21 training; catalog/validation before Assignment 4); the door guard already enforces their order |
| R12 | The lot-45 diagnostic report schema frozen before launch | ✅ | `research/d1-downside-protection/FINAL_EVALUATION_PLAN.md`, `schemas/lot45-episode.schema.json` |
| R13 | User decisions before launch | ⏳ | (a) authorize Assignment 3 and its compute; (b) optional stricter participation gate — none proposed; (c) storage: per-job compression (D3) suffices for the projected peak — the pending `cleanup/storage-2026-11-30` package stays the user's separate decision |
