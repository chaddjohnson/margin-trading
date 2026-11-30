// Amendment A2 (report-only, additive): the capacity proxy of the earlier VGT dip-recovery study, applied to QQQ — $100,000
// ÷ the MEDIAN minute dollar volume (close × volume) of the 30 regular minutes before the decision (present bars of the
// session), flagged when > 10 % — at every development anchor k = 30 … N − 1 of the analysis sessions (D24). It reproduces
// the DEFINITION of that study's `participationCausal` (src/intraday-dip-recovery/post.ts @ 97f66ae3), not its sample:
// that study measured its own trades' entries on VGT, so the comparison is with the historical report, not a controlled
// one. Writes results/execution/capacity-vgt-style.json.
import fs from 'node:fs';
import path from 'node:path';
import { FIRST_SESSION } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions } from '../../src/qqq-multi-hour-feasibility/doors.ts';
import { guardRunner } from '../../src/qqq-multi-hour-feasibility/guard.ts';
import { fmt, quantileSorted, sortedOf } from '../../src/qqq-multi-hour-feasibility/stats.ts';

guardRunner('qqq-multi-hour-feasibility capacity (VGT-study definition)');

const p = buildPanel(await openDoorSessions('D24', 'A2 capacity proxy with the VGT study definition'));
const byYear = new Map<string, number[]>();
const all: number[] = [];

for (let s = FIRST_SESSION; s < p.nSess; s++) {
  const g0 = p.start[s]!;
  const y = String(p.year[s]);

  for (let k = 30; k < p.N[s]!; k++) {
    const dv: number[] = [];

    for (let x = g0 + k - 30; x < g0 + k; x++) if (p.present[x]) dv.push(p.c[x]! * p.v[x]!);
    if (!dv.length) continue;
    dv.sort((a, b) => a - b);

    const med = quantileSorted(dv, 0.5);
    const ratio = 100_000 / med;

    all.push(ratio);
    (byYear.get(y) ?? byYear.set(y, []).get(y)!).push(ratio);
  }
}

const row = (xs: number[]) => {
  const s = sortedOf(xs);

  return { n: xs.length, median: fmt(quantileSorted(s, 0.5), 5), p90: fmt(quantileSorted(s, 0.9), 5), p99: fmt(quantileSorted(s, 0.99), 5), shareOver10pct: fmt(xs.filter((x) => x > 0.1).length / xs.length, 6), shareOver25pct: fmt(xs.filter((x) => x > 0.25).length / xs.length, 6) };
};
const out = {
  kind: 'capacity proxy with the VGT dip-recovery study definition (amendment A2, report-only)',
  definition: '$100,000 ÷ median(close × volume) of the present regular bars in the 30 minutes before the decision; every anchor k ≥ 30, development D24',
  historicalVgtReport: {
    source: 'research/intraday-dip-recovery-vgt/REPORT.md @ 97f66ae3 (its own entries, VGT, 2016–2024)',
    exploratoryPhenotype: 'median 25% of the causal median minute dollar volume; 1,133 of 1,296 entries above 10%',
    primary: 'median 12%; 43 of 67 entries above 10%'
  },
  qqq: { all: row(all), byYear: Object.fromEntries([...byYear.entries()].map(([y, xs]) => [y, row(xs)])) }
};

fs.writeFileSync(path.join(resultsDir, 'execution', 'capacity-vgt-style.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(out.qqq, null, 0));
