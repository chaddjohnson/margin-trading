# RUN_COMMANDS — MSD1-A04B (from the repository root `/home/chad/projects/margin-trading`, branch `research/multi-security-d1-pool`)

Every command is NON-OFFICIAL (`GPU_POLICY_PURPOSE=diagnostic`; CPU only; no GPU process, no official evaluation).
Every Node process runs as `node --no-maglev …` with `N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`.
Long commands run as transient systemd user units in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0) via
`tools/multi-security-d1-pool/launch.sh <unit> <absolute log> [--wait] -- <command>`.

```bash
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
R="$N --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384 src/multi-security-d1-pool-a04b/main.ts"
L=$PWD/research/multi-security-d1-pool/assignment04b/cache/logs
```

## Before the freeze

```bash
# unit tests (synthetic doors only)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool-a04b/tests/a04b.test.ts
# B0 baseline (canonical CPU = A04 sealed detail hashes; adapter legacy = canonical exactly; folds = A03 sealed slices)
tools/multi-security-d1-pool/launch.sh msd1a04b-b0 $L/b0.log.txt -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R baseline
# the manifest (no door opened)
GPU_POLICY_PURPOSE=diagnostic $R plan
# the A04B study preflight (standard 5.0.0, scope diagnostic; never the all-studies preflight)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/multi-security-d1-pool/assignment04b
# commit code, protocol, manifest, adoption; then seal the freeze and commit it
GPU_POLICY_PURPOSE=diagnostic $R freeze
```

## The scored stages (after the committed freeze; each idempotent: a sealed subject is skipped)

```bash
tools/multi-security-d1-pool/launch.sh msd1a04b-pilot $L/pilot.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage main --pilot
tools/multi-security-d1-pool/launch.sh msd1a04b-main $L/main.log.txt -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage main
tools/multi-security-d1-pool/launch.sh msd1a04b-stress $L/stress.log.txt -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage stress
tools/multi-security-d1-pool/launch.sh msd1a04b-fold $L/fold.log.txt -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R run --stage fold
tools/multi-security-d1-pool/launch.sh msd1a04b-liq $L/liquidity.log.txt -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R liquidity
tools/multi-security-d1-pool/launch.sh msd1a04b-audit $L/audit.log.txt -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $R audit
GPU_POLICY_PURPOSE=diagnostic $R status
GPU_POLICY_PURPOSE=diagnostic $R verify
```

A single subject: `... run --stage main --only '<row>@<arm>'` (refused if sealed). Deterministic replay: every scenario is
a pure function of the frozen subject identity, the scenario definition (`scenarios.ts`) and the D24 door files; rerunning
a stage into a scratch copy reproduces the sealed figures exactly (VERIFY.md).

## Analysis and handoff (no evaluation; sealed records only)

```bash
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/a04b/analyze.ts
python3 -I tools/multi-security-d1-pool/a04b/final_checks.py $PWD
tools/multi-security-d1-pool/a04b/bundle.sh <empty scratch dir> $(git rev-parse HEAD)
```
