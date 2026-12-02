// MSD1-A01's budgets (PROTOCOL.md §7): P9-MSFT's ARM D budget exactly (research/msft-d1-growth PROTOCOL §7.2–§7.7, the
// latest executed standalone-D1 schedule of the program), applied IDENTICALLY to every one of the seven symbols:
//   - NL0 1.0.0's per-lane schedules as Assignment 3, Priority 5, P6-TSLA, P8-GDX and P9-MSFT executed them
//     (src/vg-l0-full-joint/budgets.ts: broad lane = 5B's V-cell schedule; refinement lane = 5B's informed schedule seeded by
//     the same cutoff's qualified broad members), with Priority 5's island caps (16, the two-tier rule, lanes.ts);
//   - base broad lanes: the 8 D1 cells × 8 replicates (R101–R108) = 64 per symbol and cutoff;
//   - convergence-driven replicate rounds (one more replicate of every cell iff the last raised the symbol's union of
//     feasible rung-3 / shortlist fits by > 2 % or gave a cell its first feasible fit; ≤ 4 rounds);
//   - stage-2 refinement: ≤ 8 cells (select.ts refineCells) × 8 lanes;
//   - qualification: per member the detailed centre, the centre, 8 stresses, selection 2 × 128 and confirmation 3 × 128.
// Equal methodological opportunity per symbol: the same schedules, caps, replicates, rounds rule, refinement quota and
// seeds (common random numbers, context.ts seedOf). Realized budgets differ only through the frozen convergence rules.
import { budgets, laneWorstCase } from '../vg-l0-full-joint/budgets.ts';
import type { Budget } from './search.ts';
import { fidelity } from '../vg-l0-risk-families/qualify.ts';

export type Kind = 'broad' | 'refine';

// NL0's island caps (the full trigger applies up to them) and the study's caps (performance components only beyond)
export const nl0Caps: Record<Kind, number> = {
  broad: budgets.study.broad.islandsMax,
  refine: budgets.study.refine.islandsMax
};
export const islandCaps: Record<Kind, number> = { broad: 16, refine: 16 };
export const schedules: Record<Kind, Budget> = {
  broad: { ...budgets.study.broad, islandsMax: islandCaps.broad },
  refine: { ...budgets.study.refine, islandsMax: islandCaps.refine }
};

export const firstReplicate = 101; // seed keys R101, R102, … (this study's namespace)
export const replicates = {
  base: 8, // per cell (P9-MSFT arm D)
  refine: 8, // per refined cell
  refineSeeds: 24, // ≤ 24 seeds per refined cell: its qualified broad members in NL0's original order
  maxRounds: 4,
  roundThreshold: 0.02
};
export const refineQuota = 8; // P9-MSFT arm D
export const maxAlternates = 2; // brief §6.2: one primary + up to two genuinely distinct alternatives

// per-lane deterministic bounds (requested evaluations; rounded up to 1,000): broad no designs; refine ≤ 24 seeds × 25
// designs + 2 focus seeds × 128
const up = (x: number) => Math.ceil(x / 1000) * 1000;

export const laneCaps: Record<Kind, number> = {
  broad: up(laneWorstCase(schedules.broad, 0, 0)),
  refine: up(laneWorstCase(schedules.refine, replicates.refineSeeds * 25 + 2 * 128, 2))
};

// qualification per member: detailed centre + centre + 8 stresses + selection 2 × 128 + confirmation 3 × 128 (arm D has
// no removal: it trades one book)
export const stressCount = 8;
export const perMemberMax = 2 + stressCount + (fidelity.selectReps + fidelity.confirmReps) * fidelity.n;
// a slice subject: the detailed centre + the centre with the boundary + the stresses + the selection family 2 × 128
// replayed + the session-close series (≤ 40 evaluations of 16 boundaries for a two-year slice)
export const perSubject = 2 + stressCount + fidelity.selectReps * fidelity.n + 40;

// The hard ceiling of requested official evaluations over the whole study (a resource safeguard, never convergence): P9-MSFT
// measured arm D at 3.69–3.95 M requested per cutoff on one symbol; 7 symbols × 4 cutoffs ≈ 110 M before qualification.
// A stage launches only if the remaining ceiling covers 1.5 × its expected cost and the disk keeps its reserve after its
// archive; completed jobs' archives are compressed (zstd, verified) by the chain before the next symbol's searches.
export const ceilingRequested = 250_000_000;
export const archiveBytesPerFresh = 4_800;
export const diskReserveBytes = 60 * 1024 ** 3;
