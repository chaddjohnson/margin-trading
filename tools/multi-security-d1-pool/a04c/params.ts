// MSD1-A04C report helper (no evaluation, no door): the cutoff-specific phenotypes of A01's sealed role holders (C19, C21,
// C23 and the frozen C24) for the six active symbols — cell, structure, control activation, D1 genes (grid units and
// normalized to their boxes), control values, and A01's own distance between consecutive cutoffs (space.ts cfgDistance:
// normalized L∞ over the active numeric coordinates; 1 across cells or activation patterns).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04c/params.ts
// Output: research/multi-security-d1-pool/assignment04c/analysis/params.json
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../../../src/multi-security-d1-pool/context.ts';
import * as S from '../../../src/multi-security-d1-pool/space.ts';
import { d1Box } from '../../../src/vg-d1-growth-joint/space.ts';
import { readSealedAny } from '../../../src/multi-security-d1-pool-a04c/records.ts';

const CUTS = ['C19', 'C21', 'C23', 'C24'];
const SYMS = ['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'];
const ROLES: [string, string, string][] = [
  ['robust-profit', 'D', 'robust-profit'],
  ['actual-profit', 'D', 'actual-profit'],
  ['balanced', 'D', 'balanced'],
  ['lower-drawdown', 'D', 'lower-drawdown'],
  ['DA-robust-profit', 'D-A', 'robust-profit']
];
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const out: Record<string, unknown>[] = [];

for (const sym of SYMS)
  for (const [name, pop, role] of ROLES) {
    const xs = CUTS.map((cut) => {
      const sel = readSealedAny<{ roles: Record<string, { roles: Record<string, string> }>; subjects: { label: string; id: string; cfg: S.Cfg }[] }>(
        path.join(repoRoot, 'research/multi-security-d1-pool/results/selection', cut, `${sym}.json`)
      );
      const label = sel.roles[pop]!.roles[role]!;
      const sub = sel.subjects.find((s) => s.label === label)!;
      const cfg = S.canonicalCfg(sub.cfg);
      const p = S.partsOf(cfg);

      return {
        cut,
        label,
        id: sub.id,
        cell: cfg.cell,
        activation: S.actPatternOf(cfg),
        controls: cfg.controls?.books['D1:VGT'] ?? null,
        d1: Object.fromEntries(d1Box.map((b) => [b.key, p.d1[b.key]])),
        d1Norm: Object.fromEntries(d1Box.map((b) => [b.key, r4((p.d1[b.key] - b.min) / (b.max - b.min))])),
        cfg
      };
    });

    out.push({
      symbol: sym,
      role: name,
      cuts: xs.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'cfg'))),
      distance: xs.slice(1).map((x, i) => ({ from: xs[i]!.cut, to: x.cut, cfgDistance: r4(S.cfgDistance(xs[i]!.cfg, x.cfg)), sameCell: xs[i]!.cell === x.cell, sameLabel: xs[i]!.label === x.label })),
      d1MaxNormChange: xs.slice(1).map((x, i) => r4(Math.max(...d1Box.map((b) => Math.abs((x.d1Norm[b.key] as number) - (xs[i]!.d1Norm[b.key] as number))))))
    });
  }

const file = path.join(repoRoot, 'research/multi-security-d1-pool/assignment04c/analysis/params.json');

fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, `${JSON.stringify({ kind: 'MSD1-A04C phenotypes of the role holders across cutoffs (A01 sealed selections; no evaluation)', d1Box, rows: out }, null, 1)}\n`);
console.log(`${out.length} symbol-role rows`);
