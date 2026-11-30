// The immutable benchmarks, read from sealed records through pinned sha256 — never rebuilt from prose:
//   N/original  Assignment 3 (research/vg-l0-full-joint) Track N `C24/informed/GD.VB/R2#1 profit`, cfgId rc1-f1a8b57cb02455c3:
//               D1·GDX + D1·VGT with RC 1 controls (cell GD1.VB0) + Growth·VGT 134e40dc8739b464, Growth·GDX OFF, D1 first.
//   New L0      Priority 5B `C24/L0/informed/R1#1 profit` (5B cfgId 67cfdd9b62d1e16f, Priority 3 quad a2e385640ca61012):
//               legacy D1 pair (no controls) + Growth·VGT 6b5f909b30cfa516, Growth·GDX OFF, D1 first.
// Both run with the V options (Growth·GDX disabled) on RC 2's runner (src/d1-risk-controls-rc2/run.ts), the path of
// `npm run manual-eval` and of Strategy Lab's catalog (apps/strategy-lab/catalog/pooled-candidates.json).
import { incumbents, vOptions } from '../vg-l0-full-joint/nl0.ts';
import { type Cfg, canonicalCfg } from '../vg-l0-full-joint/space.ts';
import type { Subject } from '../vg-l0-risk-metrics/engine.ts';
import { subjectOfCfg } from '../vg-l0-risk-metrics/engine.ts';
import { riskId2 } from '../d1-risk-controls-rc2/config.ts';
import { a3Frozen, d24Targets } from './context.ts';
import { readPinned } from './records.ts';

export type BenchmarkKey = 'N/original' | 'New L0';
export const benchmarkKeys: readonly BenchmarkKey[] = ['N/original', 'New L0'];

export interface Benchmark {
  key: BenchmarkKey;
  label: string;
  provenance: string;
  subject: Subject;
  cfg: Cfg | null;
  id: string;
}

type A3Frozen = { finalists: { label: string; cfg: Cfg; track: string }[] };

let cached: Record<BenchmarkKey, Benchmark> | null = null;

export const benchmarks = (): Record<BenchmarkKey, Benchmark> => {
  if (cached) return cached;

  const fz = readPinned<A3Frozen>(a3Frozen.file, a3Frozen.sha256);
  const f = fz.finalists.find((x) => x.label === a3Frozen.nOriginalLabel);

  if (!f || f.track !== 'N') throw new Error(`Assignment 3's frozen selection has no Track N finalist ${a3Frozen.nOriginalLabel}`);

  const nOrig = subjectOfCfg(f.cfg);
  const nId = riskId2(nOrig.quad, nOrig.controls);

  if (nId !== d24Targets['N/original'].id) throw new Error(`N/original's identity ${nId} ≠ ${d24Targets['N/original'].id}`);

  const nl0 = incumbents().NL0;
  const lId = riskId2(nl0.quad, null);

  if (lId !== d24Targets['New L0'].id) throw new Error(`New L0's identity ${lId} ≠ ${d24Targets['New L0'].id}`);

  cached = {
    'N/original': {
      key: 'N/original',
      label: `N/original (Assignment 3 ${a3Frozen.nOriginalLabel})`,
      provenance: 'Assignment 3 Track N: incumbent-informed, chosen with 2016–2024; validation 2025–2026 previously examined; the preferred research incumbent after P5-NS',
      subject: nOrig,
      cfg: canonicalCfg(f.cfg),
      id: nId
    },
    'New L0': {
      key: 'New L0',
      label: 'New L0 (5B C24/L0/informed/R1#1 profit)',
      provenance: 'Priority 5B L0 arm primary: incumbent-informed; the frozen official benchmark',
      subject: { quad: nl0.quad, controls: null },
      cfg: null,
      id: lId
    }
  };
  return cached;
};

export const evalOptions = vOptions;
