# RUN_COMMANDS — MSD1-A04C (from the repository root `/home/chad/projects/margin-trading`, branch `research/multi-security-d1-pool`)

Every command is NON-OFFICIAL (`GPU_POLICY_PURPOSE=diagnostic`; CPU only; no GPU process, no official evaluation). Every
Node process runs as `node --no-maglev …`. Stages run as transient systemd user units in `msd1.slice` (MemoryHigh 44G,
MemoryMax 48G, MemorySwapMax 0) via `tools/multi-security-d1-pool/launch.sh <unit> <absolute log> [--wait] -- <command>`.
A sealed record refuses a rerun; every replay is counted in `assignment04c/results/ledger.jsonl` (bounds: 5,000 replays,
8 h).

```bash
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
R="$N --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384 src/multi-security-d1-pool-a04c/main.ts"
L=$PWD/research/multi-security-d1-pool/assignment04c/cache/logs
```

## Before the freeze

```bash
# pilot (identity with sealed A03/A04 fold records and timing; counted in the ledger; no selector scored)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/a04c/pilot.ts
# unit tests (development door files D19/D21 only; the future-data mutation test included)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool-a04c/tests/a04c.test.ts
# the manifest (A01 records read; no door opened)
GPU_POLICY_PURPOSE=diagnostic $R plan
# adoption (standard 5.0.0, scope diagnostic) and the study preflight
python3 -I tools/multi-security-d1-pool/a04c/write_adoption.py $PWD 2026-12-07T11:54:46Z <adoptedAt UTC>
npm run research-preflight -- --study research/multi-security-d1-pool/assignment04c
# commit brief, protocol, manifest, adoption, code, tests, tools, pilot evidence; then seal the freeze and commit it
GPU_POLICY_PURPOSE=diagnostic $R freeze
```

## Stages (each followed by a commit of its sealed records; T before select, select before O)

```bash
tools/multi-security-d1-pool/launch.sh msd1a04c-b0 $L/b0.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage B0
tools/multi-security-d1-pool/launch.sh msd1a04c-t $L/t.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage T
git add research/multi-security-d1-pool/assignment04c/results && git commit -m "msd1 A04C: T sealed"
GPU_POLICY_PURPOSE=diagnostic $R select            # no evaluation; reads the committed T records only
git add research/multi-security-d1-pool/assignment04c/results && git commit -m "msd1 A04C: selections sealed"
tools/multi-security-d1-pool/launch.sh msd1a04c-o $L/o.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage O
tools/multi-security-d1-pool/launch.sh msd1a04c-f $L/f.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage F
tools/multi-security-d1-pool/launch.sh msd1a04c-n10 $L/n10.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage N10
tools/multi-security-d1-pool/launch.sh msd1a04c-r $L/r.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage R
GPU_POLICY_PURPOSE=diagnostic $R chain             # no evaluation
GPU_POLICY_PURPOSE=diagnostic $R audit             # no evaluation (historical baselines from sealed A03/A04/A04B records)
GPU_POLICY_PURPOSE=diagnostic $R status
GPU_POLICY_PURPOSE=diagnostic $R verify            # every A04C seal
```

## After the stages (report aids and verification; tools are outside the frozen code digest)

```bash
# exact drawdown attribution of the S0 slices (168 replays, counted as stage "attribution"; sealed results/attribution/)
tools/multi-security-d1-pool/launch.sh msd1a04c-attr $L/attribution.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384 tools/multi-security-d1-pool/a04c/attribution.ts
# phenotypes of the role holders across cutoffs (no evaluation) and every analysis table (no evaluation)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/a04c/params.ts
python3 -I tools/multi-security-d1-pool/a04c/analyze.py $PWD
# final checks (seals A01–A04C, checksum lists, freeze, door log, budget, provenance, identity, COPX, baselines)
python3 -I tools/multi-security-d1-pool/a04c/final_checks.py $PWD
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool-a04c/tests/a04c.test.ts
$N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/gpu-backend/tests/policy.test.ts
npm run research-preflight -- --study research/multi-security-d1-pool/assignment04c
$N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase5/seal-protect.ts --check
tools/gpu-backend/verify-acceptance.sh --binary research/gpu-phase13/build/gb13 --device --expect-record-sha256 50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361
# checksum list of the assignment (before the deliverables commit)
find research/multi-security-d1-pool/assignment04c -type f -not -path '*/bundle/*' -not -path '*/cache/*' -not -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > research/multi-security-d1-pool/assignment04c/CHECKSUMS.sha256
# push (outside the sandbox) and verify; then the ZIP from the pushed commit, verified on a fresh extraction
git push origin research/multi-security-d1-pool && git ls-remote origin research/multi-security-d1-pool
bash tools/multi-security-d1-pool/a04c/bundle.sh <empty scratch dir> $(git rev-parse HEAD)
```
