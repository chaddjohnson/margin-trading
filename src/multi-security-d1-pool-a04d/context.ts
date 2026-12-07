// MSD1-A04D (assignment 04D): the matched fixed-phenotype pilot of the optional POST-CAP REENTRY COOLDOWN per D1 book
// (assignment04d/PROTOCOL.md). Constants, paths, the cap and cooldown grids, the instrumented subset's rotations, the pilot
// and the limits. Every value here is frozen by the protocol freeze (assignment04d/results/protocol-freeze.json); a change
// is an amendment.
//
// A04D REUSES A03's instrument, evidence, fold and chain code unchanged (src/multi-security-d1-pool-a03), A04's starting
// rows, arm figures and identity anchors (src/multi-security-d1-pool-a04: every B arm is an A04 arm whose sealed detail
// hash and, where A04 instrumented it, sealed evidence the new binary must reproduce), A04C's plain-D1 bank
// (src/multi-security-d1-pool-a04c/configs.ts roleConfig 'DA-robust-profit'), and A03's write-once pool-dataset exports
// (read-only) for D21/D23/D24; the D19 pool doors (training gates of C19) are exported once into A04D's own cache.
// COPX is EXCLUDED (owner decision, brief §2): no COPX pool, row, door or record is opened or evaluated.
import path from 'node:path';
import { A04D_COOLDOWN_GRID } from '../d1-cap-cooldown/domain.ts';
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
  stress10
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
  stress10
};

export const PROTOCOL_ID = 'MSD1-A04D';
export const PROTOCOL_VERSION = '1.0.0';
export const STUDY_ID = 'research/multi-security-d1-pool'; // the job/attestation study (one study; A04D is a continuation)
export const a04dDir = path.join(researchDir, 'assignment04d');
export const a04dResults = path.join(a04dDir, 'results');
export const a04dCache = path.join(a04dDir, 'cache'); // git-ignored: job state, the D19 exports
export const a04Results = path.join(researchDir, 'assignment04', 'results'); // A04's sealed records (identity anchors)
export const a04cResults = path.join(researchDir, 'assignment04c', 'results');
export const a03DatasetCacheDir = a03DatasetCache; // A03's shared write-once exports (D21, D23, D24), READ-ONLY here
export const d19DatasetCacheDir = path.join(a04dCache, 'datasets'); // A04D's own write-once exports (D19)
export const sealsLogA04D = path.join(a04dResults, 'seals.jsonl');
export const doorLogA04D = path.join(a04dResults, 'doors.jsonl');
export const freezeFileA04D = path.join(a04dResults, 'protocol-freeze.json');
export const ledgerFileA04D = path.join(a04dResults, 'ledger.jsonl');
export const protocolFileA04D = path.join(a04dDir, 'PROTOCOL.md');
export const adoptionFileA04D = path.join(a04dDir, 'STANDARD_ADOPTION.json');
export const briefFileA04D = path.join(a04dDir, 'brief', 'BRIEF.md');
export const contractFileA04D = path.join(a04dDir, 'FEATURE_CONTRACT.md');
export const codeDirA04D = import.meta.dirname;

// ----- the universe (brief §2): six eligible symbols, 56 pools of 2–5 books; COPX excluded -----
export const ACTIVE_UNIVERSE = ['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'] as const;
export const DENYLIST = ['COPX'] as const;
export const MAX_BOOKS = 5;
export const POOL_COUNTS = { 2: 15, 3: 20, 4: 15, 5: 6 } as const; // 56

// ----- the grids (brief §4.1) -----
// B: common caps and single-book caps of 5, 15, 30, 60 calendar days (a deliberately bounded subset of A04's grid)
export const CAP_GRID: readonly number[] = [5, 15, 30, 60];
// C: the cooldown of the capped book(s), 1, 2, 3, 5, 10 exchange trading sessions (A04D_COOLDOWN_GRID)
export const CD_GRID: readonly number[] = A04D_COOLDOWN_GRID;
if (CD_GRID.join() !== '1,2,3,5,10') throw new Error('the A04D cooldown grid changed');
// the chronology's cap grid: the S1 grid unchanged (brief §4.2 prefers the same matrix; a uniform reduction only if necessary)
export const CHRONO_CAPS: readonly number[] = [5, 15, 30, 60]; // the planned upper bound fits the ceiling (PROTOCOL.md §8)

// ----- the instrumented subset (brief §4.3; predeclared, deterministic, before any outcome) -----
// Per pool p (canonical order within its size stratum, index i) and row type:
//   primary  OFF, common:Nc and its five cooldown arms, single:<b>:Ns and its five cooldown arms
//   selected OFF, common:Nc' and its five cooldown arms
// with Nc = CAP_GRID[(i + 0) % 4], Nc' = CAP_GRID[(i + 2) % 4], Ns = CAP_GRID[(i + 1) % 4], b = the pool's books[i % k]
// (the rotations balance every cap value and book position within each size stratum).
export const SUBSET_ROTATION = { primaryCommon: 0, selectedCommon: 2, single: 1 } as const;
// plus the selection-only extension S1-SEL (after every S1 job; labelled as selected by a nominal outcome): per pool size,
// among the primary rows' NOT-instrumented cooldown arms, the one with the largest and the one with the smallest nominal
// Δnet versus its matched B arm (ties: the lower identity), each with its B arm.

// ----- budget and execution (brief §4.3; standard §4.2, §6.5) -----
export const CEILING_EVALUATIONS = 2_000_000; // every requested official evaluation incl. retries, gates and the pilot
export const CPU_DIAGNOSTIC_CEILING = 5_000; // non-official CPU replays (brief §4.3), beyond engineering parity
export const execution = { batchSize: 8192, lingerMs: 30, hostWorkers: 8 } as const;
export const storage = { reserveGiB: 100, warnGiB: 120 } as const;
export const CENTRE_CHUNK = 256; // centre (detail) items per Lab call (memory only; results never depend on it)
export const INSTRUMENT_CHUNK = 16; // instrumented arms per Lab call (memory only)

// ----- the predeclared pilot (brief §4.1; frozen before any outcome): 2–5 books, every stage kind -----
// The pilot pools' S1 jobs and fold jobs ARE those stages' official jobs (sealed once, never rerun); the determinism jobs
// rerun the smallest pilot pool's S1 job under new names and must reproduce it exactly.
export const PILOT_POOLS = ['GDX+VGT', 'DE+DIS+ITB', 'DE+DIS+ITB+VGT', 'DE+DIS+GDX+ITB+VGT'] as const;
export const PILOT_DET = [
  { id: 'stop', pool: 'GDX+VGT', batch: 256, stopAfterFresh: 2048, interruption: 'graceful: EvalLab stopAfterFresh 2048, then --resume' },
  { id: 'unitkill', pool: 'GDX+VGT', batch: 256, stopAfterFresh: 0, interruption: 'abrupt: SIGKILL of the job unit after ≥ 2 batch receipts, then --resume' },
  { id: 'serverkill', pool: 'GDX+VGT', batch: 256, stopAfterFresh: 0, interruption: 'abrupt: SIGKILL of the job GPU server (gb14) after ≥ 2 batch receipts (the job must fail closed), then --resume' }
] as const;

// ----- the fold jobs: one per pool and door (a job holds one door) -----
//   F19  D19: the training gates of C19 (fold primaries and plain-D1, every chronology arm)
//   F21  D21: C19's slice (legacy and flat-start chains; plain-D1) + the training gates of C21
//   F23  D23: C21's slice + the training gates of C23
//   F24  D24: C23's slice
export const FOLD_DOORS = ['D19', 'D21', 'D23', 'D24'] as const;
export type FoldDoor = (typeof FOLD_DOORS)[number];
export const trainingDoorOf = { C19: 'D19', C21: 'D21', C23: 'D23' } as const;

export const doorNameOf = (door: string, symbols: readonly string[]) => `MSD1-${door}-${symbols.join('+')}`;
