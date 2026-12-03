#!/bin/bash
# N/emergency integration — reference reproduction of the sealed D1GEP study's per-row detail records (the study's
# handoff ZIPs holding the detail bundles are no longer available). Runs the study's OWN, unmodified row runner
# (tools/d1-gdx-emergency-protection/grid.ts at d6d4a7cc, evaluation-code digest f84d59f7…) inside the study's own
# read-only sandbox (tools/d1-gdx-emergency-protection/sandbox.sh: the live checkout and data/GDX, data/VGT mounted
# read-only) in a scratch detached worktree of d6d4a7cc, for exactly two logical rows on each of the study's doors:
#   BASE (index 0: --shard 0 --shards 4239) and E-T0975-AND-n01-r0100 (index 1989: --shard 1989 --shards 4239).
# The outputs are compared afterwards with the pinned per-row detail sha256 of the sealed stage maps
# (tools/n-emergency/repro-verify.ts). Non-official CPU diagnostic (GPU_POLICY_PURPOSE=diagnostic); no GPU.
#   repro-study-rows.sh <scratch worktree of d6d4a7cc> <out dir>
set -euo pipefail
R="$1"; OUT="$2"
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
[ "$(git -C "$R" rev-parse HEAD)" = d6d4a7cc157fa620191b82fc241619a22021c29f ] || { echo "not the d6d4a7cc worktree"; exit 2; }
cd "$R"
for door in DEV VAL FINAL; do
  for shard in 0 1989; do
    echo "[repro] $(date -u +%FT%TZ) door $door shard $shard/4239"
    GPU_POLICY_PURPOSE=diagnostic tools/d1-gdx-emergency-protection/sandbox.sh "$NODE" --no-maglev --expose-gc \
      --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=4096 \
      src/gpu-backend/legacyRunner.ts d1gep-nem-repro tools/d1-gdx-emergency-protection/grid.ts \
      --door "$door" --out "$OUT/$door" --shard "$shard" --shards 4239
  done
done
echo "[repro] $(date -u +%FT%TZ) REPRO COMPLETE"
