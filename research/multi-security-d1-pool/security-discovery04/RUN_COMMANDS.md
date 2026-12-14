# MSD1-SD04 — Run commands

Working directory: the repository root. Every command that evaluates runs as `node --no-maglev`. Official commands start
through the official wrapper:

```bash
GPU_POLICY_PURPOSE=official-optimization node --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/security-discovery04 src/multi-security-d1-pool-sd04/main.ts <command>
```

(below: `SD4 <command>` abbreviates that line). Long stages run inside `msd1.slice` as `systemd-run --user` units
(absolute node path; see the chain script under `tools/multi-security-d1-pool/sd04/`).

## Preparation (no official evaluation)

```bash
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/sd04/errata_audit.ts
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool-sd04/tests/*.test.ts
python3 -I tools/multi-security-d1-pool/sd04/write_adoption.py "$PWD" <readAt UTC> <adoptedAt UTC>
npm run research-preflight -- --study research/multi-security-d1-pool/security-discovery04
SD4 plan
SD4 freeze
```

## Pilot and sizing

```bash
SD4 pilot negative
SD4 pilot pilot-D19
SD4 pilot pilot-D24
SD4 pilot pilot-D19-rerun
SD4 pilot pilot-D24-rerun
SD4 pilot pilot-D19-stop
SD4 size
```

## Campaign (per cutoff C19, C21, C23, C24 in this order; each output committed before the next step)

```bash
SD4 round --cutoff C --round A
SD4 plan-b --cutoff C
SD4 round --cutoff C --round B
SD4 plan-c --cutoff C
SD4 round --cutoff C --round C
SD4 select --cutoff C
SD4 reproject --cutoff C
```

As run (with times, units and job counts): appended below as the stages complete.

## As run (2026-12-12, UTC)

| Step | Command (repository root) | Unit / time | Outcome |
|---|---|---|---|
| Freeze | `SD4 freeze` | interactive, before 16:05Z | sealed `results/protocol-freeze.json` (`c9430f05…`), commit `e2f13d76` |
| Pilot chain, 1st | `tools/multi-security-d1-pool/launch.sh sd04-pilot <abs log> -- /bin/bash <abs>/tools/multi-security-d1-pool/sd04/pilot_chain.sh` | `sd04-pilot.service`, 16:05:29Z → 16:07:34Z | negative, pilot-D19 (21.9 s), pilot-D24 (42.9 s), D19-rerun (12.8 s), D24-rerun (25.8 s) sealed; pilot-D19-stop failed closed (incident I1, AM1) |
| Code amendment | commit `7b1a5544` (AM1: stop test in calls of 64, job `sd04-pilot-D19-stop-r2`), then `SD4 code-amendment --id A1 --why "…"` | interactive 16:09:46Z | `results/amendments/A1.json` (code `3d21400c…` → `c75e7e0d…`), commit `cb2f47c3` |
| Pilot chain, 2nd | `tools/multi-security-d1-pool/launch.sh sd04-pilot2 <abs log> -- /bin/bash <abs>/tools/multi-security-d1-pool/sd04/pilot_chain.sh` (sealed steps skipped) | `sd04-pilot2.service`, 16:09:50Z → 16:10:18Z | pilot-D19-stop sealed (stopped at 192 fresh, duplicate refused, resumed identical); `size` → **STOP** |
| Compression at close | `python3 -I tools/multi-security-d1-pool/sd04/jobzstd_sd04.py compress --repo $PWD --prefix sd04-pilot --actions research/multi-security-d1-pool/security-discovery04/storage/JOB_ACTIONS.jsonl --scratch $PWD/.cache/msd1-sd04-restore` | interactive | 6 archives zstd, verified, restore-tested |
| Diagnostics (no evaluation) | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --max-old-space-size=12288 --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/sd04/door_timing.ts`; `… tools/multi-security-d1-pool/sd04/options.ts`; `… tools/multi-security-d1-pool/sd04/listings.ts` | interactive | `analysis/door-timing.json`, `analysis/options.json`, POOL_BANKS.md, RANKINGS.md, `analysis/subsets.csv`, `analysis/pool-banks.json` |
| Campaign | — | — | **not launched** (sizing STOP; owner decision S4-1 in `NEXT.md`) |

The pilot chain's log and status file are `logs/pilot-chain.log` and `logs/pilot-status.jsonl` (git-ignored); committed
copies: `evidence/pilot/pilot-chain.log.txt`, `evidence/pilot/pilot-status.jsonl`.

## Verification and handoff

- Final checks: the commands in `VERIFY.md` §2 (logs in `evidence/final/`).
- Study checksums: `sha256sum -c CHECKSUMS.sha256` inside `security-discovery04/` (every committed study file except
  `CHECKSUMS.sha256` and `bundle/`).
- Handoff ZIP: `tools/multi-security-d1-pool/sd04/bundle_sd04.sh <empty scratch dir> <commit>`, then copy the ZIP into
  `bundle/` (its manifest is verified on two fresh extractions; a third check after the copy).

## AM4 continuation (PROTOCOL-1.2.0.md §6–§7; 2026-12-12, UTC)

Official (as above, via `officialRunner.ts`): `freeze-am4`, `size-am4` (sealed GO, `results/plan/sizing-AM4.json`). Then,
from the repository root (`$NODE` = `node --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288`):

| Step | Command | Output |
|---|---|---|
| Independent sizing check | `python3 -I tools/multi-security-d1-pool/sd04/sizing_check.py --record AM4` | `evidence/am4/sizing-independent.json` (90/90) |
| Recon fixture (pre-campaign) | `GPU_POLICY_PURPOSE=diagnostic $NODE tools/multi-security-d1-pool/sd04/recon.ts fixture` | `evidence/am4/recon-fixture.json` |
| Tool fixtures | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test tools/multi-security-d1-pool/sd04/tests/*.test.ts` | `evidence/am4/gates/tools-tests.log.txt` |
| Campaign (controller) | `tools/multi-security-d1-pool/launch.sh sd04-campaign $PWD/research/multi-security-d1-pool/security-discovery04/logs/campaign.log -- /bin/bash tools/multi-security-d1-pool/sd04/campaign.sh` | every campaign record; `evidence/am4/campaign-status.jsonl` |

The controller runs, per cutoff: `main.ts round --cutoff C --round A --limit 1 --resume --drop-datasets` → `recon.ts r1a
--cutoff C` (C21: `replay.ts replay --fold C19` → `recon.ts r2`, one more `--limit 1` job while pending) → `round --round
A` (the rest) → `jobzstd_sd04.py compress --prefix sd04-C-A-` + `results/C/A/job-records.tar.zst` → `replay.ts replay-all
--fold <previous> --workers 6` (C21+) → `plan-b` → `round --round B --limit 1` until `recon.ts r1b --cutoff C` has subjects →
`round --round B` → close → `plan-c` → `round --round C` → close → `dataset_close.py --door D --cutoff C` → `select` →
`reproject --cutoff C`; then `replay.ts chains`. Each step is committed (only the campaign paths) and verified before the
next. Its exact source is `tools/multi-security-d1-pool/sd04/campaign.sh`.

### AM4 stop and resume (2026-12-12, UTC)

- **As run:** the controller started at 22:05:15Z. Its first step, `round --cutoff C19 --round A --limit 1 --resume
  --drop-datasets`, sealed one job and then exited 3 at the post-round reprojection (60.17 h > 53.0 h). The controller
  stopped at "A1 C19" (`evidence/am4/campaign-status.jsonl`). R1a was then run by hand with the controller's own command
  (`GPU_POLICY_PURPOSE=diagnostic $NODE tools/multi-security-d1-pool/sd04/recon.ts r1a --cutoff C19`) and is sealed. A
  relaunch treats it as done.
- **Stop check:** `python3 -I -B tools/multi-security-d1-pool/sd04/stop_check.py $PWD` →
  `evidence/am4/stop/stop-check.log.txt`. Other checks: `evidence/am4/stop/*.log.txt` (`continuation-am4/VERIFY.md`).
- **Resume (only after the owner's decision D1, `continuation-am4/NEXT.md` §3):** record the owner's words in
  `AMENDMENTS.md`, commit, check that `systemctl --user is-active sd04-campaign` is not active, then use the same command
  as the first launch:
  `tools/multi-security-d1-pool/launch.sh sd04-campaign $PWD/research/multi-security-d1-pool/security-discovery04/logs/campaign.log -- /bin/bash tools/multi-security-d1-pool/sd04/campaign.sh`
  (unsandboxed; it appends to the same log). The controller skips every sealed step and continues with the rest of C19
  round A.
- **Stop handoff ZIP:** `tools/multi-security-d1-pool/sd04/bundle_sd04_am4.sh <empty scratch dir> <commit>`, then copy the
  ZIP into `bundle/` (`continuation-am4/DELIVERY.md`).

## AM4 resumed campaign and completion (owner decision S6-1 = D1; 2026-12-13 → 2026-12-14, UTC)

All commands run from the repository root. `$NODE` is as in the AM4 section above. Diagnostic tools run with
`GPU_POLICY_PURPOSE=diagnostic` (never official, never scoring). Logs under `logs/` are git-ignored.

| Step | Command | Output |
|---|---|---|
| Record the owner's decision | append the owner's words to `AMENDMENTS.md` ("AM4 owner decision S6-1"), commit `ef14325a` | `AMENDMENTS.md` |
| Controller relaunch (2026-12-13T06:30:37Z) | `tools/multi-security-d1-pool/launch.sh sd04-campaign $PWD/research/multi-security-d1-pool/security-discovery04/logs/campaign.log -- /bin/bash tools/multi-security-d1-pool/sd04/campaign.sh` (unchanged; unit `sd04-campaign` in `msd1.slice`) | every C19–C24 round, reconciliation, compression, replay, selection and reprojection record; `evidence/am4/campaign-status.jsonl` |
| Per-cutoff analysis (after each sealed selection) | `GPU_POLICY_PURPOSE=diagnostic $NODE tools/multi-security-d1-pool/sd04/analysis.ts cutoff --cutoff <C>` (inside `systemd-run --user --scope -q -p MemoryMax=16G -p MemorySwapMax=0`) | `analysis/<C>.json`, `analysis/<C>-tested.json.gz`; fails closed unless it reproduces the sealed selection |
| Chains rerun (after the controller's exit 134, heap only; AMENDMENTS "AM4 as-run: chains heap") | `tools/multi-security-d1-pool/launch.sh sd04-chains $PWD/research/multi-security-d1-pool/security-discovery04/logs/chains-rerun.log -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic <node> --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=24576 tools/multi-security-d1-pool/sd04/replay.ts chains` | `results/chronology/chains.json.gz` (sealed) |
| Controller relaunch (2026-12-14T16:17Z) | the same controller command as above | "controller complete" (every step skipped as sealed) |
| Final analysis | `GPU_POLICY_PURPOSE=diagnostic $NODE tools/multi-security-d1-pool/sd04/analysis.ts final` | `analysis/rankings.json`, `analysis/exports.json` |
| C24 export replays | `tools/multi-security-d1-pool/launch.sh sd04-exports <log> -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic <node> --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288 tools/multi-security-d1-pool/sd04/export_replay.ts run` | `results/exports/C24.json` (sealed) |
| Generated reports | `GPU_POLICY_PURPOSE=diagnostic $NODE tools/multi-security-d1-pool/sd04/report.ts rankings --out research/multi-security-d1-pool/security-discovery04` (likewise `banks`, `tables`; rendered into a scratch dir and reviewed first) | `RANKINGS.md`, `POOL_BANKS.md`, `TABLES.md` |
| Slice report | `python3 -I tools/multi-security-d1-pool/sd04/slice_report.py $PWD` | `analysis/slices.json`; the two REPORT §6 slice tables on stdout |
| Final checks | `bash tools/multi-security-d1-pool/sd04/final_checks.sh $PWD/research/multi-security-d1-pool/security-discovery04/evidence/am4/final` | `evidence/am4/final/*.log.txt` (VERIFY.md §1) |
| Full archive restore | `python3 -I -B tools/multi-security-d1-pool/sd04/restore_check.py $PWD --all` | `evidence/am4/final/restore-all.log.txt` |
| Code digest | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/sd04/digest_check.ts` (now part of `final_checks.sh`) | `evidence/am4/final/code-digest.log.txt` |
| Study checksums | `git ls-files research/multi-security-d1-pool/security-discovery04` minus `CHECKSUMS.sha256` and `bundle/`, hashed with `sha256sum` from the study directory; verify with `sha256sum -c --quiet CHECKSUMS.sha256` | `CHECKSUMS.sha256` |
| Completed handoff ZIP | `tools/multi-security-d1-pool/sd04/bundle_sd04_final.sh <empty scratch dir> <commit>`, then copy the ZIP to `bundle/` (never over an existing ZIP) | `bundle/multi-security-d1-pool-sd04-am4-handoff.zip`; `bundle/DELIVERY_AM4_FINAL.md` |

**Never relaunch the controller for SD04 again.** Every step is sealed, and it would only record another "complete".
**A replay of the study** starts from the recovery line in the ZIP's `EXCLUSIONS.txt`:

1. Check out the commit.
2. Regenerate the doors (they must match the pins).
3. Restore the archives with `zstd -d`.
4. Rerun a step only as a labelled rerun of its original command.
