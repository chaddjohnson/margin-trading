# RUN_COMMANDS — D1 downside-protection campaign (repository root, branch research/d1-downside-protection)

Every Node process: `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev …`. Official
commands start through the official runner (purpose `official-optimization`, the study preflight); each job is a contained
transient unit (`tools/d1-downside-protection/launch.sh <unit> <abs log> -- …`, slice limits MemoryHigh 44G / MemoryMax 48G /
swap 0). **From Assignment 3 every evaluating job launches through the storage guard**, which wraps the same launcher:
`tools/d1dp-campaign/guarded-launch.sh <unit> <abs log> [--wait] -- …`. It first runs the admission check (`tools/d1dp-campaign/storage-guard.ts admit`):
free disk must be ≥ 40 GiB + the job's expected archive × 1.5 + the running jobs' remaining growth + the compression working space;
otherwise it refuses with exit 3 and launches nothing. It then makes sure the watchdog unit `d1dpc-storage-watch` is running: below
40 GiB free, it stops every campaign job unit gracefully (exit 75; resume with `--resume`). Records:
`results/storage/admissions.jsonl` and `guard.jsonl`. The live test is `chains/guard-test.sh`. Resume any interrupted job with the SAME command plus `--resume` (it passes the official gate again and replays
its archive). At most two jobs at once.

```bash
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OFF="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization $NODE --no-maglev --expose-gc --max-old-space-size=14000 --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/officialRunner.ts research/d1-downside-protection-campaign src/d1dp-campaign/main.ts"

# no evaluation
$NODE --no-maglev --experimental-transform-types src/d1dp-campaign/main.ts plan
$NODE --no-maglev --experimental-transform-types src/d1dp-campaign/main.ts seeds
GPU_POLICY_PURPOSE=diagnostic npm run research-preflight -- --study research/d1-downside-protection-campaign

# the protocol freeze (once; committed tree; after the GPU Phase 10 record is ACCEPTED and committed)
$OFF freeze

# ---- Assignment 2: the bounded engineering pilot (D19 / D24 only; engineering-only) ----
tools/d1-downside-protection/launch.sh d1dpc-pilot-P-D19-all $PWD/research/d1-downside-protection-campaign/results/logs/pilot-P-D19-all.txt --wait -- $OFF pilot --shape P-D19-all
#   likewise --shape P-D24-mix | P-D24-informed | P-D24-refine | TP-D19 | TP-D24 | R-D19
# recovery arms of R-D19 (each then resumed with the same command + --resume, compared with pilot-R-D19):
$OFF pilot --shape R-D19 --suffix stop --stop-after 3000          # exit 75 (graceful, Lab stop-after)
#   --suffix term: launched as a unit, then `systemctl --user stop <unit>` (SIGTERM → graceful stop, exit 75)
#   --suffix kill: launched as a unit, then `systemctl --user kill --signal=SIGKILL <unit>`
#   --suffix srv:  launched as a unit, then `kill -9 <pid of research/gpu-phase10/build/gb10 under that unit>`
$OFF pilot-qualify --source pilot-R-D19                           # the qualification instrument end to end
$NODE --no-maglev --experimental-transform-types tools/d1dp-campaign/compare-pilot.ts pilot-R-D19 pilot-R-D19-stop
python3 -I tools/d1dp-campaign/compress-archive.py pilot-P-D19-all        # D3: lossless zstd + restoration test (completed job only)
$NODE --no-maglev --experimental-transform-types tools/d1dp-campaign/pilot-summary.ts

# ---- recurring handoffs (PROTOCOL.md §15) ----
python3 -I tools/d1dp-campaign/stage-bundle.py <completed job>    # per job/stage: cache/bundles/<job>.zip + results/bundles/BUNDLES.jsonl
tools/d1-downside-protection/build-handoff.sh <NN> $(git rev-parse HEAD)   # per assignment, after the verified push; ZIP into ~/Downloads

# ---- Assignment 3 (REFUSED until results/authorization/campaign-launch.json exists and is committed) ----
tools/d1dp-campaign/guarded-launch.sh d1dpc-C19-T1-broad-base $PWD/research/d1-downside-protection-campaign/results/logs/C19-T1-broad-base.txt -- $OFF search --cutoff C19 --track T1 --kind broad --part base --replicates 201,202
#   (every search / qualify job below likewise through guarded-launch.sh; shown bare for brevity)
$OFF search --cutoff C19 --track T1 --kind broad --part base --replicates 201,202
$OFF refine-plan --cutoff C19 --track T1
$OFF search --cutoff C19 --track T1 --kind refine --part base --replicates 201
$OFF qualify --cutoff C19 --track T1
$OFF select --cutoff C19
#   T0: --replicates ×3 (e.g. 201,202,203,204,205,206 at C19); informed: --cutoff C24 --kind informed only
```

## Revision 2 (Assignment 3; PROTOCOL_R2.md, AMENDMENTS.md AM1) — supersedes the Assignment 3 block above

The search parts' strata and replicates are read from sealed records (no `--replicates`); every campaign stage needs the
sealed, committed revision-2 freeze and launch authorization, and the code closure committed. The ORCHESTRATOR runs the
whole chain from the stage planner (it is the normal way to run Assignment 3):

```bash
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
OFF="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization $NODE --no-maglev --expose-gc --max-old-space-size=14000 --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/officialRunner.ts research/d1-downside-protection-campaign src/d1dp-campaign/main.ts"

# no evaluation
$NODE $TS src/d1dp-campaign/main.ts plan                 # revision-2 plan (exact integers)
$NODE $TS src/d1dp-campaign/main.ts next --all           # the stage planner's runnable steps, commit gates, blockers

# governance (once each; refuse otherwise)
$OFF freeze-revision --supersedes 0992427cd03984f67c116ccdec858b97f6aaa1089d42a636142720dff5dc7996 \
  --old-protocol 68ac8b336ec9d68ac731c08d5dd89fbc68d6e6700102b17a903744c5e68d8278 \
  --old-code f00f66d7198476c18ed722cd2668aadd0eea2676fd20670f70e4ee136b837fa3 \
  --authority research/d1-downside-protection/brief/ASSIGNMENT_03.md \
  --authority-sha 8d59ba3f8f5a461472f59c7b340c54ff3533050fef507808804b5f05dd3b8436 --entry AM1
$OFF authorize-campaign --authority research/d1-downside-protection/brief/ASSIGNMENT_03.md \
  --authority-sha 8d59ba3f8f5a461472f59c7b340c54ff3533050fef507808804b5f05dd3b8436 --ceiling 200000000

# revision-2 engineering pilot (D19 / D24 pilot door; engineering only)
tools/d1dp-campaign/guarded-launch.sh d1dpc-pilot-P2-D19-new $PWD/research/d1-downside-protection-campaign/results/logs/pilot-P2-D19-new.txt --wait -- $OFF pilot --shape P2-D19-new
#   likewise --shape P2-D24-new | P2-D24-informed;  pilot-slice (job pilot-SL-D24)

# the campaign: the orchestrator (one unit; it launches every evaluating stage through guarded-launch.sh)
tools/d1-downside-protection/launch.sh d1dp-a3-orch $PWD/research/d1-downside-protection-campaign/results/logs/orchestrator.txt -- \
  $NODE $TS tools/d1dp-campaign/orchestrate.ts
#   stop gracefully: touch research/d1-downside-protection-campaign/results/logs/orchestrator.stop (running units finish)
#   status: research/d1-downside-protection-campaign/results/logs/orchestrator-status.json; events: results/orchestrator/events.jsonl

# the individual stages (what the orchestrator runs; each refuses out of order)
$OFF search --cutoff C19 --track T1 --kind broad --part base         # parts: base | r1 | r2 (rounds) | m1 | m2 (T0 matching)
$OFF round --cutoff C19 --stage broad --phase main --k 1             # phase t7v after a fired trigger; --stage informed at C24
$OFF refine-plan --cutoff C19 --track T1
$OFF search --cutoff C19 --track T1 --kind refine --part base
$OFF qualify --cutoff C19 --track T1                                 # T0 matching: --track T0 --part match
$OFF t7v-trigger --cutoff C19
$OFF select --cutoff C19
$OFF slice --cutoff C19                                              # C19 → D21, C21 → D23, C23 → D24
$OFF sequential                                                      # after C23's slice; before C24 training
$OFF catalog                                                         # after the C24 selection: the END of Assignment 3
python3 -I tools/d1dp-campaign/compress-archive.py <job>; python3 -I tools/d1dp-campaign/stage-bundle.py <job>
python3 -I tools/d1dp-campaign/stage-bundle.py --record <record path> <name>   # record-only stages
# validate: Assignment 4 only (refuses without results/doors/FULL-authorization.json)
```

## Assignment 4 (2026-12-02; FINAL_EVALUATION_EXECUTION.md; AMENDMENTS.md AM2, AM3) — verified commands, in order

```bash
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
OFF="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization $NODE --no-maglev --expose-gc --max-old-space-size=14000 --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/officialRunner.ts research/d1-downside-protection-campaign src/d1dp-campaign/main.ts"
C=research/d1-downside-protection-campaign; F=$C/results/final

# engineering tests (synthetic + D24 only)
GPU_POLICY_PURPOSE=diagnostic $NODE $TS --test tools/d1dp-campaign/final/tests/final.test.ts            # 22/22
GPU_POLICY_PURPOSE=diagnostic $NODE $TS --test src/d1dp-campaign/tests/*.test.ts src/d1-risk-controls-rc3/tests/*.test.ts   # 204/204

# S3 the user's FULL authorization (once; done: 28caf795…)
$NODE $TS tools/d1dp-campaign/authorize-full.ts --authority research/d1-downside-protection/brief/ASSIGNMENT_04.md \
  --authority-sha 8479e9da625ff626cdb034ed2e9d29d595cb784a7527986b1bc37470d098f03d
# AM3: the code amendment record (done: results/amendments/A1.json 35dbfa85…)
$NODE $TS tools/d1dp-campaign/code-amendment.ts --id A1 --why "<text>"

# S4 THE formal validation (ONCE; done: job C24-validation-2 → results/validation/validation.json d37f7594…; refuses now)
tools/d1dp-campaign/guarded-launch.sh d1dpc-C24-validation-2 $PWD/$C/results/logs/C24-validation-2.txt -- $OFF validate
python3 -I tools/d1dp-campaign/stage-bundle.py C24-validation-2

# S5 the vintage (done: 2026-12-01, vintage.json 9ff74a2a…; refuses a second pin)
set -a; . ./.env; set +a; D=<empty scratch dir>
OUTPUT_DIR="$D" scripts/download.sh VGT 2026-11-25 2026-12-01; OUTPUT_DIR="$D" scripts/download.sh GDX 2026-11-25 2026-12-01
cp "$D/VGT.csv" data/VGT.csv && cp "$D/GDX.csv" data/GDX.csv
npm run datasets -- append VGT GDX --dry-run --keep-source && npm run datasets -- append VGT GDX
npm run datasets -- verify VGT GDX && npm run datasets -- vintages VGT GDX && npm run market-events -- verify
$NODE $TS tools/d1dp-campaign/final/pin.ts

# S6 continuous runs (report-only CPU; deterministic: rerun reproduces the same bytes)
tools/d1-downside-protection/launch.sh d1dp-a4-final-runs $PWD/$C/results/logs/a4-final-runs.txt -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic \
  $NODE $TS tools/d1dp-campaign/final/replay.ts --door vintage --out $PWD/$F/runs-vintage-2026-12-01.jsonl.gz --workers 10
# S7 tables + reconciliation; S8 the lot-45 episode; reports
$NODE $TS --max-old-space-size=12000 tools/d1dp-campaign/final/assemble.ts tables --runs $F/runs-vintage-2026-12-01.jsonl.gz --out $F --gpu $C/results/validation/validation.json
GPU_POLICY_PURPOSE=diagnostic $NODE $TS --max-old-space-size=12000 tools/d1dp-campaign/final/assemble.ts episode --runs $F/runs-vintage-2026-12-01.jsonl.gz --out $F --door vintage
python3 -I tools/d1dp-campaign/final/report.py --final $F --validation $C/results/validation/validation.json --out $C/reports/A4 --label "<label>"
python3 -I tools/d1dp-campaign/final/report.py --validation-only --validation $C/results/validation/validation.json --out $C/reports/A4 --label "<label>"
# handoffs
tools/d1dp-campaign/final/stage-handoff.sh <stage> $(git rev-parse HEAD) "<summary>" <paths…>
tools/d1-downside-protection/build-handoff.sh 04 $(git rev-parse HEAD)
```
