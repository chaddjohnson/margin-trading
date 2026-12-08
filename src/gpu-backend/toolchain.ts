// gpu-backend: where the user-space CUDA toolchain and the built evaluator live on Apollo (never on PATH, never
// system-wide). Overridable by environment for another host; the compatibility manifest records what was used.
import path from 'node:path';

export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const toolkitHome =
  process.env.GPU_BACKEND_CUDA_HOME ?? '/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit';
export const toolkitLib = path.join(toolkitHome, 'lib');
export const nvcc = path.join(toolkitHome, 'bin', 'nvcc');
export const computeSanitizer = path.join(toolkitHome, 'compute-sanitizer', 'compute-sanitizer');
// the accepted binary's path (config/gpu-backend/acceptance.json names it; rebuild it reproducibly with
// tools/gpu-backend/build.sh from the pinned sources). Each acceptance study builds its own binary in its own build
// directory (research/gpu-phase14/build/gb14 since GPU Phase 14, the post-cap reentry cooldown per D1-pool book;
// research/gpu-phase13/build/gb13: GPU Phase 13, the unconditional maximum hold per D1-pool book;
// research/gpu-phase12/build/gb12: GPU Phase 12, the D1-only pools of up to five books;
// research/gpu-phase11/build/gb11: GPU Phase 11, the per-D1-book emergency protection;
// research/gpu-phase9/build/gb9: GPU Phase 9, the research-date-boundaries integration), so an earlier
// accepted binary stays identifiable (research/gpu-phase7/build/gb7: the Phase 7 acceptance, the risk-envelope delivery;
// research/gpu-phase5/build/gb5: the Phase 5 and Phase 6 acceptances;
// research/gpu-phase3/build/gb3: the Phase 3 acceptance; research/gpu-phase4/build/gb4: Phase 4's unaccepted candidate).
export const buildDir = process.env.GPU_BACKEND_BUILD_DIR ?? path.join(repoRoot, 'research', 'gpu-phase14', 'build');
export const serverBinary = process.env.GPU_BACKEND_BINARY ?? path.join(buildDir, 'gb14');
// the compilation flags the parity evidence was produced with (binary64, no FMA contraction, IEEE division/sqrt)
export const nvccFlags = [
  '-O3',
  '-std=c++17',
  '-arch=sm_120',
  '--fmad=false',
  '-prec-div=true',
  '-prec-sqrt=true',
  '-Xcompiler',
  '-ffp-contract=off'
];
