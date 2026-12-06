// MSD1-A04 analysis (PROTOCOL.md §7, §11; brief §5): machine-readable and Markdown tables from the SEALED records only
// (S1, S1-REF, S2-CH, S2-RM, the chronology, the non-official diagnostic). Evaluates nothing, opens no door, reads no
// market data. Every figure is copied or reduced from a sealed record; nothing here selects, ranks for a decision or
// changes a sealed outcome (the protocol's two-stage rule was applied inside the jobs).
//   node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04/analyze.ts
// Output: research/multi-security-d1-pool/assignment04/analysis/{arms.csv, books.csv, rule.csv, distributions.json,
// duration.json, singles.json, capfiring.json, redeployment.json, attribution.json, chronology.json, references.json,
// copx.json, rowbest.json, tables.md}
import fs from 'node:fs';
import path from 'node:path';
import { quantile } from '../../../src/vg-d1-growth-joint/fitness.ts';
import { jobMap } from '../../../src/multi-security-d1-pool-a04/plan.ts';
import { recordFile } from '../../../src/multi-security-d1-pool-a04/stages.ts';
import {
  COPX_FREE_REFERENCES,
  GRID,
  NAMED_REFERENCES,
  a04Dir,
  a04Results
} from '../../../src/multi-security-d1-pool-a04/context.ts';
import { readSealedA04 } from '../../../src/multi-security-d1-pool-a04/records.ts';
import { sealedSelection } from '../../../src/multi-security-d1-pool-a04/population.ts';

const out = path.join(a04Dir, 'analysis');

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
  confirmEnvelopeP90: { markedDd: number; principalLossLiq: number; bankedDdLiq: number };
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
    interest: number;
    costs: number;
    occupancy: Num;
    topEpisodeShare: number;
    signature: string;
    years: Record<string, number>;
  };
  risk: { markedDd: number; principalLossLiquidation: Num; bankedDdLiquidation: Num; qualified: boolean };
  realizedEquityDd: number;
  annualRealized: Record<string, number>;
  books: Record<
    string,
    {
      capDays: Num;
      funded: number;
      booked: number;
      principalDays: number;
      granted: number;
      refused: number;
      virtualTrades: Num;
      capFunded: number;
    }
  >;
  hold: {
    closed: { n: number; mean: Num; median: Num; p90: Num; max: Num; over30: number; over60: number; over90: number };
    open: { n: number; days: number[]; net: number };
  };
  reasons: Record<string, number>;
  capExits: {
    n: number;
    byBook: Record<string, number>;
    age: { mean: Num; max: Num };
    ageMinusCap: { mean: Num; max: Num };
    net: number;
    wins: number;
    losses: number;
    repeated: number;
    redeployment: Record<string, { same: number; other: number }>;
  };
}
interface VsOff {
  deltaNet: number;
  matched: { identical: number; changed: number; delta: number };
  cappedMatched: { truncated: number; foregone: number; improved: number; gain: number };
  offOnly: { lots: number; net: number };
  armOnly: { lots: number; net: number; capExits: number };
  residual: number;
  interestDelta: number;
  costsDelta: number;
  lotsDelta: number;
  occupancyDelta: Num;
  principalDaysDelta: Record<string, number>;
  refusedDelta: Record<string, number>;
  grantedDelta?: Record<string, number>;
}
interface ArmRec {
  arm: string;
  kind: 'off' | 'common' | 'single';
  book: string | null;
  days: Num;
  cap: string;
  id: string;
  figures: Figures;
  versusOff: VsOff | null;
  participation: Record<string, { status: string; principalDaysShare: number }> | null;
  instrumented: boolean;
  evidence: Evidence | null;
}
interface RowRec {
  row: string;
  pool: string;
  role: string;
  size: number;
  category: string;
  copx: boolean;
  key: string;
  id: string;
  a03: Record<string, unknown>;
  singleRule: Record<
    string,
    { chosen: { days: number; id: string } | null; qualifiedDurations: number[]; shortfall: string | null }
  >;
  arms: ArmRec[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const q = (xs: number[], f: number) =>
  xs.length
    ? r2(
        quantile(
          [...xs].sort((a, b) => a - b),
          f
        )
      )
    : null;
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
  mean: xs.length ? r2(xs.reduce((a, x) => a + x, 0) / xs.length) : null
});
// a risk delta (arm − OFF; positive = MORE risk): counted as lower / higher, never as improved / degraded
const distRisk = (xs: number[]) => {
  const d = dist(xs);

  return {
    n: d.n,
    lower: d.degraded,
    higher: d.improved,
    unchanged: d.unchanged,
    largestReduction: d.worst,
    p10: d.p10,
    median: d.median,
    p90: d.p90,
    largestIncrease: d.best,
    mean: d.mean
  };
};

// ----- load -----
const jobs = jobMap().jobs;
const sealed = <T>(stage: string) =>
  jobs
    .filter((j) => j.stage === stage)
    .map((j) => recordFile(stage, j.job))
    .filter((f) => fs.existsSync(f))
    .map((f) => readSealedA04<T>(f));
const s1 = sealed<{ key: string; rows: RowRec[] }>('S1');
const refs = sealed<{ key: string; rows: RowRec[] }>('S1-REF');
const rows = s1.flatMap((r) => r.rows);
const refRows = refs.flatMap((r) => r.rows);
const sel = sealedSelection();
const diagDirs = ['S1', 'S1-REF'].map((x) => path.join(a04Dir, 'diagnostics', x));
const diag = new Map<
  string,
  {
    arm: string;
    reconciled: boolean;
    virtual: Record<string, { capExits: number; capNet: number; trades: number; changedVsOff: number }>;
    refusedByBookAndOccupant: Record<string, Record<string, number>>;
    afterFundedCapExit: { book: string; sessions: Num; outcome: string | null; occupant: string | null }[];
  }
>();

for (const diagDir of diagDirs.filter((x) => fs.existsSync(x)))
  for (const f of fs.readdirSync(diagDir).filter((x) => x.endsWith('.json'))) {
    const d = readSealedA04<{ rows: { row: string; arms: never[] }[] }>(path.join(diagDir, f));

    for (const r of d.rows) for (const a of r.arms as { arm: string }[]) diag.set(`${r.row}|${a.arm}`, a as never);
  }

const offOf = (r: RowRec) => r.arms.find((a) => a.kind === 'off')!;

// ----- 1. every row × arm (machine-readable) -----
const armRows = [...rows, ...refRows].flatMap((r) => {
  const off = offOf(r);

  return r.arms.map((a) => {
    const f = a.figures;
    const e = a.evidence;
    const oe = off.evidence;
    const d = diag.get(`${r.row}|${a.arm}`);

    return {
      row: r.row,
      pool: r.pool,
      role: r.role,
      size: r.size,
      category: r.category,
      copx: r.copx,
      arm: a.arm,
      kind: a.kind,
      book: a.book,
      days: a.days,
      cap: a.cap,
      id: a.id,
      error: f.error ?? null,
      signature: f.error ? null : f.centre.signature,
      net: f.error ? null : f.centre.net,
      deltaNet: a.versusOff?.deltaNet ?? (a.kind === 'off' ? 0 : null),
      realized: f.error ? null : f.centre.realized,
      unrealized: f.error ? null : f.centre.unrealized,
      interest: f.error ? null : f.centre.interest,
      costs: f.error ? null : f.centre.costs,
      lots: f.error ? null : f.centre.lots,
      wins: f.error ? null : f.centre.wins,
      losses: f.error ? null : f.centre.losses,
      markedDd: f.error ? null : f.risk.markedDd,
      principalLossLiq: f.error ? null : f.risk.principalLossLiquidation,
      bankedDdLiq: f.error ? null : f.risk.bankedDdLiquidation,
      centreRiskQualified: f.error ? false : f.risk.qualified,
      realizedEquityDd: f.error ? null : f.realizedEquityDd,
      occupancy: f.error ? null : f.centre.occupancy,
      topEpisodeShare: f.error ? null : f.centre.topEpisodeShare,
      capExitsFunded: f.error ? null : f.capExits.n,
      capExitNet: f.error ? null : f.capExits.net,
      capExitAgeMean: f.error ? null : f.capExits.age.mean,
      capExitAgeMinusCapMax: f.error ? null : f.capExits.ageMinusCap.max,
      capExitWins: f.error ? null : f.capExits.wins,
      capExitLosses: f.error ? null : f.capExits.losses,
      capExitRepeated: f.error ? null : f.capExits.repeated,
      capExitsVirtual: d ? Object.values(d.virtual).reduce((s, v) => s + v.capExits, 0) : null,
      granted: f.error ? null : Object.values(f.books).reduce((s, b) => s + b.granted, 0),
      refused: f.error ? null : Object.values(f.books).reduce((s, b) => s + b.refused, 0),
      principalDays: f.error ? null : Object.values(f.books).reduce((s, b) => s + b.principalDays, 0),
      occupancyDelta: a.versusOff?.occupancyDelta ?? (a.kind === 'off' ? 0 : null),
      grantedDelta: a.versusOff ? Object.values(a.versusOff.grantedDelta ?? {}).reduce((s, v) => s + v, 0) : null,
      refusedDelta: a.versusOff ? Object.values(a.versusOff.refusedDelta).reduce((s, v) => s + v, 0) : null,
      interestDelta: a.versusOff?.interestDelta ?? null,
      costsDelta: a.versusOff?.costsDelta ?? null,
      lotsDelta: a.versusOff?.lotsDelta ?? null,
      tokenBooks: a.participation ? Object.values(a.participation).filter((p) => p.status === 'token').length : null,
      unfundedBooks: a.participation
        ? Object.values(a.participation).filter((p) => p.status === 'unfunded').length
        : null,
      holdMean: f.error ? null : f.hold.closed.mean,
      holdMedian: f.error ? null : f.hold.closed.median,
      holdP90: f.error ? null : f.hold.closed.p90,
      holdMax: f.error ? null : f.hold.closed.max,
      over30: f.error ? null : f.hold.closed.over30,
      over60: f.error ? null : f.hold.closed.over60,
      over90: f.error ? null : f.hold.closed.over90,
      openLots: f.error ? null : f.hold.open.n,
      openNet: f.error ? null : f.hold.open.net,
      instrumented: a.instrumented,
      selectRobust: e?.select.robust ?? null,
      deltaSelectRobust: e && oe ? r2(e.select.robust - oe.select.robust) : null,
      selectMedian: e?.select.median ?? null,
      selectP10: e?.select.p10 ?? null,
      selectP90Dd: e?.select.p90Dd ?? null,
      confirmRobust: e?.confirm.robust ?? null,
      confirmMedian: e?.confirm.median ?? null,
      confirmP10: e ? r2(e.confirmP10Unrounded) : null,
      confirmP90Dd: e?.confirm.p90Dd ?? null,
      confirmEnvP90MarkedDd: e?.confirmEnvelopeP90.markedDd ?? null,
      confirmEnvP90PrincipalLossLiq: e?.confirmEnvelopeP90.principalLossLiq ?? null,
      confirmEnvP90BankedDdLiq: e?.confirmEnvelopeP90.bankedDdLiq ?? null,
      s10Net: e?.s10.net ?? null,
      s10Dd: e?.s10.dd ?? null,
      qualified: e ? e.qualified : null,
      gates: e
        ? Object.entries(e.gates)
            .map(([k, v]) => `${k}=${v ? 1 : 0}`)
            .join(' ')
        : null,
      failed: e ? e.failed.join(' ') : null,
      secondary35: e ? e.secondary35.qualified : null,
      offQualified: oe ? oe.qualified : null,
      reconciled: d ? d.reconciled : null,
      annualMarked: f.error ? null : JSON.stringify(f.centre.years),
      annualRealized: f.error ? null : JSON.stringify(f.annualRealized)
    };
  });
});

// per row × arm × book (per-book funded / virtual counts, grants, refusals, principal-days, cap exits)
const bookRows = [...rows, ...refRows].flatMap((r) =>
  r.arms.flatMap((a) =>
    a.figures.error
      ? []
      : Object.entries(a.figures.books).map(([book, b]) => {
          const d = diag.get(`${r.row}|${a.arm}`);

          return {
            row: r.row,
            arm: a.arm,
            book,
            capDays: b.capDays,
            virtualTrades: b.virtualTrades,
            funded: b.funded,
            booked: b.booked,
            principalDays: b.principalDays,
            granted: b.granted,
            refused: b.refused,
            capExitsFunded: b.capFunded,
            capExitsVirtual: d?.virtual[book]?.capExits ?? null,
            participation: a.participation?.[book]?.status ?? null,
            principalDaysShare: a.participation?.[book]?.principalDaysShare ?? null,
            refusedByOccupant: d ? JSON.stringify(d.refusedByBookAndOccupant[book] ?? {}) : null
          };
        })
  )
);
{
  const cols = Object.keys(bookRows[0] ?? {});
  const esc = (v: unknown) =>
    v === null || v === undefined
      ? ''
      : typeof v === 'string' && /[",\n]/.test(v)
        ? `"${v.replace(/"/g, '""')}"`
        : String(v);

  fs.writeFileSync(
    path.join(out, 'books.csv'),
    `${[cols.join(','), ...bookRows.map((r) => cols.map((c) => esc((r as Record<string, unknown>)[c])).join(','))].join('\n')}\n`
  );
}

{
  const cols = Object.keys(armRows[0] ?? {});
  const esc = (v: unknown) =>
    v === null || v === undefined
      ? ''
      : typeof v === 'string' && /[",\n]/.test(v)
        ? `"${v.replace(/"/g, '""')}"`
        : String(v);

  fs.writeFileSync(
    path.join(out, 'arms.csv'),
    `${[cols.join(','), ...armRows.map((r) => cols.map((c) => esc((r as Record<string, unknown>)[c])).join(','))].join('\n')}\n`
  );
}

// ----- 2. the two-stage rule -----
const rule = rows.flatMap((r) =>
  Object.entries(r.singleRule).map(([book, v]) => ({
    row: r.row,
    book,
    chosen: v.chosen?.days ?? null,
    qualifiedDurations: v.qualifiedDurations.join(' '),
    shortfall: v.shortfall !== null
  }))
);

fs.writeFileSync(
  path.join(out, 'rule.csv'),
  `${['row,book,chosen,qualifiedDurations,shortfall', ...rule.map((x) => `${x.row},${x.book},${x.chosen ?? ''},${x.qualifiedDurations},${x.shortfall}`)].join('\n')}\n`
);

// ----- 3. distributions (Δ vs the row's OFF) by arm kind and group -----
type AR = (typeof armRows)[number];
const groups = {
  all: () => true,
  primary: (x) => x.role === 'primary',
  selected: (x) => x.role === 'selected',
  copx: (x) => x.copx,
  copxFree: (x) => !x.copx,
  size2: (x) => x.size === 2,
  size3: (x) => x.size === 3,
  size4: (x) => x.size === 4,
  size5: (x) => x.size === 5,
  neither: (x) => x.category === 'neither',
  vgtOnly: (x) => x.category === 'VGT only',
  gdxOnly: (x) => x.category === 'GDX only',
  both: (x) => x.category === 'both'
} satisfies Record<string, (x: AR) => boolean>;
const poolArms = armRows.filter((x) => x.role !== 'reference');
const qualChange = (xs: AR[]) => ({
  instrumented: xs.length,
  qualified: xs.filter((x) => x.qualified).length,
  gained: xs.filter((x) => x.qualified && x.offQualified === false).length,
  lost: xs.filter((x) => !x.qualified && x.offQualified === true).length,
  secondary35: xs.filter((x) => x.secondary35).length
});
// resource changes vs OFF (sums over the arms; occupancy and hold as medians of the per-arm values)
const resourcesOf = (xs: AR[]) => {
  const ok = xs.filter((x) => x.error === null);
  const sum = (f: (x: AR) => number | null) => r2(ok.reduce((a, x) => a + (f(x) ?? 0), 0));
  const med = (f: (x: AR) => number | null) => q(ok.flatMap((x) => (f(x) === null ? [] : [f(x)!])), 0.5);

  return {
    arms: ok.length,
    lotsDelta: sum((x) => x.lotsDelta),
    grantedDelta: sum((x) => x.grantedDelta),
    refusedDelta: sum((x) => x.refusedDelta),
    interestDelta: sum((x) => x.interestDelta),
    costsDelta: sum((x) => x.costsDelta),
    medianOccupancyDelta: med((x) => x.occupancyDelta),
    medianHoldP90: med((x) => x.holdP90),
    medianHoldMax: med((x) => x.holdMax),
    over90: sum((x) => x.over90),
    over60: sum((x) => x.over60),
    over30: sum((x) => x.over30)
  };
};

const offByRow = new Map(armRows.filter((x) => x.kind === 'off').map((x) => [x.row, x]));
const riskDelta = (xs: AR[], k: 'markedDd' | 'principalLossLiq' | 'bankedDdLiq') =>
  xs.flatMap((x) => {
    const o = offByRow.get(x.row)?.[k];

    return x[k] === null || o === null || o === undefined ? [] : [x[k]! - o];
  });
const distributions = Object.fromEntries(
  Object.entries(groups).map(([g, pred]) => {
    const xs = poolArms.filter(pred);
    const kind = (k: string) => xs.filter((x) => x.kind === k && x.deltaNet !== null);
    const instr = (k: string) => xs.filter((x) => x.kind === k && x.instrumented && x.deltaSelectRobust !== null);

    return [
      g,
      {
        rows: new Set(xs.map((x) => x.row)).size,
        offQualified: xs.filter((x) => x.kind === 'off' && x.qualified).length,
        offCentreRiskQualified: xs.filter((x) => x.kind === 'off' && x.centreRiskQualified).length,
        off: resourcesOf(xs.filter((x) => x.kind === 'off')),
        common: {
          deltaNet: dist(kind('common').map((x) => x.deltaNet!)),
          deltaSelectRobust: dist(instr('common').map((x) => x.deltaSelectRobust!)),
          deltaMarkedDd: distRisk(riskDelta(kind('common'), 'markedDd')),
          deltaPrincipalLossLiq: distRisk(riskDelta(kind('common'), 'principalLossLiq')),
          deltaBankedDdLiq: distRisk(riskDelta(kind('common'), 'bankedDdLiq')),
          centreRiskQualified: kind('common').filter((x) => x.centreRiskQualified).length,
          qualification: qualChange(instr('common'))
        },
        single: {
          deltaNet: dist(kind('single').map((x) => x.deltaNet!)),
          deltaMarkedDd: distRisk(riskDelta(kind('single'), 'markedDd')),
          deltaPrincipalLossLiq: distRisk(riskDelta(kind('single'), 'principalLossLiq')),
          deltaBankedDdLiq: distRisk(riskDelta(kind('single'), 'bankedDdLiq')),
          centreRiskQualified: kind('single').filter((x) => x.centreRiskQualified).length,
          instrumentedDeltaSelectRobust: dist(instr('single').map((x) => x.deltaSelectRobust!)),
          qualification: qualChange(instr('single'))
        }
      }
    ];
  })
);

fs.writeFileSync(path.join(out, 'distributions.json'), `${JSON.stringify(distributions, null, 1)}\n`);

// ----- 4. duration response (common arms per N; single arms per N) -----
const duration = Object.fromEntries(
  Object.entries({
    all: groups.all,
    primary: groups.primary,
    selected: groups.selected,
    copx: groups.copx,
    copxFree: groups.copxFree
  }).map(([g, pred]) => [
    g,
    GRID.map((n) => {
      const c = poolArms.filter((x) => pred(x) && x.kind === 'common' && x.days === n);
      const s = poolArms.filter((x) => pred(x) && x.kind === 'single' && x.days === n);

      return {
        days: n,
        common: {
          deltaNet: dist(c.filter((x) => x.deltaNet !== null).map((x) => x.deltaNet!)),
          deltaSelectRobust: dist(c.filter((x) => x.deltaSelectRobust !== null).map((x) => x.deltaSelectRobust!)),
          qualified: c.filter((x) => x.qualified).length,
          centreRiskQualified: c.filter((x) => x.centreRiskQualified).length,
          capExitsFunded: c.reduce((a, x) => a + (x.capExitsFunded ?? 0), 0),
          capExitNet: r2(c.reduce((a, x) => a + (x.capExitNet ?? 0), 0)),
          capExitWins: c.reduce((a, x) => a + (x.capExitWins ?? 0), 0),
          capExitLosses: c.reduce((a, x) => a + (x.capExitLosses ?? 0), 0),
          deltaMarkedDd: distRisk(riskDelta(c, 'markedDd')),
          resources: resourcesOf(c)
        },
        single: {
          deltaNet: dist(s.filter((x) => x.deltaNet !== null).map((x) => x.deltaNet!)),
          centreRiskQualified: s.filter((x) => x.centreRiskQualified).length,
          capExitsFunded: s.reduce((a, x) => a + (x.capExitsFunded ?? 0), 0),
          deltaMarkedDd: distRisk(riskDelta(s, 'markedDd')),
          resources: resourcesOf(s)
        }
      };
    })
  ])
);

fs.writeFileSync(path.join(out, 'duration.json'), `${JSON.stringify(duration, null, 1)}\n`);

// ----- 5. single-book arms by capped symbol and N -----
const syms = ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'];
const singles = Object.fromEntries(
  syms.map((s) => [
    s,
    GRID.map((n) => {
      const xs = poolArms.filter(
        (x) => x.kind === 'single' && x.book === `D1:${s}` && x.days === n && x.deltaNet !== null
      );

      return {
        days: n,
        deltaNet: dist(xs.map((x) => x.deltaNet!)),
        capExitsFunded: xs.reduce((a, x) => a + (x.capExitsFunded ?? 0), 0)
      };
    })
  ])
);
const ruleBySymbol = Object.fromEntries(
  syms.map((s) => {
    const xs = rule.filter((x) => x.book === `D1:${s}`);

    return [
      s,
      {
        rowBooks: xs.length,
        shortfall: xs.filter((x) => x.shortfall).length,
        chosen: Object.fromEntries(GRID.map((n) => [n, xs.filter((x) => x.chosen === n).length]))
      }
    ];
  })
);

fs.writeFileSync(path.join(out, 'singles.json'), `${JSON.stringify({ singles, ruleBySymbol }, null, 1)}\n`);

// ----- 6. cap firing (funded per book and N; virtual from the diagnostic) -----
const capfiring = Object.fromEntries(
  syms.map((s) => [
    s,
    GRID.map((n) => {
      let funded = 0;
      let virtual = 0;
      let arms = 0;

      for (const r of rows)
        for (const a of r.arms) {
          if (a.figures.error || a.kind === 'off') continue;

          const b = a.figures.books[`D1:${s}`];

          if (!b || b.capDays !== n) continue;
          arms++;
          funded += b.capFunded;
          virtual += diag.get(`${r.row}|${a.arm}`)?.virtual[`D1:${s}`]?.capExits ?? 0;
        }
      return { days: n, arms, funded, virtual };
    })
  ])
);

fs.writeFileSync(path.join(out, 'capfiring.json'), `${JSON.stringify(capfiring, null, 1)}\n`);

// ----- 7. redeployment and reentry (funded cap exits; diagnostic: next same-book virtual decision) -----
const redeploy: Record<string, { same: number; other: number }> = {};
let capExits = 0;
let repeated = 0;
const nextDecision: Record<string, number> = {};

for (const r of rows)
  for (const a of r.arms) {
    if (a.figures.error || a.kind === 'off') continue;
    capExits += a.figures.capExits.n;
    repeated += a.figures.capExits.repeated;
    for (const [k, v] of Object.entries(a.figures.capExits.redeployment)) {
      const t = (redeploy[k] ??= { same: 0, other: 0 });

      t.same += v.same;
      t.other += v.other;
    }
    for (const x of diag.get(`${r.row}|${a.arm}`)?.afterFundedCapExit ?? []) {
      const k =
        x.sessions === null
          ? 'none'
          : x.sessions <= 1
            ? '≤ 1'
            : x.sessions <= 5
              ? '≤ 5'
              : x.sessions <= 10
                ? '≤ 10'
                : '> 10';
      const o = x.outcome ?? 'none';

      nextDecision[`${k} ${o}`] = (nextDecision[`${k} ${o}`] ?? 0) + 1;
    }
  }
fs.writeFileSync(
  path.join(out, 'redeployment.json'),
  `${JSON.stringify({ capExits, repeated, nextFundedLot: redeploy, nextSameBookDecision: nextDecision }, null, 1)}\n`
);

// ----- 8. matched-lot attribution (sums over arms of each kind; never a causal profit claim) -----
const attribution = Object.fromEntries(
  (['common', 'single'] as const).map((k) => {
    const xs = rows.flatMap((r) => r.arms.filter((a) => a.kind === k && a.versusOff).map((a) => a.versusOff!));
    const sum = (f: (v: VsOff) => number) => r2(xs.reduce((a, v) => a + f(v), 0));

    return [
      k,
      {
        arms: xs.length,
        deltaNet: sum((v) => v.deltaNet),
        matchedChangedDelta: sum((v) => v.matched.delta),
        offOnlyNet: sum((v) => v.offOnly.net),
        armOnlyNet: sum((v) => v.armOnly.net),
        truncatedWinners: sum((v) => v.cappedMatched.truncated),
        foregone: sum((v) => v.cappedMatched.foregone),
        improvedByCap: sum((v) => v.cappedMatched.improved),
        gain: sum((v) => v.cappedMatched.gain),
        residual: sum((v) => v.residual),
        maxAbsResidual: xs.length ? Math.max(...xs.map((v) => Math.abs(v.residual))) : null,
        interestDelta: sum((v) => v.interestDelta),
        costsDelta: sum((v) => v.costsDelta),
        lotsDelta: sum((v) => v.lotsDelta)
      }
    ];
  })
);

fs.writeFileSync(path.join(out, 'attribution.json'), `${JSON.stringify(attribution, null, 1)}\n`);

// ----- 9. chronology (sealed record) -----
const chronFile = path.join(a04Results, 'chronology', 'chronology.json');

if (fs.existsSync(chronFile)) {
  const c = readSealedA04<{
    supportedByArm: Record<string, number>;
    pools: {
      pool: string;
      copx: boolean;
      size: number;
      chains: {
        arm: string;
        net: number;
        drawdown: number;
        supported: boolean;
        parts: { fold: string; sliceNet: number; sliceDd: number }[];
      }[];
    }[];
    roleMatched: {
      pool: string;
      unavailable: string[];
      chains: { arm: string; net: number; drawdown: number; supported: boolean }[];
    }[];
  }>(chronFile);
  const byArm = ['OFF', ...GRID.map((n) => `common:${n}`)].map((arm) => {
    const xs = c.pools.map((p) => ({ p, ch: p.chains.find((x) => x.arm === arm)! }));
    const off = c.pools.map((p) => p.chains.find((x) => x.arm === 'OFF')!);
    const dd2021 = xs.map((x) => x.ch.parts.find((y) => y.fold === 'C19')!.sliceDd);
    const off2021 = off.map((x) => x.parts.find((y) => y.fold === 'C19')!.sliceDd);

    return {
      arm,
      supported: c.supportedByArm[arm],
      supportedCopxFree: xs.filter((x) => !x.p.copx && x.ch.supported).length,
      chainNet: dist(xs.map((x) => x.ch.net)),
      chainDd: dist(xs.map((x) => x.ch.drawdown)),
      dd2020_21: dist(dd2021),
      dd2020_21ImprovedVsOff: dd2021.filter((d, i) => d < off2021[i]! - 0.005).length,
      chainNetImprovedVsOff: xs.filter((x, i) => x.ch.net > off[i]!.net + 0.005).length,
      withinCeiling: xs.filter((x) => x.ch.drawdown <= 40000).length
    };
  });

  fs.writeFileSync(
    path.join(out, 'chronology.json'),
    `${JSON.stringify({ byArm, roleMatched: c.roleMatched.map((r) => ({ pool: r.pool, unavailable: r.unavailable, chains: r.chains.map((x) => ({ arm: x.arm, net: r2(x.net), dd: r2(x.drawdown), supported: x.supported })) })) }, null, 1)}\n`
  );
}

// ----- 9b. per row: the best capped arms vs OFF (descriptive; nothing is selected) -----
const rowBest = [...rows].map((r) => {
  const xs = armRows.filter((x) => x.row === r.row);
  const off = xs.find((x) => x.kind === 'off')!;
  const best = (ys: AR[], k: 'deltaNet' | 'deltaSelectRobust') =>
    ys
      .filter((y) => y[k] !== null)
      .sort((u, v) => v[k]! - u[k]! || (u.days ?? 0) - (v.days ?? 0) || u.id.localeCompare(v.id))[0] ?? null;
  const brief = (y: AR | null) =>
    y && {
      arm: y.arm,
      deltaNet: y.deltaNet,
      deltaSelectRobust: y.deltaSelectRobust,
      markedDd: y.markedDd,
      centreRiskQualified: y.centreRiskQualified,
      qualified: y.qualified,
      instrumented: y.instrumented
    };
  const common = xs.filter((x) => x.kind === 'common');
  const single = xs.filter((x) => x.kind === 'single');

  return {
    row: r.row,
    pool: r.pool,
    role: r.role,
    size: r.size,
    category: r.category,
    copx: r.copx,
    off: { net: off.net, selectRobust: off.selectRobust, markedDd: off.markedDd, qualified: off.qualified },
    bestCommonByNet: brief(best(common, 'deltaNet')),
    bestCommonByRobust: brief(best(common, 'deltaSelectRobust')),
    bestSingleByNet: brief(best(single, 'deltaNet')),
    bestInstrumentedSingleByRobust: brief(best(single.filter((x) => x.instrumented), 'deltaSelectRobust')),
    anyCappedQualified: xs.some((x) => x.kind !== 'off' && x.qualified === true)
  };
});
const rowBestSummary = Object.fromEntries(
  Object.entries(groups).map(([g, pred]) => {
    const ys = rowBest.filter((x) => pred(armRows.find((a) => a.row === x.row)!));
    const pos = (f: (x: (typeof rowBest)[number]) => Num | undefined) => ys.filter((x) => (f(x) ?? 0) > 0.005).length;
    const byN = (f: (x: (typeof rowBest)[number]) => { arm: string; deltaNet: Num } | null) =>
      Object.fromEntries(
        ['none', ...GRID.map(String)].map((k) => [
          k,
          ys.filter((x) => {
            const b = f(x);

            return k === 'none' ? !b || (b.deltaNet ?? 0) <= 0.005 : b && (b.deltaNet ?? 0) > 0.005 && b.arm.endsWith(`:${k}`);
          }).length
        ])
      );

    return [
      g,
      {
        rows: ys.length,
        commonNetImproved: pos((x) => x.bestCommonByNet?.deltaNet),
        commonRobustImproved: pos((x) => x.bestCommonByRobust?.deltaSelectRobust),
        singleNetImproved: pos((x) => x.bestSingleByNet?.deltaNet),
        instrumentedSingleRobustImproved: pos((x) => x.bestInstrumentedSingleByRobust?.deltaSelectRobust),
        offQualified: ys.filter((x) => x.off.qualified).length,
        anyCappedQualified: ys.filter((x) => x.anyCappedQualified).length,
        cappedQualifiedOffNot: ys.filter((x) => x.anyCappedQualified && !x.off.qualified).length,
        bestCommonNetByN: byN((x) => x.bestCommonByNet)
      }
    ];
  })
);

fs.writeFileSync(path.join(out, 'rowbest.json'), `${JSON.stringify({ summary: rowBestSummary, rows: rowBest }, null, 1)}\n`);

// ----- 10. references (named, the A03 shortlist, the COPX-free references, the one-book references) and COPX -----
const pick = (pools: readonly string[]) =>
  armRows.filter((x) => pools.includes(x.pool) && (x.kind !== 'single' || x.instrumented));

fs.writeFileSync(
  path.join(out, 'references.json'),
  `${JSON.stringify({ named: pick(NAMED_REFERENCES), shortlist: pick(sel.shortlist), copxFree: pick(COPX_FREE_REFERENCES), oneBook: armRows.filter((x) => x.role === 'reference') }, null, 1)}\n`
);
fs.writeFileSync(
  path.join(out, 'copx.json'),
  `${JSON.stringify({ copx: distributions.copx, copxFree: distributions.copxFree, durationCopx: duration.copx, durationCopxFree: duration.copxFree }, null, 1)}\n`
);

// ----- tables.md (compact Markdown of the headline tables) -----
const md: string[] = [
  '# MSD1-A04 analysis tables (generated from sealed records; development data 2016-01-04 → 2024-12-31)',
  ''
];
const fmt = (x: Num) => (x === null ? '—' : Math.abs(x) >= 1000 ? Math.round(x).toLocaleString('en-US') : String(x));

md.push(
  '## Common cap: Δ centre net and Δ selection robust vs OFF per duration (all 208 rows)',
  '',
  '| N | rows | improved | degraded | median Δnet | best | worst | instr. qualified | median Δrobust | funded cap exits |',
  '|---|---|---|---|---|---|---|---|---|---|'
);
for (const d of duration.all as {
  days: number;
  common: {
    deltaNet: ReturnType<typeof dist>;
    deltaSelectRobust: ReturnType<typeof dist>;
    qualified: number;
    capExitsFunded: number;
  };
}[])
  md.push(
    `| ${d.days} | ${d.common.deltaNet.n} | ${d.common.deltaNet.improved} | ${d.common.deltaNet.degraded} | ${fmt(d.common.deltaNet.median)} | ${fmt(d.common.deltaNet.best)} | ${fmt(d.common.deltaNet.worst)} | ${d.common.qualified} | ${fmt(d.common.deltaSelectRobust.median)} | ${d.common.capExitsFunded} |`
  );
md.push(
  '',
  '## Groups (common and single arms)',
  '',
  '| group | rows | OFF qualified | common: improved / degraded (median Δnet) | common qualified (gained / lost) | single: improved / degraded (median Δnet) | single instr. qualified (gained / lost) |',
  '|---|---|---|---|---|---|---|'
);
for (const [g, v] of Object.entries(distributions) as [string, (typeof distributions)[string]][])
  md.push(
    `| ${g} | ${v.rows} | ${v.offQualified} | ${v.common.deltaNet.improved} / ${v.common.deltaNet.degraded} (${fmt(v.common.deltaNet.median)}) | ${v.common.qualification.qualified} (${v.common.qualification.gained} / ${v.common.qualification.lost}) | ${v.single.deltaNet.improved} / ${v.single.deltaNet.degraded} (${fmt(v.single.deltaNet.median)}) | ${v.single.qualification.qualified} (${v.single.qualification.gained} / ${v.single.qualification.lost}) |`
  );
md.push(
  '',
  '## Single-book rule by capped symbol',
  '',
  `| symbol | row-books | shortfall | ${GRID.join(' | ')} |`,
  `|---|---|---|${GRID.map(() => '---').join('|')}|`
);
for (const [s, v] of Object.entries(ruleBySymbol))
  md.push(`| ${s} | ${v.rowBooks} | ${v.shortfall} | ${GRID.map((n) => v.chosen[n]).join(' | ')} |`);
md.push(
  '',
  '## Cap firing (funded / virtual exits summed over the capped arms of each book and N)',
  '',
  `| symbol | ${GRID.join(' | ')} |`,
  `|---|${GRID.map(() => '---').join('|')}|`
);
for (const [s, v] of Object.entries(capfiring))
  md.push(
    `| ${s} | ${(v as { funded: number; virtual: number }[]).map((x) => `${x.funded} / ${x.virtual}`).join(' | ')} |`
  );
// risk and resources per duration (common arms; every row)
md.push(
  '',
  '## Common cap: risk and resources vs OFF per duration (all 208 rows; risk Δ = arm − OFF, negative = lower risk)',
  '',
  `OFF baseline: ${distributions.all.offCentreRiskQualified} of 208 centres risk-qualified; closed lots held > 90 days ${distributions.all.off.over90}, > 60 days ${distributions.all.off.over60}; median per-row hold p90 ${distributions.all.off.medianHoldP90} days, median max ${distributions.all.off.medianHoldMax} days.`,
  '',
  '| N | centre risk-qualified | marked DD lower / higher | median Δ marked DD | lots Δ | refusals Δ | interest Δ | costs Δ | median occupancy Δ | lots > 90 days | median hold p90 | cap exits: wins / losses |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|'
);
for (const d of duration.all as unknown as {
  days: number;
  common: {
    centreRiskQualified: number;
    deltaMarkedDd: ReturnType<typeof distRisk>;
    resources: ReturnType<typeof resourcesOf>;
    capExitWins: number;
    capExitLosses: number;
  };
}[])
  md.push(
    `| ${d.days} | ${d.common.centreRiskQualified} | ${d.common.deltaMarkedDd.lower} / ${d.common.deltaMarkedDd.higher} | ${fmt(d.common.deltaMarkedDd.median)} | ${fmt(d.common.resources.lotsDelta)} | ${fmt(d.common.resources.refusedDelta)} | ${fmt(d.common.resources.interestDelta)} | ${fmt(d.common.resources.costsDelta)} | ${d.common.resources.medianOccupancyDelta} | ${d.common.resources.over90} | ${d.common.resources.medianHoldP90} | ${d.common.capExitWins} / ${d.common.capExitLosses} |`
  );

md.push(
  '',
  '## Single-book cap: Δ centre net by capped symbol and N (improved of n; median)',
  '',
  `| symbol | ${GRID.join(' | ')} |`,
  `|---|${GRID.map(() => '---').join('|')}|`
);
for (const [sym, v] of Object.entries(singles))
  md.push(
    `| ${sym} | ${(v as { deltaNet: ReturnType<typeof dist> }[]).map((x) => `${x.deltaNet.improved}/${x.deltaNet.n} (${fmt(x.deltaNet.median)})`).join(' | ')} |`
  );

md.push(
  '',
  '## Per row: the best capped arm vs OFF (descriptive; nothing selected)',
  '',
  '| group | rows | best common Δnet > 0 | best common Δrobust > 0 | best single Δnet > 0 | best instrumented single Δrobust > 0 | OFF qualified | any capped arm qualified | capped qualified, OFF not | best common N (rows with Δnet > 0) |',
  '|---|---|---|---|---|---|---|---|---|---|'
);
for (const [g, v] of Object.entries(rowBestSummary))
  md.push(
    `| ${g} | ${v.rows} | ${v.commonNetImproved} | ${v.commonRobustImproved} | ${v.singleNetImproved} | ${v.instrumentedSingleRobustImproved} | ${v.offQualified} | ${v.anyCappedQualified} | ${v.cappedQualifiedOffNot} | ${GRID.filter((n) => v.bestCommonNetByN[String(n)]! > 0)
      .map((n) => `${n}: ${v.bestCommonNetByN[String(n)]}`)
      .join(', ')} |`
  );

md.push(
  '',
  '## Matched-lot attribution vs OFF (sums over the arms; reconciliation, not causal profit)',
  '',
  '| kind | arms | Δnet | matched changed Δ | OFF-only lots net | arm-only lots net | capped matched: truncated (foregone) | capped matched: improved (gain) | residual (max abs) | interest Δ | costs Δ | lots Δ |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|'
);
for (const [k, v] of Object.entries(attribution))
  md.push(
    `| ${k} | ${v.arms} | ${fmt(v.deltaNet)} | ${fmt(v.matchedChangedDelta)} | ${fmt(v.offOnlyNet)} | ${fmt(v.armOnlyNet)} | ${v.truncatedWinners} (${fmt(v.foregone)}) | ${v.improvedByCap} (${fmt(v.gain)}) | ${v.residual} (${v.maxAbsResidual}) | ${fmt(v.interestDelta)} | ${fmt(v.costsDelta)} | ${fmt(v.lotsDelta)} |`
  );

md.push(
  '',
  `## Redeployment after a funded cap exit (${capExits} cap exits over every capped arm; ${repeated} repeated capped episodes): the next funded lot`,
  '',
  '| sessions after the exit | same book | another book |',
  '|---|---|---|'
);
for (const k of ['same session', '≤ 1', '≤ 5', '≤ 10', '> 10', 'none'])
  md.push(`| ${k} | ${redeploy[k]?.same ?? 0} | ${redeploy[k]?.other ?? 0} |`);
if (Object.keys(nextDecision).length) {
  md.push('', '### Next same-book virtual decision after a funded cap exit (CPU diagnostic)', '', '| sessions · outcome | count |', '|---|---|');
  for (const [k, v] of Object.entries(nextDecision).sort()) md.push(`| ${k} | ${v} |`);
}

{
  const cf = path.join(out, 'chronology.json');

  if (fs.existsSync(cf)) {
    const c = JSON.parse(fs.readFileSync(cf, 'utf8')) as {
      byArm: {
        arm: string;
        supported: number;
        supportedCopxFree: number;
        chainNet: ReturnType<typeof dist>;
        chainDd: ReturnType<typeof dist>;
        dd2020_21: ReturnType<typeof dist>;
        dd2020_21ImprovedVsOff: number;
        chainNetImprovedVsOff: number;
        withinCeiling: number;
      }[];
      roleMatched: { pool: string; chains: { arm: string; supported: boolean }[] }[];
    };

    md.push(
      '',
      '## Chronology: fold-primary chains of the 112 pools per fixed policy (governance label; never validation)',
      '',
      '| policy | supported | supported COPX-free | chained DD ≤ $40k | median chained net | median chained DD | median 2020–21 slice DD | 2020–21 slice DD lower than OFF | chained net above OFF |',
      '|---|---|---|---|---|---|---|---|---|'
    );
    for (const a of c.byArm)
      md.push(
        `| ${a.arm} | ${a.supported} | ${a.supportedCopxFree} | ${a.withinCeiling} | ${fmt(a.chainNet.median)} | ${fmt(a.chainDd.median)} | ${fmt(a.dd2020_21.median)} | ${a.dd2020_21ImprovedVsOff} | ${a.chainNetImprovedVsOff} |`
      );
    md.push(
      '',
      `Role-matched chains: ${c.roleMatched.length} pools; supported chains: ${c.roleMatched.reduce((n, r) => n + r.chains.filter((x) => x.supported).length, 0)} of ${c.roleMatched.reduce((n, r) => n + r.chains.length, 0)}.`
    );
  }
}

// the named, shortlist and COPX-free reference rows: OFF and the best common arm by Δnet
md.push(
  '',
  '## Reference rows: OFF and the best common arm by Δ centre net (descriptive)',
  '',
  '| row | set | OFF net | OFF robust | OFF qualified | best common | Δnet | Δrobust | qualified | best single (Δnet) |',
  '|---|---|---|---|---|---|---|---|---|---|'
);
{
  const sets: [string, readonly string[]][] = [
    ['named', NAMED_REFERENCES],
    ['shortlist', sel.shortlist],
    ['COPX-free', COPX_FREE_REFERENCES]
  ];
  const seen = new Set<string>();

  for (const [label, pools] of sets)
    for (const b of rowBest.filter((x) => pools.includes(x.pool))) {
      if (seen.has(b.row)) continue;
      seen.add(b.row);
      md.push(
        `| ${b.pool} · ${b.role} | ${label} | ${fmt(b.off.net)} | ${fmt(b.off.selectRobust)} | ${b.off.qualified ? 'yes' : 'no'} | ${b.bestCommonByNet?.arm ?? '—'} | ${fmt(b.bestCommonByNet?.deltaNet ?? null)} | ${fmt(b.bestCommonByNet?.deltaSelectRobust ?? null)} | ${b.bestCommonByNet?.qualified ? 'yes' : 'no'} | ${b.bestSingleByNet?.arm ?? '—'} (${fmt(b.bestSingleByNet?.deltaNet ?? null)}) |`
      );
    }
}

fs.writeFileSync(path.join(out, 'tables.md'), `${md.join('\n')}\n`);
console.log(
  `analysis: ${armRows.length} arm rows (${rows.length} starting rows, ${refRows.length} references), diagnostics ${diag.size}`
);
