# RESEARCH_RECOVERY — D1 downside-protection campaign (D1DP-C)

**Updated:** 2026-12-01T17:58:06Z (UTC, `date -u`). **Assignment 3: INCOMPLETE — stage A3-S1 (pre-launch engineering: corrections A/B, R11 runners). No campaign search job has started. No job is running.**

- **Brief:** `research/d1-downside-protection/brief/ASSIGNMENT_03.md` sha256 `8d59ba3f8f5a461472f59c7b340c54ff3533050fef507808804b5f05dd3b8436` (234 lines, read in full; the user's file, copied unchanged).
- **Authority now:** PROTOCOL.md rev 1 `68ac8b33…` FROZEN by `results/protocol-freeze.json` `0992427c…` (code digest `f00f66d7…`); AMENDMENTS.md: none yet. Rev 2 (corrections A/B + R11) is being prepared as an append-only amendment + superseding freeze (rev-1 records are never edited).
- **Verified at start (17:52–17:57Z):** HEAD `54e2bf2e` = origin (ls-remote); worktrees: main checkout + the Strategy Lab release worktree (locked, not ours); no research job/unit running (only strategy-lab.service); GPU RTX 5090 `GPU-ae5f222c…` idle; 243 GB free; acceptance `9dbf0962…` ACCEPTED, `verify-acceptance.sh` VERIFIED, binary gb10 `1d517e6e…` present, out-of-band pin `acceptance-gpu-phase10-9dbf0962.json` sha256 = record; campaign preflight PASS; campaign seals 5/5; program seals 11 verified; plan (rev 1) 867 lanes / 111,027,000 cap, escalation 510 lanes / 54,162,000.
- **Acceptance scope finding:** `src/d1dp-campaign/**` is in no acceptance pin (cpu 101 / cuda 7 / host 12 / policy 29 files); `domain.ts d1dpCampaignDomain` (pinned) already enumerates every RC 2 family × gate × activation × every RC 3 variant combination (incl. T1V × A3 × restriction), so T0 rev 2 and T7V are inside the accepted device domain. To be re-verified after the code is final.
- **Do not:** rerun the rev-1 freeze, the pilot, the guard test; edit any rev-1 sealed record; open FULL/post-2024 data; start any search before the rev-2 freeze + committed authorization.
- **Next:** implement A3-S1 (see plan below), then the rev-2 freeze, preflight report, authorization, C19.

## Assignment 3 plan (A3)

| Stage | Status | What |
|---|---|---|
| A3-S0 setup/verification | complete | brief copied; state verified (above) |
| A3-S1 engineering: T0 4 strata (rev 2), T7V track, rounds/mirroring, trigger stage, final T0 reference, slice, sequential, catalog, validation interface, authorization schema, superseding freeze; tests | in progress | src/d1dp-campaign/** |
| A3-S2 amendment AM1, PROTOCOL_R2.md, adoption, design records, rev-2 freeze | not started | |
| A3-S3 acceptance-impact verification, targeted GPU parity for T0 r2 / T7V, tests, preflights | not started | |
| A3-S4 preflight report, authorization committed, push | not started | |
| A3-S5 C19 → slice → C21 → slice → C23 → slice → sequential → C24 → catalog | not started | |
| A3-S6 reports, ZIP, push | not started | |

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
