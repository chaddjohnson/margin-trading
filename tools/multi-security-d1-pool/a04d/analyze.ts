// MSD1-A04D analysis (PROTOCOL.md §7, §9, §11; brief §4.2, §5): machine-readable and Markdown tables from the SEALED
// records only (S1, S1-SEL, F19–F24, the chronology, the non-official CPU diagnostic, A04C's sealed B0-S0 replays for the
// A arm's slice risks). Evaluates nothing, opens no door, reads no market data. Every figure is copied or reduced from a
// sealed record; nothing here selects, ranks for a decision or changes a sealed outcome. Pools share books, lots and one
// market path: counts carry their denominators and no independence is assumed.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04d/analyze.ts
// Output: research/multi-security-d1-pool/assignment04d/analysis/{arms.csv, paired-cb.csv, paired-ba.csv, instrument.csv,
// chains.csv, distributions.json, cooldown.json, instrument.json, chronology.json, episodes.json, traces.json, tables.md}
import fs from 'node:fs';
import path from 'node:path';
import { quantile } from '../../../src/vg-d1-growth-joint/fitness.ts';
import { jobMapA04D } from '../../../src/multi-security-d1-pool-a04d/plan.ts';
import { recordFileA04D } from '../../../src/multi-security-d1-pool-a04d/stages.ts';
import { CAP_GRID, CD_GRID, a04dDir, a04dResults } from '../../../src/multi-security-d1-pool-a04d/context.ts';
import { readSealedA04D } from '../../../src/multi-security-d1-pool-a04d/records.ts';

const out = path.join(a04dDir, 'analysis');

fs.mkdirSync(out, { recursive: true });

type Num = number | null;
interface Evidence {
  select: { robust: number; median: number; p10: number; p90Dd: number };
  confirm: { robust: number; median: number; p10: number; p90Dd: number };
  confirmP10Unrounded: number;
  gates: Record<string, boolean>;
  qualified: boolean;
  failed: string[];
  secondary35: { qualified: boolean };
  s10: { net: number; dd: number };
}
interface Window {
  book: string;
  exit: string;
  n: number;
  lotNet: number;
  nextBook: string | null;
  same: boolean | null;
  gap: Num;
  nextNet: Num;
  nextSameGap: Num;
  nextSameNet: Num;
}
interface Figures {
  error?: string;
  centre: {
    net: number;
    realized: number;
    unrealized: number;
    dd: number;
    lots: number;
    wins: number;
    losses: number;
    lossSum: number;
    worstLoss: number;
    interest: number;
    costs: number;
    occupancy: Num;
    years: Record<string, number>;
    signature: string;
  };
  risk: { markedDd: number; principalLossLiquidation: Num; bankedDdLiquidation: Num; qualified: boolean };
  annualRealized: Record<string, number>;
  books: Record<string, { booked: number; principalDays: number; granted: number; refused: number; decisions: number; funded: number; capFunded: number }>;
  capExits: { n: number; net: number; wins: number; losses: number; repeated: number; redeployment: Record<string, { same: number; other: number }> };
  hold: { closed: { mean: Num; median: Num; max: Num } };
  mae: { worst?: Num } | null;
  cooldown?: {
    refusedTotal: number;
    armed: number;
    windowsWithSameBookReentryBelowN: number;
    redeployment: Record<string, { same: number; other: number }>;
    idle: { n: number; mean: Num; none: number };
    windows: Window[];
  } | null;
}
interface Side {
  lots: number;
  net: number;
  losing: number;
  losingNet: number;
  winning: number;
  winningNet: number;
}
interface LotLite {
  book: string;
  entry: string;
  exit: string | null;
  reason: string;
  net: number;
}
interface VsB {
  deltaNet: number;
  matched: { identical: number; changed: number; delta: number };
  offOnly: { lots: number; net: number };
  armOnly: { lots: number; net: number };
  residual: number;
  interestDelta: number;
  costsDelta: number;
  lotsDelta: number;
  occupancyDelta: Num;
  principalDaysDelta: Record<string, number>;
  bOnly: { cooledBooks: Side; otherBooks: Side };
  cOnly: { cooledBooks: Side; otherBooks: Side };
  risk: { markedDdDelta: number; principalLossLiqDelta: Num; bankedDdLiqDelta: Num };
  bOnlyLots: LotLite[];
  cOnlyLots: LotLite[];
}
interface ArmRec {
  arm: string;
  cls: 'A' | 'B' | 'C';
  kind: 'off' | 'common' | 'single';
  book: string | null;
  days: Num;
  cooldown: Num;
  base: string | null;
  id: string;
  figures: Figures;
  versusOff: { deltaNet: number } | null;
  versusB: VsB | null;
  qualifiedCentre: boolean;
  instrumented: boolean;
  evidence: Evidence | null;
}
interface RowRec {
  row: string;
  pool: string;
  role: string;
  size: number;
  category: string;
  id: string;
  arms: ArmRec[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const q = (xs: number[], f: number) => (xs.length ? r2(quantile([...xs].sort((a, b) => a - b), f)) : null);
const sum = (xs: number[]) => r2(xs.reduce((a, x) => a + x, 0));
const dist = (xs: number[]) => ({
  n: xs.length,
  improved: xs.filter((x) => x > 0.005).length,
  degraded: xs.filter((x) => x < -0.005).length,
  unchanged: xs.filter((x) => Math.abs(x) <= 0.005).length,
  best: xs.length ? r2(Math.max(...xs)) : null,
  p90: q(xs, 0.9),
  median: q(xs, 0.5),
  p10: q(xs, 0.1),
  worst: xs.length ? r2(Math.min(...xs)) : null,
  mean: xs.length ? r2(xs.reduce((a, x) => a + x, 0) / xs.length) : null,
  sum: sum(xs)
});
// a risk delta (positive = MORE risk): lower / higher, never improved / degraded
const distRisk = (xs: number[]) => {
  const d = dist(xs);

  return { n: d.n, lower: d.degraded, higher: d.improved, unchanged: d.unchanged, largestReduction: d.worst, median: d.median, largestIncrease: d.best, mean: d.mean };
};
const csv = (file: string, rows: Record<string, unknown>[]) => {
  if (!rows.length) return fs.writeFileSync(path.join(out, file), '');

  const keys = Object.keys(rows[0]!);
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return '';

    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);

    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  fs.writeFileSync(path.join(out, file), `${[keys.join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\n')}\n`);
};
const json = (file: string, v: unknown) => fs.writeFileSync(path.join(out, file), `${JSON.stringify(v, null, 1)}\n`);

// ----- load -----
const jobs = jobMapA04D().jobs;
const sealed = <T>(stage: string) =>
  jobs
    .filter((j) => j.stage === stage)
    .map((j) => recordFileA04D(stage, j.job))
    .filter((f) => fs.existsSync(f))
    .map((f) => readSealedA04D<T>(f));
const s1 = sealed<{ key: string; rows: RowRec[] }>('S1');
const rows = s1.flatMap((r) => r.rows);
const selDir = path.join(a04dResults, 'S1-SEL');
const sel = fs.existsSync(selDir)
  ? fs
      .readdirSync(selDir)
      .filter((f) => f.startsWith('a04d-') && f.endsWith('.json'))
      .map((f) => readSealedA04D<{ key: string; rows: RowRec[] }>(path.join(selDir, f)))
  : [];
const selPicks = fs.existsSync(path.join(selDir, 'selection.json'))
  ? readSealedA04D<{ rule: string; picks: { pool: string; row: string; size: number; arm: string; base: string; deltaNet: number; extreme: string }[] }>(path.join(selDir, 'selection.json'))
  : null;

const armOf = (r: RowRec, label: string) => r.arms.find((a) => a.arm === label) ?? null;
const ok = (a: ArmRec | null): a is ArmRec => !!a && !a.figures.error;

// ----- 1. every row × arm -----
const armRows = rows.flatMap((r) => {
  const A = armOf(r, 'OFF')!;

  return r.arms.map((a) => {
    const f = a.figures;
    const B = a.base ? armOf(r, a.base) : null;
    const cd = f.error ? null : (f.cooldown ?? null);

    return {
      row: r.row,
      pool: r.pool,
      role: r.role,
      size: r.size,
      category: r.category,
      arm: a.arm,
      cls: a.cls,
      kind: a.kind,
      book: a.book,
      capDays: a.days,
      cooldown: a.cooldown,
      base: a.base,
      id: a.id,
      error: f.error ?? null,
      net: f.error ? null : f.centre.net,
      deltaVsA: f.error || !ok(A) ? null : r2(f.centre.net - A.figures.centre.net),
      deltaVsB: f.error || !ok(B) ? null : r2(f.centre.net - B.figures.centre.net),
      realized: f.error ? null : f.centre.realized,
      unrealized: f.error ? null : f.centre.unrealized,
      markedDd: f.error ? null : f.risk.markedDd,
      principalLossLiq: f.error ? null : f.risk.principalLossLiquidation,
      bankedDdLiq: f.error ? null : f.risk.bankedDdLiquidation,
      centreRiskQualified: f.error ? false : f.risk.qualified,
      within35: f.error ? null : f.risk.markedDd <= 35000,
      lots: f.error ? null : f.centre.lots,
      wins: f.error ? null : f.centre.wins,
      losses: f.error ? null : f.centre.losses,
      worstLoss: f.error ? null : f.centre.worstLoss,
      interest: f.error ? null : f.centre.interest,
      costs: f.error ? null : f.centre.costs,
      occupancy: f.error ? null : f.centre.occupancy,
      principalDays: f.error ? null : sum(Object.values(f.books).map((b) => b.principalDays)),
      decisions: f.error ? null : Object.values(f.books).reduce((u, b) => u + b.decisions, 0),
      granted: f.error ? null : Object.values(f.books).reduce((u, b) => u + b.granted, 0),
      refused: f.error ? null : Object.values(f.books).reduce((u, b) => u + b.refused, 0),
      capExits: f.error ? null : f.capExits.n,
      capExitNet: f.error ? null : f.capExits.net,
      capExitRepeated: f.error ? null : f.capExits.repeated,
      cooldownRefused: cd ? cd.refusedTotal : null,
      cooldownWindows: cd ? cd.armed : null,
      cooldownRuleViolations: cd ? cd.windowsWithSameBookReentryBelowN : null,
      idleMeanSessions: cd ? cd.idle.mean : null,
      windowsNoNextLot: cd ? cd.idle.none : null,
      holdMean: f.error ? null : f.hold.closed.mean,
      holdMax: f.error ? null : f.hold.closed.max,
      bookedByBook: f.error ? null : Object.fromEntries(Object.entries(f.books).map(([b, x]) => [b, x.booked])),
      instrumented: a.instrumented,
      selectRobust: a.evidence?.select.robust ?? null,
      selectP10: a.evidence?.select.p10 ?? null,
      confirmP10: a.evidence ? r2(a.evidence.confirmP10Unrounded) : null,
      qualified: a.evidence ? a.evidence.qualified : null,
      failed: a.evidence ? a.evidence.failed.join(' ') : null,
      annualMarked: f.error ? null : f.centre.years,
      annualRealized: f.error ? null : f.annualRealized
    };
  });
});

csv('arms.csv', armRows);

// ----- 2. C vs B (the matched pairs) and B vs A -----
const pairs = rows.flatMap((r) =>
  r.arms
    .filter((a) => a.cls === 'C')
    .map((c) => {
      const b = armOf(r, c.base!)!;
      const v = c.versusB;

      return { r, b, c, v };
    })
);
const pairRows = pairs.map(({ r, b, c, v }) => ({
  row: r.row,
  pool: r.pool,
  role: r.role,
  size: r.size,
  category: r.category,
  kind: c.kind,
  book: c.book,
  capDays: c.days,
  cooldown: c.cooldown,
  arm: c.arm,
  base: b.arm,
  error: c.figures.error ?? b.figures.error ?? null,
  netB: ok(b) ? b.figures.centre.net : null,
  netC: ok(c) ? c.figures.centre.net : null,
  deltaNet: v?.deltaNet ?? null,
  markedDdDelta: v?.risk.markedDdDelta ?? null,
  principalLossLiqDelta: v?.risk.principalLossLiqDelta ?? null,
  bankedDdLiqDelta: v?.risk.bankedDdLiqDelta ?? null,
  qualifiedB: ok(b) ? b.figures.risk.qualified : null,
  qualifiedC: ok(c) ? c.figures.risk.qualified : null,
  within35B: ok(b) ? b.figures.risk.markedDd <= 35000 : null,
  within35C: ok(c) ? c.figures.risk.markedDd <= 35000 : null,
  refusals: ok(c) ? (c.figures.cooldown?.refusedTotal ?? 0) : null,
  windows: ok(c) ? (c.figures.cooldown?.armed ?? 0) : null,
  matchedIdentical: v?.matched.identical ?? null,
  matchedChanged: v?.matched.changed ?? null,
  matchedDelta: v?.matched.delta ?? null,
  bOnlyLots: v?.offOnly.lots ?? null,
  bOnlyNet: v?.offOnly.net ?? null,
  cOnlyLots: v?.armOnly.lots ?? null,
  cOnlyNet: v?.armOnly.net ?? null,
  avoidedLosingCooled: v?.bOnly.cooledBooks.losing ?? null,
  avoidedLosingCooledNet: v?.bOnly.cooledBooks.losingNet ?? null,
  forgoneWinningCooled: v?.bOnly.cooledBooks.winning ?? null,
  forgoneWinningCooledNet: v?.bOnly.cooledBooks.winningNet ?? null,
  displacedOtherNet: v?.bOnly.otherBooks.net ?? null,
  redeployCooledNet: v?.cOnly.cooledBooks.net ?? null,
  redeployOtherLots: v?.cOnly.otherBooks.lots ?? null,
  redeployOtherNet: v?.cOnly.otherBooks.net ?? null,
  residual: v?.residual ?? null,
  interestDelta: v?.interestDelta ?? null,
  costsDelta: v?.costsDelta ?? null,
  lotsDelta: v?.lotsDelta ?? null,
  occupancyDelta: v?.occupancyDelta ?? null,
  instrumentedB: b.instrumented,
  instrumentedC: c.instrumented,
  deltaSelectRobust: c.evidence && b.evidence ? r2(c.evidence.select.robust - b.evidence.select.robust) : null
}));

csv('paired-cb.csv', pairRows);
csv(
  'paired-ba.csv',
  rows.flatMap((r) =>
    r.arms
      .filter((a) => a.cls === 'B')
      .map((b) => ({
        row: r.row,
        pool: r.pool,
        role: r.role,
        size: r.size,
        kind: b.kind,
        book: b.book,
        capDays: b.days,
        arm: b.arm,
        deltaNet: b.versusOff?.deltaNet ?? null,
        qualifiedA: ok(armOf(r, 'OFF')) ? armOf(r, 'OFF')!.figures.risk.qualified : null,
        qualifiedB: ok(b) ? b.figures.risk.qualified : null
      }))
  )
);

// ----- 3. distributions of C vs B -----
const valid = pairRows.filter((p) => p.deltaNet !== null);
const group = (sel: (p: (typeof valid)[number]) => boolean) => {
  const xs = valid.filter(sel);

  return {
    pairs: xs.length,
    pairsWithRefusals: xs.filter((p) => (p.refusals ?? 0) > 0).length,
    deltaNet: dist(xs.map((p) => p.deltaNet!)),
    deltaNetWhenFiring: dist(xs.filter((p) => (p.refusals ?? 0) > 0).map((p) => p.deltaNet!)),
    markedDd: distRisk(xs.map((p) => p.markedDdDelta!)),
    principalLossLiq: distRisk(xs.filter((p) => p.principalLossLiqDelta !== null).map((p) => p.principalLossLiqDelta!)),
    bankedDdLiq: distRisk(xs.filter((p) => p.bankedDdLiqDelta !== null).map((p) => p.bankedDdLiqDelta!)),
    qualification: {
      bothQualified: xs.filter((p) => p.qualifiedB && p.qualifiedC).length,
      gained: xs.filter((p) => !p.qualifiedB && p.qualifiedC).length,
      lost: xs.filter((p) => p.qualifiedB && !p.qualifiedC).length,
      neither: xs.filter((p) => !p.qualifiedB && !p.qualifiedC).length
    },
    flag35: { gained: xs.filter((p) => !p.within35B && p.within35C).length, lost: xs.filter((p) => p.within35B && !p.within35C).length },
    attribution: {
      avoidedLosingLots: xs.reduce((u, p) => u + (p.avoidedLosingCooled ?? 0), 0),
      avoidedLosingNet: sum(xs.map((p) => p.avoidedLosingCooledNet ?? 0)),
      forgoneWinningLots: xs.reduce((u, p) => u + (p.forgoneWinningCooled ?? 0), 0),
      forgoneWinningNet: sum(xs.map((p) => p.forgoneWinningCooledNet ?? 0)),
      displacedOtherNet: sum(xs.map((p) => p.displacedOtherNet ?? 0)),
      redeployOtherLots: xs.reduce((u, p) => u + (p.redeployOtherLots ?? 0), 0),
      redeployOtherNet: sum(xs.map((p) => p.redeployOtherNet ?? 0)),
      redeployCooledNet: sum(xs.map((p) => p.redeployCooledNet ?? 0)),
      matchedDelta: sum(xs.map((p) => p.matchedDelta ?? 0)),
      residualMaxAbs: xs.length ? r2(Math.max(...xs.map((p) => Math.abs(p.residual ?? 0)))) : null,
      note: 'sums over pairs of matched-lot attribution (pools share lots: the same lot can appear in several pools; never a causal profit or an opportunity cost)'
    },
    interestDelta: sum(xs.map((p) => p.interestDelta ?? 0)),
    costsDelta: sum(xs.map((p) => p.costsDelta ?? 0)),
    lotsDelta: xs.reduce((u, p) => u + (p.lotsDelta ?? 0), 0),
    occupancyDelta: dist(xs.filter((p) => p.occupancyDelta !== null).map((p) => p.occupancyDelta!))
  };
};
const distributions = {
  note: 'C arm − its exact B arm (same row, same job). improved/degraded = Δnet > / < 0 (±$0.005). Risk deltas: positive = more risk. Every pool shares one market path.',
  all: group(() => true),
  byCooldown: Object.fromEntries(CD_GRID.map((m) => [m, group((p) => p.cooldown === m)])),
  byKind: { common: group((p) => p.kind === 'common'), single: group((p) => p.kind === 'single') },
  byCap: Object.fromEntries(CAP_GRID.map((n) => [n, group((p) => p.capDays === n)])),
  byKindCapCooldown: Object.fromEntries(
    ['common', 'single'].flatMap((k) =>
      CAP_GRID.flatMap((n) => CD_GRID.map((m) => [`${k}:${n}+cd:${m}`, group((p) => p.kind === k && p.capDays === n && p.cooldown === m)]))
    )
  ),
  bySize: Object.fromEntries([2, 3, 4, 5].map((k) => [k, group((p) => p.size === k)])),
  byRole: { primary: group((p) => p.role === 'primary'), selected: group((p) => p.role === 'selected') },
  byCategory: Object.fromEntries([...new Set(valid.map((p) => p.category))].map((c) => [c, group((p) => p.category === c)])),
  bySingleBook: Object.fromEntries(
    [...new Set(valid.filter((p) => p.kind === 'single').map((p) => p.book!))].sort().map((b) => [b, group((p) => p.kind === 'single' && p.book === b)])
  ),
  byCooldownSingleBook: Object.fromEntries(
    [...new Set(valid.filter((p) => p.kind === 'single').map((p) => p.book!))]
      .sort()
      .flatMap((b) => CD_GRID.map((m) => [`${b}+cd:${m}`, group((p) => p.kind === 'single' && p.book === b && p.cooldown === m)]))
  )
};

json('distributions.json', distributions);

// B vs A (the cap itself; context: cases where the cap loses money vs no cap)
const ba = rows.flatMap((r) => r.arms.filter((a) => a.cls === 'B' && a.versusOff).map((b) => ({ r, b })));
const capContext = {
  note: 'B − A (the cap only), the A04 comparison on the 56 COPX-free pools and the four cap values of A04D (equal to A04’s sealed records)',
  all: dist(ba.map((x) => x.b.versusOff!.deltaNet)),
  byKindCap: Object.fromEntries(
    ['common', 'single'].flatMap((k) => CAP_GRID.map((n) => [`${k}:${n}`, dist(ba.filter((x) => x.b.kind === k && x.b.days === n).map((x) => x.b.versusOff!.deltaNet))]))
  ),
  // C vs A where the cap loses money vs no cap: does a cooldown recover the cap's loss?
  whereCapLoses: (() => {
    const lose = new Set(ba.filter((x) => x.b.versusOff!.deltaNet < -0.005).map((x) => `${x.r.row}|${x.b.arm}`));
    const xs = valid.filter((p) => lose.has(`${p.row}|${p.base}`));

    return { bArms: lose.size, cArms: xs.length, cVsB: dist(xs.map((p) => p.deltaNet!)), cVsA: dist(xs.map((p) => p.netC! - (armOf(rows.find((r) => r.row === p.row)!, 'OFF')!.figures.centre.net))) };
  })()
};

json('cap-context.json', capContext);

// ----- 4. cooldown firing, windows, redeployment, idle capital -----
const cArms = rows.flatMap((r) => r.arms.filter((a) => a.cls === 'C' && ok(a)).map((c) => ({ r, c })));
const windows = cArms.flatMap(({ r, c }) => (c.figures.cooldown?.windows ?? []).map((w) => ({ row: r.row, arm: c.arm, cooldown: c.cooldown!, kind: c.kind, ...w })));
const bucket = (g: Num) => (g === null ? 'none' : g === 0 ? 'same session' : g <= 1 ? '≤ 1' : g <= 5 ? '≤ 5' : g <= 10 ? '≤ 10' : '> 10');
const windowStats = (ws: typeof windows) => {
  const by: Record<string, { same: number; other: number; none: number }> = {};

  for (const w of ws) {
    const k = bucket(w.gap);
    const v = (by[k] ??= { same: 0, other: 0, none: 0 });

    if (w.same === true) v.same++;
    else if (w.same === false) v.other++;
    else v.none++;
  }
  return {
    windows: ws.length,
    capExitLotNet: dist(ws.map((w) => w.lotNet)),
    nextFundedWithin: {
      '1': ws.filter((w) => w.gap !== null && w.gap <= 1).length,
      '5': ws.filter((w) => w.gap !== null && w.gap <= 5).length,
      '10': ws.filter((w) => w.gap !== null && w.gap <= 10).length
    },
    nextFundedSameBook: ws.filter((w) => w.same === true).length,
    nextFundedOtherBook: ws.filter((w) => w.same === false).length,
    noNextLot: ws.filter((w) => w.gap === null).length,
    idleSessions: dist(ws.filter((w) => w.gap !== null).map((w) => w.gap!)),
    nextLotNet: dist(ws.filter((w) => w.nextNet !== null).map((w) => w.nextNet!)),
    nextSameBookGap: dist(ws.filter((w) => w.nextSameGap !== null).map((w) => w.nextSameGap!)),
    nextSameBookNet: dist(ws.filter((w) => w.nextSameNet !== null).map((w) => w.nextSameNet!)),
    byGap: by,
    ruleViolations: ws.filter((w) => w.nextSameGap !== null && w.nextSameGap < w.n).length
  };
};
const cooldown = {
  note: 'windows = funded cap exits of cooled books in C arms (one per arm and exit; the same market episode recurs across arms and pools: these are repeated observations, not independent episodes)',
  cArms: cArms.length,
  cArmsWithRefusals: cArms.filter(({ c }) => (c.figures.cooldown?.refusedTotal ?? 0) > 0).length,
  refusals: cArms.reduce((u, { c }) => u + (c.figures.cooldown?.refusedTotal ?? 0), 0),
  refusalsByCooldown: Object.fromEntries(CD_GRID.map((m) => [m, cArms.filter(({ c }) => c.cooldown === m).reduce((u, { c }) => u + (c.figures.cooldown?.refusedTotal ?? 0), 0)])),
  distinctEpisodes: new Set(windows.map((w) => `${w.book}|${w.exit}`)).size,
  all: windowStats(windows),
  byCooldown: Object.fromEntries(CD_GRID.map((m) => [m, windowStats(windows.filter((w) => w.cooldown === m))])),
  byKind: { common: windowStats(windows.filter((w) => w.kind === 'common')), single: windowStats(windows.filter((w) => w.kind === 'single')) },
  // the same windows in the matched B arm (the cap only): what happened without the cooldown
  bArmsSameEpisodes: (() => {
    const bs = rows.flatMap((r) =>
      r.arms
        .filter((a) => a.cls === 'B' && ok(a))
        .flatMap((b) => {
          const rowsLots = b.figures.capExits.redeployment;

          return [{ r, b, rowsLots }];
        })
    );
    const redeploy: Record<string, { same: number; other: number }> = {};

    for (const x of bs)
      for (const [k, v] of Object.entries(x.b.figures.capExits.redeployment)) {
        const t = (redeploy[k] ??= { same: 0, other: 0 });

        t.same += v.same;
        t.other += v.other;
      }
    return {
      bArms: bs.length,
      capExits: bs.reduce((u, x) => u + x.b.figures.capExits.n, 0),
      repeatedCapEpisodes: bs.reduce((u, x) => u + x.b.figures.capExits.repeated, 0),
      redeployment: redeploy
    };
  })(),
  repeatedCapEpisodesC: cArms.reduce((u, { c }) => u + c.figures.capExits.repeated, 0)
};

json('cooldown.json', cooldown);

// ----- 5. the instrumented subset (§6.2) and the selection-only extension (§6.3, apart) -----
const instRows = rows.flatMap((r) =>
  r.arms
    .filter((a) => a.instrumented)
    .map((a) => {
      const b = a.base ? armOf(r, a.base) : null;
      const A = armOf(r, 'OFF')!;

      return {
        source: 'S1 §6.2 subset',
        row: r.row,
        pool: r.pool,
        role: r.role,
        size: r.size,
        category: r.category,
        arm: a.arm,
        cls: a.cls,
        kind: a.kind,
        capDays: a.days,
        cooldown: a.cooldown,
        net: ok(a) ? a.figures.centre.net : null,
        selectRobust: a.evidence!.select.robust,
        selectMedian: a.evidence!.select.median,
        selectP10: a.evidence!.select.p10,
        selectP90Dd: a.evidence!.select.p90Dd,
        confirmMedian: a.evidence!.confirm.median,
        confirmP10: r2(a.evidence!.confirmP10Unrounded),
        confirmP90Dd: a.evidence!.confirm.p90Dd,
        s10Net: a.evidence!.s10.net,
        qualified: a.evidence!.qualified,
        failed: a.evidence!.failed.join(' '),
        qualified35: a.evidence!.secondary35.qualified,
        deltaSelectRobustVsB: b?.evidence ? r2(a.evidence!.select.robust - b.evidence.select.robust) : null,
        deltaSelectRobustVsA: A.evidence ? r2(a.evidence!.select.robust - A.evidence.select.robust) : null,
        qualifiedB: b?.evidence ? b.evidence.qualified : null
      };
    })
);
const selRows = sel.flatMap((s) =>
  s.rows.flatMap((r) =>
    r.arms
      .filter((a) => a.instrumented)
      .map((a) => ({
        source: 'S1-SEL (selected by a nominal outcome: a selection effect)',
        row: r.row,
        arm: a.arm,
        cls: a.cls,
        selectRobust: a.evidence!.select.robust,
        confirmP10: r2(a.evidence!.confirmP10Unrounded),
        qualified: a.evidence!.qualified,
        failed: a.evidence!.failed.join(' ')
      }))
  )
);

csv('instrument.csv', instRows);

const instC = instRows.filter((x) => x.cls === 'C' && x.deltaSelectRobustVsB !== null);

json('instrument.json', {
  note: 'robust = ½ P50 + ½ P10 of the pooled selection draws (A03 evidence.ts); confirmation reported apart, never ranked; uninstrumented arms are never called robust',
  instrumented: instRows.length,
  byClass: { A: instRows.filter((x) => x.cls === 'A').length, B: instRows.filter((x) => x.cls === 'B').length, C: instRows.filter((x) => x.cls === 'C').length },
  qualified: { A: instRows.filter((x) => x.cls === 'A' && x.qualified).length, B: instRows.filter((x) => x.cls === 'B' && x.qualified).length, C: instRows.filter((x) => x.cls === 'C' && x.qualified).length },
  cVsB: {
    deltaSelectRobust: dist(instC.map((x) => x.deltaSelectRobustVsB!)),
    byCooldown: Object.fromEntries(CD_GRID.map((m) => [m, dist(instC.filter((x) => x.cooldown === m).map((x) => x.deltaSelectRobustVsB!))])),
    byKind: { common: dist(instC.filter((x) => x.kind === 'common').map((x) => x.deltaSelectRobustVsB!)), single: dist(instC.filter((x) => x.kind === 'single').map((x) => x.deltaSelectRobustVsB!)) },
    qualification: {
      gained: instC.filter((x) => !x.qualifiedB && x.qualified).length,
      lost: instC.filter((x) => x.qualifiedB && !x.qualified).length,
      both: instC.filter((x) => x.qualifiedB && x.qualified).length,
      neither: instC.filter((x) => !x.qualifiedB && !x.qualified).length
    }
  },
  selectionExtension: { rule: selPicks?.rule ?? null, picks: selPicks?.picks ?? [], evidence: selRows }
});

// ----- 6. chronology -----
interface ChainEntry {
  arm: string;
  supported: boolean;
  net: number;
  drawdown: number;
  within35: boolean;
  trainingGates: ({ pass: boolean; reasons: string[] } | null)[];
  stronger: string;
  parts: { fold: string; sliceNet: number; sliceDd: number; charge: number }[];
}
const chronoFile = path.join(a04dResults, 'chronology', 'chronology.json');
const chrono = fs.existsSync(chronoFile)
  ? readSealedA04D<{ pools: { pool: string; size: number; category: string; foldPrimaries: { legacy: ChainEntry[]; flat: ChainEntry[] }; plainD1: { legacy: ChainEntry[] } }[] }>(chronoFile)
  : null;
const diagChainsFile = path.join(a04dDir, 'diagnostics', 'chains', 'chains.json');
const diagChains = fs.existsSync(diagChainsFile)
  ? readSealedA04D<{ chains: { pool: string; bank: string; convention: string; arm: string; stronger: string; continuousBankedDdLiq: number; slices: { cut: string; principalLossLiq: number; bankedDdLiqReset: number }[] }[]; notEstablishedByBudget: unknown[] }>(diagChainsFile)
  : null;
const strongerOf = (pool: string, bank: string, conv: string, c: ChainEntry) => {
  const d = diagChains?.chains.find((x) => x.pool === pool && x.bank === bank && x.convention === conv && x.arm === c.arm);

  return d ? d.stronger : c.stronger;
};
const chainRows = chrono
  ? chrono.pools.flatMap((p) =>
      (
        [
          ['fold primaries', 'legacy', p.foldPrimaries.legacy],
          ['fold primaries', 'flat', p.foldPrimaries.flat],
          ['plain-D1', 'legacy', p.plainD1.legacy]
        ] as const
      ).flatMap(([bank, conv, xs]) =>
        xs.map((c) => ({
          pool: p.pool,
          size: p.size,
          category: p.category,
          bank,
          convention: conv,
          arm: c.arm,
          armClass: c.arm === 'OFF' ? 'A' : c.arm.includes('+cd:') ? 'C' : 'B',
          supported: c.supported,
          net: r2(c.net),
          drawdown: r2(c.drawdown),
          within35: c.within35,
          slice2020: c.parts[0] ? r2(c.parts[0].sliceNet) : null,
          slice2022: c.parts[1] ? r2(c.parts[1].sliceNet) : null,
          slice2024: c.parts[2] ? r2(c.parts[2].sliceNet) : null,
          sliceDd2020: c.parts[0] ? r2(c.parts[0].sliceDd) : null,
          sliceDd2022: c.parts[1] ? r2(c.parts[1].sliceDd) : null,
          trainingGatesPassed: c.trainingGates.filter((g) => g?.pass).length,
          stronger: strongerOf(p.pool, bank, conv, c)
        }))
      )
    )
  : [];

csv('chains.csv', chainRows);

const generic = (arm: string) => arm.replace(/single:D1:[A-Z]+:/, 'single:<book>:');
const chronoSummary = chrono
  ? (() => {
      const keyOf = (x: (typeof chainRows)[number]) => `${x.bank}|${x.convention}`;
      const banks = [...new Set(chainRows.map(keyOf))];
      const perPolicy = Object.fromEntries(
        banks.map((k) => {
          const xs = chainRows.filter((x) => keyOf(x) === k);
          const labels = [...new Set(xs.map((x) => generic(x.arm)))];

          return [
            k,
            Object.fromEntries(
              labels.map((l) => {
                const ys = xs.filter((x) => generic(x.arm) === l);

                return [
                  l,
                  {
                    chains: ys.length,
                    supported: ys.filter((y) => y.supported).length,
                    strongerPasses: ys.filter((y) => y.stronger.startsWith('passes')).length,
                    strongerNotEstablished: ys.filter((y) => y.stronger.startsWith('not established')).length,
                    medianNet: q(ys.map((y) => y.net), 0.5),
                    medianDd: q(ys.map((y) => y.drawdown), 0.5),
                    median2020: q(ys.filter((y) => y.slice2020 !== null).map((y) => y.slice2020!), 0.5),
                    median2022: q(ys.filter((y) => y.slice2022 !== null).map((y) => y.slice2022!), 0.5)
                  }
                ];
              })
            )
          ];
        })
      );
      // C vs its B per pool and slice (fold primaries, legacy): the 2020–21 crash and the 2022–23 long-hold regime
      const leg = chainRows.filter((x) => x.bank === 'fold primaries' && x.convention === 'legacy');
      const cvb = leg
        .filter((x) => x.armClass === 'C')
        .map((x) => {
          const b = leg.find((y) => y.pool === x.pool && y.arm === x.arm.replace(/\+cd:\d+$/, ''))!;

          return { x, b, cd: Number(x.arm.split('+cd:')[1]) };
        });
      const cvbStats = (ys: typeof cvb) => ({
        n: ys.length,
        net: dist(ys.map((y) => y.x.net - y.b.net)),
        drawdown: distRisk(ys.map((y) => y.x.drawdown - y.b.drawdown)),
        slice2020: dist(ys.filter((y) => y.x.slice2020 !== null && y.b.slice2020 !== null).map((y) => y.x.slice2020! - y.b.slice2020!)),
        slice2022: dist(ys.filter((y) => y.x.slice2022 !== null && y.b.slice2022 !== null).map((y) => y.x.slice2022! - y.b.slice2022!)),
        slice2024: dist(ys.filter((y) => y.x.slice2024 !== null && y.b.slice2024 !== null).map((y) => y.x.slice2024! - y.b.slice2024!)),
        supportGained: ys.filter((y) => y.x.supported && !y.b.supported).length,
        supportLost: ys.filter((y) => !y.x.supported && y.b.supported).length
      });

      return {
        note: 'fixed-policy chains (governance labels, never fitness, rank, qualification or validation); the same policy at every cutoff; pools share books, lots and one market path; counts are of chains, not independent trials',
        perPolicy,
        cVsB: { all: cvbStats(cvb), byCooldown: Object.fromEntries(CD_GRID.map((m) => [m, cvbStats(cvb.filter((y) => y.cd === m))])) },
        supportedChains: chainRows.filter((x) => x.supported).map((x) => ({ pool: x.pool, bank: x.bank, convention: x.convention, arm: x.arm, net: x.net, drawdown: x.drawdown, stronger: x.stronger })),
        diagnostic: diagChains ? { replayedChains: diagChains.chains.length, notEstablishedByBudget: diagChains.notEstablishedByBudget.length } : null
      };
    })()
  : null;

json('chronology.json', chronoSummary);

// ----- 7. the 2020 and 2022 episodes (C vs B lot lists; S1, D24 whole run) -----
const inYear = (l: LotLite, y: string) => l.entry.startsWith(y) || (l.exit ?? '').startsWith(y);
const episodes = Object.fromEntries(
  ['2020', '2022'].map((y) => {
    const per = pairs
      .filter((p) => p.v)
      .map((p) => {
        const bo = p.v!.bOnlyLots.filter((l) => inYear(l, y));
        const co = p.v!.cOnlyLots.filter((l) => inYear(l, y));
        const cooled = p.c.kind === 'common' ? null : p.c.book;
        const isCooled = (l: LotLite) => cooled === null || l.book === cooled;

        return {
          cooldown: p.c.cooldown!,
          kind: p.c.kind,
          bOnlyCooledLosing: sum(bo.filter((l) => isCooled(l) && l.net < 0).map((l) => l.net)),
          bOnlyCooledWinning: sum(bo.filter((l) => isCooled(l) && l.net > 0).map((l) => l.net)),
          cOnlyOther: sum(co.filter((l) => !isCooled(l)).map((l) => l.net)),
          cOnlyOtherLosing: sum(co.filter((l) => !isCooled(l) && l.net < 0).map((l) => l.net)),
          bOnlyOther: sum(bo.filter((l) => !isCooled(l)).map((l) => l.net)),
          annualDelta: ok(p.c) && ok(p.b) ? r2((p.c.figures.centre.years[y] ?? 0) - (p.b.figures.centre.years[y] ?? 0)) : null
        };
      });
    const stat = (xs: typeof per) => ({
      pairs: xs.length,
      annualMarkedDelta: dist(xs.filter((x) => x.annualDelta !== null).map((x) => x.annualDelta!)),
      avoidedLosingCooled: sum(xs.map((x) => x.bOnlyCooledLosing)),
      forgoneWinningCooled: sum(xs.map((x) => x.bOnlyCooledWinning)),
      shiftedToOtherBooks: sum(xs.map((x) => x.cOnlyOther)),
      shiftedLossesToOtherBooks: sum(xs.map((x) => x.cOnlyOtherLosing)),
      displacedOtherBooks: sum(xs.map((x) => x.bOnlyOther))
    });

    return [y, { all: stat(per), byCooldown: Object.fromEntries(CD_GRID.map((m) => [m, stat(per.filter((x) => x.cooldown === m))])) }];
  })
);

json('episodes.json', { note: 'lots entered or exited in the calendar year; matched-lot sums over pairs (repeated observations; not causal profit)', ...episodes });

// ----- 8. the CPU traces (non-official) -----
const traceDir = path.join(a04dDir, 'diagnostics', 'traces');
const traces = fs.existsSync(traceDir)
  ? fs.readdirSync(traceDir).filter((f) => f.endsWith('.json')).map((f) => readSealedA04D<{ rows: { row: string; arms: { arm: string; reconciled?: boolean; cooldownRefusals?: { slot: string; refusedTrade: { vNet: number } | null }[]; cooldownRefusalsBinding?: number }[] }[] }>(path.join(traceDir, f)))
  : [];
const tArms = traces.flatMap((t) => t.rows.flatMap((r) => r.arms.map((a) => ({ row: r.row, ...a }))));
const refusalsT = tArms.flatMap((a) => (a.cooldownRefusals ?? []).map((x) => ({ arm: a.arm, ...x })));

json('traces.json', {
  note: 'non-official CPU replays reconciled to the official detail hash; refused trades’ own virtual outcomes are descriptive (never summed as an opportunity cost: a refused trade’s capital would have displaced other trades)',
  replays: tArms.length,
  reconciled: tArms.filter((a) => a.reconciled).length,
  refusals: refusalsT.length,
  binding: refusalsT.filter((x) => x.slot.startsWith('free')).length,
  occupied: refusalsT.filter((x) => x.slot.startsWith('occupied')).length,
  refusedTradeOutcome: {
    winners: refusalsT.filter((x) => (x.refusedTrade?.vNet ?? 0) > 0).length,
    losers: refusalsT.filter((x) => (x.refusedTrade?.vNet ?? 0) < 0).length,
    vNet: dist(refusalsT.filter((x) => x.refusedTrade).map((x) => x.refusedTrade!.vNet))
  },
  byArm: Object.fromEntries(
    [...new Set(tArms.map((a) => a.arm))].map((l) => {
      const xs = refusalsT.filter((x) => x.arm === l);

      return [l, { refusals: xs.length, binding: xs.filter((x) => x.slot.startsWith('free')).length, refusedWinners: xs.filter((x) => (x.refusedTrade?.vNet ?? 0) > 0).length, refusedLosers: xs.filter((x) => (x.refusedTrade?.vNet ?? 0) < 0).length }];
    })
  )
});

// ----- 9. Markdown tables -----
const md: string[] = ['# MSD1-A04D analysis tables (generated from sealed records; tools/multi-security-d1-pool/a04d/analyze.ts)', ''];
const f0 = (x: Num) => (x === null ? '—' : x.toLocaleString('en-US', { maximumFractionDigits: 0 }));
const t = (head: string[], body: (string | number | null)[][]) => {
  md.push(`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`);
  for (const r of body) md.push(`| ${r.map((x) => (x === null ? '—' : String(x))).join(' | ')} |`);
  md.push('');
};

md.push('## C vs B by cooldown (all 9,440 pairs; Δnet in $)', '');
t(
  ['cooldown', 'pairs', 'firing', 'improved', 'degraded', 'unchanged', 'median Δnet', 'mean Δnet', 'worst', 'best', 'Δ marked DD higher/lower', 'qualified gained/lost'],
  CD_GRID.map((m) => {
    const g = distributions.byCooldown[m]!;

    return [m, g.pairs, g.pairsWithRefusals, g.deltaNet.improved, g.deltaNet.degraded, g.deltaNet.unchanged, f0(g.deltaNet.median), f0(g.deltaNet.mean), f0(g.deltaNet.worst), f0(g.deltaNet.best), `${g.markedDd.higher}/${g.markedDd.lower}`, `${g.qualification.gained}/${g.qualification.lost}`];
  })
);
md.push('## C vs B by cap kind, cap and cooldown (median Δnet; improved/degraded)', '');
t(
  ['policy', ...CD_GRID.map((m) => `cd ${m}`)],
  ['common', 'single'].flatMap((k) =>
    CAP_GRID.map((n) => [
      `${k}:${n}`,
      ...CD_GRID.map((m) => {
        const g = distributions.byKindCapCooldown[`${k}:${n}+cd:${m}`]!;

        return `${f0(g.deltaNet.median)} (${g.deltaNet.improved}/${g.deltaNet.degraded})`;
      })
    ])
  )
);
md.push('## Attribution (sums over pairs; matched-lot accounting, not causal profit)', '');
t(
  ['cooldown', 'avoided losing lots', 'avoided losing $', 'forgone winning lots', 'forgone winning $', 'redeployed to other books lots', 'redeployed $', 'displaced other $'],
  CD_GRID.map((m) => {
    const a = distributions.byCooldown[m]!.attribution;

    return [m, a.avoidedLosingLots, f0(a.avoidedLosingNet), a.forgoneWinningLots, f0(a.forgoneWinningNet), a.redeployOtherLots, f0(a.redeployOtherNet), f0(a.displacedOtherNet)];
  })
);
md.push('## Windows after funded cap exits of cooled books', '');
t(
  ['cooldown', 'windows', 'next funded ≤ 1', '≤ 5', '≤ 10', 'same book next', 'other book next', 'no next lot', 'median idle sessions', 'rule violations'],
  CD_GRID.map((m) => {
    const w = cooldown.byCooldown[m]!;

    return [m, w.windows, w.nextFundedWithin['1'], w.nextFundedWithin['5'], w.nextFundedWithin['10'], w.nextFundedSameBook, w.nextFundedOtherBook, w.noNextLot, w.idleSessions.median, w.ruleViolations];
  })
);
md.push('## By pool size and row type (all cooldowns)', '');
t(
  ['group', 'pairs', 'improved', 'degraded', 'median Δnet', 'mean Δnet'],
  [
    ...[2, 3, 4, 5].map((k) => [`${k} books`, distributions.bySize[k]!.pairs, distributions.bySize[k]!.deltaNet.improved, distributions.bySize[k]!.deltaNet.degraded, f0(distributions.bySize[k]!.deltaNet.median), f0(distributions.bySize[k]!.deltaNet.mean)]),
    ...(['primary', 'selected'] as const).map((r) => [r, distributions.byRole[r].pairs, distributions.byRole[r].deltaNet.improved, distributions.byRole[r].deltaNet.degraded, f0(distributions.byRole[r].deltaNet.median), f0(distributions.byRole[r].deltaNet.mean)])
  ]
);
md.push('## Single-book cooldown by book', '');
t(
  ['book', 'pairs', 'firing', 'improved', 'degraded', 'median Δnet', 'sum Δnet'],
  Object.entries(distributions.bySingleBook).map(([b, g]) => [b, g.pairs, g.pairsWithRefusals, g.deltaNet.improved, g.deltaNet.degraded, f0(g.deltaNet.median), f0(g.deltaNet.sum)])
);
if (chronoSummary) {
  md.push('## Chronology: supported chains per policy (fold primaries, legacy / flat; plain-D1 legacy)', '');

  const leg = chronoSummary.perPolicy['fold primaries|legacy'] ?? {};
  const flat = chronoSummary.perPolicy['fold primaries|flat'] ?? {};
  const plain = chronoSummary.perPolicy['plain-D1|legacy'] ?? {};

  t(
    ['policy', 'legacy supported', 'stronger passes', 'flat supported', 'plain-D1 supported', 'median chained net (legacy)', 'median 2020–21', 'median 2022–23'],
    Object.entries(leg).map(([l, x]) => [l, `${x.supported}/${x.chains}`, x.strongerPasses, flat[l] ? `${flat[l].supported}/${flat[l].chains}` : '—', plain[l] ? `${plain[l].supported}/${plain[l].chains}` : '—', f0(x.medianNet), f0(x.median2020), f0(x.median2022)])
  );
  md.push('## Chronology: C vs B per cooldown (fold primaries, legacy; slice net deltas)', '');
  t(
    ['cooldown', 'pairs', 'chained net improved/degraded', 'median Δ chained net', 'median Δ 2020–21', 'median Δ 2022–23', 'median Δ 2024', 'support gained/lost'],
    CD_GRID.map((m) => {
      const x = chronoSummary.cVsB.byCooldown[m]!;

      return [m, x.n, `${x.net.improved}/${x.net.degraded}`, f0(x.net.median), f0(x.slice2020.median), f0(x.slice2022.median), f0(x.slice2024.median), `${x.supportGained}/${x.supportLost}`];
    })
  );
}
fs.writeFileSync(path.join(out, 'tables.md'), `${md.join('\n')}\n`);
console.log(`analysis: ${armRows.length} arms, ${pairRows.length} C/B pairs, ${instRows.length} instrumented, ${chainRows.length} chains → ${path.relative(process.cwd(), out)}`);
