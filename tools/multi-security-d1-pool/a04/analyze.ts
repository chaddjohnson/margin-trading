// MSD1-A04 analysis (PROTOCOL.md §7, §11; brief §5): machine-readable and Markdown tables from the SEALED records only
// (S1, S1-REF, S2-CH, S2-RM, the chronology, the non-official diagnostic). Evaluates nothing, opens no door, reads no
// market data. Every figure is copied or reduced from a sealed record; nothing here selects, ranks for a decision or
// changes a sealed outcome (the protocol's two-stage rule was applied inside the jobs).
//   node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04/analyze.ts
// Output: research/multi-security-d1-pool/assignment04/analysis/{arms.csv, arms.json, rule.csv, distributions.json,
// duration.json, singles.json, capfiring.json, redeployment.json, attribution.json, chronology.json, references.json,
// copx.json, tables.md}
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
const diagDir = path.join(a04Dir, 'diagnostics', 'S1');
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

if (fs.existsSync(diagDir))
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
      capExitsVirtual: d ? Object.values(d.virtual).reduce((s, v) => s + v.capExits, 0) : null,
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
      selectP90Dd: e?.select.p90Dd ?? null,
      confirmRobust: e?.confirm.robust ?? null,
      confirmP10: e ? r2(e.confirmP10Unrounded) : null,
      s10Net: e?.s10.net ?? null,
      qualified: e ? e.qualified : null,
      failed: e ? e.failed.join(' ') : null,
      secondary35: e ? e.secondary35.qualified : null,
      offQualified: oe ? oe.qualified : null,
      reconciled: d ? d.reconciled : null
    };
  });
});

fs.writeFileSync(path.join(out, 'arms.json'), `${JSON.stringify(armRows)}\n`);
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
        common: {
          deltaNet: dist(kind('common').map((x) => x.deltaNet!)),
          deltaSelectRobust: dist(instr('common').map((x) => x.deltaSelectRobust!)),
          deltaMarkedDd: dist(
            kind('common')
              .filter((x) => x.markedDd !== null)
              .map((x) => x.markedDd! - (xs.find((o) => o.row === x.row && o.kind === 'off')?.markedDd ?? 0))
          ),
          qualification: qualChange(instr('common'))
        },
        single: {
          deltaNet: dist(kind('single').map((x) => x.deltaNet!)),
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
          capExitNet: r2(c.reduce((a, x) => a + (x.capExitNet ?? 0), 0))
        },
        single: {
          deltaNet: dist(s.filter((x) => x.deltaNet !== null).map((x) => x.deltaNet!)),
          centreRiskQualified: s.filter((x) => x.centreRiskQualified).length,
          capExitsFunded: s.reduce((a, x) => a + (x.capExitsFunded ?? 0), 0)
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
fs.writeFileSync(path.join(out, 'tables.md'), `${md.join('\n')}\n`);
console.log(
  `analysis: ${armRows.length} arm rows (${rows.length} starting rows, ${refRows.length} references), diagnostics ${diag.size}`
);
