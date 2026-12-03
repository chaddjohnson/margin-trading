# Run commands (exact; working directory = the worktree root)

Worktree: `/home/chad/.local/share/margin-trading-worktrees/d1-gdx-emergency-protection`, branch
`research/d1-gdx-emergency-protection`. Node: `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`
(abbreviated `$NODE`), always with `--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning`
(abbreviated `$FLAGS`). Every evaluation runs inside the read-only sandbox (`tools/d1-gdx-emergency-protection/sandbox.sh`:
the live checkout and the canonical `data/GDX`, `data/VGT` mounted read-only) under `GPU_POLICY_PURPOSE=diagnostic`
through the purpose gate `src/gpu-backend/legacyRunner.ts`. No GPU is used.

```bash
WT=/home/chad/.local/share/margin-trading-worktrees/d1-gdx-emergency-protection
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
FLAGS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
cd $WT
```

## 0. Environment (once)

```bash
# the worktree (sparse; shared .git/config untouched)
git -C /home/chad/projects/margin-trading -c gc.auto=0 worktree add --no-checkout -b research/d1-gdx-emergency-protection $WT ef0014bcb7308435e6e3a730dff18c290e193def
#   patterns: $(git -C $WT rev-parse --git-dir)/info/sparse-checkout  (see RESEARCH_RECOVERY.md), then
git -C $WT -c core.sparseCheckout=true -c core.sparseCheckoutCone=true read-tree -mu HEAD
cp -a /home/chad/projects/margin-trading/node_modules $WT/node_modules            # a real copy, lockfile identical
cp -a /home/chad/projects/margin-trading/src/four-family/generated $WT/src/four-family/   # git-ignored sources (entrypoint audit)
```

## 1. S1 — preflight, tests, baseline, gates

```bash
tools/d1-gdx-emergency-protection/sandbox.sh $NODE $FLAGS src/research-standard/main.ts --study research/d1-gdx-emergency-protection
$NODE $FLAGS --test --test-concurrency=1 src/d1-gdx-emergency-protection/tests/*.test.ts            # 23/23
node_modules/.bin/tsc --noEmit -p tools/d1-gdx-emergency-protection/tsconfig.json                  # 0 errors
GPU_POLICY_PURPOSE=diagnostic tools/d1-gdx-emergency-protection/sandbox.sh $NODE $FLAGS --max-old-space-size=8192 src/gpu-backend/legacyRunner.ts d1gep-baseline tools/d1-gdx-emergency-protection/baseline.ts
GPU_POLICY_PURPOSE=diagnostic tools/d1-gdx-emergency-protection/sandbox.sh $NODE $FLAGS --max-old-space-size=8192 src/gpu-backend/legacyRunner.ts d1gep-gates tools/d1-gdx-emergency-protection/gates.ts --seal
```

## 2. S2 — development grid and stresses (contained units; resumable: a rerun skips rows already written)

```bash
for i in 0 1 2 3; do tools/d1-gdx-emergency-protection/launch.sh d1gep-S2-grid-$i $WT/.cache/d1-gdx-emergency-protection/logs/S2-grid-$i.log \
  tools/d1-gdx-emergency-protection/grid.ts --door DEV --out $WT/.cache/d1-gdx-emergency-protection/S2/grid --shard $i --shards 4; done
for s in next-open slip20 cost10 cost20 rate14; do tools/d1-gdx-emergency-protection/launch.sh d1gep-S2-stress-$s $WT/.cache/d1-gdx-emergency-protection/logs/S2-stress-$s.log \
  tools/d1-gdx-emergency-protection/grid.ts --door DEV --out $WT/.cache/d1-gdx-emergency-protection/S2/stress/$s --shard 0 --shards 1 --stress $s; done   # ≤ 4 at a time
```

## 3. S3 — development freeze (sealed) and reports

```bash
$NODE $FLAGS --max-old-space-size=6144 tools/d1-gdx-emergency-protection/freeze-dev.ts --in .cache/d1-gdx-emergency-protection/S2/grid --stress-in .cache/d1-gdx-emergency-protection/S2/stress --seal
python3 -I tools/d1-gdx-emergency-protection/report_dev.py
```

## 4. S4 — validation (authorization sealed and committed first; the VAL door refuses otherwise)

```bash
$NODE $FLAGS tools/d1-gdx-emergency-protection/authorize-validation.ts        # then commit + push
for i in 0 1 2 3; do tools/d1-gdx-emergency-protection/launch.sh d1gep-S4-val-$i $WT/.cache/d1-gdx-emergency-protection/logs/S4-val-$i.log \
  tools/d1-gdx-emergency-protection/grid.ts --door VAL --out $WT/.cache/d1-gdx-emergency-protection/S4/grid --shard $i --shards 4; done
systemctl --user set-property --runtime d1gep.slice MemoryHigh=13G MemoryMax=14G   # amendment O1 (after each launch.sh)
$NODE $FLAGS --max-old-space-size=8192 tools/d1-gdx-emergency-protection/seal-validation.ts --in .cache/d1-gdx-emergency-protection/S4/grid --seal   # then commit + push
python3 -I tools/d1-gdx-emergency-protection/report_val.py
```

## 5. S5 — final vintage (sealed, committed), continuous runs, assembly

```bash
GPU_POLICY_PURPOSE=diagnostic tools/d1-gdx-emergency-protection/sandbox.sh $NODE $FLAGS src/gpu-backend/legacyRunner.ts d1gep-pin tools/d1-gdx-emergency-protection/pin-final.ts --seal   # then commit + push
for i in 0 1 2 3; do tools/d1-gdx-emergency-protection/launch.sh d1gep-S5-final-$i $WT/.cache/d1-gdx-emergency-protection/logs/S5-final-$i.log \
  tools/d1-gdx-emergency-protection/grid.ts --door FINAL --out $WT/.cache/d1-gdx-emergency-protection/S5/grid --shard $i --shards 4; done
systemctl --user set-property --runtime d1gep.slice MemoryHigh=13G MemoryMax=14G
$NODE $FLAGS --max-old-space-size=10240 tools/d1-gdx-emergency-protection/final-assemble.ts --in .cache/d1-gdx-emergency-protection/S5/grid --seal
python3 -I tools/d1-gdx-emergency-protection/report_final.py
```

## 6. Expanding a logical row's complete ledgers (from a handoff ZIP or the worktree)

Every logical row maps to one stored detail per stage (`row-detail-map*.csv` → `details-*.jsonl.gz`, one JSON line
`{detailSha256, detail}` per distinct detail; identical details are stored once, exact byte equality). To expand:

```bash
python3 -I tools/d1-gdx-emergency-protection/expand.py <stage dir> <logical id> <output dir>
#   e.g. … expand.py research/d1-gdx-emergency-protection/results/final E-T0800-NONE /tmp/E-T0800-NONE
#   writes lots.csv (funded ledger), gdx-virtual.csv, events.jsonl (emergency triggers, restriction events with S, R,
#   per-family release evaluation, refusals, gate events), matching-<window>.csv, windows.csv, episodes.json and
#   detail.json, and verifies the detail's sha256 against the map.
```

## 7. Bundles

```bash
python3 -I tools/d1-gdx-emergency-protection/bundle.py <zip> <top folder> <commit> <paths…>   # MANIFEST.sha256 inside; integrity-tested
```
