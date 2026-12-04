// The capability contract of the D1·GDX emergency overlay (standard §9.4, §9.6; docs/gpu/PARITY_CHECKLIST.md §3;
// docs/gpu/FEATURE_MATRIX.md): a CPU-ONLY feature outside the official optimization domain.
//
//   CPU (authoritative TypeScript engine)   supported for NON-OFFICIAL purposes only: Strategy Lab ('strategy-lab'),
//                                           manual evaluation ('cpu-reference' / 'diagnostic'), tests ('parity-test')
//   official optimization                   REFUSED (the overlay is not part of any genome; official evaluation is GPU-only)
//   GPU / CUDA evaluator                    REFUSED for the overlay OBJECT, which is not an official task. Since GPU
//                                           Phase 11 (2026-12-03) the same policy is supported on the official GPU
//                                           evaluator through the generic per-D1-book configuration (src/d1-emergency/:
//                                           emergencyOfOverlay maps the overlay losslessly; capability F_D1_EMERGENCY);
//                                           the overlay's identity (gep1-…) and its CPU replay are unchanged
//
// A refusal is an explicit error; nothing is ever ignored or silently evaluated without the overlay, and nothing falls
// back from the GPU to the CPU.
import { NON_OFFICIAL, PURPOSE_ENV, type ExecutionPurpose, declaredPurpose } from '../gpu-backend/purpose.ts';
import { type EmergencyOverlay, OVERLAY_KIND } from './overlay.ts';

export const CAPABILITY = {
  feature: OVERLAY_KIND,
  cpu: {
    status: 'supported',
    purposes: ['strategy-lab', 'cpu-reference', 'diagnostic', 'parity-test'] as ExecutionPurpose[]
  },
  officialOptimization: {
    status: 'refused',
    reason: 'the overlay is outside every optimization genome and official evaluation is GPU-only'
  },
  gpu: {
    status: 'refused',
    reason:
      'the overlay object is not an official GPU task (map its policy with emergencyOfOverlay, src/d1-emergency/overlay.ts, to the generic per-D1-book configuration, which the official GPU evaluator supports: capability F_D1_EMERGENCY, GPU Phase 11)'
  }
} as const;

export class CapabilityError extends Error {
  constructor(
    readonly code:
      'OVERLAY_OFFICIAL_REFUSED' | 'OVERLAY_GPU_UNSUPPORTED' | 'OVERLAY_PURPOSE_REQUIRED' | 'OVERLAY_PURPOSE_REFUSED',
    message: string
  ) {
    super(`${code}: ${message}`);
  }
}

// The purpose a CPU evaluation of an overlay runs under: explicit, non-official and one of the supported ones. An
// official process (GPU_POLICY_PURPOSE=official-optimization) can never evaluate the overlay, whatever the caller passes.
export const requireOverlayCpuPurpose = (
  purpose: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env
): ExecutionPurpose => {
  const fromEnv = declaredPurpose(null, env);

  if (fromEnv === 'official-optimization' || purpose === 'official-optimization')
    throw new CapabilityError(
      'OVERLAY_OFFICIAL_REFUSED',
      `${OVERLAY_KIND} cannot take part in official optimization (${CAPABILITY.officialOptimization.reason})`
    );

  const p = declaredPurpose(purpose ?? null, env);

  if (p === null)
    throw new CapabilityError(
      'OVERLAY_PURPOSE_REQUIRED',
      `an evaluation with ${OVERLAY_KIND} needs an explicit non-official purpose (${CAPABILITY.cpu.purposes.join(', ')}; ${PURPOSE_ENV})`
    );
  if (!NON_OFFICIAL.includes(p) || !CAPABILITY.cpu.purposes.includes(p))
    throw new CapabilityError(
      'OVERLAY_PURPOSE_REFUSED',
      `purpose ${p} is not supported for ${OVERLAY_KIND} (${CAPABILITY.cpu.purposes.join(', ')})`
    );
  return p;
};

// Any request to evaluate an overlaid configuration on the GPU (an EvalLab item, an official task, a GPU pool batch)
// ends here: there is no GPU form of the overlay, and evaluating the base configuration instead would silently drop it.
export const refuseGpuEvaluation = (overlay: EmergencyOverlay | null, what = 'a GPU evaluation'): void => {
  if (overlay === null) return;
  throw new CapabilityError(
    'OVERLAY_GPU_UNSUPPORTED',
    `${what} of a configuration with ${OVERLAY_KIND} is refused: ${CAPABILITY.gpu.reason}; evaluate it on the CPU under a non-official purpose`
  );
};
