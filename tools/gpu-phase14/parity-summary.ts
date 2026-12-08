// gpu-phase11: tools/gpu-phase9/parity-summary.ts plus the emergency coverage targets (PROTOCOL.md §6 gate A1): ≥ 40,000
// subjects with emergency policies, every family, both books ON, every counter observed, the emergency option sets,
// every real door and window, the fixtures and the one-ulp boundary doors, determinism with policies. Phase 9's header follows.
// gpu-phase9 (copy of tools/gpu-phase5/parity-summary.ts with this study's namespace; itself a copy of tools/gpu-phase3/parity-summary.ts, this study's namespace) (Phase 2 summary + the host-path determinism checks): aggregates a parity campaign's records (results/parity/<campaign>/*.json, chains/parity.sh) into
// SUMMARY.json — per run: door, options, subjects by set, identical / mismatches, envelopes compared, determinism runs,
// binary sha256 and compat digest; totals: subjects, seeded random genomes (A), strata (G, B, N), references (R),
// fixtures (S), option sets (O), doors and windows covered, Growth structures covered, determinism batch sizes; checks:
// every run passed, one binary for all, the protocol's coverage targets (≥ 100,000 random genomes; every door/window of
// §4; determinism at 1, 7, 13, 16, 32, 50, 64, 128 and large, shuffled, repeat, restart).
//   node --experimental-transform-types tools/gpu-phase14/parity-summary.ts research/gpu-phase14/results/parity/final
import fs from 'node:fs';
import path from 'node:path';
import { writeJson } from '../../src/gpu-phase14/context.ts';

const dir = process.argv[2]!;
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json') && f !== 'SUMMARY.json' && f !== 'POOL-SUMMARY.json' && f !== 'CAP-SUMMARY.json' && f !== 'COOLDOWN-SUMMARY.json')
  // GPU Phase 12: the D1-only pool runs share the directory; they have their own summary (pool-parity-summary.ts)
  .filter((f) => (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { kind?: string }).kind !== 'gpu-phase14 D1-pool parity run')
  .sort();
type Run = {
  door: string;
  options: string;
  detail: boolean;
  risk: boolean;
  growthFirst: boolean;
  sessions: number;
  subjects: { total: number; R: number; bySet: Record<string, number> };
  result: { identical: number; mismatches: number; envelopesCompared: number; pass: boolean };
  determinism: { subset: number; runs: { run: string; mismatches: number }[] };
  coverage: {
    growthStructures: Record<string, number>;
    features: Record<string, number>;
    reasons: Record<string, number>;
    kinds: Record<string, number>;
    trades: number;
    lots: number;
    fundingRecords: number;
    partialFills: number;
    emergency?: {
      tasks: number;
      booksOn: Record<string, number>;
      families: Record<string, number>;
      exits: number;
      gapExits: number;
      entrySession: number;
      ties: number;
      competing: number;
      activations: number;
      refusedSessions: number;
      refusedMinutes: number;
      releases: number;
      openAtEnd: number;
    };
  };
  build: { binarySha256: string; compatDigest: string; uuid: string };
  emergency?: string;
  hostPath: { workers: number; mode: string };
  seconds: { cpu: number; gpu: number; total: number };
};
const runs = files.map((f) => ({ file: f, r: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Run }));
const sum = (f: (r: Run) => number) => runs.reduce((a, x) => a + f(x.r), 0);
const union = (f: (r: Run) => Record<string, number>) => {
  const m: Record<string, number> = {};

  for (const { r } of runs) for (const [k, v] of Object.entries(f(r) ?? {})) m[k] = (m[k] ?? 0) + v;
  return m;
};
const binaries = [...new Set(runs.map((x) => x.r.build.binarySha256))];
const compat = [...new Set(runs.map((x) => x.r.build.compatDigest))];
const doors = [...new Set(runs.map((x) => x.r.door))].sort();
const detRuns = runs.flatMap((x) => x.r.determinism.runs.map((d) => d.run));
const requiredDoors = [
  'D19',
  'D21',
  'D23',
  'D24',
  'W-QUIET',
  'W-CRASH',
  'W-BEAR',
  'W-TREND',
  'E-2020',
  'E-2022'
]; // gpu-phase14: no FULL door and no E-2025 episode (MSD1 A04 keeps 2025-01-01 → 2026-10-23 sealed)
const requiredDet = [
  'batch 1',
  'batch 7',
  'batch 13',
  'batch 16',
  'batch 32',
  'batch 50',
  'batch 64',
  'batch 128',
  'shuffled order',
  'reversed order',
  'repeat (same process)',
  'server and host-path restart',
  'host workers 0',
  'host workers 1',
  'host workers 3',
  'host workers 12'
];
const random = sum((r) => r.subjects.bySet.A ?? 0);
// the emergency evidence (runs with --emergency other than off)
const emRuns = runs.filter((x) => (x.r.emergency ?? 'off') !== 'off');
const emSum = (k: 'exits' | 'gapExits' | 'entrySession' | 'ties' | 'competing' | 'activations' | 'refusedSessions' | 'refusedMinutes' | 'releases' | 'openAtEnd' | 'tasks') =>
  emRuns.reduce((a, x) => a + (x.r.coverage.emergency?.[k] ?? 0), 0);
const emUnion = (f: (e: NonNullable<Run['coverage']['emergency']>) => Record<string, number>) => {
  const m: Record<string, number> = {};

  for (const { r } of emRuns) for (const [k, v] of Object.entries(r.coverage.emergency ? f(r.coverage.emergency) : {})) m[k] = (m[k] ?? 0) + v;
  return m;
};
const emDoors = [...new Set(emRuns.map((x) => x.r.door))].sort();
const emOptionSets = [...new Set(emRuns.map((x) => `${x.r.options}${x.r.growthFirst && x.r.options !== 'allem' ? '+gfirst' : ''}`))].sort();
const requiredEmOptions = ['base', 'cost0', 'cost10', 'cost20', 'rate14', 'slip25', 'nextopen', 'native', 'fund', 'blackout', 'periods', 'tie', 'ggdx', 'd1only', 'vgtonly', 'allem', 'base+gfirst'];
const emergencyTotals = {
  runs: emRuns.length,
  subjects: emSum('tasks'),
  booksOn: emUnion((e) => e.booksOn),
  families: emUnion((e) => e.families),
  exits: emSum('exits'),
  gapExits: emSum('gapExits'),
  entrySession: emSum('entrySession'),
  ties: emSum('ties'),
  competing: emSum('competing'),
  activations: emSum('activations'),
  refusedSessions: emSum('refusedSessions'),
  refusedMinutes: emSum('refusedMinutes'),
  releases: emSum('releases'),
  openAtEnd: emSum('openAtEnd'),
  doors: emDoors,
  optionSets: emOptionSets,
  determinismRuns: emRuns.flatMap((x) => x.r.determinism.runs.map((d) => d.run)).length
};
const checks = {
  everyRunPassed: runs.every((x) => x.r.result.pass),
  oneBinary: binaries.length === 1,
  randomGenomesAtLeast100k: random >= 100_000,
  everyDoorAndWindow: requiredDoors.every((d) => doors.includes(d)),
  fixtures: doors.filter((d) => /^S\d$/.test(d)).length >= 8,
  determinismBatchSizes: requiredDet.every((d) => detRuns.includes(d)),
  determinismZero: runs.every((x) => x.r.determinism.runs.every((d) => d.mismatches === 0)),
  everyRunThroughTheParallelHostPath: runs.every((x) => x.r.hostPath?.mode === 'parallel'),
  // the emergency evidence
  emergencySubjectsAtLeast40k: emergencyTotals.subjects >= 40_000,
  emergencyEveryFamily: ['NONE', 'STAB', 'REC', 'AND', 'OR'].every((f) => (emergencyTotals.families[f] ?? 0) > 0),
  emergencyBothBooks: (emergencyTotals.booksOn['D1:GDX'] ?? 0) > 0 && (emergencyTotals.booksOn['D1:VGT'] ?? 0) > 0,
  emergencyEveryCounterObserved: (['exits', 'gapExits', 'entrySession', 'ties', 'competing', 'activations', 'refusedMinutes', 'releases', 'openAtEnd'] as const).every((k) => emergencyTotals[k] > 0),
  emergencyEveryDoorAndWindow: requiredDoors.every((d) => emDoors.includes(d)),
  emergencyFixtures: emDoors.filter((d) => /^S\d$/.test(d)).length >= 8,
  emergencyBoundaryDoors: emDoors.filter((d) => /^B\d$/.test(d)).length >= 8,
  emergencyOptionSets: requiredEmOptions.every((o) => emOptionSets.includes(o)),
  emergencyDeterminism: emergencyTotals.determinismRuns >= 16,
  emergencyExitReasons: ['D1:emergency stop', 'D1:emergency stop gap'].every((r) => (union((x) => x.coverage.reasons)[r] ?? 0) > 0)
};
const rec = {
  kind: 'gpu-phase14 parity campaign summary (A1, through the host pipeline; with the emergency coverage)',
  t: new Date().toISOString(),
  campaign: dir,
  runs: runs.map(({ file, r }) => ({
    file,
    door: r.door,
    options: r.options,
    emergency: r.emergency ?? 'off',
    detail: r.detail,
    risk: r.risk,
    growthFirst: r.growthFirst,
    sessions: r.sessions,
    subjects: r.subjects.total,
    bySet: r.subjects.bySet,
    identical: r.result.identical,
    mismatches: r.result.mismatches,
    envelopes: r.result.envelopesCompared,
    determinism: r.determinism.runs.map((d) => `${d.run}:${d.mismatches}`),
    seconds: r.seconds
  })),
  totals: {
    runs: runs.length,
    subjects: sum((r) => r.subjects.total),
    identical: sum((r) => r.result.identical),
    mismatches: sum((r) => r.result.mismatches),
    envelopesCompared: sum((r) => r.result.envelopesCompared),
    bySet: union((r) => r.subjects.bySet),
    randomGenomes: random,
    doors,
    optionSets: [...new Set(runs.map((x) => x.r.options))].sort(),
    determinismRuns: detRuns.length,
    trades: sum((r) => r.coverage.trades),
    lots: sum((r) => r.coverage.lots),
    fundingRecords: sum((r) => r.coverage.fundingRecords),
    partialFills: sum((r) => r.coverage.partialFills),
    growthStructuresCovered: Object.keys(union((r) => r.coverage.growthStructures)).length,
    features: union((r) => r.coverage.features),
    exitReasons: union((r) => r.coverage.reasons),
    entryKinds: union((r) => r.coverage.kinds),
    cpuSeconds: sum((r) => r.seconds.cpu),
    gpuSeconds: sum((r) => r.seconds.gpu),
    emergency: emergencyTotals
  },
  build: {
    binaries,
    compat,
    uuid: [...new Set(runs.map((x) => x.r.build.uuid))],
    hostWorkers: [...new Set(runs.map((x) => x.r.hostPath?.workers))]
  },
  checks,
  pass: Object.values(checks).every(Boolean)
};

writeJson(path.join(dir, 'SUMMARY.json'), rec);
console.log(
  JSON.stringify({
    runs: runs.length,
    subjects: rec.totals.subjects,
    mismatches: rec.totals.mismatches,
    random,
    doors: doors.length,
    checks,
    pass: rec.pass
  })
);
process.exitCode = rec.pass ? 0 : 2;
