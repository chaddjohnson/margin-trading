# RUN_COMMANDS — MSD1-A04 (from the repository root `/home/chad/projects/margin-trading`, branch `research/multi-security-d1-pool`)

Every Node process runs as `node --no-maglev …` (`N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`).
Official commands start ONLY through `src/gpu-backend/officialRunner.ts` with `GPU_POLICY_PURPOSE=official-optimization`;
the CPU diagnostic and the analysis are non-official (`GPU_POLICY_PURPOSE=diagnostic`). Never run the all-studies
preflight in A04 (PROTOCOL.md §5, DP2); only the A04 study preflight.

```bash
OFF="$N --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384 \
  src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/assignment04 src/multi-security-d1-pool-a04/main.ts"
```

## Before the freeze (once)

```bash
# the study preflight (A04 only; pins = the D24 door files)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/multi-security-d1-pool/assignment04
# the plan (no evaluation): results/job-map.json, arm-manifest.json, budget.json
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --max-old-space-size=8000 --experimental-transform-types src/multi-security-d1-pool-a04/main.ts plan
# the storage estimate (refuses an unmeasured campaign)
python3 -I tools/storage/storage_preflight.py plan research/multi-security-d1-pool/assignment04/storage/estimate-full.json \
  --out research/multi-security-d1-pool/assignment04/storage/plan-full.json
# commit the code, protocol and adoption, then the sealed freeze (and commit it)
GPU_POLICY_PURPOSE=official-optimization $OFF freeze
```

## The stages (`research/multi-security-d1-pool/chains/a04.sh`; each official step a transient unit in msd1.slice)

```bash
tools/multi-security-d1-pool/launch.sh msd1a04-chain-p0 $PWD/research/multi-security-d1-pool/assignment04/cache/logs/chain-p0.log --wait -- \
  /bin/bash research/multi-security-d1-pool/chains/a04.sh p0          # pilot jobs, determinism, pilot check (sealed)
# then, only after a PASSING committed pilot check:
/bin/bash research/multi-security-d1-pool/chains/a04.sh s1            # S1 by pool size (2, 3, 4, 5)
/bin/bash research/multi-security-d1-pool/chains/a04.sh s1ref         # S1-REF
/bin/bash research/multi-security-d1-pool/chains/a04.sh s2            # S2-CH by size, S2-RM
/bin/bash research/multi-security-d1-pool/chains/a04.sh chain         # the sealed chronology
/bin/bash research/multi-security-d1-pool/chains/a04.sh diag          # the NON-OFFICIAL CPU diagnostic (reconciled)
```

The chain is idempotent: a sealed job is skipped; a job that exists without a record resumes (`--resume`; the gate runs
again, the archive is read back). A single job: `GPU_POLICY_PURPOSE=official-optimization $OFF run S1 --only <pool>`.

## Analysis (no evaluation, sealed records only)

```bash
$N --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04/analyze.ts
GPU_POLICY_PURPOSE=official-optimization $OFF status
GPU_POLICY_PURPOSE=official-optimization $OFF verify    # every seal of results/seals.jsonl
```

## Archives (compress at close; restore before any replay)

```bash
python3 -I tools/multi-security-d1-pool/a04/jobzstd_a04.py compress --repo $PWD --prefix a04- \
  --actions research/multi-security-d1-pool/assignment04/storage/JOB_ACTIONS.jsonl --scratch $PWD/.cache/msd1-a04-restore
# restore one archive: test ! -e <a> && zstd -d -o <a> <a>.zst
```

## Handoff

```bash
tools/multi-security-d1-pool/a04/bundle.sh <empty scratch dir> $(git rev-parse HEAD)
```
