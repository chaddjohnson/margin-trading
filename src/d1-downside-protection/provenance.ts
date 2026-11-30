// Stage S1b — integrity and provenance of the benchmarks' historical validation, full-run and manual post-validation
// records (BRIEF §2, §4), WITHOUT reopening any validation or post-validation door: every record is hashed against its own
// study's seal log or its committed Git blob, and its headline figures are read from the record itself (no price data are
// read). The post-validation figures are prior-exposure context only; this study uses none of them for a design choice.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types src/d1-downside-protection/provenance.ts
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { repoRoot, resultsDir } from './context.ts';
import { readPinned, rel, sealJson, sha256File } from './records.ts';

assertNonOfficialCpuRun('d1-downside-protection provenance');

const git = (...args: string[]) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();
const sealOf = (sealLog: string, file: string) => {
  const lines = fs.readFileSync(path.join(repoRoot, sealLog), 'utf8').split('\n').filter(Boolean).map((x) => JSON.parse(x) as { file: string; sha256: string; t: string; stage?: string; label?: string });
  const s = lines.filter((x) => x.file === file).at(-1);

  if (!s) throw new Error(`${file} is not in ${sealLog}`);
  return s;
};
// a committed record: the working file equals the blob at HEAD, and the commit that introduced it
const committed = (file: string) => {
  const blob = git('rev-parse', `HEAD:${file}`);
  const work = git('hash-object', file);

  if (blob !== work) throw new Error(`${file} differs from its committed blob`);
  return { blob, introducedBy: git('log', '--diff-filter=A', '--format=%h %aI %s', '--', file).split('\n').at(-1)! };
};

type A3Row = { label: string; net: number; dd: number; lots: number; developmentNet: number; validationPnl: number; resetValidationDd: number };

const a3File = 'research/vg-l0-full-joint/results/validation/validation.json';
const a3Seal = sealOf('research/vg-l0-full-joint/results/seals.jsonl', a3File);
const a3 = readPinned<{ newL0: Omit<A3Row, 'label'>; rows: A3Row[] }>(path.join(repoRoot, a3File), a3Seal.sha256);
const nRow = a3.rows.find((r) => r.label === 'C24/informed/GD.VB/R2#1 profit')!;
const nsFile = 'research/vg-l0-n-successor/results/validation/validation.json';
const nsSeal = sealOf('research/vg-l0-n-successor/results/seals.jsonl', nsFile);

if (sha256File(path.join(repoRoot, nsFile)) !== nsSeal.sha256) throw new Error(`${nsFile}: sha256 differs from its seal`);

const manDir = 'docs/data-updates/2026-11-27/n-original/all-through-2026-11-25';
const manSummaryFile = `${manDir}/summary.json`;
const manLedgerFile = `${manDir}/ledger-post-validation.json`;
const manSummary = JSON.parse(fs.readFileSync(path.join(repoRoot, manSummaryFile), 'utf8')) as {
  label: string;
  engine: { net: number; dd: number; lots: number };
  window: { from: string; to: string };
};
const manLedger = JSON.parse(fs.readFileSync(path.join(repoRoot, manLedgerFile), 'utf8')) as {
  lot: number;
  book: string;
  entry: string;
  entryRaw: number;
  exits: { time: string; reason: string; raw: number; net: number }[];
  lotNet: number;
  principalLoss: number;
  mae: number;
}[];
const lot45 = manLedger.find((l) => l.lot === 45)!;
const baseline = JSON.parse(fs.readFileSync(path.join(resultsDir, 'baseline', 'baseline.json'), 'utf8')) as {
  benchmarks: Record<string, { record: { net: number } }>;
};

const record = {
  kind: 'd1-downside-protection S1b historical-record integrity (no door reopened)',
  evidenceCategories: {
    a3Validation: 'formal historical research (Assignment 3 validation on previously examined history), sealed 2026-11-17',
    p5nsValidation: 'formal historical research (P5-NS validation C24), sealed 2026-11-24',
    manualThrough20261125: 'manual post-validation evaluation (standard 5.0.0 §1.13): informational, not prospective, prior exposure only'
  },
  a3Validation: {
    file: a3File,
    sha256: a3Seal.sha256,
    sealedAt: a3Seal.t,
    nOriginal: nRow,
    newL0: a3.newL0,
    developmentEqualsS1: {
      'N/original': nRow.developmentNet === baseline.benchmarks['N/original']!.record.net,
      'New L0': a3.newL0.developmentNet === baseline.benchmarks['New L0']!.record.net
    }
  },
  p5nsValidation: { file: nsFile, sha256: nsSeal.sha256, sealedAt: nsSeal.t, verified: true },
  manualThrough20261125: {
    summary: { file: manSummaryFile, sha256: sha256File(path.join(repoRoot, manSummaryFile)), ...committed(manSummaryFile) },
    ledger: { file: manLedgerFile, sha256: sha256File(path.join(repoRoot, manLedgerFile)), ...committed(manLedgerFile) },
    label: manSummary.label,
    window: manSummary.window,
    figures: manSummary.engine,
    lot45: {
      lot: lot45.lot,
      book: lot45.book,
      entry: lot45.entry,
      entryRaw: lot45.entryRaw,
      exit: lot45.exits.at(-1),
      lotNet: lot45.lotNet,
      principalLoss: lot45.principalLoss,
      mae: lot45.mae,
      note: 'prior exposure: inspected by the user; never used for any threshold, mechanism choice or gate in this study'
    }
  },
  briefReferenceCheck: {
    fullNetThrough20261030: nRow.net === 482700.73,
    fullDdThrough20261030: nRow.dd === 20385.99,
    manualNet: manSummary.engine.net === 477002.83,
    manualDd: manSummary.engine.dd === 25794.56,
    manualLots: manSummary.engine.lots === 46,
    lot45Net: lot45.lotNet === -16225.15 && lot45.book === 'D1:GDX'
  }
};

sealJson(path.join(resultsDir, 'baseline', 'provenance.json'), record, 'S1b historical-record integrity and provenance (no door reopened)');
console.log(JSON.stringify(record.briefReferenceCheck), JSON.stringify(record.a3Validation.developmentEqualsS1), rel(path.join(resultsDir, 'baseline', 'provenance.json')));
