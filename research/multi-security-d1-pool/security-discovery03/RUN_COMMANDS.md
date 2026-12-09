# RUN_COMMANDS — MSD1-SD03 (from the repository root `/home/chad/projects/margin-trading`, branch `research/multi-security-d1-pool`)

Every Node process runs as `node --no-maglev …` (`N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`).
Official commands start ONLY through `src/gpu-backend/officialRunner.ts` with `GPU_POLICY_PURPOSE=official-optimization`
under the GPU Phase 14 record; data tools, tests and the CPU replays are non-official (`GPU_POLICY_PURPOSE=diagnostic`).
No command reads a row after 2024-12-31.

```bash
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OFF="$N --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288 \
  src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/security-discovery03 src/multi-security-d1-pool-sd03/main.ts"
```

## Readiness and data (before the freeze; done)

```bash
tools/gpu-backend/verify-acceptance.sh                                   # → VERIFIED (evidence/readiness/)
# EWA import (normal datasets procedure, 2016-01-04 → 2024-12-31 only): evidence/data/ewa-*.log.txt
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd03/data.ts pins   # data/DOOR_PINS.json (88/88)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd03/data.ts audit  # results/data/liquidity.json
```

## Tests, adoption, preflight, freeze

```bash
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-sd03/tests/sd03.test.ts
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types src/multi-security-d1-pool-sd03/main.ts plan
python3 -I tools/multi-security-d1-pool/sd03/write_adoption.py $PWD <readAt> <adoptedAt>
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/multi-security-d1-pool/security-discovery03
$N --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check
$N --no-maglev --experimental-transform-types src/gpu-backend/entrypoints.ts            # → []
# commit code, protocol, adoption, amendments, chain; then (and commit it):
GPU_POLICY_PURPOSE=official-optimization $OFF freeze
```

## The stages (each official step a transient unit in msd1.slice; one job at a time)

```bash
CH=research/multi-security-d1-pool/security-discovery03/chains/sd03.sh
LG=$PWD/research/multi-security-d1-pool/security-discovery03/cache/logs
tools/multi-security-d1-pool/launch.sh msd1sd03-chain-pilot $LG/chain-pilot.log.txt -- /bin/bash $CH pilot     # pilot ×4, then size
tools/multi-security-d1-pool/launch.sh msd1sd03-chain-C19 $LG/chain-C19.log.txt -- /bin/bash $CH fold C19      # 11 symbol jobs, select, 11 slices, replays, slices
tools/multi-security-d1-pool/launch.sh msd1sd03-chain-C21 $LG/chain-C21.log.txt -- /bin/bash $CH fold C21
tools/multi-security-d1-pool/launch.sh msd1sd03-chain-C23 $LG/chain-C23.log.txt -- /bin/bash $CH fold C23
tools/multi-security-d1-pool/launch.sh msd1sd03-chain-chains $LG/chain-chains.log.txt -- /bin/bash $CH chains  # the chronology (CPU replay of sealed choices)
tools/multi-security-d1-pool/launch.sh msd1sd03-chain-C24 $LG/chain-C24.log.txt -- /bin/bash $CH fold C24      # the final banks
```

Single steps: `GPU_POLICY_PURPOSE=official-optimization $OFF symbol --cutoff C19 --symbol DE [--resume]`, `… select --cutoff C19`,
`… slice --cutoff C19 --symbol DE [--resume]`, `… slices --cutoff C19`, `… status`, `… verify`;
`GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd03/replay.ts replay --cutoff C19 --symbol DE`.

## As run (2026-12-09)

- The freeze ran at 14:36Z and was committed as `0eed4471`.
- Unit `msd1sd03-chain-pilot` ran `chains/sd03.sh pilot` from 14:36:26Z to 14:50:02Z. It ran four pilot jobs, compressed each at close, committed `321525d7`, ran `size`, and committed `720f3885`.
- The sizing decision was **STOP** (`AMENDMENTS.md` I1). The fold chains were **not** launched.
- Continuation after the owner's decision (`NEXT.md` §2):
  1. Record AM1 (allocation constants, quoting the owner's agreement).
  2. Seal it with `$OFF code-amendment --id A1 --why "<…>"` and commit.
  3. Run the sizing again under the amended rule as a new sealed record. The original `results/plan/sizing.json` stays.
  4. Launch the `fold C19` chain line above.
- Verification and handoff: `tools/multi-security-d1-pool/sd03/bundle.sh <empty scratch dir> <commit>`, then `sha256sum -c CHECKSUMS.sha256` inside the study directory.
