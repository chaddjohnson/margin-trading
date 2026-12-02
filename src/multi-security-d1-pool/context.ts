// multi-security-d1-pool (MSD1-A01 1.0.0): Assignment 01 of the multi-security D1 research — the comparable
// standalone D1 optimization and frozen training baseline of SEVEN securities (COPX, ITB, DE, DIS, IYT, VGT, GDX),
// authorized by the user's brief research/multi-security-d1-pool/brief/BRIEF.md. research/multi-security-d1-pool/
// PROTOCOL.md is the authority; this file holds its constants.
//
// LINEAGE. The study code is P9-MSFT's (research/msft-d1-growth at 0e5d943b, src/msft-d1-growth/: arm D = the D1
// standalone arm, NL0 1.0.0's schedules, the accepted GPU evaluator) with (1) the SYMBOL as a new dimension (one engine
// door per symbol; every official job is one symbol at one cutoff), (2) arm D only (no Growth, no combined arms, no
// external controls), (3) the risk policy of the brief's pilot caps — src/vg-l0-risk-envelope-pilot/context.ts arms.EXP
// = src/risk-envelope/policy.ts `re-40-25-25@1.0.0` (marked DD ≤ 40 % of C0, every funded trade's principal loss ≤ 25 % of
// its funded principal, banked-capital DD ≤ 25 % of C0; both new limits on the liquidation basis; the unrounded
// neighbourhood instrument), (4) the robust-profit primary rule of the brief (select.ts), and (5) NO validation door: the
// study's doors end at 2024-12-31 (doors.ts); assignment 01 never reads a 2025–2026 price.
//
// THE ENGINE ON ONE SYMBOL (P9-MSFT's slot binding, unchanged): the accepted pooled engine (Priority 3's pool through RC 2,
// src/vg-l0-risk-families/evaluate.ts, and its CUDA port) takes a door of two engine SLOTS named GDX and VGT; here BOTH
// slots carry the same sessions of the study symbol and only the VGT-named slot's D1 book trades (D1·VGT-slot = D1·<SYM>);
// D1·GDX-slot, Growth·GDX-slot and Growth·VGT-slot are disabled in EVERY evaluation (EvalOptions.enabled). No evaluation
// file changes, so the GPU acceptance record stays valid.
import path from 'node:path';
import { RESEARCH_CAPITAL, RE_EXPERIMENTAL } from '../risk-envelope/policy.ts';
import { arms as pilotArms, type Arm as PilotArm } from '../vg-l0-risk-envelope-pilot/context.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';
import { deriveSeed } from '../optimizer/rng.ts';

export const STUDY = 'multi-security-d1-pool';
export const STUDY_ID = `research/${STUDY}`;
export const PROTOCOL_ID = 'MSD1-A01';
export const PROTOCOL_VERSION = '1.0.0';
export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const researchDir = path.join(repoRoot, 'research', STUDY);
export const resultsDir = path.join(researchDir, 'results');
export const cacheDir = path.join(researchDir, 'cache'); // git-ignored: job state, doors, datasets
export const sealsLog = path.join(resultsDir, 'seals.jsonl');
export const doorLog = path.join(resultsDir, 'doors.jsonl');
export const freezeFile = path.join(resultsDir, 'protocol-freeze.json');
export const engineeringFile = path.join(resultsDir, 'engineering', 'gates.json');
export const codeDir = import.meta.dirname;

// ----- the research universe (brief §1; the order of the brief's table — a processing order only, never a priority) -----

export const SYMBOLS = ['COPX', 'ITB', 'DE', 'DIS', 'IYT', 'VGT', 'GDX'] as const;
export type Sym = (typeof SYMBOLS)[number];
export const isSym = (s: string): s is Sym => (SYMBOLS as readonly string[]).includes(s);
export const symExposure: Record<Sym, string> = {
  COPX: 'Copper miners (ETF)',
  ITB: 'US home construction (ETF)',
  DE: 'Deere & Company (single stock)',
  DIS: 'The Walt Disney Company (single stock)',
  IYT: 'US transportation (ETF)',
  VGT: 'Information technology (ETF)',
  GDX: 'Gold miners (ETF)'
};

// Every seed of the study: deriveSeed('multi-security-d1-pool', ...labels). The SYMBOL NEVER ENTERS A SEED: every symbol
// sees identical screens, GA random streams and neighbourhood draws (common random numbers across symbols), so the
// symbols differ only by their data (PROTOCOL.md §7.1).
export const seedOf = (...labels: (string | number)[]) => deriveSeed(STUDY, ...labels);

export const C0 = RESEARCH_CAPITAL.initialAllocation; // the fixed $100,000 trading allocation per trade
// The study's risk policy (brief §5): the pilot's EXP arm, re-40-25-25@1.0.0. `ceiling` is its marked-DD limit ($40,000):
// the hypervolume / extension reference (0, $40,000), the slice breach count and the sequential verdict's ceiling.
export const POLICY = RE_EXPERIMENTAL;
export const ceiling = 40_000;
export const principalLossLimit = 25_000;
export const bankedDdLimit = 25_000;
export const secondaryCeiling = 35_000; // brief §5: the earlier study's $35,000 marked-DD criterion — a SECONDARY, report-only diagnostic

// ----- arms (the MSFT genome's arm keys are kept so its space code is reused unchanged; this study runs ONLY arm D) -----

export type ArmKey = 'D' | 'G' | 'C' | 'J' | 'S';
export const armKeys: readonly ArmKey[] = ['D'];
export type Family = 'D1' | 'G';
export const armName: Record<ArmKey, string> = {
  D: 'D1 standalone (one symbol, one $100,000 slot)',
  G: 'not part of this study',
  C: 'not part of this study',
  J: 'not part of this study',
  S: 'not part of this study'
};
export const armFamilies: Record<ArmKey, readonly Family[]> = {
  D: ['D1'],
  G: ['G'],
  C: ['D1', 'G'],
  J: ['D1', 'G'],
  S: ['D1', 'G']
};

// Only the VGT-named slot's D1 book trades: the GDX-named slot's books and Growth·VGT-slot are disabled.
const off = { 'D1:GDX': false, 'G:GDX': false } as const;
export const armOptions: Record<ArmKey, EvalOptions> = {
  D: { enabled: { ...off, 'G:VGT': false } },
  G: { enabled: { ...off, 'D1:VGT': false } },
  C: { enabled: { ...off } },
  J: { enabled: { ...off } },
  S: { enabled: { ...off } }
};

export const P: PilotArm = pilotArms.EXP;
if (P.policy !== RE_EXPERIMENTAL || P.markedDdLimit !== ceiling || P.nbInstrument !== 'unrounded')
  throw new Error('the study policy must be the pilot EXP arm (re-40-25-25@1.0.0)');
export type StudyArm = PilotArm & { study: ArmKey; families: readonly Family[]; options: EvalOptions };
export const armPolicy = (a: ArmKey): StudyArm => {
  if (a !== 'D') throw new Error(`arm ${a} is not part of this study`);
  return { ...P, study: a, families: armFamilies[a], options: armOptions[a] };
};

// ----- data, cutoffs, doors and slices -----

// The study's dates (PROTOCOL.md §3). Development 2016-01-04 → 2024-12-31 (R1's development window; the brief's
// "2016-01-01" — 2016-01-01 is a holiday and 01-02/03 a weekend, so the first session is 2016-01-04). Validation
// 2025-01-01 → 2026-10-23 is the brief's (an earlier end than R1's 2026-10-30, as standard §0.3 permits): SEALED in this
// assignment — no door of this study reaches it.
export const chronology = {
  firstSession: '2016-01-04',
  developmentEnd: '2024-12-31',
  validationStart: '2025-01-02',
  validationEnd: '2026-10-23' // fixed by the brief; never opened in assignment 01
} as const;

export type CutoffKey = 'C19' | 'C21' | 'C23' | 'C24';
export type DoorName = 'D19' | 'D21' | 'D23' | 'D24';
export interface CutoffSpec {
  key: CutoffKey;
  door: DoorName;
  end: string; // the cutoff close: the boundary of the continuous slice run
  sliceDoor: DoorName | null; // C24: none (the validation is not part of assignment 01)
  slice: [string, string] | null;
  previous: CutoffKey | null;
}
export const cutoffs: Record<CutoffKey, CutoffSpec> = {
  C19: {
    key: 'C19',
    door: 'D19',
    end: '2019-12-31',
    sliceDoor: 'D21',
    slice: ['2020-01-02', '2021-12-31'],
    previous: null
  },
  C21: {
    key: 'C21',
    door: 'D21',
    end: '2021-12-31',
    sliceDoor: 'D23',
    slice: ['2022-01-03', '2023-12-29'],
    previous: 'C19'
  },
  C23: {
    key: 'C23',
    door: 'D23',
    end: '2023-12-29',
    sliceDoor: 'D24',
    slice: ['2024-01-02', '2024-12-31'],
    previous: 'C21'
  },
  C24: { key: 'C24', door: 'D24', end: '2024-12-31', sliceDoor: null, slice: null, previous: 'C23' }
};
export const cutoffKeys: readonly CutoffKey[] = ['C19', 'C21', 'C23', 'C24'];
export const foldKeys: readonly CutoffKey[] = ['C19', 'C21', 'C23'];

// ----- the GPU execution contract (the accepted evaluator's Mode S; timings never select anything) -----

export const execution = {
  batchSize: 8192,
  lingerMs: 30,
  hostWorkers: 8,
  slice: 'msd1.slice',
  memoryHigh: '44G',
  memoryMax: '48G',
  memorySwapMax: '0'
};

let quiet = false;
export const setQuiet = (v: boolean) => {
  quiet = v;
};
export const log = (message: string) => {
  if (!quiet) console.log(`[${STUDY} ${new Date().toISOString().slice(11, 19)}Z] ${message}`);
};
export const r2 = (x: number) => Math.round(x * 100) / 100;
