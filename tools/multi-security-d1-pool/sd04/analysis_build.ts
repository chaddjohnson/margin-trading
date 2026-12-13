// MSD1-SD04 analysis assembly (NON-OFFICIAL, report-only; PROTOCOL.md 1.0.0 §8.5, §9.2, §14; AM4 brief §5). Pure functions
// over sealed-record shapes (round A/B/C records, plan-B, the selection record, the chains record) given as plain objects;
// `analysis.ts` does the I/O and injects the configuration lookups. No evaluation, never an input of an official stage: every
// choice it reports is sealed and committed before it runs. Fixture-tested in tests/analysis_build.test.ts.
//
// Self-check (fail closed in analysis.ts): the tested centres rebuilt here must reproduce the sealed selection exactly — per
// subset the chosen key (the first qualified centre of the robust order), the qualified count and the tested keys, and the
// cutoff's P2 ranking (every qualified centre in robust order). A discrepancy is a problem, never silently corrected.
import { netPerOccupiedSession } from '../../../src/multi-security-d1-pool-sd04/reporting.ts';
import { robustOrder } from '../../../src/multi-security-d1-pool-sd04/strata.ts';
import {
  type Centre,
  type ChainStatus,
  type Lot,
  type NominalBest,
  ROLES,
  STATUSES,
  type SubsetRow,
  attritionOf,
  failureTally,
  overallRanking,
  rankingsOf,
  rolesOf,
  spearman,
  statusOf,
  strataLeaders,
  topLists,
  tradeSummaryOf
} from './analysis_core.ts';

export const CUTOFFS = ['C19', 'C21', 'C23', 'C24'] as const;
export type Cut = (typeof CUTOFFS)[number];
const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const subsetOfKey = (key: string) => key.slice(0, key.indexOf('#'));

// ----- census -----

export const REQUIRED_COLUMNS = ['key', 'id', 'net', 'dd', 'plLiq', 'bdLiq', 'held', 'sessions', 'riskPass'] as const;
export const columnIndex = (columns: readonly string[]) => {
  const ix = Object.fromEntries(columns.map((c, i) => [c, i])) as Record<string, number>;

  for (const c of REQUIRED_COLUMNS) if (ix[c] === undefined) throw new Error(`census: column ${c} missing`);
  return ix;
};
export interface CensusPick {
  net: number;
  dd: number;
  plLiq: number;
  bdLiq: number;
  held: number;
  sessions: number;
  riskPass: boolean;
}
export const pickOf = (row: readonly unknown[], ix: Record<string, number>): CensusPick => ({
  net: row[ix.net!] as number,
  dd: row[ix.dd!] as number,
  plLiq: row[ix.plLiq!] as number,
  bdLiq: row[ix.bdLiq!] as number,
  held: row[ix.held!] as number,
  sessions: row[ix.sessions!] as number,
  riskPass: Boolean(row[ix.riskPass!])
});
export interface SubsetCensus {
  rows: number;
  riskPass: number;
  positive: number;
  bestNominal: NominalBest | null; // the best risk-passing row (net desc; ties: the first in record order = canonical)
  bestAny: NominalBest | null; // the best row of any risk status
}
// folds one round-A record's census rows into per-subset aggregates (in place); rows are in canonical order per subset
export const foldCensus = (acc: Map<string, SubsetCensus>, columns: readonly string[], rows: readonly (readonly unknown[])[]) => {
  const ix = columnIndex(columns);

  for (const r of rows) {
    const key = r[ix.key!] as string;
    const s = subsetOfKey(key);
    const p = pickOf(r, ix);
    const a = acc.get(s) ?? { rows: 0, riskPass: 0, positive: 0, bestNominal: null, bestAny: null };

    if (!Number.isFinite(p.net) || !Number.isFinite(p.dd)) throw new Error(`census ${key}: non-finite net/DD`);
    a.rows++;
    if (p.net > 0) a.positive++;
    if (p.riskPass) {
      a.riskPass++;
      if (!a.bestNominal || p.net > a.bestNominal.net) a.bestNominal = { key, net: p.net, dd: p.dd };
    }
    if (!a.bestAny || p.net > a.bestAny.net) a.bestAny = { key, net: p.net, dd: p.dd };
    acc.set(s, a);
  }
  return acc;
};

// ----- P2 tested centres -----

export interface P1Stats {
  id: string;
  robust: number;
  median: number;
  p10: number;
  p90Net: number;
  p90Dd: number;
}
export interface P2Ev {
  key: string;
  id: string;
  subset: string;
  role: string;
  strata: readonly string[];
  qualified: boolean;
  failed: readonly string[];
  centre: { net: number; dd: number; sessionsHeld: number; sessions: number; lots: number; interest: number; costs: number };
  confirm: { p10: number; median: number; p90Net: number; p90Dd: number; robust: number; n: number };
  confirmEnvelopeP90: { markedDd: number; principalLossLiq: number; bankedDdLiq: number };
  stress: Record<string, { net?: number; dd?: number; error?: string }>;
  secondary35: { qualified: boolean };
  participation: Record<string, { status: string; principalDaysShare: number; lots: number }>;
  detailLots: readonly Lot[];
  detailHash: string;
}
export interface Tested extends Centre {
  role: string;
  censusNet: number;
  confirm: { p10: number; p50: number; p90: number; p90Dd: number };
  confirmEnvelopeP90: P2Ev['confirmEnvelopeP90'];
  stress10: number | null;
  secondary35: boolean;
  participation: Record<string, string>; // book → funded | token | unfunded
  detailHash: string;
  lots: readonly Lot[];
}
export interface CfgInfo {
  activeInputs: number;
  allPlain: boolean;
  symbols: readonly string[];
}
// a tested centre in the selection's own Rankable form (stages.ts statsRankable: selection statistics, the census row's DD
// figures, the active inputs, the merged strata) plus the report fields
export const testedOf = (ev: P2Ev, stats: P1Stats, row: CensusPick, cfg: CfgInfo, strata: readonly string[]): Tested => ({
  key: ev.key,
  id: stats.id,
  robust: stats.robust,
  p10: stats.p10,
  p90Dd: stats.p90Dd,
  bdLiq: row.bdLiq,
  dd: row.dd,
  plLiq: row.plLiq,
  activeInputs: cfg.activeInputs,
  subset: ev.subset,
  size: cfg.symbols.length,
  symbols: cfg.symbols,
  net: row.net,
  held: row.held,
  sessions: row.sessions,
  allPlain: cfg.allPlain,
  strata: [...new Set(strata)].sort(),
  qualified: ev.qualified,
  failed: [...ev.failed],
  role: ev.role,
  censusNet: row.net,
  confirm: { p10: ev.confirm.p10, p50: ev.confirm.median, p90: ev.confirm.p90Net, p90Dd: ev.confirm.p90Dd },
  confirmEnvelopeP90: ev.confirmEnvelopeP90,
  stress10: ev.stress['cost 10 bps']?.net ?? null,
  secondary35: ev.secondary35.qualified,
  participation: Object.fromEntries(Object.entries(ev.participation).map(([b, p]) => [b, p.status])),
  detailHash: ev.detailHash,
  lots: ev.detailLots
});

// ----- the self-check against the sealed selection -----

export interface SelectionRec {
  cutoff: string;
  subsets: {
    subset: string;
    size: number;
    p1Centres: number;
    tested: { key: string; role: string; qualified: boolean; failed: string[] }[];
    qualified: number;
    selected: { key: string; id: string; members: string[]; robust: number; p10: number; p90Dd: number } | null;
    abstention: string | null;
  }[];
  counts: { selected: number; abstained: number; qualifiedCentres: number };
  ranking: { rank: number; key: string }[];
  diagnostics: { subset: string; key: string; why: string }[];
}
export const selectionProblems = (tested: readonly Tested[], sel: SelectionRec): string[] => {
  const problems: string[] = [];
  const bySubset = new Map<string, Tested[]>();

  for (const t of tested) (bySubset.get(t.subset) ?? bySubset.set(t.subset, []).get(t.subset)!).push(t);
  for (const s of sel.subsets) {
    const ts = bySubset.get(s.subset) ?? [];
    const q = robustOrder(ts.filter((t) => t.qualified));
    const keys = ts.map((t) => t.key).sort();
    const want = s.tested.map((t) => t.key).sort();

    if (keys.join() !== want.join()) problems.push(`${s.subset}: tested keys differ (${keys.length} vs ${want.length})`);
    if (q.length !== s.qualified) problems.push(`${s.subset}: ${q.length} qualified vs ${s.qualified} sealed`);
    if ((q[0]?.key ?? null) !== (s.selected?.key ?? null))
      problems.push(`${s.subset}: selection ${q[0]?.key ?? 'none'} vs sealed ${s.selected?.key ?? 'none'}`);
    for (const t of ts) {
      const x = s.tested.find((y) => y.key === t.key);

      if (x && (x.qualified !== t.qualified || x.role !== t.role)) problems.push(`${t.key}: qualified/role differ`);
    }
  }

  const known = new Set(sel.subsets.map((s) => s.subset));

  for (const s of bySubset.keys()) if (!known.has(s)) problems.push(`${s}: tested centres of an unknown subset`);

  const rank = robustOrder(tested.filter((t) => t.qualified)).map((t) => t.key);

  if (rank.join() !== sel.ranking.map((r) => r.key).join()) problems.push('the cutoff P2 ranking differs from the sealed one');
  return problems;
};

// ----- per-cutoff summary -----

export const wilson = (k: number, n: number, z = 1.959964) => {
  if (n === 0) return { share: null, lo: null, hi: null };

  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;

  return { share: p, lo: Math.max(0, c - h), hi: Math.min(1, c + h) };
};
export const quantiles = (xs: readonly number[]) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  const q = (p: number) => {
    if (!s.length) return null;

    const pos = (s.length - 1) * p;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);

    return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
  };

  return { n: s.length, min: s[0] ?? null, p10: q(0.1), p50: q(0.5), p90: q(0.9), max: s.at(-1) ?? null };
};
// the compact report entry of a centre (no lots)
export const entryOf = (t: Tested) => ({
  key: t.key,
  subset: t.subset,
  size: t.size,
  id: t.id,
  role: t.role,
  qualified: t.qualified,
  failed: t.failed,
  strata: t.strata,
  net: t.net,
  dd: t.dd,
  plLiq: t.plLiq,
  bdLiq: t.bdLiq,
  robust: t.robust,
  p10: t.p10,
  p90Dd: t.p90Dd,
  held: t.held,
  sessions: t.sessions,
  occupancy: t.sessions > 0 ? t.held / t.sessions : null,
  netPerHeldSession: netPerOccupiedSession(t.net, t.held),
  confirm: t.confirm,
  confirmEnvelopeP90: t.confirmEnvelopeP90,
  stress10: t.stress10,
  secondary35: t.secondary35,
  participation: t.participation,
  detailHash: t.detailHash
});
export const compactTrades = (lots: readonly Lot[]) => {
  const t = tradeSummaryOf(lots);
  const gaps = t.reentryAfterCap.map((r) => r.gapDays).filter((g): g is number => g !== null);

  return {
    lots: t.lots,
    exits: t.exits,
    capExits: t.capExits,
    d1MaximumHold: t.d1MaximumHold,
    holdDays: t.holdDays,
    books: t.books,
    reentryAfterCap: { count: t.reentryAfterCap.length, reentered: gaps.length, medianGapDays: quantiles(gaps).p50 }
  };
};

export interface P1Row {
  key: string;
  strata: readonly string[];
  robust: number;
  censusNet: number;
  riskPass: boolean;
  p90Dd: number;
}
export const STRATA_IDS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'] as const;

export const cutoffSummary = (x: {
  cutoff: Cut;
  census: ReadonlyMap<string, SubsetCensus>;
  censusBySize: Record<number, number>; // census rows per size (the frames of S2/S6/S7)
  p1: readonly P1Row[];
  tested: readonly Tested[];
  selection: SelectionRec;
}) => {
  const { tested, selection } = x;
  const problems = selectionProblems(tested, selection);
  const roles = rolesOf(tested);
  const holder = (k: string) => tested.find((t) => t.key === k)!;
  const byRole: Record<string, { tested: number; qualified: number }> = {};

  for (const t of tested) {
    const r = (byRole[t.role] ??= { tested: 0, qualified: 0 });

    r.tested++;
    if (t.qualified) r.qualified++;
  }

  const p1ByStratum = Object.fromEntries(STRATA_IDS.map((s) => [s, x.p1.filter((p) => p.strata.includes(s)).length]));
  // per stratum: P1 centres, a P1-level plausibility proxy (selection robust > 0 and selection P90 marked DD ≤ $40,000;
  // never a qualification), P2 tested and qualified (Wilson 95 %) — the rescue (S6) and control (S7) false-negative probes
  const strataProbe = Object.fromEntries(
    STRATA_IDS.map((s) => {
      const p1 = x.p1.filter((p) => p.strata.includes(s));
      const ts = tested.filter((t) => t.strata.includes(s));
      const plausible = p1.filter((p) => p.robust > 0 && p.p90Dd <= 40_000).length;
      const q = ts.filter((t) => t.qualified).length;

      return [
        s,
        {
          p1: p1.length,
          p1Plausible: plausible,
          p1PlausibleShare: wilson(plausible, p1.length),
          p2Tested: ts.length,
          p2Qualified: q,
          p2QualifiedShare: wilson(q, ts.length)
        }
      ];
    })
  );
  // frames: S6 per size 3–5 = the nominal ranks 5,001… ; S7 = the whole size frame
  const frames = Object.fromEntries(
    [3, 4, 5].map((k) => [k, { census: x.censusBySize[k] ?? 0, beyondTop5000: Math.max(0, (x.censusBySize[k] ?? 0) - 5000) }])
  );
  const sel = selection.subsets.filter((s) => s.selected);
  const selectedTested = sel.map((s) => tested.find((t) => t.key === s.selected!.key)!).filter(Boolean);
  const abstentions: Record<string, number> = {};

  for (const s of selection.subsets) if (!s.selected) abstentions[s.abstention ?? '?'] = (abstentions[s.abstention ?? '?'] ?? 0) + 1;

  const totals = [...x.census.values()].reduce(
    (a, c) => ({ rows: a.rows + c.rows, riskPass: a.riskPass + c.riskPass, positive: a.positive + c.positive }),
    { rows: 0, riskPass: 0, positive: 0 }
  );
  const failuresByRole = Object.fromEntries(
    Object.keys(byRole)
      .sort()
      .map((r) => [r, failureTally(tested.filter((t) => t.role === r))])
  );
  const q = tested.filter((t) => t.qualified);

  return {
    cutoff: x.cutoff,
    problems,
    counts: {
      censusRows: totals.rows,
      censusRiskPass: totals.riskPass,
      censusPositive: totals.positive,
      subsetsWithCensus: [...x.census.values()].filter((c) => c.rows > 0).length,
      p1Centres: x.p1.length,
      p1ByStratum,
      p2Tested: tested.length,
      p2ByRole: byRole,
      qualifiedCentres: q.length,
      selected: sel.length,
      abstained: selection.subsets.length - sel.length,
      abstentions
    },
    roles: Object.fromEntries(
      ROLES.map((r) => [r, roles.holders[r] ? { ...entryOf(holder(roles.holders[r]!.key)), trades: compactTrades(holder(roles.holders[r]!.key).lots) } : null])
    ),
    rolesByKey: roles.byKey,
    pareto: roles.pareto.map((c) => entryOf(holder(c.key))),
    strataLeaders: Object.fromEntries(
      Object.entries(strataLeaders(tested, 3)).map(([s, cs]) => [s, cs.map((c) => entryOf(holder(c.key)))])
    ),
    failures: failureTally(tested),
    failuresByRole,
    confirmation: {
      qualified: {
        p10: quantiles(q.map((t) => t.confirm.p10)),
        p50: quantiles(q.map((t) => t.confirm.p50)),
        p90: quantiles(q.map((t) => t.confirm.p90))
      },
      selected: {
        p10: quantiles(selectedTested.map((t) => t.confirm.p10)),
        p50: quantiles(selectedTested.map((t) => t.confirm.p50)),
        p90: quantiles(selectedTested.map((t) => t.confirm.p90))
      }
    },
    strataProbe,
    frames,
    correlations: {
      censusNetVsRobustP1: spearman(
        x.p1.map((p) => p.censusNet),
        x.p1.map((p) => p.robust)
      ),
      robustVsCentreNetTested: spearman(
        tested.map((t) => t.robust),
        tested.map((t) => t.net)
      ),
      robustVsConfirmP10Tested: spearman(
        tested.map((t) => t.robust),
        tested.map((t) => t.confirm.p10)
      )
    },
    secondary35: { qualified: q.length, alsoPass35k: q.filter((t) => t.secondary35).length },
    selected: selectedTested.map((t) => ({ ...entryOf(t), trades: compactTrades(t.lots) })),
    diagnostics: selection.diagnostics
  };
};
export type CutoffSummary = ReturnType<typeof cutoffSummary>;

// ----- the final subset rows (C24 numbering; chains from C19 → C21 → C23) -----

export interface ChainRow {
  subset: string;
  picks: (string | null)[];
  legacy: { status: ChainStatus; net: number | null; markedDd: number | null };
}
export const subsetRowsOf = (x: {
  subsets: readonly { name: string; size: number; symbols: readonly string[] }[];
  census: ReadonlyMap<string, SubsetCensus>; // the final cutoff
  selection: SelectionRec; // the final cutoff
  tested: readonly Tested[]; // the final cutoff
  selectedAt: Record<string, ReadonlyMap<string, boolean>>; // cutoff → subset → a qualified selection exists
  chains: ReadonlyMap<string, ChainRow> | null;
}): SubsetRow[] => {
  const sel = new Map(x.selection.subsets.map((s) => [s.subset, s]));
  const byKey = new Map(x.tested.map((t) => [t.key, t]));

  return x.subsets.map((s) => {
    const c = x.census.get(s.name);
    const r = sel.get(s.name);
    const chain = x.chains?.get(s.name) ?? null;

    if (!r) throw new Error(`${s.name}: no selection row`);
    return {
      subset: s.name,
      size: s.size,
      symbols: s.symbols,
      censusRows: c?.rows ?? 0,
      bestNominal: c?.bestNominal ?? null,
      bestAny: c?.bestAny ?? null,
      p1Centres: r.p1Centres,
      tested: r.tested.length,
      qualifiedCentres: r.qualified,
      selected: r.selected ? (byKey.get(r.selected.key) ?? null) : null,
      abstention: r.abstention,
      selectedAt: Object.fromEntries(Object.entries(x.selectedAt).map(([k, m]) => [k, m.get(s.name) ?? false])),
      chain: chain ? { status: chain.legacy.status, net: chain.legacy.net, markedDd: chain.legacy.markedDd } : null
    };
  });
};

// fold-to-fold stability of the per-subset selections (report-only): subsets selected at both cutoffs, Spearman of the
// selection robust net, and the share whose selected members (bank member ids) are identical
export const stabilityOf = (a: SelectionRec, b: SelectionRec) => {
  const bm = new Map(b.subsets.filter((s) => s.selected).map((s) => [s.subset, s.selected!]));
  const both = a.subsets.filter((s) => s.selected && bm.has(s.subset));

  return {
    from: a.cutoff,
    to: b.cutoff,
    bothSelected: both.length,
    robustSpearman: spearman(
      both.map((s) => s.selected!.robust),
      both.map((s) => bm.get(s.subset)!.robust)
    ),
    sameMembers: both.filter((s) => s.selected!.members.join() === bm.get(s.subset)!.members.join()).length
  };
};

export const sortByNet = <T extends { net: number }>(xs: readonly T[]) => [...xs].sort((a, b) => cmp(b.net, a.net));

// ----- the final rankings document (written by analysis.ts final; rendered by report_render.ts) -----

export interface ChainPart {
  fold: string;
  id: string | null;
  sliceNet: number;
  sliceDd: number;
  charge: number;
  crossTerm: number;
  sliceBankedDdLiq: number | null;
  slicePrincipalLossLiq: number | null;
}
export interface ChainOut {
  status: ChainStatus;
  net: number;
  markedDd: number;
  drawdownAt: string | null;
  charges: number;
  within35: boolean;
  parts: ChainPart[];
  continuousBankedDdLiq: number | null;
  abstained: number;
  blocked: string[];
}
export interface ChainsRec {
  counts: Record<string, number>;
  chains: { subset: string; size: number; picks: (string | null)[]; legacy: ChainOut; flat: ChainOut }[];
}
const chainBrief = (c: ChainOut) => ({
  status: c.status,
  net: c.net,
  markedDd: c.markedDd,
  drawdownAt: c.drawdownAt,
  within35: c.within35,
  charges: c.charges,
  continuousBankedDdLiq: c.continuousBankedDdLiq,
  blocked: c.blocked,
  parts: c.parts.map((p) => ({
    fold: p.fold,
    id: p.id,
    sliceNet: p.sliceNet,
    sliceDd: p.sliceDd,
    sliceBankedDdLiq: p.sliceBankedDdLiq,
    slicePrincipalLossLiq: p.slicePrincipalLossLiq
  }))
});
// Q1–Q6 failures of a subset's tested, unqualified centres (a centre counts once per failed gate)
export const failureCounts = (tested: readonly { qualified: boolean; failed: readonly string[] }[]) => {
  const out: Record<string, number> = {};

  for (const t of tested) if (!t.qualified) for (const g of t.failed) out[g] = (out[g] ?? 0) + 1;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
};
const STATUS_LIST = ['strict', 'legacy', 'unsupported', 'incomplete', 'blocked'] as const;
const FOLD_CUTS = ['C19', 'C21', 'C23'] as const;
const SLICE_YEARS: Record<string, string> = { C19: '2020–2021', C21: '2022–2023', C23: '2024' };

export const rankingsDocOf = (x: {
  rows: readonly SubsetRow[]; // subsetRowsOf (selected: the C24 Tested centre)
  sels: Record<Cut, SelectionRec>;
  chains: ChainsRec;
}) => {
  const problems: string[] = [];
  const ranked = overallRanking(x.rows);
  const rk = rankingsOf(ranked);
  const pos = (list: readonly string[]) => new Map(list.map((s, i) => [s, i + 1]));
  const P = {
    robust: pos(rk.robust),
    nominal: pos(rk.nominal),
    chronology: pos(rk.chronology),
    risk: pos(rk.risk),
    productivity: pos(rk.productivity),
    size: new Map(Object.values(rk.bySize).flatMap((l) => l.map((s, i) => [s, i + 1] as const)))
  };
  const sel24 = new Map(x.sels.C24.subsets.map((s) => [s.subset, s]));
  const chainOf = new Map(x.chains.chains.map((c) => [c.subset, c]));

  // the chains must chain exactly the sealed fold selections
  for (const c of x.chains.chains)
    FOLD_CUTS.forEach((f, i) => {
      const want = x.sels[f].subsets.find((s) => s.subset === c.subset)?.selected?.key ?? null;

      if ((c.picks[i] ?? null) !== want) problems.push(`${c.subset}: chain pick ${f} ${c.picks[i] ?? 'none'} vs sealed ${want ?? 'none'}`);
    });
  if (x.chains.chains.length !== x.rows.length) problems.push(`chains ${x.chains.chains.length} vs subsets ${x.rows.length}`);
  for (const r of ranked) {
    const c = chainOf.get(r.subset);

    if (c && r.chain && c.legacy.status !== r.chain.status) problems.push(`${r.subset}: chain status differs`);
  }

  const ranking = ranked.map((r) => {
    const c = chainOf.get(r.subset);
    const t = r.selected as Tested | null;

    return {
      rank: r.rank,
      subset: r.subset,
      size: r.size,
      status: r.status,
      censusRows: r.censusRows,
      bestNominal: r.bestNominal,
      bestAny: r.bestAny,
      p1Centres: r.p1Centres,
      tested: r.tested,
      qualifiedCentres: r.qualifiedCentres,
      selectedAt: r.selectedAt,
      abstention: r.abstention,
      failures: failureCounts(sel24.get(r.subset)?.tested ?? []),
      selected: t ? entryOf(t) : null,
      trades: t ? compactTrades(t.lots) : null,
      chain: c ? { picks: c.picks, legacy: chainBrief(c.legacy), flat: chainBrief(c.flat) } : null,
      positions: {
        size: P.size.get(r.subset) ?? null,
        robust: P.robust.get(r.subset) ?? null,
        nominal: P.nominal.get(r.subset) ?? null,
        chronology: P.chronology.get(r.subset) ?? null,
        risk: P.risk.get(r.subset) ?? null,
        productivity: P.productivity.get(r.subset) ?? null
      }
    };
  });
  const tops = topLists(ranked);
  const chainStats = (pick: (c: ChainsRec['chains'][number]) => ChainOut) =>
    Object.fromEntries(
      STATUS_LIST.map((s) => {
        const xs = x.chains.chains.filter((c) => pick(c).status === s).map(pick);

        return [s, { count: xs.length, net: quantiles(xs.map((c) => c.net)), markedDd: quantiles(xs.map((c) => c.markedDd)) }];
      })
    );
  const complete = x.chains.chains.filter((c) => c.legacy.status !== 'incomplete' && c.legacy.status !== 'blocked');
  // per slice (2020–2021 holds the 2020 crash; 2022–2023 the 2022 decline): legacy slice net and marked DD over complete chains
  const attribution = FOLD_CUTS.map((f, i) => {
    const ps = complete.map((c) => c.legacy.parts[i]!);

    return {
      fold: f,
      slice: SLICE_YEARS[f],
      chains: ps.length,
      negative: ps.filter((p) => p.sliceNet < 0).length,
      sliceNet: quantiles(ps.map((p) => p.sliceNet)),
      sliceDd: quantiles(ps.map((p) => p.sliceDd)),
      maxDdHere: complete.filter((c) => (c.legacy.drawdownAt ?? '').startsWith(f)).length,
      bankedDdOver25k: ps.filter((p) => (p.sliceBankedDdLiq ?? 0) > 25_000).length,
      principalLossOver25k: ps.filter((p) => (p.slicePrincipalLossLiq ?? 0) > 25_000).length
    };
  });

  return {
    problems,
    ranking,
    rankings: rk,
    top: {
      overall: tops.overall.map((r) => r.subset),
      bySize: Object.fromEntries(Object.entries(tops.bySize).map(([k, v]) => [k, v.map((r) => r.subset)]))
    },
    attrition: attritionOf(ranked),
    statusCounts: Object.fromEntries(STATUSES.map((s) => [s, ranked.filter((r) => statusOf(r) === s).length])),
    stability: [stabilityOf(x.sels.C19, x.sels.C21), stabilityOf(x.sels.C21, x.sels.C23), stabilityOf(x.sels.C23, x.sels.C24)],
    chains: {
      counts: x.chains.counts,
      legacy: chainStats((c) => c.legacy),
      flat: chainStats((c) => c.flat),
      bySize: Object.fromEntries(
        [1, 2, 3, 4, 5].map((k) => [
          k,
          Object.fromEntries(STATUS_LIST.map((s) => [s, x.chains.chains.filter((c) => c.size === k && c.legacy.status === s).length]))
        ])
      ),
      within35: complete.filter((c) => c.legacy.within35).length,
      continuousBankedDdOver25k: complete.filter((c) => (c.legacy.continuousBankedDdLiq ?? 0) > 25_000).length,
      attribution
    }
  };
};
export type RankingsDoc = ReturnType<typeof rankingsDocOf>;
