# RESEARCH_RECOVERY — D1 downside-protection campaign (D1DP-C)

**Updated:** 2026-12-01T18:46:43Z (UTC, `date -u`). **Assignment 3: INCOMPLETE — stage A3-S5 (the campaign) starting: the orchestrator is being launched at C19.** Pre-launch stages A3-S0…S4 complete and pushed (`fb2cdbd5` = origin).

- **Brief:** `research/d1-downside-protection/brief/ASSIGNMENT_03.md` sha256 `8d59ba3f8f5a461472f59c7b340c54ff3533050fef507808804b5f05dd3b8436`.
- **Authority (active):** `PROTOCOL_R2.md` sha256 `fe1824931f4959104254067c09b0361ac1c15860e6b37bd9b967a6a40cd3246c`, frozen by `results/protocol-freeze-r2.json` sha256 `c7ae5054500cce9047bb5082b94fd9a28097d75eda80a28157eb7c928db9dacd` (supersedes revision 1 `0992427c…`; code digest `9fbde500d6cb75791be687e780e29bbcbc0090aaf12860826d8d1a0ab50849fb`); AMENDMENTS.md head **AM1**; launch authorization `results/authorization/campaign-launch.json` (schema 1, ceiling 200,000,000 requested) sealed + committed (`fb2cdbd5`).
- **GPU:** acceptance `9dbf0962…` ACCEPTED, VERIFIED after revision 2 (no pinned file changed); targeted parity D19 384/384, D24 768/768.
- **Running:** the orchestrator unit `d1dp-a3-orch` (log `results/logs/orchestrator.txt`; status `results/logs/orchestrator-status.json`; events `results/orchestrator/events.jsonl`) and the campaign job units `d1dpc-<job>` it launches through `guarded-launch.sh` (watchdog `d1dpc-storage-watch`).
- **How to check:** `systemctl --user list-units 'd1dp*' --plain`; `cat results/logs/orchestrator-status.json`; `tail results/orchestrator/events.jsonl`; `node --no-maglev --experimental-transform-types src/d1dp-campaign/main.ts next --all`.
- **If interrupted:** never start a second orchestrator while job units are active (it waits for orphans anyway). Relaunch: `tools/d1-downside-protection/launch.sh d1dp-a3-orch $PWD/research/d1-downside-protection-campaign/results/logs/orchestrator.txt -- /home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/d1dp-campaign/orchestrate.ts` (it resumes incomplete jobs with --resume from their archives). Stop gracefully: `touch results/logs/orchestrator.stop` (remove it before a relaunch).
- **Do not:** rerun or edit any sealed record (both freezes, design, design-r2, pilot, authorization, every search / round / qualification / trigger / selection / slice record); open FULL or post-2024 data; edit the code closure or PROTOCOL_R2 / adoption / AMENDMENTS without a recorded amendment (every stage refuses dirty code); merge into main.

## Assignment 3 stage table

| Stage | Status | What / records |
|---|---|---|
| A3-S0 setup/verification | complete | brief copied; state verified (17:52–17:57Z) |
| A3-S1 engineering (corrections A/B, R11, freeze chain, orchestrator) | complete (`cf89a70f`) | 204/204 campaign + RC 3 tests; tsc 0; ESLint 0 errors |
| A3-S2 revision-2 freeze + targeted parity | complete (`0a1c37af`) | freeze-r2 `c7ae5054…`; parity-r2 D19 384/384, D24 768/768 |
| A3-S3 engineering pilot (official path), npm test, preflights | complete (`a7ca7719`) | P2-D19-new, P2-D24-new, P2-D24-informed, SL-D24 all pass; npm test 2,138/2,134/0 fail/4 skip; 35/35 preflights |
| A3-S4 authorization, push | complete (`fb2cdbd5`, remote = local) | `results/authorization/campaign-launch.json` |
| A3-S5 campaign C19 → slice → C21 → slice → C23 → slice → sequential → C24 → catalog | **running (orchestrator)** | per-cutoff records under `results/` |
| A3-S6 reports, ZIP, push | not started | |

## Constants

- Seeds: lane keys `<cutoff>/<kind>/<stratum>/R<n>` in the campaign namespace; replicates from R201 (`budget.ts roundReplicates`).
- Budgets: base 117,558,000; T7V 8,708,000; escalation 61,596,000; ledger ceiling 200,000,000 requested.
- Data: training C19 D19 (≤ 2019-12-31), C21 D21, C23 D23, C24 D24 (≤ 2024-12-31); slices D21, D23, D24; never FULL.

---

# Assignment 2 checkpoint (preserved)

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
