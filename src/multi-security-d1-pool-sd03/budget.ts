// MSD1-SD03 budgets (PROTOCOL.md §8). A01's NL0 per-lane schedules, island caps and lane bounds UNCHANGED (A01 budget.ts:
// broad lane = 5B's V-cell schedule; refinement lane = 5B's informed schedule seeded by the same cutoff's qualified broad
// members; Priority 5's island caps 16), applied IDENTICALLY to every symbol and cutoff, with SD03's allocation:
//   - base broad lanes: 9 lane cells (A01's eight full cells D.<f><g> with cap and emergency searchable + the protected
//     PLAIN cell P.A0) × 6 replicates (R101–R106) = 54 per symbol and cutoff (plain: 6 of 54 = 11.1 %) — AM1 (the owner's
//     P1 decision; frozen 1.0.0 had 8 replicates, R101–R108 = 72); a fired round adds R107, then R108 (≤ 18 lanes);
//   - convergence-driven replicate rounds: A01's rule (2 %), at most 2 rounds (A01: 4);
//   - refinement: the plain cell ALWAYS + ≤ 5 full cells by A01's refineCells rule (quota 5) = ≤ 6 cells × L lanes, L
//     fixed by the sealed pilot sizing record (results/plan/sizing.json; PROTOCOL.md §8.3: the largest L in {8, 6, 4, 3}
//     whose projection fits the planning bounds) — plain: 1 of ≤ 6 refined cells;
//   - qualification: A01's per member (650 requested).
import fs from 'node:fs';
import { budgets, laneWorstCase } from '../vg-l0-full-joint/budgets.ts';
import type { Budget } from './search.ts';
import { fidelity } from '../vg-l0-risk-families/qualify.ts';
import { effectiveSizingFile } from './context.ts';

export type Kind = 'broad' | 'refine';

export const nl0Caps: Record<Kind, number> = {
  broad: budgets.study.broad.islandsMax,
  refine: budgets.study.refine.islandsMax
};
export const islandCaps: Record<Kind, number> = { broad: 16, refine: 16 };
export const schedules: Record<Kind, Budget> = {
  broad: { ...budgets.study.broad, islandsMax: islandCaps.broad },
  refine: { ...budgets.study.refine, islandsMax: islandCaps.refine }
};

export const firstReplicate = 101;
export const PILOT_REPLICATE = 901; // the pilot's lanes (timing only; never a study lane, seed or selection input)
export const REFINE_LANE_OPTIONS = [8, 6, 4, 3] as const;
export const replicates = {
  base: 6, // AM1 (P1): 8 → 6 broad replicates per lane cell; rounds, threshold and seeds unchanged
  refineSeeds: 24,
  maxRounds: 2,
  roundThreshold: 0.02
};
export const refineQuotaFull = 5; // full cells refined besides the plain cell
export const maxAlternates = 4; // a bank: the robust leader + up to four role alternatives (≤ 5)

// the refinement lanes per refined cell: from the SEALED sizing record in force only (official stages refuse without it):
// AM1's results/plan/sizing-AM1.json once it exists, else the original results/plan/sizing.json (its decision: STOP)
export const refineLanesOf = (decision: { refineLanes: number | null }): number => {
  const L = decision.refineLanes;

  if (L === null || !(REFINE_LANE_OPTIONS as readonly number[]).includes(L))
    throw new Error(`the sizing record's refinement lanes ${L} is not one of ${REFINE_LANE_OPTIONS.join(', ')}`);
  return L;
};
export const refineLanes = (): number => {
  const f = effectiveSizingFile();

  if (!fs.existsSync(f)) throw new Error('the pilot sizing record (results/plan/sizing.json) does not exist');
  return refineLanesOf(
    (JSON.parse(fs.readFileSync(f, 'utf8')) as { decision: { refineLanes: number | null } }).decision
  );
};

const up = (x: number) => Math.ceil(x / 1000) * 1000;

export const laneCaps: Record<Kind, number> = {
  broad: up(laneWorstCase(schedules.broad, 0, 0)),
  refine: up(laneWorstCase(schedules.refine, replicates.refineSeeds * 25 + 2 * 128, 2))
};

export const stressCount = 8;
export const perMemberMax = 2 + stressCount + (fidelity.selectReps + fidelity.confirmReps) * fidelity.n; // 650
// a slice subject on the next door: the detailed legacy-chain run + the flat-start run + the 2 × 128 selection draws
// with the legacy boundary (A01's slice instrument without the per-close series) — report-only
export const perSubject = 3 + fidelity.selectReps * fidelity.n;

export const archiveBytesPerFresh = 4_800; // A01's measured archive growth (refined by the pilot)
