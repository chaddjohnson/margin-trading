# RUN_COMMANDS — MSD1-A04D (from the repository root `/home/chad/projects/margin-trading`, branch `research/multi-security-d1-pool`)

Every Node process runs as `node --no-maglev …` (`N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`).
Official commands start ONLY through `src/gpu-backend/officialRunner.ts` with `GPU_POLICY_PURPOSE=official-optimization`
under the GPU Phase 14 record (the only record declaring `poolCapability.capCooldown`); the CPU diagnostic and the analysis
are non-official (`GPU_POLICY_PURPOSE=diagnostic`). Never run the all-studies preflight in A04D (PROTOCOL.md §5, DP2); only
the A04D study preflight. COPX is refused by admission before any data access.

```bash
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OFF="$N --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384 \
  src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/assignment04d src/multi-security-d1-pool-a04d/main.ts"
```

## Engineering (the feature, its acceptance and the integration; before any official A04D evaluation)

The generic implementation, the GPU Phase 14 acceptance campaign and the `main` integration are documented with their own
commands in `docs/integrations/2026-12-07-d1-cap-cooldown/RUN_COMMANDS.md` (feature branch `feature/d1-post-cap-cooldown`,
temporary worktree, training-only sandbox, `research/gpu-phase14/chains/final.sh`, `tools/gpu-phase14/accept.ts`).

## Before the freeze (once)

```bash
# the targeted tests (no market data; no official evaluation)
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a04d/tests/*.test.ts
# the plan (no evaluation): results/job-map.json, arm-manifest.json, budget.json
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --max-old-space-size=8000 --experimental-transform-types src/multi-security-d1-pool-a04d/main.ts plan
# the adoption (after the protocol's last edit), the study preflight (A04D only)
python3 -I tools/multi-security-d1-pool/a04d/write_adoption.py $PWD <readAt> <adoptedAt> "<record note>"
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/multi-security-d1-pool/assignment04d
# the storage estimate (refuses an unmeasured campaign)
python3 -I tools/storage/storage_preflight.py plan research/multi-security-d1-pool/assignment04d/storage/estimate.json \
  --out research/multi-security-d1-pool/assignment04d/storage/plan.json
# commit the code, protocol, adoption and amendments, then the sealed freeze (and commit it)
GPU_POLICY_PURPOSE=official-optimization $OFF freeze
```

## The stages (`research/multi-security-d1-pool/chains/a04d.sh`; each official step a transient unit in msd1.slice)

```bash
tools/multi-security-d1-pool/launch.sh msd1a04d-chain-p0 $PWD/research/multi-security-d1-pool/assignment04d/cache/logs/chain-p0.log --wait -- \
  /bin/bash research/multi-security-d1-pool/chains/a04d.sh p0      # pilot jobs, determinism, pilot check (sealed)
# then, only after a PASSING committed pilot check:
/bin/bash research/multi-security-d1-pool/chains/a04d.sh s1        # S1 by pool size (2, 3, 4, 5)
/bin/bash research/multi-security-d1-pool/chains/a04d.sh folds     # F19, F21, F23, F24 by pool size
/bin/bash research/multi-security-d1-pool/chains/a04d.sh sel       # the sealed S1-SEL selection, then its jobs
/bin/bash research/multi-security-d1-pool/chains/a04d.sh chain     # the sealed chronology
/bin/bash research/multi-security-d1-pool/chains/a04d.sh diag      # the NON-OFFICIAL CPU diagnostic (traces, chains; reconciled)
```

The chain is idempotent: a sealed job is skipped; a job that exists without a record is resumed (`--resume`; the gate runs
again, the archive is read back). A single job: `GPU_POLICY_PURPOSE=official-optimization $OFF run S1 --only <pool>`.

**As run (AMENDMENTS.md AM1):** the chain `p0` (unit `msd1a04d-chain-p0`) sealed the first pilot check
`results/P0/pilot-check.json` (FAIL on a wrong constant, preserved); after the sealed code amendment
(`tools/multi-security-d1-pool/a04d/seal-amendment.ts --id AM1 --summary "…" --evidence …`, then commit) the amended check
was run with the chain's own command and sealed as `results/P0/pilot-check-AM1.json`, the file every later stage reads:

```bash
tools/multi-security-d1-pool/launch.sh msd1a04d-p0-check-am1 $PWD/research/multi-security-d1-pool/assignment04d/cache/logs/p0-check-am1.log --wait -- \
  /usr/bin/env GPU_POLICY_PURPOSE=official-optimization $OFF pilot-check
# the remaining stages as one fail-fast unit (2026-12-08T04:06:34Z → 15:32:01Z)
C=$PWD/research/multi-security-d1-pool/chains/a04d.sh
tools/multi-security-d1-pool/launch.sh msd1a04d-chain-main $PWD/research/multi-security-d1-pool/assignment04d/cache/logs/chain-main.log -- \
  /bin/bash -c "/bin/bash $C s1 && /bin/bash $C folds && /bin/bash $C sel && /bin/bash $C chain && /bin/bash $C diag && echo '=== A04D MAIN CHAIN COMPLETE'"
```

## Analysis (no evaluation, sealed records only)

```bash
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --max-old-space-size=16000 --experimental-transform-types tools/multi-security-d1-pool/a04d/analyze.ts
python3 -I tools/multi-security-d1-pool/a04d/trade_traces.py $PWD                 # analysis/trade-traces.{json,md}
GPU_POLICY_PURPOSE=diagnostic $N --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04d/seed_list.ts \
  > research/multi-security-d1-pool/assignment04d/analysis/seeds.json
python3 -I tools/multi-security-d1-pool/a04d/final_checks.py $PWD > research/multi-security-d1-pool/assignment04d/evidence/final/final-checks.json
python3 -I tools/multi-security-d1-pool/a04d/ledger_summary.py $PWD research/multi-security-d1-pool/assignment04d/evidence/final/final-checks.json
GPU_POLICY_PURPOSE=official-optimization $OFF status
GPU_POLICY_PURPOSE=official-optimization $OFF verify    # every seal of results/seals.jsonl
```

## Handoff ZIP

```bash
bash tools/multi-security-d1-pool/a04d/bundle.sh $PWD     # research/multi-security-d1-pool/assignment04d/bundle/
```

## Archives (compress at close; restore before any replay)

```bash
python3 -I tools/multi-security-d1-pool/a04d/jobzstd_a04d.py compress --repo $PWD --prefix a04d- \
  --actions research/multi-security-d1-pool/assignment04d/storage/JOB_ACTIONS.jsonl --scratch $PWD/.cache/msd1-a04d-restore
# restore one archive: test ! -e <a> && zstd -d -o <a> <a>.zst
```
