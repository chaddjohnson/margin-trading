// d1-downside-protection (Assignment 1, research/d1-downside-protection/brief/BRIEF.md): the study's constants. A
// diagnostic study (standard 5.0.0 scope `diagnostic`): it reproduces the development prefix of the immutable benchmarks
// (N/original, New L0), audits their D1 mechanisms, adds OPT-IN D1 research mechanisms (RC 3, src/d1-risk-controls-rc3/)
// and screens them on fixed incumbent phenotypes over the DEVELOPMENT door only. It never searches, never opens the
// validation window (2025-01-02 → 2026-10-30) or later data for an outcome, and never changes an incumbent.
import fs from 'node:fs';
import path from 'node:path';
import { deriveSeed } from '../optimizer/rng.ts';

export const STUDY = 'd1-downside-protection';
export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const researchDir = path.join(repoRoot, 'research', STUDY);
export const resultsDir = path.join(researchDir, 'results');
export const cacheDir = path.join(researchDir, 'cache');
export const doorLog = path.join(resultsDir, 'doors.jsonl');
export const sealsLog = path.join(resultsDir, 'seals.jsonl');

export const seedOf = (...labels: (string | number)[]) => deriveSeed(STUDY, ...labels);

// Economics of the reference ledger (Priority 3 / NL0 1.0.0 §1.1; verified, not changed): one fixed $100,000 funded slot,
// 5 bps per executed side, 11% simple annual interest on outstanding principal by calendar day (365-day year), stops at
// the stop level or the gapped open, no extra slippage, fractional shares, price only (no dividends).
export const economics = { budget: 100_000, notional: 100_000, ceiling: 35_000, costBps: 5, rate: 0.11 } as const;

// R1 (config/research/date-ranges.json). This study reads ONLY the development door D24 (Priority 3's verified byte
// prefixes of the canonical VGT and GDX files through 2024-12-31) for every outcome it computes.
export const chronology = {
  range: 'R1',
  firstSession: '2016-01-04',
  developmentEnd: '2024-12-31',
  validationStart: '2025-01-02',
  validationEnd: '2026-10-30'
} as const;
export const developmentDoor = 'D24' as const;

// The sealed record of the benchmarks' configurations (Assignment 3's frozen selection, the source of N/original), read
// only through its pinned sha256 (the same pin src/vg-l0-risk-metrics/context.ts uses).
export const a3Frozen = {
  file: path.join(repoRoot, 'research', 'vg-l0-full-joint', 'FROZEN_SELECTION.json'),
  sha256: '4080d4b1ca4db93296876f009307ce7cd055e1ab04f16133f7761c40a288f2d7',
  nOriginalLabel: 'C24/informed/GD.VB/R2#1 profit'
} as const;

// The sealed development-door (D24) targets of the benchmarks, verified to the cent before any use (GPU Phase 3's
// finalist parity record research/gpu-phase3/results/parity/final-finalists.json, CPU = GPU = Assignment 3's sealed
// centre; P5-NS FROZEN_SELECTION successorPreDetermination.reference for N/original's id and centre).
export const d24Targets = {
  'N/original': { id: 'rc1-f1a8b57cb02455c3', net: 388031.02, dd: 19459.83, lots: 32 },
  'New L0': { id: 'a2e385640ca61012', net: 382721.46, dd: 19459.83, lots: 34 }
} as const;
export const d24TargetsSource = {
  file: path.join(repoRoot, 'research', 'gpu-phase3', 'results', 'parity', 'final-finalists.json')
} as const;

export const r2 = (x: number) => Math.round(x * 100) / 100;
export const log = (message: string) => console.error(`[${STUDY} ${new Date().toISOString().slice(11, 19)}Z] ${message}`);

export const logDoor = (door: string, purpose: string, extra: Record<string, unknown> = {}) => {
  fs.mkdirSync(path.dirname(doorLog), { recursive: true });
  fs.appendFileSync(doorLog, `${JSON.stringify({ t: new Date().toISOString(), door, purpose, pid: process.pid, ...extra })}\n`);
};

// The only door this study opens for outcomes. Anything else is refused before a byte is read.
export const assertDevelopmentDoor = (name: string) => {
  if (name !== developmentDoor) throw new Error(`${STUDY}: door ${name} refused — this study reads the development door ${developmentDoor} only`);
};
