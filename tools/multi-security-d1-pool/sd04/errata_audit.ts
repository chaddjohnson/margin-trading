// MSD1-SD04 read-only errata audit (brief §3, G6): E1 (slice occupancy) and E2 (cap-exit count) in A04C, A04D and SD03.
// READ-ONLY: it reads sealed JSON records only (no market data, no door, no evaluation) and writes SD04's own errata
// files. Every reconstructed value is checked against an identity with the sealed (defective) value before it is used:
//   E1  the defective count = #{window sessions with heldAtClose truthy} = flat + sessions held by books 1…4, hence
//       sessions − (sessions held by book index 0) = defective count. The reconstruction from the sealed date-level lot
//       rows (src/multi-security-d1-pool-sd04/reporting.ts heldFromLots) must reproduce r4(defective / sessions) exactly
//       for every row; a row that does not is reported as unreconciled and never corrected.
//   E2  A04C's slice capExits (CAP_REASON equality on the lot's final fill) recomputed from the sealed lot reasons;
//       SD03's analyze.ts capExits (regex) against the exact exit-reason count.
// Usage (repo root): GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types
//   tools/multi-security-d1-pool/sd04/errata_audit.ts [--out <dir>]
import fs from 'node:fs';
import path from 'node:path';
import {
  CAP_EXIT,
  EXITS_VERSION,
  OCCUPANCY_VERSION,
  exitCountsOf,
  heldFromLots,
  legacyRegexCapCount,
  netPerOccupiedSession,
  occupancyOf
} from '../../../src/multi-security-d1-pool-sd04/reporting.ts';

const repo = path.resolve(import.meta.dirname, '../../..');
const study = path.join(repo, 'research', 'multi-security-d1-pool');
const a04c = path.join(study, 'assignment04c', 'results');
const sd03 = path.join(study, 'security-discovery03');
const outArg = process.argv.indexOf('--out');
const outDir = outArg > 0 ? path.resolve(process.argv[outArg + 1]!) : path.join(study, 'security-discovery04', 'errata');
const CUTS = ['C19', 'C21', 'C23'] as const;
const BOUNDARY: Record<string, string> = { C19: '2019-12-31', C21: '2021-12-31', C23: '2023-12-29' };

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const r2 = (x: number) => Math.round(x * 100) / 100;
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

type Lot = { book: string; entry: string; exit: string | null; reason: string; net: number };
type Outer = {
  id: string;
  row: { closes: { date: string }[]; lots: Lot[]; sliceNet: number };
  slice: { occupancy: number; sessions: number; netPerOccupiedSession: number | null; net: number; capExits: number };
};

// ----- A04C -----
const calendars: Record<string, string[]> = {};
const a04cRows: Record<string, unknown>[] = [];
const outerById: Record<string, Record<string, { outer: Outer; pool: string; source: string }>> = {};

for (const c of CUTS) {
  outerById[c] = {};
  for (const arm of ['O', 'F', 'B0'] as const) {
    const rec = read(path.join(a04c, arm, `${c}.json`));

    for (const r of rec.rows as { pool: string; key: string; outer: Outer }[]) {
      const o = r.outer;
      const dates = o.row.closes.map((x) => x.date);
      const order = r.pool.split('+').map((s) => `D1:${s}`);

      if (dates.length !== o.slice.sessions) throw new Error(`${arm} ${c} ${r.key}: closes ≠ sessions`);
      calendars[c] ??= dates;
      if (calendars[c]!.join() !== dates.join()) throw new Error(`${c}: slice calendars differ across rows`);

      const held = heldFromLots(dates, o.row.lots, order);
      const occ = occupancyOf(held, 0, held.length - 1, order.length);
      const defective = occ.sessions - occ.perBook[0]!; // flat + books 1…4
      const reconciled = r4(defective / occ.sessions) === o.slice.occupancy;
      const capExact = exitCountsOf(o.row.lots, BOUNDARY[c]!).capExits;
      const npsSealed = o.slice.netPerOccupiedSession;
      const npsCorrected = netPerOccupiedSession(o.slice.net, occ.held);

      a04cRows.push({
        study: 'A04C',
        arm,
        fold: c,
        key: r.key,
        pool: r.pool,
        books: order.length,
        id: o.id,
        sessions: occ.sessions,
        sealedOccupancy: o.slice.occupancy,
        sealedNetPerOccupiedSession: npsSealed,
        reconciled,
        correctedHeld: occ.held,
        correctedOccupancy: reconciled ? r4(occ.poolOccupancy!) : null,
        correctedFlatShare: reconciled ? r4(occ.flatShare!) : null,
        correctedPerBook: reconciled ? Object.fromEntries(order.map((b, i) => [b, occ.perBook[i]])) : null,
        correctedNetPerOccupiedSession: reconciled ? (npsCorrected === null ? null : r2(npsCorrected)) : null,
        oneMinusSealed: r4(1 - o.slice.occupancy),
        oneMinusSealedIsCorrect: reconciled ? r4(1 - o.slice.occupancy) === r4(occ.poolOccupancy!) : null,
        sliceNet: o.slice.net,
        sealedCapExits: o.slice.capExits,
        exactCapExits: capExact,
        capExitsAgree: capExact === o.slice.capExits
      });
      outerById[c]![o.id] ??= { outer: o, pool: r.pool, source: arm };
    }
  }
}

// A04C's "Slice operating figures" table (tools/multi-security-d1-pool/a04c/analyze.py §8): medians over the pools an
// arm traded, the outer record of each selector choice (B0 first, then O; F = the flat-boundary diagnostic)
const byKey = new Map(a04cRows.map((r) => [`${r.fold}|${r.arm}|${r.id}|${r.key}`, r]));
const rowOf = (c: string, id: string) =>
  a04cRows.find((r) => r.fold === c && r.id === id && r.arm === 'B0') ??
  a04cRows.find((r) => r.fold === c && r.id === id && r.arm === 'O');
const table: Record<string, unknown>[] = [];
const sel = Object.fromEntries(CUTS.map((c) => [c, read(path.join(a04c, 'selection', `${c}.json`)).rows]));
const pools = [...new Set((read(path.join(a04c, 'F', 'C19.json')).rows as { pool: string }[]).map((r) => r.pool))];

for (const arm of ['S0', 'S1', 'S2u', 'S3u', 'S4', 'F'])
  for (const c of CUTS) {
    const vals: Record<string, unknown>[] = [];

    for (const p of pools) {
      if (arm === 'F') {
        vals.push(a04cRows.find((r) => r.fold === c && r.arm === 'F' && r.pool === p)!);
        continue;
      }

      const ch = (sel[c] as { arm: string; pool: string; abstain: boolean; id: string }[]).find(
        (r) => r.arm === arm && r.pool === p
      )!;

      if (ch.abstain) continue;

      const r = rowOf(c, ch.id);

      if (!r) throw new Error(`${arm} ${c} ${p}: no outer record for ${ch.id}`);
      vals.push(r);
    }

    const num = (k: string) => vals.map((v) => v[k]).filter((x): x is number => typeof x === 'number');

    table.push({
      arm,
      fold: c,
      pools: vals.length,
      unreconciled: vals.filter((v) => !v.reconciled).length,
      medianOccupancySealed: median(num('sealedOccupancy')),
      medianOccupancyCorrected: median(num('correctedOccupancy')),
      medianNetPerOccupiedSessionSealed: median(num('sealedNetPerOccupiedSession')),
      medianNetPerOccupiedSessionCorrected: median(num('correctedNetPerOccupiedSession')),
      productivityNA: vals.filter((v) => v.reconciled && v.correctedNetPerOccupiedSession === null).length,
      capExitsSealed: vals.reduce((a, v) => a + (v.sealedCapExits as number), 0),
      capExitsExact: vals.reduce((a, v) => a + (v.exactCapExits as number), 0)
    });
  }
void byKey;

// ----- SD03 (one-book pools; the slice replays results/replay/<C>/<S>.json) -----
const sd03Rows: Record<string, unknown>[] = [];

for (const c of CUTS) {
  const dir = path.join(sd03, 'results', 'replay', c);

  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const rec = read(path.join(dir, f));

    for (const r of rec.rows as {
      label: string;
      id: string;
      legacy: { occupancy: number; netPerOccupiedSession: number | null; net: number };
      sliceLots: Lot[];
    }[]) {
      const dates = calendars[c]!;
      const book = `D1:${rec.symbol}`;
      const held = heldFromLots(dates, r.sliceLots, [book]);
      const occ = occupancyOf(held, 0, held.length - 1, 1);
      const reconciled = r4((occ.sessions - occ.held) / occ.sessions) === r.legacy.occupancy;
      const nps = netPerOccupiedSession(r.legacy.net, occ.held);

      sd03Rows.push({
        study: 'SD03',
        fold: c,
        symbol: rec.symbol,
        label: r.label,
        id: r.id,
        sessions: occ.sessions,
        sealedOccupancy: r.legacy.occupancy,
        reconciled,
        correctedHeld: occ.held,
        correctedOccupancy: r4(occ.poolOccupancy!),
        am2Correction: r4(1 - r.legacy.occupancy),
        am2CorrectionAgrees: r4(1 - r.legacy.occupancy) === r4(occ.poolOccupancy!),
        sealedNetPerOccupiedSession: r.legacy.netPerOccupiedSession,
        correctedNetPerOccupiedSession: nps === null ? null : r2(nps)
      });
    }
  }
}

// SD03 AM2's published E1 rows against this audit's reconstruction
const am2 = read(path.join(sd03, 'analysis', 'errata', 'E1-slice-occupancy.json')) as {
  rows: { fold: string; symbol: string; label: string; correctedOccupancy: number; correctedNetPerOccupiedSession: number | null }[];
};
const am2Check = am2.rows.map((x) => {
  const m = sd03Rows.find((r) => r.fold === x.fold && r.symbol === x.symbol && r.label === x.label);

  return {
    fold: x.fold,
    symbol: x.symbol,
    label: x.label,
    found: Boolean(m),
    occupancyAgrees: m ? m.correctedOccupancy === x.correctedOccupancy : false,
    npsDifference:
      m && x.correctedNetPerOccupiedSession !== null && m.correctedNetPerOccupiedSession !== null
        ? r2((m.correctedNetPerOccupiedSession as number) - x.correctedNetPerOccupiedSession)
        : null
  };
});

// SD03 E2: analyze.ts's regex count against the exact count, over the sealed C24 metrics' exit-reason tallies
const c24 = read(path.join(sd03, 'analysis', 'c24-metrics.json')) as {
  symbols: Record<string, { rows: { label: string; capExits: number; exitReasons?: Record<string, number> }[] }>;
};
const c24rows = Object.entries(c24.symbols).flatMap(([symbol, v]) => v.rows.map((x) => ({ symbol, ...x })));
const sd03E2 = c24rows.map((x) => {
  const reasons = Object.entries(x.exitReasons ?? {}).flatMap(([k, n]) => new Array<string>(n).fill(k));

  return {
    symbol: x.symbol,
    label: x.label ?? null,
    sealedCapExits: x.capExits,
    regexOnReasons: legacyRegexCapCount(reasons),
    exactCapExits: x.exitReasons?.[CAP_EXIT] ?? 0,
    d1MaximumHold: x.exitReasons?.['maximum hold'] ?? 0
  };
});

// ----- write -----
const count = (xs: Record<string, unknown>[], k: string) => xs.filter((x) => x[k] === true).length;
const summary = {
  tool: 'tools/multi-security-d1-pool/sd04/errata_audit.ts',
  helpers: { occupancy: OCCUPANCY_VERSION, exits: EXITS_VERSION },
  generated: new Date().toISOString(),
  a04c: {
    rows: a04cRows.length,
    reconciled: count(a04cRows, 'reconciled'),
    multiBookRows: a04cRows.filter((r) => (r.books as number) > 1).length,
    oneMinusSealedCorrect: count(a04cRows, 'oneMinusSealedIsCorrect'),
    capExitsAgree: count(a04cRows, 'capExitsAgree'),
    productivityNA: a04cRows.filter((r) => r.reconciled && r.correctedNetPerOccupiedSession === null).length,
    sealedProductivityFinite: a04cRows.filter((r) => typeof r.sealedNetPerOccupiedSession === 'number').length
  },
  sd03: {
    rows: sd03Rows.length,
    reconciled: count(sd03Rows, 'reconciled'),
    am2CorrectionAgrees: count(sd03Rows, 'am2CorrectionAgrees'),
    am2Rows: am2Check.length,
    am2Found: am2Check.filter((x) => x.found).length,
    am2OccupancyAgrees: am2Check.filter((x) => x.occupancyAgrees).length,
    am2NpsMaxAbsDifference: Math.max(0, ...am2Check.map((x) => Math.abs(x.npsDifference ?? 0))),
    e2Rows: sd03E2.length,
    e2SealedZero: sd03E2.filter((x) => x.sealedCapExits === 0).length,
    e2ExactTotal: sd03E2.reduce((a, x) => a + x.exactCapExits, 0),
    e2RegexTotal: sd03E2.reduce((a, x) => a + x.regexOnReasons, 0)
  }
};

fs.mkdirSync(outDir, { recursive: true });
const write = (name: string, v: unknown) => fs.writeFileSync(path.join(outDir, name), `${JSON.stringify(v, null, 1)}\n`);

write('E1-E2-audit-summary.json', summary);
write('E1-a04c-slice-rows.json', { rule: 'see REPORTING_ERRATA.md §E1', rows: a04cRows });
write('E1-a04c-slice-operating-figures.json', { rule: 'A04C analysis/tables.md "Slice operating figures", recomputed', rows: table });
write('E1-sd03-slice-rows.json', { rows: sd03Rows, am2Check });
write('E2-sd03-c24.json', { rows: sd03E2 });
console.log(JSON.stringify(summary, null, 1));
