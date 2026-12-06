// MSD1-A04 COPX liquidity diagnostic (PROTOCOL.md §7: "COPX liquidity diagnostics for changed funded COPX entries use only
// the pinned D24 training minutes (fill-minute dollar volume vs the $100k entry; A03's caveat preserved; no capacity
// claim)"). NON-OFFICIAL (GPU_POLICY_PURPOSE=diagnostic), report-only, never selection or qualification. Every COPX row of
// S1 (the 96 starting rows that hold COPX) is replayed on the CPU reference (src/d1-pools/evaluate.ts runPoolCandidate) for
// OFF and every capped arm; each replay is RECONCILED with the arm's sealed official centre (net and funded lot count,
// exactly) or the arm is withheld and reported. A "changed funded COPX entry" is a funded COPX lot of the capped arm that the
// OFF replay does not fund (key: book, entry session, raw entry price — the matched-lot key of PROTOCOL.md §7). For each:
// A02/A03's training-only proxy, $100,000 ÷ the fill minute's close × volume, and ÷ the session's regular dollar volume.
// Reads only the D24 door files (through 2024-12-31). Partial fills, participation limits and delays are NOT modelled
// (A04B); nothing here is a capacity claim.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     tools/multi-security-d1-pool/a04/copx_liquidity.ts [--only <pool>]   (--only: a test run into cache/copx-liquidity-test)
// Output: research/multi-security-d1-pool/assignment04/diagnostics/copx-liquidity/{summary.json, entries-reference-rows.csv}
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import type { LotN, PoolResultN } from '../../../src/d1-pools/pool.ts';
import { poolOf } from '../../../src/multi-security-d1-pool-a03/candidates.ts';
import { armsOf, rowsOfPool, sealedSelection } from '../../../src/multi-security-d1-pool-a04/population.ts';
import { openA04PoolDoor, releaseSymDoors } from '../../../src/multi-security-d1-pool-a04/doors.ts';
import { recordFile } from '../../../src/multi-security-d1-pool-a04/stages.ts';
import { jobMap } from '../../../src/multi-security-d1-pool-a04/plan.ts';
import { NAMED_REFERENCES, a04Dir, baseOptions } from '../../../src/multi-security-d1-pool-a04/context.ts';
import { readSealedA04 } from '../../../src/multi-security-d1-pool-a04/records.ts';
import { quantile } from '../../../src/vg-d1-growth-joint/fitness.ts';
import { csvText, r2, r4, utc } from '../a02/common.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a04/copx_liquidity.ts');

const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : undefined;
const OUT = only
  ? path.join(a04Dir, 'cache', 'copx-liquidity-test')
  : path.join(a04Dir, 'diagnostics', 'copx-liquidity');
const BUDGET = 100_000;
const sel = sealedSelection();
const csvPools = new Set<string>([...NAMED_REFERENCES, ...sel.shortlist]);

interface SealedArm {
  arm: string;
  kind: string;
  book: string | null;
  days: number | null;
  id: string;
  figures: { error?: string; centre: { net: number; lots: number } };
}

type Entry = { ratioMinute: number | null; ratioSession: number; noBar: boolean };
const groups = new Map<string, { arms: number; armsWithChanged: number; withheld: number; entries: Entry[] }>();
const groupOf = (k: string) => {
  let g = groups.get(k);

  if (!g) groups.set(k, (g = { arms: 0, armsWithChanged: 0, withheld: 0, entries: [] }));
  return g;
};
const csvRows: Record<string, unknown>[] = [];
const withheld: { row: string; arm: string; cpuNet: number; sealedNet: number; cpuLots: number; sealedLots: number }[] = [];
let replays = 0;

fs.mkdirSync(OUT, { recursive: true });

for (const j of jobMap().jobs.filter((x) => x.stage === 'S1')) {
  if (!j.key.split('+').includes('COPX') || (only && j.key !== only)) continue;

  const sealed = readSealedA04<{ rows: { row: string; id: string; arms: SealedArm[] }[] }>(recordFile('S1', j.job));
  const { door } = await openA04PoolDoor(
    poolOf(j.key).symbols,
    'D24',
    `A04 COPX liquidity diagnostic ${j.key} (non-official, CPU reference; training only)`
  );
  const h = door.sym.COPX!.history;
  const proxy = (l: LotN) => {
    const bars = h[l.entryS]!.bars;
    const bar = bars.find((b) => b.time === l.entryT);
    const dv = bars.reduce((a, b) => a + b.close * b.volume, 0);
    const mdv = bar ? bar.close * bar.volume : null;

    return { mdv, dv, ratioMinute: mdv ? BUDGET / mdv : null, ratioSession: dv ? BUDGET / dv : Infinity, noBar: !bar };
  };
  const keyOf = (l: LotN) => `${l.book}|${l.entryS}|${l.entryRaw}`;

  for (const r of rowsOfPool(j.key)) {
    const sr = sealed.rows.find((x) => x.row === r.row);

    if (!sr || sr.id !== r.id) throw new Error(`${j.job}: no sealed row ${r.row}`);

    let offKeys: Set<string> | null = null;

    for (const a of armsOf(r)) {
      const s = sr.arms.find((x) => x.arm === a.arm);

      if (!s || s.id !== a.id) throw new Error(`${j.job} ${r.row}: no sealed arm ${a.arm}`);
      if (s.figures.error) continue;

      const x = runPoolCandidate(door, a.candidate, baseOptions, false) as { result: PoolResultN };
      const res = x.result;

      replays++;
      if (r2(res.net) !== s.figures.centre.net || res.lots.length !== s.figures.centre.lots) {
        withheld.push({
          row: r.row,
          arm: a.arm,
          cpuNet: res.net,
          sealedNet: s.figures.centre.net,
          cpuLots: res.lots.length,
          sealedLots: s.figures.centre.lots
        });
        groupOf(a.arm === 'OFF' ? 'OFF' : `${s.kind}:${s.book === 'D1:COPX' ? 'COPX' : s.book ? 'other' : 'all'}:${s.days}`)
          .withheld++;
        if (a.arm === 'OFF') break; // no OFF baseline: the row's arms cannot be compared
        continue;
      }

      const copx = res.lots.filter((l) => l.symbol === 'COPX');

      if (a.arm === 'OFF') {
        offKeys = new Set(copx.map(keyOf));

        const g = groupOf('OFF');

        g.arms++;
        for (const l of copx) g.entries.push(proxy(l));
        continue;
      }

      const changed = copx.filter((l) => !offKeys!.has(keyOf(l)));
      const g = groupOf(`${s.kind}:${s.book === 'D1:COPX' ? 'COPX' : s.book ? 'other' : 'all'}:${s.days}`);

      g.arms++;
      if (changed.length) g.armsWithChanged++;
      for (const l of changed) {
        const p = proxy(l);

        g.entries.push(p);
        if (csvPools.has(r.pool))
          csvRows.push({
            row: r.row,
            arm: a.arm,
            lot: l.id,
            entry_utc: utc(l.entryT),
            entry_date: door.dates[l.entryS],
            order_usd: BUDGET,
            fill_minute_dollar_volume_usd: p.mdv === null ? '' : r2(p.mdv),
            order_over_fill_minute_dollar_volume: p.ratioMinute === null ? '' : r4(p.ratioMinute),
            exceeds_fill_minute_dollar_volume: p.mdv === null ? '' : BUDGET > p.mdv ? 1 : 0,
            session_dollar_volume_usd: r2(p.dv),
            order_over_session_dollar_volume: r4(p.ratioSession),
            fill_minute_without_regular_bar: p.noBar ? 1 : 0,
            net_usd: r2(l.net)
          });
      }
    }
    if (global.gc) global.gc();
  }
  releaseSymDoors();
  console.log(`${j.key}: done (${replays} replays so far, ${withheld.length} withheld)`);
}

const q = (xs: number[], f: number) => (xs.length ? r4(quantile([...xs].sort((u, v) => u - v), f)) : null);
const stats = (es: Entry[]) => {
  const m = es.flatMap((e) => (e.ratioMinute === null ? [] : [e.ratioMinute]));

  return {
    entries: es.length,
    withoutRegularBar: es.filter((e) => e.noBar).length,
    orderOverFillMinuteDollarVolume: { median: q(m, 0.5), p10: q(m, 0.1), p90: q(m, 0.9) },
    exceedFillMinuteDollarVolume: m.filter((x) => x > 1).length,
    exceedShare: m.length ? r4(m.filter((x) => x > 1).length / m.length) : null,
    orderOverSessionDollarVolume: { median: q(es.map((e) => e.ratioSession), 0.5), p90: q(es.map((e) => e.ratioSession), 0.9) }
  };
};
const summary = {
  kind: 'MSD1-A04 COPX liquidity diagnostic (NON-OFFICIAL, purpose diagnostic; report-only; training-only D24 minutes)',
  generated: new Date().toISOString(),
  purpose: process.env.GPU_POLICY_PURPOSE,
  definition:
    'changed funded COPX entry = a funded COPX lot of the capped arm that the OFF replay does not fund (book, entry session, raw entry price); ratio = $100,000 ÷ (fill-minute close × volume); session ratio = $100,000 ÷ Σ regular-session close × volume; OFF = every funded COPX entry of the row’s OFF arm',
  caveat:
    'A03’s execution caveat stands: the model fills $100,000 at the minute price regardless of volume. No partial fills, participation limits or delays (A04B). Not a capacity claim.',
  replays,
  reconciledReplays: replays - withheld.length,
  withheld,
  groups: Object.fromEntries(
    [...groups.entries()]
      .sort(([u], [v]) => u.localeCompare(v, 'en', { numeric: true }))
      .map(([k, g]) => [k, { arms: g.arms, armsWithChanged: g.armsWithChanged, withheld: g.withheld, ...stats(g.entries) }])
  ),
  entriesCsv: {
    file: 'entries-reference-rows.csv',
    rows: csvRows.length,
    scope: 'the named references and the A03 shortlist (every capped arm; changed entries only)'
  }
};

fs.writeFileSync(path.join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 1)}\n`);
fs.writeFileSync(path.join(OUT, 'entries-reference-rows.csv'), csvText(csvRows));
console.log(`COPX liquidity: ${replays} replays, ${withheld.length} withheld, ${csvRows.length} reference-row entries`);
if (withheld.length) process.exitCode = 2;
