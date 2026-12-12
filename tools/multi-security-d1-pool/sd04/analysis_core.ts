// MSD1-SD04 analysis, export and ranking core (NON-OFFICIAL, report-only; PROTOCOL.md 1.0.0 §8.5, §9.2, §14; brief §7;
// PROTOCOL-1.2.0.md §7 tooling gate). Pure functions over sealed-record shapes: no I/O, no evaluation, never a selection,
// qualification or ranking INPUT of any official stage (every choice is sealed and committed before this runs). Fixture-
// tested in tests/analysis_core.test.ts (complete chains, abstentions, failures, duplicate roles, empty strata, ties,
// all-plain). Written and committed BEFORE the campaign's first job: the export-subject rule below is predeclared.
//
// Definitions (report vocabulary; recorded in REPORT.md):
// - ROLES (§8.5) per cutoff over its QUALIFIED P2 centres, selection statistics and centre records only:
//   robust-profit = the first of the robust order; actual-profit = the highest centre net (ties: robust order);
//   balanced = the highest selection robust net ÷ selection P90 marked DD (P90 DD 0: +∞ for a positive R; ties: robust
//   order); lower-drawdown = the lowest selection P90 marked DD among centres with R ≥ R_rp − 50 %·|R_rp| (R_rp the
//   robust-profit holder's R: 50 % of it when positive; the holder itself is always eligible), ties robust order.
//   A centre may hold several roles (all listed). PARETO = the non-dominated qualified centres on centre net (max),
//   centre marked DD (min), selection P10 net (max), selection P90 marked DD (min); identical points are all kept.
// - SUBSET STATUS (the RANKINGS chronology column), first match: 'not evaluated' (no census row) → 'nominal-only' (no
//   qualified selection at any cutoff) → 'incomplete' (qualified somewhere, but the C19 → C21 → C23 chain is not complete:
//   an abstained fold, a missing or blocked row, or no chain) → 'unsupported' (complete, without strict three-cap support;
//   legacy support is a separate flag) → 'qualified' (complete chain WITH strict three-cap support).
// - OVERALL NUMBERING of all subsets: those with a C24 selection in the robust order of their selected centres, then the
//   rest by the best risk-passing census net (desc), then the best census net (desc), then the subset name.
// - NOMINAL = the census centre record (P0); "best nominal" = the highest census net among the subset's risk-passing rows
//   (centre net > 0 and envelope pass); the best census net of any row is reported beside it.
// - STRATA of a centre: DE (contains DE), EWA (contains EWA), plain (every member plain), other (none of the three); a
//   centre may hold several; an empty stratum is reported as empty, never filled from another.
import { type Rankable, robustOrder } from '../../../src/multi-security-d1-pool-sd04/strata.ts';
import {
  CAP_EXIT,
  D1_MAXIMUM_HOLD,
  type ExitLot,
  exitCountsOf,
  netPerOccupiedSession
} from '../../../src/multi-security-d1-pool-sd04/reporting.ts';

export const EXPORT_CAP = 200; // 1.0.0 §9.4: ≤ 200 exported C24 leaders and representatives
const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export interface Centre extends Rankable {
  subset: string;
  size: number;
  symbols: readonly string[];
  net: number; // centre net (census)
  held: number; // sessions held (census)
  sessions: number;
  allPlain: boolean;
  strata: readonly string[]; // P1 strata S1–S7 (and global memberships)
  qualified: boolean;
  failed: readonly string[]; // Q1–Q6 failed gates (empty when qualified)
}

// ----- roles and the Pareto set -----

export const ROLES = ['robust-profit', 'actual-profit', 'balanced', 'lower-drawdown'] as const;
export type Role = (typeof ROLES)[number];

export const balancedRatio = (robust: number, p90Dd: number) =>
  p90Dd > 0 ? robust / p90Dd : robust > 0 ? Infinity : robust < 0 ? -Infinity : 0;

const dominates = (a: Centre, b: Centre) => {
  const ge = a.net >= b.net && a.dd <= b.dd && a.p10 >= b.p10 && a.p90Dd <= b.p90Dd;
  const gt = a.net > b.net || a.dd < b.dd || a.p10 > b.p10 || a.p90Dd < b.p90Dd;

  return ge && gt;
};

export const rolesOf = <T extends Centre>(centres: readonly T[]) => {
  const q = robustOrder(centres.filter((c) => c.qualified));
  const pos = new Map(q.map((c, i) => [c.key, i]));
  const pick = (xs: readonly T[], score: (c: T) => number) =>
    xs.reduce<T | null>((best, c) => {
      if (!best) return c;

      const d = cmp(score(c), score(best));

      return d > 0 || (d === 0 && pos.get(c.key)! < pos.get(best.key)!) ? c : best;
    }, null);
  const robustProfit = q[0] ?? null;
  const actualProfit = pick(q, (c) => c.net);
  const balanced = pick(q, (c) => balancedRatio(c.robust, c.p90Dd));
  const floor = robustProfit ? robustProfit.robust - 0.5 * Math.abs(robustProfit.robust) : 0;
  const lowerDrawdown = pick(
    q.filter((c) => c.robust >= floor),
    (c) => -c.p90Dd
  );
  const pareto = q.filter((c) => !q.some((o) => o !== c && dominates(o, c)));
  const holders: Record<Role, T | null> = {
    'robust-profit': robustProfit,
    'actual-profit': actualProfit,
    balanced,
    'lower-drawdown': lowerDrawdown
  };
  const byKey: Record<string, Role[]> = {};

  for (const r of ROLES) if (holders[r]) (byKey[holders[r]!.key] ??= []).push(r);
  return { qualified: q.length, holders, byKey, pareto };
};

// ----- strata -----

export const STRATA = ['DE', 'EWA', 'plain', 'other'] as const;
export type CompStratum = (typeof STRATA)[number];
export const strataOf = (c: { symbols: readonly string[]; allPlain: boolean }): CompStratum[] => {
  const out: CompStratum[] = [];

  if (c.symbols.includes('DE')) out.push('DE');
  if (c.symbols.includes('EWA')) out.push('EWA');
  if (c.allPlain) out.push('plain');
  if (!out.length) out.push('other');
  return out;
};
// the first n qualified centres of each stratum in the robust order (empty strata stay empty)
export const strataLeaders = <T extends Centre>(centres: readonly T[], n: number) => {
  const q = robustOrder(centres.filter((c) => c.qualified));

  return Object.fromEntries(STRATA.map((s) => [s, q.filter((c) => strataOf(c).includes(s)).slice(0, n)])) as Record<
    CompStratum,
    T[]
  >;
};

// ----- subsets: status and rankings -----

export type ChainStatus = 'strict' | 'legacy' | 'unsupported' | 'incomplete' | 'blocked';
export interface NominalBest {
  key: string;
  net: number;
  dd: number;
}
export interface SubsetRow {
  subset: string;
  size: number;
  symbols: readonly string[];
  censusRows: number; // the final cutoff's census rows of the subset
  bestNominal: NominalBest | null; // the best risk-passing census row
  bestAny: NominalBest | null; // the best census row of any risk status
  p1Centres: number;
  tested: number; // P2 centres tested at the final cutoff
  qualifiedCentres: number;
  selected: Centre | null; // the final (C24) selection
  abstention: string | null;
  selectedAt: Record<string, boolean>; // per cutoff: a qualified selection exists
  chain: { status: ChainStatus; net: number | null; markedDd: number | null } | null;
}
export const STATUSES = ['qualified', 'unsupported', 'incomplete', 'nominal-only', 'not evaluated'] as const;
export type SubsetStatus = (typeof STATUSES)[number];

export const statusOf = (r: SubsetRow): SubsetStatus => {
  if (r.censusRows === 0) return 'not evaluated';
  if (!Object.values(r.selectedAt).some(Boolean)) return 'nominal-only';
  if (!r.chain || r.chain.status === 'incomplete' || r.chain.status === 'blocked') return 'incomplete';
  return r.chain.status === 'strict' ? 'qualified' : 'unsupported';
};

const byNominal = (a: SubsetRow, b: SubsetRow) =>
  cmp(b.bestNominal?.net ?? -Infinity, a.bestNominal?.net ?? -Infinity) ||
  cmp(b.bestAny?.net ?? -Infinity, a.bestAny?.net ?? -Infinity) ||
  cmpStr(a.subset, b.subset);

// the complete numbered ranking (rank 1 … n)
export const overallRanking = (rows: readonly SubsetRow[]) => {
  const sel = rows.filter((r) => r.selected);
  const order = robustOrder(sel.map((r) => r.selected!));
  const at = new Map(order.map((c, i) => [c.key, i]));
  const ranked = [
    ...[...sel].sort((a, b) => at.get(a.selected!.key)! - at.get(b.selected!.key)!),
    ...rows.filter((r) => !r.selected).sort(byNominal)
  ];

  return ranked.map((r, i) => ({ rank: i + 1, ...r, status: statusOf(r) }));
};
export type Ranked = ReturnType<typeof overallRanking>[number];

const CHAIN_ORDER: Record<ChainStatus, number> = { strict: 0, legacy: 1, unsupported: 2, incomplete: 3, blocked: 4 };
const productivity = (c: Centre | null) => (c ? netPerOccupiedSession(c.net, c.held) : null);

// the separate rankings of §14 (each a list of subset names in order; ties end on the overall rank)
export const rankingsOf = (ranked: readonly Ranked[]) => {
  const overall = (a: Ranked, b: Ranked) => a.rank - b.rank;
  const selected = ranked.filter((r) => r.selected);

  return {
    overall: ranked.map((r) => r.subset),
    bySize: Object.fromEntries(
      [1, 2, 3, 4, 5].map((k) => [k, ranked.filter((r) => r.size === k).map((r) => r.subset)])
    ) as Record<number, string[]>,
    robust: selected.map((r) => r.subset),
    nominal: [...ranked].sort((a, b) => byNominal(a, b) || overall(a, b)).map((r) => r.subset),
    chronology: ranked
      .filter((r) => r.chain)
      .sort(
        (a, b) =>
          CHAIN_ORDER[a.chain!.status] - CHAIN_ORDER[b.chain!.status] ||
          cmp(b.chain!.net ?? -Infinity, a.chain!.net ?? -Infinity) ||
          overall(a, b)
      )
      .map((r) => r.subset),
    risk: [...selected].sort((a, b) => cmp(a.selected!.p90Dd, b.selected!.p90Dd) || overall(a, b)).map((r) => r.subset),
    productivity: [...selected]
      .sort(
        (a, b) => cmp(productivity(b.selected) ?? -Infinity, productivity(a.selected) ?? -Infinity) || overall(a, b)
      )
      .map((r) => r.subset)
  };
};

export const topLists = (ranked: readonly Ranked[], overallN = 20, perSize = 5) => ({
  overall: ranked.filter((r) => r.selected).slice(0, overallN),
  bySize: Object.fromEntries(
    [1, 2, 3, 4, 5].map((k) => [k, ranked.filter((r) => r.selected && r.size === k).slice(0, perSize)])
  ) as Record<number, Ranked[]>
});

// ----- attrition, failures, correlations -----

export const attritionOf = (ranked: readonly Ranked[]) => {
  const count = (f: (r: Ranked) => boolean) => ranked.filter(f).length;

  return {
    subsets: ranked.length,
    p0: { subsets: count((r) => r.censusRows > 0), rows: ranked.reduce((a, r) => a + r.censusRows, 0) },
    p1: { subsets: count((r) => r.p1Centres > 0), centres: ranked.reduce((a, r) => a + r.p1Centres, 0) },
    p2: {
      subsetsTested: count((r) => r.tested > 0),
      centresTested: ranked.reduce((a, r) => a + r.tested, 0),
      centresQualified: ranked.reduce((a, r) => a + r.qualifiedCentres, 0),
      selected: count((r) => Boolean(r.selected)),
      abstained: count((r) => !r.selected)
    },
    p3: {
      chains: count((r) => Boolean(r.chain)),
      complete: count((r) => Boolean(r.chain) && r.chain!.status !== 'incomplete' && r.chain!.status !== 'blocked'),
      strict: count((r) => r.chain?.status === 'strict'),
      legacy: count((r) => r.chain?.status === 'strict' || r.chain?.status === 'legacy'),
      blocked: count((r) => r.chain?.status === 'blocked')
    },
    status: Object.fromEntries(STATUSES.map((s) => [s, count((r) => r.status === s)])) as Record<SubsetStatus, number>
  };
};

// Q1–Q6 failures of tested, unqualified centres: per gate (a centre counts once per failed gate), single-gate failures
// (near-misses) and multi-gate failures
export const failureTally = (tested: readonly { qualified: boolean; failed: readonly string[] }[]) => {
  const perGate: Record<string, number> = {};
  let single = 0;
  let multiple = 0;
  let unqualified = 0;

  for (const t of tested) {
    if (t.qualified) continue;
    unqualified++;
    for (const g of new Set(t.failed)) perGate[g] = (perGate[g] ?? 0) + 1;
    if (t.failed.length === 1) single++;
    else if (t.failed.length > 1) multiple++;
  }
  return { tested: tested.length, qualified: tested.length - unqualified, unqualified, perGate, single, multiple };
};

// average ranks (ties share the mean position); Spearman's ρ = Pearson on the ranks; null below two pairs or a constant
export const averageRanks = (xs: readonly number[]) => {
  const idx = xs.map((x, i) => ({ x, i })).sort((a, b) => cmp(a.x, b.x) || a.i - b.i);
  const out = new Array<number>(xs.length);

  for (let s = 0; s < idx.length; ) {
    let e = s;

    while (e + 1 < idx.length && idx[e + 1]!.x === idx[s]!.x) e++;
    for (let k = s; k <= e; k++) out[idx[k]!.i] = (s + e) / 2 + 1;
    s = e + 1;
  }
  return out;
};
export const spearman = (xs: readonly number[], ys: readonly number[]) => {
  if (xs.length !== ys.length) throw new Error('spearman: unequal lengths');
  if (xs.length < 2 || [...xs, ...ys].some((v) => !Number.isFinite(v))) return null;

  const rx = averageRanks(xs);
  const ry = averageRanks(ys);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const mx = mean(rx);
  const my = mean(ry);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;

  for (let i = 0; i < rx.length; i++) {
    sxy += (rx[i]! - mx) * (ry[i]! - my);
    sxx += (rx[i]! - mx) ** 2;
    syy += (ry[i]! - my) ** 2;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
};

// ----- trades: exits, holds, contributions, reentry (E2 helpers; the corrected cap-exit counting) -----

export interface Lot extends ExitLot {
  book: string;
  net: number;
  days: number; // calendar days held (record field)
  mae?: number;
}
const median = (xs: readonly number[]) => {
  if (!xs.length) return null;

  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);

  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

export const tradeSummaryOf = (lots: readonly Lot[]) => {
  const exits = exitCountsOf(lots);
  const closed = lots.filter((l) => l.exit !== null);
  const days = closed.map((l) => l.days);
  const books: Record<string, { lots: number; net: number; capExits: number }> = {};

  for (const l of lots) {
    const b = (books[l.book] ??= { lots: 0, net: 0, capExits: 0 });

    b.lots++;
    b.net += l.net;
    if (l.reason === CAP_EXIT) b.capExits++;
  }

  const total = Object.values(books).reduce((a, b) => a + b.net, 0);
  // same-book reentry after an unconditional-maximum-hold exit: the next lot of that book and its calendar gap
  const reentry: { book: string; capExit: string; nextEntry: string | null; gapDays: number | null }[] = [];

  for (const l of lots)
    if (l.reason === CAP_EXIT && l.exit !== null) {
      const next = lots
        .filter((m) => m.book === l.book && m.entry >= l.exit!)
        .sort((a, b) => cmpStr(a.entry, b.entry))[0];

      reentry.push({
        book: l.book,
        capExit: l.exit,
        nextEntry: next?.entry ?? null,
        gapDays: next ? Math.round((Date.parse(next.entry) - Date.parse(l.exit)) / 86_400_000) : null
      });
    }
  return {
    lots: lots.length,
    exits,
    capExits: exits.capExits,
    d1MaximumHold: exits.d1MaximumHold,
    holdDays: {
      unit: 'calendar days',
      closed: days.length,
      mean: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
      median: median(days),
      max: days.length ? Math.max(...days) : null
    },
    books: Object.fromEntries(
      Object.entries(books)
        .sort(([a], [b]) => cmpStr(a, b))
        .map(([k, v]) => [k, { ...v, netShare: total !== 0 ? v.net / total : null }])
    ),
    reentryAfterCap: reentry,
    d1MaximumHoldReason: D1_MAXIMUM_HOLD
  };
};

// ----- the C24 export subjects (predeclared; ≤ 200; each a tested C24 P2 centre with its detail hash) -----

export interface ExportInput {
  ranked: readonly Ranked[]; // the final cutoff's overall ranking
  centres: readonly Centre[]; // every tested C24 P2 centre (qualified or not)
}
// priority groups, deduplicated in this order (a subject keeps every reason): 1 the four role holders; 2 the top 20
// overall; 3 the top 5 per size; 4 the top 3 per composition stratum (DE, EWA, plain, other); 5 the Pareto set (robust
// order, ≤ 20); 6 the C24 selections of the 10 best chronology subsets (strict, then legacy, by chained net); 7 the top 5
// qualified centres holding S6 (rescue), S7 (control), S4 (plain) each; 8 the 10 best near-misses (tested, unqualified,
// exactly one failed gate; robust order); 9 per size the median-ranked selected subset (a weaker representative).
// Truncated at 200 in that order; the omitted count is reported.
export const exportSubjects = ({ ranked, centres }: ExportInput, cap = EXPORT_CAP) => {
  const out = new Map<string, { key: string; subset: string; reasons: string[] }>();
  const add = (c: Centre | null | undefined, why: string) => {
    if (!c) return;

    const e = out.get(c.key) ?? { key: c.key, subset: c.subset, reasons: [] };

    if (!e.reasons.includes(why)) e.reasons.push(why);
    out.set(c.key, e);
  };
  const roles = rolesOf(centres);
  const q = robustOrder(centres.filter((c) => c.qualified));

  for (const r of ROLES) add(roles.holders[r], `role: ${r}`);

  const tops = topLists(ranked);

  tops.overall.forEach((r) => add(r.selected, 'top 20 overall'));
  for (const k of [1, 2, 3, 4, 5]) tops.bySize[k]!.forEach((r) => add(r.selected, `top 5 of size ${k}`));
  for (const [s, cs] of Object.entries(strataLeaders(centres, 3))) cs.forEach((c) => add(c, `top 3 of stratum ${s}`));
  roles.pareto.slice(0, 20).forEach((c) => add(c, 'Pareto set'));
  ranked
    .filter((r) => r.chain && (r.chain.status === 'strict' || r.chain.status === 'legacy') && r.selected)
    .sort(
      (a, b) =>
        CHAIN_ORDER[a.chain!.status] - CHAIN_ORDER[b.chain!.status] ||
        cmp(b.chain!.net ?? -Infinity, a.chain!.net ?? -Infinity) ||
        a.rank - b.rank
    )
    .slice(0, 10)
    .forEach((r) => add(r.selected, `chronology leader (${r.chain!.status})`));
  for (const [s, label] of [
    ['S6', 'rescue'],
    ['S7', 'control'],
    ['S4', 'plain stratum S4']
  ] as const)
    q.filter((c) => c.strata.includes(s))
      .slice(0, 5)
      .forEach((c) => add(c, `top 5 ${label}`));
  robustOrder(centres.filter((c) => !c.qualified && c.failed.length === 1))
    .slice(0, 10)
    .forEach((c) => add(c, `near-miss (${c.failed[0]})`));
  for (const k of [1, 2, 3, 4, 5]) {
    const sel = ranked.filter((r) => r.selected && r.size === k);

    add(sel[Math.floor((sel.length - 1) / 2)]?.selected, `median representative of size ${k}`);
  }

  const all = [...out.values()];

  return { subjects: all.slice(0, cap), omitted: Math.max(0, all.length - cap) };
};
