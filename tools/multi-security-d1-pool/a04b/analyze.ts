// MSD1-A04B analysis (no evaluation, no door: reads only the sealed A04B records). Writes
// research/multi-security-d1-pool/assignment04b/analysis/: scenarios.csv (every replay), capacity.json/.csv (fillability by
// symbol and scenario; COPX pooled orders deduplicated by decision instant), rubric.json (PROTOCOL.md §10 labels),
// decomposition.csv, matrix.json (the COPX capacity matrix by size × participation × latency), copx-vs-free.json,
// stress.json, folds.csv/.json, liquidity.csv/.json, audit.json and tables.md (the report's Markdown tables).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04b/analyze.ts
import fs from 'node:fs';
import path from 'node:path';
import { quantile } from '../../../src/vg-d1-growth-joint/fitness.ts';
import { a04bDir, a04bResults } from '../../../src/multi-security-d1-pool-a04b/context.ts';
import { readSealedA04B } from '../../../src/multi-security-d1-pool-a04b/records.ts';
import { allScenarioDefs, mainScenarios } from '../../../src/multi-security-d1-pool-a04b/scenarios.ts';
import { startRows } from '../../../src/multi-security-d1-pool-a04/population.ts';

const OUT = path.join(a04bDir, 'analysis');
const r0 = (x: number) => Math.round(x);
const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const q = (xs: number[], f: number) => (xs.length ? quantile([...xs].sort((a, b) => a - b), f) : NaN);
const med = (xs: number[]) => q(xs, 0.5);
const fmt = (x: number | null | undefined, d = 0) =>
  x === null || x === undefined || Number.isNaN(x) ? '—' : x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x: number | null | undefined) => (x === null || x === undefined || Number.isNaN(x) ? '—' : `${(x * 100).toFixed(1)} %`);
const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);

  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return '';

  const cols = Object.keys(rows[0]!);

  return `${[cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n')}\n`;
};

type OrderRow = [string, number, number, number, number, string, number | null, number | null, number | null, number | null, number | null];
interface PerBook {
  orders: number;
  ordersFilled: number;
  ordersUnfilled: number;
  liquidations: number;
  liquidationsCarried: number;
  liquidationsOpenAtEnd: number;
  lots: number;
  net: number;
  filledPrincipal: number;
  targetPrincipal: number;
  costs: number;
  interest: number;
  slippageEntry: number;
  slippageExit: number;
  decisions: number;
  granted: number;
  refused: number;
  minutesToFullFill: { median: number | null };
  exitDelayMinutes: { median: number | null };
}
interface Sm {
  net: number;
  realized: number;
  unrealized: number;
  markedDd: number;
  bankedDdLiq: number;
  principalLossLiq: number;
  realizedDd: number;
  realizedEquityDd: number;
  riskQualified: boolean;
  secondary35: boolean;
  lots: number;
  wins: number;
  losses: number;
  interest: number;
  costs: number;
  slippageEntry: number;
  slippageExit: number;
  orders: number;
  orderEnds: Record<string, number>;
  filledPrincipal: number;
  targetPrincipal: number;
  minutesToFullFill: { median: number | null; p90: number | null };
  exitDelayMinutes: { median: number | null; p90: number | null };
  exitDelaySessions: { median: number | null; p90: number | null; max: number | null };
  exitCarryover: number;
  decisions: number;
  granted: number;
  refused: number;
  timeInMarket: number;
  reservation: number;
  principalDays: number;
  netPerMillionPrincipalDays: number | null;
  turnover: number;
  annualMarked: Record<string, number>;
  annualRealized: Record<string, number>;
  perBook: Record<string, PerBook>;
  orderRows: OrderRow[];
  displacement: { lost: number; new: number; lostVsCanonical: Record<string, number>; newVsCanonical: Record<string, number> } | null;
  openLot: { book: string; liquidating: boolean; marketValue: number; mark: number } | null;
  pendingAtEnd: number;
  periods: { boundary: string; equity: number; after: number; dd: number; bankedDdLiq: number }[];
  worstSlippageLots: Record<string, unknown>[];
  replaySeconds: number;
}
interface SubjectRec {
  sid: string;
  row: string;
  arm: string;
  pool: string;
  symbols: string[];
  copx: boolean;
  groups: string[];
  labels: string[];
  id: string;
  a04: { centreNet: number; qualified: boolean | null; selectRobust: number | null };
  scenarios: Record<string, Sm>;
}

const readDir = <T>(dir: string) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => readSealedA04B<T>(path.join(dir, f)))
    : [];

const main = readDir<SubjectRec>(path.join(a04bResults, 'main'));
const stress = readDir<SubjectRec>(path.join(a04bResults, 'stress'));
const fold = readDir<{ fid: string; pool: string; cut: string; door: string; slice: [string, string]; a03: { sliceNet: number; sliceDd: number }; scenarios: Record<string, Sm> }>(
  path.join(a04bResults, 'fold')
);
const defs = new Map(allScenarioDefs().map((d) => [d.id, d]));

fs.mkdirSync(OUT, { recursive: true });

const md: string[] = [];
const h = (t: string) => md.push(`\n## ${t}\n`);
const table = (head: string[], rows: (string | number)[][]) => {
  md.push(`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`));
  md.push('');
};

// ----- 1. every replay -----
const allRows: Record<string, unknown>[] = [];

for (const [stage, recs] of [['main', main], ['stress', stress]] as const)
  for (const s of recs) {
    const canon = s.scenarios.CANON!;

    for (const [id, x] of Object.entries(s.scenarios)) {
      const cb = x.perBook['D1:COPX'];

      allRows.push({
        stage,
        sid: s.sid,
        groups: s.groups.join(' '),
        copx: s.copx,
        size: s.symbols.length,
        scenario: id,
        family: defs.get(id)?.family ?? '',
        net: x.net,
        deltaNetVsCanon: r2(x.net - canon.net),
        realized: x.realized,
        unrealized: x.unrealized,
        markedDd: x.markedDd,
        bankedDdLiq: x.bankedDdLiq,
        principalLossLiq: x.principalLossLiq,
        realizedEquityDd: x.realizedEquityDd,
        riskQualified: x.riskQualified,
        secondary35: x.secondary35,
        lots: x.lots,
        orders: x.orders,
        filledShare: x.targetPrincipal > 0 ? r4(x.filledPrincipal / x.targetPrincipal) : null,
        ordersFilled: x.orderEnds.filled ?? 0,
        ordersUnfilled: (x.orderEnds['expired-unfilled'] ?? 0) + (x.orderEnds['cancelled-by-exit-unfilled'] ?? 0),
        minutesToFullFillMedian: x.minutesToFullFill.median,
        exitDelayMinutesMedian: x.exitDelayMinutes.median,
        exitDelaySessionsP90: x.exitDelaySessions.p90,
        exitCarryover: x.exitCarryover,
        interest: x.interest,
        costs: x.costs,
        slippageEntry: x.slippageEntry,
        slippageExit: x.slippageExit,
        refused: x.refused,
        timeInMarket: x.timeInMarket,
        reservation: x.reservation,
        principalDays: x.principalDays,
        netPerMillionPrincipalDays: x.netPerMillionPrincipalDays,
        turnover: x.turnover,
        displacedLost: x.displacement?.lost ?? null,
        displacedNew: x.displacement?.new ?? null,
        openAtEnd: x.openLot ? `${x.openLot.book}${x.openLot.liquidating ? ' (liquidating)' : ''}` : '',
        pendingAtEnd: x.pendingAtEnd,
        copxOrders: cb?.orders ?? null,
        copxFilled: cb?.ordersFilled ?? null,
        copxFilledShare: cb && cb.targetPrincipal > 0 ? r4(cb.filledPrincipal / cb.targetPrincipal) : null,
        copxCarried: cb?.liquidationsCarried ?? null,
        copxNet: cb?.net ?? null,
        replaySeconds: x.replaySeconds
      });
    }
  }
fs.writeFileSync(path.join(OUT, 'scenarios.csv'), csv(allRows));

// ----- 2. fillability by symbol (one-book references) and the rubric (PROTOCOL.md §10) -----
const SYMS = ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'];
const oneBook = main.filter((s) => s.symbols.length === 1);
const fillStats = (rows: OrderRow[]) => {
  const n = rows.length;
  const target = rows.reduce((a, r) => a + r[3], 0);
  const filled = rows.reduce((a, r) => a + r[4], 0);
  const full = rows.filter((r) => r[5] === 'filled').length;
  const none = rows.filter((r) => r[4] === 0).length;
  const liq = rows.filter((r) => r[9] !== null);
  const carry = liq.filter((r) => (r[9] as number) > 0).length;

  return {
    orders: n,
    FR: target > 0 ? r4(filled / target) : null,
    FULL: n ? r4(full / n) : null,
    NONE: n ? r4(none / n) : null,
    liquidations: liq.length,
    CARRY: liq.length ? r4(carry / liq.length) : null,
    minutesToFullMedian: r2(med(rows.flatMap((r) => (r[7] === null ? [] : [r[7]])))),
    minutesToFullP90: r2(q(rows.flatMap((r) => (r[7] === null ? [] : [r[7]])), 0.9)),
    exitDelayMinutesMedian: r2(med(rows.flatMap((r) => (r[8] === null ? [] : [r[8]])))),
    exitDelayMinutesP90: r2(q(rows.flatMap((r) => (r[8] === null ? [] : [r[8]])), 0.9)),
    exitSessionsMax: liq.length ? Math.max(...liq.map((r) => r[9] as number)) : null
  };
};
// per symbol: the three role books' orders (role-decisions; a decision instant shared by roles counts once in "distinct")
const capacity: Record<string, Record<string, unknown>> = {};

for (const sym of SYMS) {
  const recs = oneBook.filter((s) => s.symbols[0] === sym);

  capacity[sym] = {};
  for (const sc of mainScenarios()) {
    const rows = recs.flatMap((s) => (s.scenarios[sc.id]?.orderRows ?? []).filter((r) => r[0] === `D1:${sym}`));

    if (!rows.length) continue;

    const distinct = new Map<number, OrderRow>();

    for (const r of rows) if (!distinct.has(r[2])) distinct.set(r[2], r);
    capacity[sym]![sc.id] = { roleOrders: fillStats(rows), distinctDecisions: distinct.size, distinct: fillStats([...distinct.values()]) };
  }
}
fs.writeFileSync(path.join(OUT, 'capacity.json'), `${JSON.stringify(capacity, null, 1)}\n`);

// COPX orders in every COPX reference subject, deduplicated by (decision instant, scenario)
const pooledCopx: Record<string, unknown> = {};

for (const sc of mainScenarios()) {
  const rows = main.filter((s) => s.copx).flatMap((s) => (s.scenarios[sc.id]?.orderRows ?? []).filter((r) => r[0] === 'D1:COPX'));
  const distinct = new Map<string, OrderRow>();

  for (const r of rows) {
    const k = `${r[2]}|${r[5]}|${r[4]}`;

    if (!distinct.has(k)) distinct.set(k, r);
  }
  pooledCopx[sc.id] = { pooledOrders: rows.length, distinctOutcomes: distinct.size, distinctDecisionInstants: new Set(rows.map((r) => r[2])).size, pooled: fillStats(rows), distinct: fillStats([...distinct.values()]) };
}
fs.writeFileSync(path.join(OUT, 'pooled-copx.json'), `${JSON.stringify(pooledCopx, null, 1)}\n`);

// the rubric: per symbol and size, from the one-book references' role orders (COPX sizes; others at $100k)
const rubric: Record<string, Record<string, unknown>> = {};
const label = (cons: { FULL: number | null; CARRY: number | null }, cent: { FULL: number | null; CARRY: number | null }) =>
  cons.FULL !== null && cons.CARRY !== null && cons.FULL >= 0.9 && cons.CARRY <= 0.1
    ? 'supported by the minute-bar evidence'
    : cent.FULL !== null && cent.CARRY !== null && cent.FULL >= 0.5 && cent.CARRY <= 1 / 3
      ? 'partially supported'
      : 'not supported';

for (const sym of SYMS) {
  rubric[sym] = {};
  for (const size of sym === 'COPX' ? ['25k', '50k', '75k', '100k'] : ['100k']) {
    const cons = (capacity[sym]![`CORE-S${size}-P5-L5`] as { roleOrders: ReturnType<typeof fillStats> } | undefined)?.roleOrders;
    const cent = (capacity[sym]![`CORE-S${size}-P10-L0`] as { roleOrders: ReturnType<typeof fillStats> } | undefined)?.roleOrders;

    if (!cons || !cent) continue;
    rubric[sym]![size] = { conservative: { FULL: cons.FULL, CARRY: cons.CARRY }, central: { FULL: cent.FULL, CARRY: cent.CARRY }, label: label(cons, cent) };
  }
}
fs.writeFileSync(path.join(OUT, 'rubric.json'), `${JSON.stringify(rubric, null, 1)}\n`);

// ----- write the tables -----
h('Fillability by symbol (one-book references P+A1+A2, role orders; central CORE-S100k-P10-L0 and conservative CORE-S100k-P5-L5)');
table(
  ['symbol', 'orders', 'FR central', 'FULL central', 'NONE central', 'CARRY central', 'min to full (median / p90)', 'exit delay min (median / p90)', 'FULL conservative', 'CARRY conservative', 'label at $100k'],
  SYMS.filter((sym) => capacity[sym]!['CORE-S100k-P10-L0'] && rubric[sym]!['100k']).map((sym) => {
    const c = (capacity[sym]!['CORE-S100k-P10-L0'] as { roleOrders: ReturnType<typeof fillStats> }).roleOrders;
    const k = (capacity[sym]!['CORE-S100k-P5-L5'] as { roleOrders: ReturnType<typeof fillStats> }).roleOrders;

    return [sym, c.orders, pct(c.FR), pct(c.FULL), pct(c.NONE), pct(c.CARRY), `${fmt(c.minutesToFullMedian, 1)} / ${fmt(c.minutesToFullP90, 1)}`, `${fmt(c.exitDelayMinutesMedian, 1)} / ${fmt(c.exitDelayMinutesP90, 1)}`, pct(k.FULL), pct(k.CARRY), (rubric[sym]!['100k'] as { label: string }).label];
  })
);

h('COPX capacity matrix (COPX one-book references P+A1+A2; role orders; 60-minute window, 10 bps, OHLC4)');
const rows: (string | number)[][] = [];

for (const size of ['25k', '50k', '75k', '100k'])
  for (const p of [5, 10, 20])
    for (const L of [0, 5]) {
      const id = `CORE-S${size}-P${p}-L${L}`;

      if (!capacity.COPX![id]) continue;

      const c = (capacity.COPX![id] as { roleOrders: ReturnType<typeof fillStats> }).roleOrders;
      const nets = oneBook.filter((s) => s.symbols[0] === 'COPX').map((s) => s.scenarios[id]!.net);

      rows.push([`$${size}`, `${p} %`, L, c.orders, pct(c.FR), pct(c.FULL), pct(c.NONE), pct(c.CARRY), fmt(c.minutesToFullMedian, 1), fmt(c.exitDelayMinutesMedian, 1), nets.map((x) => fmt(x)).join(' / ')]);
    }
table(['COPX size', 'p', 'L', 'orders', 'FR', 'FULL', 'NONE', 'CARRY', 'min to full (median)', 'exit delay min (median)', 'net P / A1 / A2'], rows);

h('Rubric labels (PROTOCOL.md §10; research classification, never a capacity certificate)');
table(
  ['symbol', 'size', 'FULL conservative', 'CARRY conservative', 'FULL central', 'CARRY central', 'label'],
  Object.entries(rubric).flatMap(([sym, x]) =>
    Object.entries(x).map(([size, v]) => {
      const y = v as { conservative: { FULL: number; CARRY: number }; central: { FULL: number; CARRY: number }; label: string };

      return [sym, size, pct(y.conservative.FULL), pct(y.conservative.CARRY), pct(y.central.FULL), pct(y.central.CARRY), y.label];
    })
  )
);

// ----- 3. matched decomposition per subject -----
const decomp = main.map((s) => {
  const g = (id: string) => s.scenarios[id]?.net ?? NaN;
  const c = g('CANON');

  return {
    sid: s.sid,
    groups: s.groups.join(' '),
    copx: s.copx,
    canon: c,
    leg10: g('LEG-c10-S100k'),
    unb: g('UNB-S100k'),
    p20: g('CORE-S100k-P20-L0'),
    p10: g('CORE-S100k-P10-L0'),
    p10l5: g('CORE-S100k-P10-L5'),
    p5l5: g('CORE-S100k-P5-L5'),
    costEffect: r2(g('LEG-c10-S100k') - c),
    structuralEffect: r2(g('UNB-S100k') - g('LEG-c10-S100k')),
    liquidityEffectP10: r2(g('CORE-S100k-P10-L0') - g('UNB-S100k')),
    liquidityEffectP5L5: r2(g('CORE-S100k-P5-L5') - g('UNB-S100k')),
    canonQualified: s.scenarios.CANON!.riskQualified,
    p10Qualified: s.scenarios['CORE-S100k-P10-L0']?.riskQualified ?? null,
    p5l5Qualified: s.scenarios['CORE-S100k-P5-L5']?.riskQualified ?? null,
    a04Qualified: s.a04.qualified,
    a04SelectRobust: s.a04.selectRobust
  };
});

fs.writeFileSync(path.join(OUT, 'decomposition.csv'), csv(decomp));

const named = ['COPX+DE+GDX+ITB|selected@OFF', 'COPX+DE+GDX+ITB|selected@single:D1:COPX:45', 'DE+GDX+ITB+VGT|selected@OFF', 'DE+GDX+ITB+VGT|selected@single:D1:GDX:15'];

h('Matched decomposition at $100k (COPX at $100k): CANON → 10 bps (cost) → unbounded causal (structure: proxy + timing) → participation (liquidity)');
table(
  ['subject', 'CANON', 'LEG 10 bps', 'UNB', 'CORE P20 L0', 'CORE P10 L0', 'CORE P10 L5', 'CORE P5 L5', 'qualified CANON / P10 / P5L5'],
  decomp
    .filter((d) => named.includes(d.sid) || d.groups.includes('G3') || d.groups.includes('G4') || d.groups.includes('G1') || d.groups.includes('G5'))
    .map((d) => [d.sid, fmt(d.canon), fmt(d.leg10), fmt(d.unb), fmt(d.p20), fmt(d.p10), fmt(d.p10l5), fmt(d.p5l5), `${d.canonQualified ? 'yes' : 'no'} / ${d.p10Qualified ? 'yes' : 'no'} / ${d.p5l5Qualified ? 'yes' : 'no'}`])
);

// ----- 4. COPX vs COPX-free under each scenario (G2/G3 vs G4; same $100k pool) -----
const track = (pred: (s: SubjectRec) => boolean, id: string) =>
  main
    .filter(pred)
    .flatMap((s) => (s.scenarios[id] ? [{ sid: s.sid, net: s.scenarios[id]!.net, q: s.scenarios[id]!.riskQualified }] : []))
    .sort((a, b) => b.net - a.net);
const versus: Record<string, unknown> = {};

for (const sc of mainScenarios()) {
  const cx = track((s) => s.groups.some((g) => g.startsWith('G3')), sc.id);
  const fr = track((s) => s.groups.some((g) => g.startsWith('G4')), sc.id);

  if (!cx.length) continue;
  versus[sc.id] = {
    copxShortlistMedian: r2(med(cx.map((x) => x.net))),
    copxShortlistBest: cx[0],
    copxShortlistQualified: cx.filter((x) => x.q).length,
    copxShortlistN: cx.length,
    copxFreeMedian: fr.length ? r2(med(fr.map((x) => x.net))) : null,
    copxFreeBest: fr[0] ?? null,
    copxFreeQualified: fr.filter((x) => x.q).length,
    copxFreeN: fr.length
  };
}
fs.writeFileSync(path.join(OUT, 'copx-vs-free.json'), `${JSON.stringify(versus, null, 1)}\n`);

h('COPX shortlist (G3, 24 subjects) vs COPX-free track (G4, 24 subjects) by scenario (actual nominal scenario net on the $100,000 pool)');
table(
  ['scenario', 'COPX median', 'COPX best (subject)', 'COPX within caps', 'COPX-free median', 'COPX-free best (subject)', 'COPX-free within caps'],
  Object.entries(versus).map(([id, v0]) => {
    const v = v0 as { copxShortlistMedian: number; copxShortlistBest: { sid: string; net: number }; copxShortlistQualified: number; copxShortlistN: number; copxFreeMedian: number; copxFreeBest: { sid: string; net: number }; copxFreeQualified: number; copxFreeN: number };

    return [id, fmt(v.copxShortlistMedian), `${fmt(v.copxShortlistBest.net)} (${v.copxShortlistBest.sid})`, `${v.copxShortlistQualified}/${v.copxShortlistN}`, fmt(v.copxFreeMedian), (v.copxFreeBest ? `${fmt(v.copxFreeBest.net)} (${v.copxFreeBest.sid})` : '—'), `${v.copxFreeQualified}/${v.copxFreeN}`];
  })
);

// ----- 5. stress -----
const stressOut: Record<string, unknown> = {};

for (const s of stress) {
  const canon = s.scenarios.CANON!;

  stressOut[s.sid] = Object.fromEntries(
    Object.entries(s.scenarios).map(([id, x]) => [
      id,
      { net: x.net, delta: r2(x.net - canon.net), markedDd: x.markedDd, bankedDdLiq: x.bankedDdLiq, principalLossLiq: x.principalLossLiq, q: x.riskQualified, copx: x.perBook['D1:COPX'] ? { orders: x.perBook['D1:COPX'].orders, filled: x.perBook['D1:COPX'].ordersFilled, share: r4(x.perBook['D1:COPX'].filledPrincipal / Math.max(1, x.perBook['D1:COPX'].targetPrincipal)), carried: x.perBook['D1:COPX'].liquidationsCarried } : null }
    ])
  );
}
fs.writeFileSync(path.join(OUT, 'stress.json'), `${JSON.stringify(stressOut, null, 1)}\n`);

h('Stresses on the representative subset (net; Δ vs CANON; risk caps)');
for (const s of stress) {
  const canon = s.scenarios.CANON!;

  md.push(`**${s.sid}** (CANON net ${fmt(canon.net)}, marked DD ${fmt(canon.markedDd)}, banked DD ${fmt(canon.bankedDdLiq)})\n`);
  table(
    ['scenario', 'net', 'Δ vs CANON', 'marked DD', 'banked DD (liq)', 'principal loss (liq)', 'within caps', 'COPX orders filled / total', 'COPX filled share', 'COPX liquidations carried'],
    Object.entries(s.scenarios)
      .filter(([id]) => id !== 'CANON')
      .map(([id, x]) => {
        const c = x.perBook['D1:COPX'];

        return [id, fmt(x.net), fmt(x.net - canon.net), fmt(x.markedDd), fmt(x.bankedDdLiq), fmt(x.principalLossLiq), x.riskQualified ? 'yes' : 'no', c ? `${c.ordersFilled}/${c.orders}` : '—', c ? pct(c.filledPrincipal / Math.max(1, c.targetPrincipal)) : '—', c ? `${c.liquidationsCarried}/${c.liquidations}` : '—'];
      })
  );
}

// ----- 6. folds -----
const foldRows = fold.flatMap((f) =>
  Object.entries(f.scenarios).map(([id, x]) => ({
    fid: f.fid,
    pool: f.pool,
    cut: f.cut,
    copx: f.pool.includes('COPX'),
    scenario: id,
    sliceNet: x.periods[0]!.after,
    sliceDd: x.periods[0]!.dd,
    sliceBankedDdLiq: x.periods[0]!.bankedDdLiq,
    wholeNet: x.net,
    a03SliceNet: f.a03.sliceNet,
    a03SliceDd: f.a03.sliceDd
  }))
);

fs.writeFileSync(path.join(OUT, 'folds.csv'), csv(foldRows));
h('Fold-primary chains (then-selected A01 fold primaries, A03 S5-CH slices): Σ slice nets and the worst slice DD by scenario');
const pools = [...new Set(fold.map((f) => f.pool))];
const foldSc = [...new Set(foldRows.map((r) => r.scenario))];

table(
  ['pool', ...foldSc.flatMap((id) => [`${id} Σ slice net`, `${id} worst slice DD`])],
  pools.map((p) => [
    p,
    ...foldSc.flatMap((id) => {
      const rs = foldRows.filter((r) => r.pool === p && r.scenario === id);

      return rs.length === 3 ? [fmt(rs.reduce((a, r) => a + r.sliceNet, 0)), fmt(Math.max(...rs.map((r) => r.sliceDd)))] : ['—', '—'];
    })
  ])
);

// ----- 7. liquidity -----
interface Liq {
  symbol: string;
  inventory: Record<string, { sessions: number; coverage: number; missingMinuteShare: number; zeroVolumeBars: number; earlyCloses: number; sessionsWithoutClosingPrint: number; sessionsWithoutRegularBars: number; dailyDollarVolume: { median: number; p10: number }; dollarVolumePerActiveMinute: { median: number }; dollarVolumePerScheduledMinute: { median: number }; absOvernightGapBps: { median: number; p90: number; max: number } }>;
  decisions: {
    all: {
      decisions: number;
      decisionsByRole: number;
      entryMinuteRatio: Record<string, { median: number; p90: number; p95: number; n: number; over100pct: number; over20pct: number; over10pct: number; over5pct: number; withoutMinuteBar: number }>;
      exitMinuteRatio: Record<string, { median: number; p90: number; n: number; over100pct: number }>;
      nextMinutesOrderShare: Record<string, Record<string, { median: number }>>;
      entryMinutesToFill: Record<string, { median: number; p90: number; censored: number; crossedSession: number; n: number }>;
      exitMinutesToFill: Record<string, { median: number; p90: number; censored: number; crossedSession: number; n: number }>;
      entryPriceMoveBps: Record<string, { median: number; p90: number }>;
      exitPriceMoveBps: Record<string, { median: number; p90: number }>;
    };
    byYear: Record<string, { decisions: number; entryMinuteRatio: Record<string, { median: number }>; entryMinutesToFill: Record<string, { median: number; censored: number }> }>;
    bySlice: Record<string, { decisions: number; entryMinuteRatio: Record<string, { median: number }>; entryMinutesToFill: Record<string, { median: number; censored: number }> }>;
    byRegime: Record<string, { decisions: number; entryMinutesToFill: Record<string, { median: number; censored: number }>; exitMinutesToFill: Record<string, { median: number; censored: number }> }>;
  };
}
const liq = SYMS.flatMap((sym) => {
  const f = path.join(a04bResults, 'liquidity', `${sym}.json`);

  return fs.existsSync(f) ? [readSealedA04B<Liq>(f)] : [];
});

if (liq.length) {
  const lrows = liq.map((l) => {
    const a = l.inventory.all!;
    const d = l.decisions.all;

    return {
      symbol: l.symbol,
      sessions: a.sessions,
      coverage: a.coverage,
      missingMinuteShare: a.missingMinuteShare,
      zeroVolumeBars: a.zeroVolumeBars,
      medianDailyDollarVolume: r0(a.dailyDollarVolume.median),
      p10DailyDollarVolume: r0(a.dailyDollarVolume.p10),
      medianDollarVolumePerActiveMinute: r0(a.dollarVolumePerActiveMinute.median),
      medianDollarVolumePerScheduledMinute: r0(a.dollarVolumePerScheduledMinute.median),
      gapP90Bps: a.absOvernightGapBps.p90,
      decisions: d.decisions,
      roleDecisions: d.decisionsByRole,
      entryRatio100kMedian: d.entryMinuteRatio['100000']!.median,
      entryRatio100kP90: d.entryMinuteRatio['100000']!.p90,
      entryOver100pct100k: d.entryMinuteRatio['100000']!.over100pct,
      entryOver10pct25k: d.entryMinuteRatio['25000']!.over10pct,
      entryRatioN: d.entryMinuteRatio['100000']!.n,
      entryWithoutBar: d.entryMinuteRatio['100000']!.withoutMinuteBar,
      exitRatio100kMedian: d.exitMinuteRatio['100000']!.median,
      next60Share100kMedian: d.nextMinutesOrderShare['60']!['100000']!.median,
      entryMin100kP10Median: d.entryMinutesToFill['100000|0.1']!.median,
      entryMin100kP10P90: d.entryMinutesToFill['100000|0.1']!.p90,
      entryCensored100kP10: d.entryMinutesToFill['100000|0.1']!.censored,
      entryCrossed100kP10: d.entryMinutesToFill['100000|0.1']!.crossedSession,
      exitMin100kP10Median: d.exitMinutesToFill['100000|0.1']!.median,
      exitMin100kP10P90: d.exitMinutesToFill['100000|0.1']!.p90,
      exitCrossed100kP10: d.exitMinutesToFill['100000|0.1']!.crossedSession,
      entryMin25kP10Median: d.entryMinutesToFill['25000|0.1']!.median,
      entryMove100kP10MedianBps: d.entryPriceMoveBps['100000|0.1']!.median,
      exitMove100kP10MedianBps: d.exitPriceMoveBps['100000|0.1']!.median
    };
  });
  const ranked = [...lrows].sort((a, b) => a.entryMin100kP10Median - b.entryMin100kP10Median || b.medianDollarVolumePerScheduledMinute - a.medianDollarVolumePerScheduledMinute);

  fs.writeFileSync(path.join(OUT, 'liquidity.csv'), csv(lrows));
  fs.writeFileSync(path.join(OUT, 'liquidity.json'), `${JSON.stringify({ rankingRule: 'ascending median minutes to fill $100k at 10 % participation (entries), then descending median dollar volume per scheduled minute', ranking: ranked.map((r, i) => ({ rank: i + 1, symbol: r.symbol })), rows: lrows }, null, 1)}\n`);

  h('Per-symbol liquidity ranking (2016–2024, D24 minutes; descriptive, retrospective; not the discovery ranking)');
  table(
    ['rank', 'symbol', 'coverage (active ÷ scheduled minutes)', 'median daily $ volume', '$ per scheduled minute (median)', 'decisions (distinct / role)', '$100k ÷ entry-minute $ vol (median / p90)', 'entries > 100 % of minute (of n)', 'min to fill $100k @10 % entry (median / p90; censored)', 'exit (median / p90; crossed a close)', '$25k @10 % entry (median)'],
    ranked.map((r, i) => [i + 1, r.symbol, pct(r.coverage), fmt(r.medianDailyDollarVolume), fmt(r.medianDollarVolumePerScheduledMinute), `${r.decisions} / ${r.roleDecisions}`, `${fmt(r.entryRatio100kMedian, 2)} / ${fmt(r.entryRatio100kP90, 2)}`, `${r.entryOver100pct100k} (${r.entryRatioN})`, `${fmt(r.entryMin100kP10Median, 1)} / ${fmt(r.entryMin100kP10P90, 1)}; ${r.entryCensored100kP10}`, `${fmt(r.exitMin100kP10Median, 1)} / ${fmt(r.exitMin100kP10P90, 1)}; ${r.exitCrossed100kP10}`, fmt(r.entryMin25kP10Median, 1)])
  );

  h('COPX and the other books by development slice (median minutes to fill at 10 %; $100k / $25k; distinct decisions)');
  table(
    ['symbol', ...['2016-2019', '2020-2021', '2022-2023', '2024'].map((x) => `${x}: n; $100k; $25k; coverage`)],
    liq.map((l) => [
      l.symbol,
      ...['2016-2019', '2020-2021', '2022-2023', '2024'].map((x) => {
        const d = l.decisions.bySlice[x];
        const inv = l.inventory[`slice:${x}`];

        return d ? `${d.decisions}; ${fmt(d.entryMinutesToFill['100000|0.1']!.median, 1)}; ${fmt(d.entryMinutesToFill['25000|0.1']!.median, 1)}; ${pct(inv?.coverage)}` : '—';
      })
    ])
  );

  h('By volatility regime (trailing 20-session realized volatility terciles; median minutes to fill $100k at 10 %)');
  table(
    ['symbol', 'low: n; entry; exit', 'mid: n; entry; exit', 'high: n; entry; exit'],
    liq.map((l) => [
      l.symbol,
      ...['low', 'mid', 'high'].map((g) => {
        const d = l.decisions.byRegime[g];

        return d ? `${d.decisions}; ${fmt(d.entryMinutesToFill['100000|0.1']!.median, 1)}; ${fmt(d.exitMinutesToFill['100000|0.1']!.median, 1)}` : '—';
      })
    ])
  );
}

// ----- 7b. size response, contribution, utilization, displacement, terminal exposure (the COPX shortlist and named rows) -----
const sizeRows = main
  .filter((s) => s.copx && s.symbols.length > 1)
  .map((s) => {
    const g = (id: string) => s.scenarios[id];
    const row: Record<string, unknown> = { sid: s.sid, groups: s.groups.join(' ') };

    for (const id of ['CANON', 'LEG-c10-S100k', 'UNB-S100k', ...['25k', '50k', '75k', '100k'].flatMap((z) => [`CORE-S${z}-P10-L0`, `CORE-S${z}-P5-L5`])]) {
      const x = g(id);

      if (!x) continue;

      const c = x.perBook['D1:COPX']!;

      row[`${id} net`] = x.net;
      row[`${id} COPX net`] = c.net;
      row[`${id} COPX filled share`] = c.targetPrincipal > 0 ? r4(c.filledPrincipal / c.targetPrincipal) : null;
      row[`${id} within caps`] = x.riskQualified;
      row[`${id} net per $1M principal-day`] = x.netPerMillionPrincipalDays;
      row[`${id} displaced lost/new`] = x.displacement ? `${x.displacement.lost}/${x.displacement.new}` : '';
      row[`${id} open at end`] = x.openLot ? `${x.openLot.book}${x.openLot.liquidating ? ' liquidating' : ''}` : '';
    }
    return row;
  });

fs.writeFileSync(path.join(OUT, 'size-response.csv'), csv(sizeRows));
h('COPX size response in the pooled COPX subjects (net; COPX contribution; COPX filled share) — central P10 L0 and conservative P5 L5');
table(
  ['subject', 'CANON (COPX)', 'S25k P10 / P5L5', 'S50k P10 / P5L5', 'S75k P10 / P5L5', 'S100k P10 / P5L5', 'COPX filled share S100k P10 / S25k P10'],
  sizeRows
    .filter((r) => String(r.groups).match(/G2|G3|G6/))
    .map((r) => [
      String(r.sid),
      `${fmt(r['CANON net'] as number)} (${fmt(r['CANON COPX net'] as number)})`,
      ...['25k', '50k', '75k', '100k'].map((z) => `${fmt(r[`CORE-S${z}-P10-L0 net`] as number)} / ${fmt(r[`CORE-S${z}-P5-L5 net`] as number)}`),
      `${pct(r['CORE-S100k-P10-L0 COPX filled share'] as number)} / ${pct(r['CORE-S25k-P10-L0 COPX filled share'] as number)}`
    ])
);

// annual marked P&L of the named rows and the COPX-free reference under canonical and causal scenarios
h('Annual marked P&L (calendar years; Σ of close-to-close changes) — named rows, CANON vs causal scenarios');
for (const sid of ['COPX+DE+GDX+ITB|selected@OFF', 'COPX|reference:P@OFF', 'DE+GDX+ITB+VGT|selected@single:D1:GDX:15', 'DE+DIS+GDX+ITB|selected@OFF']) {
  const s = main.find((x) => x.sid === sid);

  if (!s) continue;

  const ids = ['CANON', 'UNB-S100k', 'CORE-S100k-P10-L0', 'CORE-S100k-P5-L5', 'CORE-S50k-P10-L0', 'CORE-S25k-P10-L0'].filter((id) => s.scenarios[id]);
  const years = Object.keys(s.scenarios.CANON!.annualMarked).sort();

  md.push(`**${sid}**\n`);
  table(['scenario', ...years, 'total'], ids.map((id) => [id, ...years.map((y) => fmt(s.scenarios[id]!.annualMarked[y] ?? 0)), fmt(s.scenarios[id]!.net)]));
}

// representative order timelines (exports): per export case of CORE-S100k-P10-L0 — the median full fill, the worst fill
// rate (a failed or partial order), the longest exit delay
const exportDir = path.join(a04bResults, 'exports');
const timelines: Record<string, unknown> = {};

if (fs.existsSync(exportDir))
  for (const f of fs.readdirSync(exportDir).filter((x) => x.endsWith('__CORE-S100k-P10-L0.json')).sort()) {
    const e = readSealedA04B<{ sid: string; orders: { book: string; fillRate: number; end: string; firstFill: string | null; lastFill: string | null; decision: string; exitComplete: string | null; virtualExit: string | null; [k: string]: unknown }[] }>(path.join(exportDir, f));
    const os = e.orders;
    const full = os.filter((o) => o.end === 'filled').map((o) => ({ o, m: (Date.parse(`${o.lastFill}Z`) - Date.parse(`${o.decision}Z`)) / 60000 })).sort((a, b) => a.m - b.m);
    const worst = [...os].sort((a, b) => a.fillRate - b.fillRate)[0];
    const exitLong = os.filter((o) => o.exitComplete && o.virtualExit).map((o) => ({ o, m: (Date.parse(`${o.exitComplete}Z`) - Date.parse(`${o.virtualExit}Z`)) / 60000 })).sort((a, b) => b.m - a.m)[0];

    timelines[e.sid] = { medianFull: full[Math.floor(full.length / 2)]?.o ?? null, worstFill: worst ?? null, longestExit: exitLong?.o ?? null, orders: os.length, ends: os.reduce((a: Record<string, number>, o) => ((a[o.end] = (a[o.end] ?? 0) + 1), a), {}) };
  }
fs.writeFileSync(path.join(OUT, 'timelines.json'), `${JSON.stringify(timelines, null, 1)}\n`);

// ----- 8. funded-entry audit and the reproduction of A03's and A04's liquidity figures -----
const auditFile = path.join(a04bResults, 'audit', 'funded-entries.json');

if (fs.existsSync(auditFile)) {
  type AuditRow = { sid: string; arm: string; origin: string; lot: number; book: string; trade: number; entryUtc: string; entryDate: string; exitDate: string | null; entryMinuteDollarVolume: number | null; exitMinuteDollarVolume: number | null; entrySessionDollarVolume: number; net: number };
  const rowsA = readSealedA04B<{ rows: AuditRow[] }>(auditFile).rows;
  const keyOfRow = new Map(startRows().map((r) => [r.row, r.key]));
  const parseCsv = (f: string) => {
    const lines = fs.readFileSync(f, 'utf8').trim().split('\n');
    const head = lines[0]!.split(',');

    return lines.slice(1).map((l) => Object.fromEntries(l.split(',').map((v, i) => [head[i]!, v])));
  };
  // A03: results/exports/copx-liquidity.csv (configuration key, lot, entry_utc, fill-minute dollar volume)
  const a03 = parseCsv(path.join(a04bDir, '..', 'assignment03', 'results', 'exports', 'copx-liquidity.csv'));
  const mine = new Map<string, AuditRow>();

  for (const r of rowsA) if (r.arm === 'OFF' && r.book === 'D1:COPX') mine.set(`${keyOfRow.get(r.sid.split('@')[0]!)}|${r.lot}`, r);

  let a03Compared = 0;
  let a03Equal = 0;
  const a03Diffs: unknown[] = [];

  for (const x of a03) {
    const m = mine.get(`${x.configuration}|${x.lot}`);

    if (!m) continue;
    a03Compared++;

    const same = `${m.entryUtc}:00Z` === x.entry_utc && (x.fill_minute_dollar_volume_usd === '' ? m.entryMinuteDollarVolume === null : m.entryMinuteDollarVolume !== null && r2(m.entryMinuteDollarVolume) === Number(x.fill_minute_dollar_volume_usd));

    if (same) a03Equal++;
    else if (a03Diffs.length < 10) a03Diffs.push({ a03: x, a04b: m });
  }
  // A04: diagnostics/copx-liquidity/entries-reference-rows.csv (row, arm, lot; changed funded COPX entries)
  const a04 = parseCsv(path.join(a04bDir, '..', 'assignment04', 'diagnostics', 'copx-liquidity', 'entries-reference-rows.csv'));
  const mine4 = new Map(rowsA.filter((r) => r.book === 'D1:COPX').map((r) => [`${r.sid}|${r.lot}`, r]));
  let a04Compared = 0;
  let a04Equal = 0;
  const a04Diffs: unknown[] = [];

  for (const x of a04) {
    const m = mine4.get(`${x.row}@${x.arm}|${x.lot}`);

    if (!m) continue;
    a04Compared++;

    const same = `${m.entryUtc}:00Z` === x.entry_utc && (x.fill_minute_dollar_volume_usd === '' ? m.entryMinuteDollarVolume === null : m.entryMinuteDollarVolume !== null && r2(m.entryMinuteDollarVolume) === Number(x.fill_minute_dollar_volume_usd));

    if (same) a04Equal++;
    else if (a04Diffs.length < 10) a04Diffs.push({ a04: x, a04b: m });
  }
  // the shortlist medians (A03: 3.3–11.2×) recomputed from the audit
  const shortlistMedians = main
    .filter((s) => s.groups.includes('G3-shortlist') && s.arm === 'OFF')
    .map((s) => {
      const rs = rowsA.filter((r) => r.sid === s.sid && r.book === 'D1:COPX' && r.entryMinuteDollarVolume !== null);
      const ratios = rs.map((r) => 100_000 / r.entryMinuteDollarVolume!);

      return { sid: s.sid, entries: rs.length, median: r2(med(ratios)), above1: rs.length ? r4(ratios.filter((v) => v > 1).length / rs.length) : null };
    });
  // origin breakdown of every funded COPX lot (A03 original / capped, also uncapped / A04 cap-added or moved)
  const byOrigin: Record<string, { lots: number; medianEntryRatio100k: number; above1: number; medianExitRatio100k: number }> = {};

  for (const o of [...new Set(rowsA.map((r) => r.origin))]) {
    const rs = rowsA.filter((r) => r.origin === o && r.book === 'D1:COPX');
    const er = rs.flatMap((r) => (r.entryMinuteDollarVolume ? [100_000 / r.entryMinuteDollarVolume] : []));
    const xr = rs.flatMap((r) => (r.exitMinuteDollarVolume ? [100_000 / r.exitMinuteDollarVolume] : []));

    byOrigin[o] = { lots: rs.length, medianEntryRatio100k: r2(med(er)), above1: er.length ? r4(er.filter((v) => v > 1).length / er.length) : NaN, medianExitRatio100k: r2(med(xr)) };
  }
  const auditOut = { rows: rowsA.length, a03: { compared: a03Compared, equal: a03Equal, diffs: a03Diffs }, a04: { compared: a04Compared, equal: a04Equal, diffs: a04Diffs }, shortlistMedians, byOrigin };

  fs.writeFileSync(path.join(OUT, 'audit.json'), `${JSON.stringify(auditOut, null, 1)}\n`);
  h('Funded COPX entries: reproduction of A03/A04 and the origin of each lot ($100,000 ÷ the canonical fill minute’s dollar volume)');
  md.push(`A03 copx-liquidity.csv rows matched to A04B's audit: ${a03Equal} equal of ${a03Compared} compared; A04 entries-reference-rows.csv: ${a04Equal} equal of ${a04Compared} compared.\n`);
  table(['A03 shortlisted configuration (OFF)', 'funded COPX entries', 'median ratio', 'share > 1×'], shortlistMedians.map((x) => [x.sid, x.entries, fmt(x.median, 2), pct(x.above1)]));
  table(['origin', 'funded COPX lots', 'median entry ratio', 'share > 1×', 'median exit ratio'], Object.entries(byOrigin).map(([o, v]) => [o, v.lots, fmt(v.medianEntryRatio100k, 2), pct(v.above1), fmt(v.medianExitRatio100k, 2)]));
}

fs.writeFileSync(path.join(OUT, 'tables.md'), `# MSD1-A04B analysis tables (generated by tools/multi-security-d1-pool/a04b/analyze.ts from the sealed records)\n${md.join('\n')}\n`);
console.log(`analysis: ${allRows.length} replay rows, ${main.length} main subjects, ${stress.length} stress, ${fold.length} fold, ${liq.length} liquidity`);
