// multi-security-d1-pool-sd04 (MSD1-SD04 1.0.0): exhaustive progressive shared-capital screening of SD03's sealed
// standalone banks (brief research/multi-security-d1-pool/security-discovery04/brief/BRIEF.md; the authority is
// research/multi-security-d1-pool/security-discovery04/PROTOCOL.md). This file holds the study's constants.
//
// LINEAGE. SD03's eleven symbols and sealed per-cutoff banks (fixed phenotypes: A01 arm-D configurations with SD03's
// unconditional maximum hold and fixed emergency switches); A03's D1-only pool candidates and joint Latin-hypercube
// instrument (one 14-column block per symbol); SD03's Q1–Q6 under re-40-25-25@1.0.0 with A03's pool Q6; A04C/SD03's causal
// fold chronology. NEW in SD04: pools of 1–5 of the eleven symbols evaluated on 5-symbol SUPERSET doors (the engine and
// the GPU encoder evaluate only the candidate's own books; the identity is a pilot gate), the progressive P0–P3 screen.
import path from 'node:path';
import { deriveSeed } from '../optimizer/rng.ts';
import {
  type CutoffKey,
  type CutoffSpec,
  type DoorName,
  C0,
  armPolicy,
  bankedDdLimit,
  ceiling,
  cutoffKeys,
  cutoffs,
  foldKeys,
  principalLossLimit,
  secondaryCeiling
} from '../multi-security-d1-pool/context.ts';
import { EM_POLICY, SYMBOLS, type Sym, isSym } from '../multi-security-d1-pool-sd03/context.ts';

export type { CutoffKey, CutoffSpec, DoorName, Sym };
export {
  C0,
  EM_POLICY,
  SYMBOLS,
  armPolicy,
  bankedDdLimit,
  ceiling,
  cutoffKeys,
  cutoffs,
  foldKeys,
  isSym,
  principalLossLimit,
  secondaryCeiling
};

export const STUDY_ID = 'research/multi-security-d1-pool'; // the job / attestation study (SD04 is a continuation)
export const PROTOCOL_ID = 'MSD1-SD04';
// AM3 (owner-authorized O1 continuation, 2026-12-12): PROTOCOL.md 1.0.0 stays frozen and unchanged; PROTOCOL-1.1.0.md
// replaces only its operational rules (ceilings, sizing, the supplemental timing pilot, reprojection, tooling). The AM3
// timing records and sizing record carry 1.1.0; the original pilot's sealed records carry 1.0.0.
// AM4 (owner-authorized, 2026-12-12; code amendment A3): PROTOCOL-1.2.0.md changes ONLY the GPU-job planning bound
// (49.5 → 53.0 h; the hard 55 h / 40,000,000 and the 36,000,000 planning bound unchanged) and adds the AM4 link of the
// amendment chain, the AM4 sizing record and the campaign guard; every campaign job and record carries 1.2.0.
export const PROTOCOL_BASE_VERSION = '1.0.0';
export const PROTOCOL_AM3_VERSION = '1.1.0';
export const PROTOCOL_VERSION = '1.2.0';
export const AMENDMENT_AM3 = 'AM3';
export const AMENDMENT_ID = 'AM4';
export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const researchDir = path.join(repoRoot, 'research', 'multi-security-d1-pool');
export const sd03Dir = path.join(researchDir, 'security-discovery03');
export const sd04Dir = path.join(researchDir, 'security-discovery04');
export const resultsDir = path.join(sd04Dir, 'results');
export const cacheDir = path.join(sd04Dir, 'cache'); // git-ignored: job state, archives, per-door datasets
export const datasetCacheOf = (door: DoorName) => path.join(cacheDir, 'datasets', door); // shared write-once per door
export const sealsLog = path.join(resultsDir, 'seals.jsonl');
export const freezeFile = path.join(resultsDir, 'protocol-freeze.json'); // the original 1.0.0 freeze (never rewritten)
export const amendedProtocolFile = path.join(sd04Dir, 'PROTOCOL-1.1.0.md'); // AM3's amended operational rules
export const amendedProtocolAm4File = path.join(sd04Dir, 'PROTOCOL-1.2.0.md'); // AM4's delta (the planning bound)
export const freezeAm3File = path.join(resultsDir, 'protocol-freeze-AM3.json'); // AM3's freeze, chained to the original
export const freezeAm4File = path.join(resultsDir, 'protocol-freeze-AM4.json'); // AM4's freeze, chained to AM3's
export const sizingFile = path.join(resultsDir, 'plan', 'sizing.json'); // the original sizing decision (STOP; history)
export const sizingAm3File = path.join(resultsDir, 'plan', 'sizing-AM3.json'); // the AM3 decision (STOP; history)
export const sizingAm4File = path.join(resultsDir, 'plan', 'sizing-AM4.json'); // the sizing decision in force (AM4)
export const reprojectionsFile = path.join(resultsDir, 'plan', 'reprojections.jsonl');
export const codeDir = import.meta.dirname;

// ----- universe and pool size (brief §2 G1; hard everywhere) -----

export const MIN_BOOKS = 1;
export const MAX_BOOKS = 5;
export const SUPERSET_SIZE = 5; // every official job runs on a 5-symbol pinned door containing its subsets

// Every seed: deriveSeed('msd1-sd04', ...labels). No symbol, subset or configuration enters a seed of the instrument
// (common random numbers across every configuration of a cutoff).
export const SEED_NAMESPACE = 'msd1-sd04';
export const seedOf = (...labels: (string | number)[]) => deriveSeed(SEED_NAMESPACE, ...labels);

// ----- the screen (brief §5; PROTOCOL.md §6–§9) -----

export const fidelity = { n: 128, selectReps: 2, confirmReps: 3 } as const;
export const P1 = { topPerSize: 5000, rankedSizes: [3, 4, 5] as const, rescue: 500, control: 500 } as const;
export const P2 = { top: 600, protectedMin: 100, profit: 250 } as const; // profit: the §2.4 promotion guard (≥ ¼ centre-profit)
export const BAND = 0.02; // SD03's near-equivalence band
export const SLICE_DIAGNOSTICS_PER_FOLD = 50;
export const tokenShare = 0.05; // A03's token-participation label (report-only)

// ----- the GPU execution contract (SD03's Mode S; timings never select anything) -----

export const execution = {
  batchSize: 8192,
  lingerMs: 30,
  hostWorkers: 8,
  slice: 'msd1.slice',
  memoryHigh: '44G',
  memoryMax: '48G',
  memorySwapMax: '0'
};

// ----- hard ceilings and the planning bounds (cumulative from the start of SD04; pilot, gates, failed and interrupted
// work included). AM3 (owner decision S4-3, continuation brief §0): hard 55 GPU-job hours AND 40,000,000 requested
// official evaluations; planning bounds 49.5 h AND 36,000,000. AM4 (owner decision, brief CONTINUATION_AM4.md §2): the
// GPU-job planning bound 49.5 → 53.0 h (the original 10 % time reserve is superseded: 2 h remain between 53 and 55); the
// hard ceilings and the 36,000,000 planning bound are unchanged; no further increase is authorized. The original 1.0.0
// values (24 h hard, 21.6 h planning) stay recorded in PROTOCOL.md and the original sizing record, AM3's in
// PROTOCOL-1.1.0.md and sizing-AM3.json. -----

export const CEILING_EVALUATIONS = 40_000_000; // requested official evaluations (unchanged by AM3)
export const CEILING_GPU_JOB_HOURS = 55; // Σ official job walls (open → release); AM3 (was 24 under 1.0.0)
export const PLAN_EVALUATIONS = 36_000_000; // planning bound (unchanged by AM3)
export const PLAN_GPU_JOB_HOURS = 53; // planning bound; AM4 (49.5 under AM3, 21.6 under 1.0.0)
export const AM3_PLAN_GPU_JOB_HOURS = 49.5; // the AM3 planning bound (history: sizing-AM3.json STOP was decided against it)
export const ORIGINAL_CEILINGS = {
  evaluations: 40_000_000,
  gpuJobHours: 24,
  planEvaluations: 36_000_000,
  planGpuJobHours: 21.6
};
// AM3 supplemental timing confirmation (continuation brief §3.1): a sublimit inside the campaign budgets, not an allocation
export const TIMING_PILOT_LIMITS = { evaluations: 250_000, gpuJobHours: 0.5 };
export const CPU_REPLAY_CAP = 5000; // diagnostic CPU replays (brief §3; unit = one replayed subject, PROTOCOL.md §11.4)
export const diskReserveBytes = 100 * 1024 ** 3;
export const diskWarningBytes = 120 * 1024 ** 3;

export type Round = 'A' | 'B' | 'C';
export const ROUNDS: readonly Round[] = ['A', 'B', 'C'];

let quiet = false;
export const setQuiet = (v: boolean) => {
  quiet = v;
};
export const log = (message: string) => {
  if (!quiet) console.log(`[sd04 ${new Date().toISOString().slice(11, 19)}Z] ${message}`);
};
export const r2 = (x: number) => Math.round(x * 100) / 100;
export const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
export const rel = (f: string) => path.relative(repoRoot, f);

export const isSd04Sym = (s: string): s is Sym => isSym(s);
export const symIndex = (s: string) => {
  const i = (SYMBOLS as readonly string[]).indexOf(s);

  if (i < 0) throw new Error(`${JSON.stringify(s)} is not one of the eleven SD04 symbols`);
  return i;
};
