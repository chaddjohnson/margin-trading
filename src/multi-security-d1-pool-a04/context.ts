// MSD1-A04 (assignment 04): the matched fixed-phenotype pilot of the optional UNCONDITIONAL MAXIMUM HOLD per D1 book
// (assignment04/PROTOCOL.md). Constants, paths, the cap grid, the pilot and the limits. Every value here is frozen by the
// protocol freeze (assignment04/results/protocol-freeze.json); a change is an amendment.
//
// A04 REUSES A03's instrument, evidence, fold and chain code unchanged (src/multi-security-d1-pool-a03: the joint Latin
// hypercube rows seedA03('nbhd', role, rep) — the MATCHED random rows of every arm —, evidenceOf's Q1–Q6, foldItems'
// structure, chainOf's support rule) and A03's write-once pool-dataset exports (read-only: every door A04 opens was
// exported by A03; a missing export refuses the job instead of writing into A03's cache).
import path from 'node:path';
import { A04_CAP_GRID } from '../d1-hold-cap/domain.ts';
import {
  C0,
  bankedDdLimit,
  ceiling,
  principalLossLimit,
  repoRoot,
  researchDir,
  secondaryCeiling
} from '../multi-security-d1-pool/context.ts';
import {
  DEVELOPMENT,
  VALIDATION_SEALED,
  POLICY_ID,
  a03Results,
  baseOptions,
  closeChunk,
  datasetCacheDir as a03DatasetCache,
  fidelity,
  folds,
  perConfiguration,
  stress10,
  tokenShare
} from '../multi-security-d1-pool-a03/context.ts';

export {
  C0,
  DEVELOPMENT,
  VALIDATION_SEALED,
  POLICY_ID,
  a03Results,
  bankedDdLimit,
  baseOptions,
  ceiling,
  closeChunk,
  fidelity,
  folds,
  perConfiguration,
  principalLossLimit,
  repoRoot,
  researchDir,
  secondaryCeiling,
  stress10,
  tokenShare
};

export const PROTOCOL_ID = 'MSD1-A04';
export const PROTOCOL_VERSION = '1.0.0';
export const STUDY_ID = 'research/multi-security-d1-pool'; // the job/attestation study (one study; A04 is a continuation)
export const a04Dir = path.join(researchDir, 'assignment04');
export const a04Results = path.join(a04Dir, 'results');
export const a04Cache = path.join(a04Dir, 'cache'); // git-ignored: job state (archives, checkpoints)
export const datasetCacheDir = a03DatasetCache; // A03's shared write-once exports, READ-ONLY for A04 (guarded in jobs.ts)
export const sealsLogA04 = path.join(a04Results, 'seals.jsonl');
export const doorLogA04 = path.join(a04Results, 'doors.jsonl');
export const freezeFileA04 = path.join(a04Results, 'protocol-freeze.json');
export const ledgerFileA04 = path.join(a04Results, 'ledger.jsonl');
export const protocolFileA04 = path.join(a04Dir, 'PROTOCOL.md');
export const adoptionFileA04 = path.join(a04Dir, 'STANDARD_ADOPTION.json');
export const briefFileA04 = path.join(a04Dir, 'brief', 'BRIEF.md');
export const codeDirA04 = import.meta.dirname;

// ----- the cap grid (brief §2: OFF and the ten enabled values, calendar days) -----
export const GRID: readonly number[] = A04_CAP_GRID;
if (GRID.join() !== '5,10,15,20,30,45,60,90,120,180') throw new Error('the A04 grid changed');

// ----- budget and execution (brief §4.4; standard §4.2, §6.5) -----
export const CEILING_EVALUATIONS = 4_000_000; // every requested official evaluation incl. the gate's parity/smoke items
export const execution = { batchSize: 8192, lingerMs: 30, hostWorkers: 8 } as const;
export const storage = { reserveGiB: 100, warnGiB: 120 } as const;
export const CENTRE_CHUNK = 256; // centre (detail) items per Lab call (memory only; results never depend on it)
export const INSTRUMENT_CHUNK = 16; // instrumented configurations per Lab call (memory only)

// ----- the predeclared pilot (brief §4.4; frozen before any outcome): 2–5 books, COPX and COPX-free -----
// The pilot pools' S1 jobs and the pilot fold pool's S2-CH jobs ARE those stages' official jobs (sealed once, never
// rerun); the determinism jobs rerun the smallest pilot pool's S1 job under new names and must reproduce it exactly.
export const PILOT_POOLS = ['GDX+VGT', 'COPX+DE+GDX', 'COPX+DE+GDX+ITB', 'DE+DIS+GDX+ITB+VGT'] as const;
export const PILOT_FOLD_POOL = 'GDX+VGT';
export const PILOT_DET = [
  {
    id: 'stop',
    pool: 'GDX+VGT',
    batch: 256,
    stopAfterFresh: 2048,
    interruption: 'graceful: EvalLab stopAfterFresh 2048, then --resume'
  },
  {
    id: 'unitkill',
    pool: 'GDX+VGT',
    batch: 256,
    stopAfterFresh: 0,
    interruption: 'abrupt: SIGKILL of the job unit after ≥ 2 batch receipts, then --resume'
  },
  {
    id: 'serverkill',
    pool: 'GDX+VGT',
    batch: 256,
    stopAfterFresh: 0,
    interruption:
      'abrupt: SIGKILL of the job GPU server (gb13) after ≥ 2 batch receipts (the job must fail closed), then --resume'
  }
] as const;

// ----- the named references (brief §4.1; reported, never a filter) -----
export const NAMED_REFERENCES = ['COPX+DE+GDX+ITB', 'GDX+VGT'] as const;
// A03 NEXT §2: the strongest qualified COPX-free pools of each category (reference labels for reporting; never a filter)
export const COPX_FREE_REFERENCES = [
  'DE+DIS+ITB',
  'DE+ITB+IYT',
  'DE+ITB',
  'DE+DIS+ITB+VGT',
  'DE+DIS+VGT',
  'DE+ITB+IYT+VGT',
  'DE+GDX+ITB',
  'DE+GDX',
  'DE+DIS+GDX+ITB',
  'DE+GDX+ITB+VGT',
  'DE+DIS+GDX+ITB+VGT',
  'DE+DIS+GDX+VGT'
] as const;

export const doorNameOf = (door: string, symbols: readonly string[]) => `MSD1-${door}-${symbols.join('+')}`;
