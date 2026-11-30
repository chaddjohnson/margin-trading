// Engineering pilot on SYNTHETIC data (no market data): a seeded random-walk panel shaped like the development door
// (2,264 sessions, 18 early closes, a few missing minutes) runs the complete Priority 2 pipeline end to end, to verify
// that it completes and to measure time and memory BEFORE the freeze. Its numbers describe the code, never QQQ.
// Writes results/engineering/synthetic-pilot.json.
//   GPU_POLICY_PURPOSE=benchmark node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/synthetic-pilot.ts
import fs from 'node:fs';
import path from 'node:path';
import type { MarketSession, Tick } from '#types';
import { runAnalysis } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { liquidity } from '../../src/qqq-multi-hour-feasibility/liquidity.ts';
import { mulberry32, seedOf } from '../../src/qqq-multi-hour-feasibility/stats.ts';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../../src/gpu-backend/runtime.ts';

requireEngineRuntime('synthetic pilot');
assertNonOfficialCpuRun('synthetic pilot');

export const syntheticSessions = (nSess: number, label: string): MarketSession[] => {
  const rnd = mulberry32(seedOf(label));
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const out: MarketSession[] = [];
  let px = 100;
  let day = Date.parse('2016-01-04T00:00:00Z');

  for (let s = 0; s < nSess; s++) {
    while ([0, 6].includes(new Date(day).getUTCDay())) day += 86_400_000;

    const date = new Date(day).toISOString().slice(0, 10);
    const early = s % 126 === 125;
    const N = early ? 210 : 390;
    const openTime = day / 1000 + 14.5 * 3600; // a fixed UTC offset is enough for the shape
    const ticks: Tick[] = [];

    px *= Math.exp(0.004 * gauss());
    for (let k = 0; k < N; k++) {
      const o = px;

      px *= Math.exp(0.0007 * gauss());
      if (s % 400 === 7 && k >= 100 && k < 114) continue; // a halt-like gap
      ticks.push({ open: o, high: Math.max(o, px) * (1 + 0.0002 * rnd()), low: Math.min(o, px) * (1 - 0.0002 * rnd()), close: px, volume: 1000 + Math.floor(100_000 * rnd()), time: openTime + 60 * k, trades: Number.NaN });
    }
    out.push({ date, time: day / 1000, openTime, closeTime: openTime + N * 60, isEarlyClose: early, bars: ticks, open: ticks[0]!.open, high: Math.max(...ticks.map((t) => t.high)), low: Math.min(...ticks.map((t) => t.low)), close: px, volume: 0, trades: Number.NaN, closingPrint: px });
    day += 86_400_000;
  }
  return out;
};

const t0 = Date.now();
const marks: { step: string; s: number; rssMiB: number }[] = [];
const mark = (step: string) => marks.push({ step, s: (Date.now() - t0) / 1000, rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20) });
const p = buildPanel(syntheticSessions(2264, 'qqq-multi-hour-feasibility|synthetic-pilot|v1'));

mark('synthetic panel built');
liquidity(p, 21);
mark('liquidity');

const r = runAnalysis(p, { log: mark });

mark('analysis');

const rec = {
  kind: 'qqq-multi-hour-feasibility synthetic engineering pilot (no market data)',
  at: new Date().toISOString(),
  sessions: p.nSess,
  minutes: p.start[p.nSess],
  wallSeconds: (Date.now() - t0) / 1000,
  peakRssMiB: Math.round(process.resourceUsage().maxRSS / 1024),
  summaryRows: r.out.summary.length,
  barrierRows: r.out.barriers.length,
  ledgerRows: r.out.ledgerRows,
  eventTypes: r.lists.length,
  marks
};

fs.mkdirSync(path.join(resultsDir, 'engineering'), { recursive: true });
fs.writeFileSync(path.join(resultsDir, 'engineering', 'synthetic-pilot.json'), `${JSON.stringify(rec, null, 1)}\n`);
console.log(JSON.stringify({ ...rec, marks: undefined }, null, 1));
for (const m of marks) console.log(`${m.s.toFixed(1)} s  ${m.rssMiB} MiB  ${m.step.slice(0, 160)}`);
