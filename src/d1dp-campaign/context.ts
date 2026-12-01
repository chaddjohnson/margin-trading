// The D1 downside-protection CAMPAIGN (research/d1-downside-protection-campaign/PROTOCOL.md): constants, paths and the
// campaign's own seed namespace. A standard 5.0.0 optimization study (scope `optimization`, evaluation backend
// gpu-required): two D1 books (D1·GDX, D1·VGT) with their existing genes, RC 1/RC 2 controls and the opt-in RC 3 / T1V
// mechanisms, jointly searched in the pooled N/original portfolio; Growth·VGT FIXED at N/original's phenotype
// (134e40dc8739b464, Growth 1.4.0); Growth·GDX OFF; Priority 3's L0 pool. Assignment 2 prepares and pilots it; the
// folds, qualification, validation and post-validation evaluation are later, separately authorized assignments.
import path from 'node:path';
import { deriveSeed } from '../optimizer/rng.ts';

export const STUDY = 'd1-downside-protection-campaign';
export const PROTOCOL_ID = 'D1DP-C';
export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const researchDir = path.join(repoRoot, 'research', STUDY);
export const resultsDir = path.join(researchDir, 'results');
export const cacheRoot = path.join(researchDir, 'cache'); // git-ignored: job archives, checkpoints, datasets
export const codeDir = import.meta.dirname;

// the campaign's deterministic seeds: never shared with another study's namespace
export const seedOf = (...labels: (string | number)[]) => deriveSeed(STUDY, ...labels);

export const symbols = ['GDX', 'VGT'] as const;
export type Sym = (typeof symbols)[number];

// Economics (Priority 3 / NL0 1.0.0 §1.1, unchanged): one exclusive fixed $100,000 slot, 5 bps per side, 11% simple
// interest by calendar day, fractional shares; the marked minute DD ceiling 35% of the slot (≤, standard §2.1).
export const economics = { budget: 100_000, ceiling: 35_000, costBps: 5, rate: 0.11 } as const;

// The hypervolume reference of the D1 objective (proposal §6): (−robust net, p90 worst funded-D1 principal loss) against
// (0, $25,000) — a quarter of the slot, above every development D1 loss of the benchmarks (≤ $8,093).
export const D1_HV_REFERENCE = 25_000;

// R1 (config/research/date-ranges.json): development 2016-01-04 → 2024-12-31; validation 2025-01-02 → 2026-10-30. The
// campaign's search, screening, qualification and pilots read only the cutoff doors D19 / D21 / D23 / D24.
export const cutoffKeys = ['C19', 'C21', 'C23', 'C24'] as const;
export type CutoffKey = (typeof cutoffKeys)[number];
export const doorOfCutoff: Record<CutoffKey, 'D19' | 'D21' | 'D23' | 'D24'> = {
  C19: 'D19',
  C21: 'D21',
  C23: 'D23',
  C24: 'D24'
};
export const developmentDoors = ['D19', 'D21', 'D23', 'D24'] as const;

export const log = (message: string) =>
  console.error(`[${PROTOCOL_ID} ${new Date().toISOString().slice(11, 19)}Z] ${message}`);
