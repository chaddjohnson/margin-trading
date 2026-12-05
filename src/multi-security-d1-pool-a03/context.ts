// MSD1-A03 (assignment 03): the official frozen-phenotype shared-capital screen of the 112 supported pools of the seven
// symbols' frozen A01 candidates (assignment03/PROTOCOL.md). Constants, paths, seeds, options and limits. Every value
// here is frozen by the protocol freeze (assignment03/results/protocol-freeze.json); a change is an amendment.
import path from 'node:path';
import { deriveSeed } from '../optimizer/rng.ts';
import {
  C0,
  bankedDdLimit,
  ceiling,
  principalLossLimit,
  repoRoot,
  researchDir,
  secondaryCeiling
} from '../multi-security-d1-pool/context.ts';
import type { PoolEvalOptions } from '../d1-pools/config.ts';

export { C0, bankedDdLimit, ceiling, principalLossLimit, repoRoot, researchDir, secondaryCeiling };

export const PROTOCOL_ID = 'MSD1-A03';
export const PROTOCOL_VERSION = '1.0.0';
export const STUDY_ID = 'research/multi-security-d1-pool'; // the job/attestation study (one study; A03 is a continuation)
export const a03Dir = path.join(researchDir, 'assignment03');
export const a03Results = path.join(a03Dir, 'results');
export const a03Cache = path.join(a03Dir, 'cache'); // git-ignored: job state (archives, checkpoints)
export const datasetCacheDir = path.join(a03Cache, 'datasets'); // the shared write-once pool-dataset cache
export const sealsLogA03 = path.join(a03Results, 'seals.jsonl');
export const doorLogA03 = path.join(a03Results, 'doors.jsonl');
export const freezeFileA03 = path.join(a03Results, 'protocol-freeze.json');
export const ledgerFileA03 = path.join(a03Results, 'ledger.jsonl'); // the evaluation accounting (one line per job)
export const protocolFileA03 = path.join(a03Dir, 'PROTOCOL.md');
export const adoptionFileA03 = path.join(a03Dir, 'STANDARD_ADOPTION.json');
export const codeDirA03 = import.meta.dirname;

// ----- seeds: one namespace for A03 (never A01's labels except the predeclared P0-EQ equivalence check) -----
export const SEED_NAMESPACE = 'multi-security-d1-pool';
export const seedA03 = (...labels: (string | number)[]) => deriveSeed(SEED_NAMESPACE, 'a03', ...labels);

// ----- the instrument (A01 §8 jointly over the pool's books; standard §5.3) -----
export const fidelity = { n: 128, selectReps: 2, confirmReps: 3 } as const;
export const perConfiguration = 2 + (fidelity.selectReps + fidelity.confirmReps) * fidelity.n; // 642 requested at most

// ----- options (economics unchanged: options {} = 5 bps per side inside fills, 11 % simple interest, fractional
// shares, harmonized arming from 2016-01-04, no funding start or blackouts; emergency OFF on every book) -----
export const baseOptions: PoolEvalOptions = {};
export const stress10: PoolEvalOptions = { friction: { costBps: 10 } }; // Q5
// report-only stresses of the shortlisted configurations (A01's eight, Priority 5's list) and COPX's whole-pool costs
export const reportStresses: Record<string, PoolEvalOptions['friction']> = {
  'cost 0 bps': { costBps: 0 },
  'cost 2 bps': { costBps: 2 },
  'cost 10 bps': { costBps: 10 },
  'cost 20 bps': { costBps: 20 },
  'interest 14%': { rate: 0.14 },
  'stop slippage +10 bps': { stopSlippageBps: 10 },
  'stop slippage +25 bps': { stopSlippageBps: 25 },
  'next-open stops': { stopFill: 'next-open' }
};
export const copxCosts: Record<string, PoolEvalOptions['friction']> = {
  'uniform cost 20 bps (every book)': { costBps: 20 },
  'uniform cost 50 bps (every book)': { costBps: 50 }
};

// ----- risk policy re-40-25-25@1.0.0 (liquidation basis), the token-participation threshold (standard §0.3 default) -----
export const POLICY_ID = 're-40-25-25@1.0.0';
export const tokenShare = 0.05;

// ----- windows, doors and folds (no door after 2024-12-31; validation 2025-01-01 → 2026-10-23 sealed) -----
export const DEVELOPMENT = { first: '2016-01-04', last: '2024-12-31' } as const;
export const VALIDATION_SEALED = { first: '2025-01-01', last: '2026-10-23' } as const;
export type A03Door = 'D21' | 'D23' | 'D24';
export const A03_DOORS: readonly A03Door[] = ['D21', 'D23', 'D24'];
export type FoldCut = 'C19' | 'C21' | 'C23';
export const folds: readonly { cut: FoldCut; door: A03Door; boundary: string; slice: [string, string] }[] = [
  { cut: 'C19', door: 'D21', boundary: '2019-12-31', slice: ['2020-01-02', '2021-12-31'] },
  { cut: 'C21', door: 'D23', boundary: '2021-12-31', slice: ['2022-01-03', '2023-12-29'] },
  { cut: 'C23', door: 'D24', boundary: '2023-12-29', slice: ['2024-01-02', '2024-12-31'] }
];
export const closeChunk = 16; // ≤ 16 period boundaries per evaluation (the GPU's period limit; A01 §11)

// ----- budget and execution (standard §4.2, §6.5) -----
export const CEILING_EVALUATIONS = 18_000_000; // brief §2: every official backend evaluation, inclusive
export const execution = { batchSize: 8192, lingerMs: 30, hostWorkers: 8 } as const;
export const storage = { reserveGiB: 100, warnGiB: 120 } as const;

export const doorNameOf = (door: A03Door, symbols: readonly string[]) => `MSD1-${door}-${symbols.join('+')}`;
