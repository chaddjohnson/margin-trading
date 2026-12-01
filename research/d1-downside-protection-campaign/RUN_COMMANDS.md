# RUN_COMMANDS — D1 downside-protection campaign (repository root, branch research/d1-downside-protection)

Every Node process: `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev …`. Official
commands start through the official runner (purpose `official-optimization`, the study preflight); each job is a contained
transient unit (`tools/d1-downside-protection/launch.sh <unit> <abs log> -- …`, slice limits MemoryHigh 44G / MemoryMax 48G /
swap 0). Resume any interrupted job with the SAME command plus `--resume` (it passes the official gate again and replays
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
$OFF search --cutoff C19 --track T1 --kind broad --part base --replicates 201,202
$OFF refine-plan --cutoff C19 --track T1
$OFF search --cutoff C19 --track T1 --kind refine --part base --replicates 201
$OFF qualify --cutoff C19 --track T1
$OFF select --cutoff C19
#   T0: --replicates ×3 (e.g. 201,202,203,204,205,206 at C19); informed: --cutoff C24 --kind informed only
```
