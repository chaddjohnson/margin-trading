#!/usr/bin/env bash
# Builds the isolated FSW CUDA benchmark/parity program (non-official; PROTOCOL.md §12) with the parity flags of the
# accepted evaluator (binary64, no FMA contraction, IEEE div/sqrt) and the user-space CUDA 13.2 toolkit; strips it for a
# reproducible sha256. It touches nothing of src/gpu-backend.
#   tools/qqq-multi-hour-feasibility/build-fsw.sh [output, default research/qqq-multi-hour-feasibility/build/fsw]
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=${1:-research/qqq-multi-hour-feasibility/build/fsw}
TK=${GPU_BACKEND_CUDA_HOME:-/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit}
FLAGS="-O3 -std=c++17 -arch=sm_120 --fmad=false -prec-div=true -prec-sqrt=true -Xcompiler -ffp-contract=off"
mkdir -p "$(dirname "$OUT")"
"$TK/bin/nvcc" $FLAGS -I"$TK/include" -L"$TK/lib" -o "$OUT.tmp.$$" src/qqq-multi-hour-feasibility/bench/cuda/fsw.cu
strip "$OUT.tmp.$$"
mv -f "$OUT.tmp.$$" "$OUT"
sha256sum "$OUT"
"$TK/bin/nvcc" --version | tail -2
