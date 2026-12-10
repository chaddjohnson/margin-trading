// multi-security-d1-pool-sd03 (MSD1-SD03 1.0.0): comparable standalone D1 optimization of the non-technology universe
// (brief research/multi-security-d1-pool/security-discovery03/brief/BRIEF.md; the authority is
// research/multi-security-d1-pool/security-discovery03/PROTOCOL.md). This file holds the study's constants.
//
// LINEAGE. A01's arm-D NL0 lanes (src/multi-security-d1-pool/: P9-MSFT's arm D, the accepted re-40-25-25@1.0.0 policy,
// Q1–Q6, the 2 × 128 selection / 3 × 128 confirmation instrument, the fold chronology C19/C21/C23/C24) with:
//   (1) the eleven SD03 symbols;
//   (2) every evaluation a ONE-BOOK D1-only pool (src/d1-pools; topology [D1:<SYM>]) through the official GPU (Phase 14
//       record), because the unconditional maximum hold exists only on the pool path; A02 proved the one-book pool
//       identical to A01's legacy slot binding (funded lots, virtual trades, record) for emergency and cap OFF;
//   (3) two searchable genes appended to A01's genome: the unconditional maximum hold (OFF or 5…180 calendar days) and the
//       emergency protection (OFF / ON with the fixed AND 975/1/100 policy); post-cap cooldown absent everywhere;
//   (4) a protected PLAIN lane (family A, no decline gate, cap OFF, emergency OFF) beside A01's eight full cells;
//   (5) SD03's selection (select.ts) and phenotype bank, and a refinement sized by the frozen pilot rule.
import fs from 'node:fs';
import path from 'node:path';
import { deriveSeed } from '../optimizer/rng.ts';
import {
  type CutoffKey,
  type CutoffSpec,
  type DoorName,
  type StudyArm,
  armPolicy,
  bankedDdLimit,
  ceiling,
  chronology,
  cutoffKeys,
  cutoffs,
  foldKeys,
  principalLossLimit,
  secondaryCeiling,
  C0
} from '../multi-security-d1-pool/context.ts';

export type { CutoffKey, CutoffSpec, DoorName, StudyArm };
export {
  armPolicy,
  bankedDdLimit,
  ceiling,
  chronology,
  cutoffKeys,
  cutoffs,
  foldKeys,
  principalLossLimit,
  secondaryCeiling,
  C0
};
export type { ArmKey, Family } from '../multi-security-d1-pool/context.ts';

export const STUDY_ID = 'research/multi-security-d1-pool'; // the job / attestation study (SD03 is a continuation)
export const PROTOCOL_ID = 'MSD1-SD03';
export const PROTOCOL_VERSION = '1.0.0';
export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const researchDir = path.join(repoRoot, 'research', 'multi-security-d1-pool');
export const sd03Dir = path.join(researchDir, 'security-discovery03');
export const resultsDir = path.join(sd03Dir, 'results');
export const cacheDir = path.join(sd03Dir, 'cache'); // git-ignored: job state, prefix doors, datasets
export const datasetCacheDir = path.join(cacheDir, 'datasets'); // the shared write-once pool-dataset exports
export const sealsLog = path.join(resultsDir, 'seals.jsonl');
export const freezeFile = path.join(resultsDir, 'protocol-freeze.json');
export const sizingFile = path.join(resultsDir, 'plan', 'sizing.json');
// AM1 (AMENDMENTS.md, the owner's P1 decision): the amended sizing record — a NEW sealed record beside the original STOP
// record (results/plan/sizing.json stays byte-identical); the record in force is AM1's once it exists
export const sizingAm1File = path.join(resultsDir, 'plan', 'sizing-AM1.json');
export const effectiveSizingFile = () => (fs.existsSync(sizingAm1File) ? sizingAm1File : sizingFile);
export const codeDir = import.meta.dirname;

// ----- the universe (brief §0; the brief's order — a processing order only, never a priority or a budget weight) -----

export const SYMBOLS = ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB'] as const;
export type Sym = (typeof SYMBOLS)[number];
export const isSym = (s: string): s is Sym => (SYMBOLS as readonly string[]).includes(s);
export const EXCLUDED = {
  technology: ['NVDA', 'AMD', 'SMH', 'SOXX', 'EWT', 'QQQ', 'VGT', 'IGV'],
  deferred: ['VIG'],
  permanent: ['COPX']
} as const;
export const STUDY_MAX_BOOKS = 1; // SD03: every official configuration is ONE book (hard cap of the program: 5)

// Every seed: deriveSeed('msd1-sd03', ...labels). The SYMBOL NEVER ENTERS A SEED (common random numbers across symbols).
export const SEED_NAMESPACE = 'msd1-sd03';
export const seedOf = (...labels: (string | number)[]) => deriveSeed(SEED_NAMESPACE, ...labels);

// ----- the two appended searchable controls (brief §3) -----

// the unconditional maximum hold: OFF or one of the brief's calendar-day values (Phase 13 semantics: a funded lot is
// sold at the first eligible exit time once it has been held this many calendar days)
export const CAP_DAYS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180] as const;
// the ordinal gene's levels: the ten values in increasing order, then OFF (the "longest": no time limit)
export const capLevels: readonly (number | null)[] = [...CAP_DAYS, null];
export const CAP_OFF_INDEX = capLevels.length - 1; // 10
// the emergency protection: OFF or the brief's fixed policy (Phase 11 semantics, virtual and funded)
export const EM_POLICY = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;
export const emLevels = [false, true] as const;

// ----- the GPU execution contract (Mode S of the accepted evaluator; timings never select anything) -----

export const execution = {
  batchSize: 8192,
  lingerMs: 30,
  hostWorkers: 8,
  slice: 'msd1.slice',
  memoryHigh: '44G',
  memoryMax: '48G',
  memorySwapMax: '0'
};

// ----- hard ceilings (brief §4: whichever first; pilot, failed and interrupted work included) -----

export const CEILING_EVALUATIONS = 220_000_000; // requested official evaluations
export const CEILING_GPU_JOB_HOURS = 40; // Σ official job walls (open → release)
export const diskReserveBytes = 100 * 1024 ** 3; // the storage policy's hard reserve
export const diskWarningBytes = 120 * 1024 ** 3;

let quiet = false;
export const setQuiet = (v: boolean) => {
  quiet = v;
};
export const log = (message: string) => {
  if (!quiet) console.log(`[sd03 ${new Date().toISOString().slice(11, 19)}Z] ${message}`);
};
export const r2 = (x: number) => Math.round(x * 100) / 100;
export const rel = (f: string) => path.relative(repoRoot, f);
export { armOptions } from '../multi-security-d1-pool/context.ts';
