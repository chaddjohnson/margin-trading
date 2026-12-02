// The selection rules (PROTOCOL.md §10), frozen before any search, and the stage-2 refinement plan (§7.3). Every rule reads
// ONLY a cutoff's training evidence (qualify.ts Evidence: the centre and its detailed replay on the cutoff's door, the
// selection family, the gates); none reads a confirmation family for ranking or a later slice.
//
// THE PRIMARY RULE (brief §6.1: "maximize robust net P&L after costs and interest, under the three pilot risk caps … if
// absent, prespecify a deterministic ordering by qualification/feasibility, robust net profit, lower banked and marked
// drawdown, lower principal loss, then stable phenotype identifier"): the ROBUST-PROFIT role — among the Q1–Q6 qualified
// members of a symbol, the highest SELECTION robust net (½ median + ½ p10 of the 2 × 128 selection draws); ties: lower
// centre banked-capital DD (liquidation basis, the gated one), lower centre marked DD, lower centre maximum funded-trade
// principal loss (liquidation basis), then the canonical configuration id (riskId2), then the label.
// A symbol WITHOUT a qualified member has no primary; its DIAGNOSTIC candidate (brief §6.2: "a clearly labeled diagnostic
// candidate from the prespecified training ranking … even if infeasible") is the first member of the same ordering over
// ALL its members with "qualification/feasibility" measured by the number of failed gates (fewest first).
// ROLES (standard §2.3, on the qualified members; selection families): actual-profit = the highest centre net (ties:
// higher selection robust, lower centre DD, label: NL0's original order); robust-profit = the primary; balanced = the
// highest selection robust ÷ selection p90 DD; lower-drawdown = the lowest selection p90 DD among members whose selection
// robust ≥ 50 % of the PRIMARY's. Pareto set on centre net, centre DD, selection p10, selection p90 DD.
// ALTERNATES (brief §6.2, up to two "genuinely distinct robust alternatives"): the actual-profit holder, then the balanced
// holder, then the lower-drawdown holder, then the robust ordering — each kept only if its funded-lot ledger (centre
// signature) differs from every earlier pick; at most two.
import { actualProfitOrder } from '../vg-l0-full-joint/qualify.ts';
import type { Evidence } from './qualify.ts';
import { cellOf, families, protectedFamily } from './space.ts';
import { maxAlternates, refineQuota, replicates } from './budget.ts';

const byLabel = (a: Evidence, b: Evidence) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// the centre's gated envelope values (liquidation basis) — the evidence always carries the envelope (risk: true)
export const centreBd = (e: Evidence) => e.envelope.centre.bankedDdLiquidation;
export const centrePl = (e: Evidence) => e.envelope.centre.principalLossLiquidation;

// THE ordering (qualified first by failed-gate count, then robust net, BD, DD, PL, id, label)
export const robustOrder = (ev: readonly Evidence[]): Evidence[] =>
  [...ev].sort(
    (a, b) =>
      cmp(a.failed.length, b.failed.length) ||
      cmp(b.select.robust, a.select.robust) ||
      cmp(centreBd(a), centreBd(b)) ||
      cmp(a.centre.dd, b.centre.dd) ||
      cmp(centrePl(a), centrePl(b)) ||
      cmpStr(a.id, b.id) ||
      byLabel(a, b)
  );

export const primaryOf = (ev: readonly Evidence[]) => {
  const first = robustOrder(ev)[0];

  return first?.qualified ? first : null;
};
export const diagnosticOf = (ev: readonly Evidence[]) => {
  if (primaryOf(ev)) return null;
  return robustOrder(ev)[0] ?? null;
};

export interface Roles {
  set: string;
  members: number;
  qualified: number;
  roles: Record<'robust-profit' | 'actual-profit' | 'balanced' | 'lower-drawdown', string | null>;
  pareto: string[];
  reason: string;
}

export const rolesOf = (set: string, ev: readonly Evidence[]): Roles => {
  const q = ev.filter((e) => e.qualified);

  if (!q.length)
    return {
      set,
      members: ev.length,
      qualified: 0,
      roles: { 'robust-profit': null, 'actual-profit': null, balanced: null, 'lower-drawdown': null },
      pareto: [],
      reason: 'no qualified member: no primary'
    };

  const primary = primaryOf(q)!;
  const top = (actualProfitOrder(q as never) as unknown as Evidence[])[0]!;
  const balanced = [...q].sort(
    (a, b) =>
      b.select.robust / Math.max(1, b.select.p90Dd) - a.select.robust / Math.max(1, a.select.p90Dd) || byLabel(a, b)
  )[0]!;
  const lower =
    [...q]
      .filter((e) => e.select.robust >= 0.5 * primary.select.robust)
      .sort((a, b) => a.select.p90Dd - b.select.p90Dd || byLabel(a, b))[0] ?? null;
  const dominated = (a: Evidence, b: Evidence) =>
    b.centre.net >= a.centre.net &&
    b.centre.dd <= a.centre.dd &&
    b.select.p10 >= a.select.p10 &&
    b.select.p90Dd <= a.select.p90Dd &&
    (b.centre.net > a.centre.net ||
      b.centre.dd < a.centre.dd ||
      b.select.p10 > a.select.p10 ||
      b.select.p90Dd < a.select.p90Dd);

  return {
    set,
    members: ev.length,
    qualified: q.length,
    roles: {
      'robust-profit': primary.label,
      'actual-profit': top.label,
      balanced: balanced.label,
      'lower-drawdown': lower?.label ?? null
    },
    pareto: q
      .filter((a) => !q.some((b) => b !== a && dominated(a, b)))
      .map((e) => e.label)
      .sort(),
    reason: `${q.length} qualified of ${ev.length}`
  };
};

// the primary and up to two alternates with distinct funded-lot ledgers
export const finalistsOf = (ev: readonly Evidence[]) => {
  const q = ev.filter((e) => e.qualified);
  const primary = primaryOf(q);

  if (!primary) return [];

  const roles = rolesOf('finalists', q).roles;
  const picks: { key: string; why: string; label: string; signature: string }[] = [];
  const add = (e: Evidence | null | undefined, why: string) => {
    if (!e || picks.length >= 1 + maxAlternates) return;
    if (picks.some((p) => p.label === e.label || p.signature === e.centre.signature)) return;
    picks.push({
      key: picks.length === 0 ? 'P' : `A${picks.length}`,
      why,
      label: e.label,
      signature: e.centre.signature
    });
  };
  const byL = (l: string | null) => (l ? q.find((x) => x.label === l) : null);

  add(primary, 'primary (robust-profit rule)');
  add(byL(roles['actual-profit']), 'alternate: actual-profit role');
  add(byL(roles.balanced), 'alternate: balanced role');
  add(byL(roles['lower-drawdown']), 'alternate: lower-drawdown role');
  for (const e of robustOrder(q)) add(e, 'alternate: next in the robust ordering with a distinct ledger');
  return picks;
};

// ----- populations: the symbol's members (THE procedure) and the report-only plain-D1 sub-population -----

export type PopulationName = 'D' | 'D-A';
export const populationNames: readonly PopulationName[] = ['D', 'D-A'];
export const populations: Record<PopulationName, (e: Evidence) => boolean> = {
  D: (e) => e.arm === 'D' && e.stage !== 'control',
  'D-A': (e) => e.arm === 'D' && e.stage !== 'control' && e.d1Structure === 'A0'
};
export const populationLabel: Record<PopulationName, string> = {
  D: 'the symbol’s D1 standalone members (THE procedure: every cell, the robust-profit primary)',
  'D-A':
    'plain D1 — family A (no optional RC 1 / RC 2 control) without the decline gate: report-only secondary procedure; never nominates'
};

export const selectionSummary = (e: Evidence) => ({
  symbol: e.symbol,
  label: e.label,
  id: e.id,
  stage: e.stage,
  cell: e.cell,
  d1Structure: e.d1Structure,
  activation: e.activation,
  qualified: e.qualified,
  failed: e.failed,
  reasons: e.reasons,
  centreNet: e.centre.net,
  centreDd: e.centre.dd,
  centreBdLiq: centreBd(e),
  centrePlLiq: centrePl(e),
  selectRobust: e.select.robust,
  selectP10: e.select.p10,
  selectP90Dd: e.select.p90Dd,
  confirmP10: e.confirm.p10,
  confirmP90Dd: e.confirm.p90Dd,
  confirmP90BdLiq: e.envelope.confirm.bankedDd.liquidation.p90,
  confirmP90PlLiq: e.envelope.confirm.principalLoss.liquidation.p90,
  lots: e.centre.lots,
  secondary35: e.secondary35.qualified,
  confirmBreachShare40: e.policyTail.confirm.markedDd.share,
  confirmBreachSharePl25: e.policyTail.confirm.principalLossLiq.share,
  confirmBreachShareBd25: e.policyTail.confirm.bankedDdLiq.share,
  signature: e.centre.signature
});

// ----- the stage-2 refinement plan (PROTOCOL.md §7.3), from a symbol's BROAD evidence only -----
// P9-MSFT's refineCells for arm D, unchanged (profit 4, robust 4, lower drawdown 2, balanced 2, then the coverage
// safeguards — every D1 family, the gate both ways, a protective stop — then the remaining qualified cells by best centre
// net; quota 8). Each refined cell is seeded by ≤ 24 of its qualified broad members in NL0's original order.

export interface RefinePlan {
  cells: { cell: string; why: string[]; seeds: string[]; focus: string[] }[];
  eligible: number;
  quota: number;
}

const balancedOf = (e: Evidence) => e.select.robust / Math.max(1, e.select.p90Dd);

export const refineCells = (broad: readonly Evidence[]): RefinePlan => {
  const quota = refineQuota;
  const qualified = broad.filter((e) => e.qualified && e.arm === 'D');
  const byCell = new Map<string, Evidence[]>();

  for (const e of qualified) byCell.set(e.cell, [...(byCell.get(e.cell) ?? []), e]);

  const eligible = [...byCell.keys()].sort();
  const bestOf = (cell: string, score: (e: Evidence) => number) => Math.max(...byCell.get(cell)!.map(score));
  const chosen = new Map<string, string[]>();
  const add = (cell: string, why: string) => {
    if (chosen.has(cell)) chosen.get(cell)!.push(why);
    else if (chosen.size < quota) chosen.set(cell, [why]);
  };
  const ranked = (score: (e: Evidence) => number, filter: (c: string) => boolean = () => true) =>
    eligible.filter(filter).sort((a, b) => bestOf(b, score) - bestOf(a, score) || (a < b ? -1 : 1));
  const take = (list: string[], n: number, why: string) => {
    let k = 0;

    for (const c of list) {
      if (k >= n) break;
      if (chosen.has(c)) continue;
      add(c, why);
      k++;
    }
  };
  const topRobust = Math.max(-Infinity, ...qualified.map((e) => e.select.robust));

  take(
    ranked((e) => e.centre.net),
    4,
    'profit: best qualified centre net'
  );
  take(
    ranked((e) => e.select.robust),
    4,
    'robust: best qualified selection robust net'
  );
  take(
    ranked(
      (e) => (e.select.robust >= 0.5 * topRobust ? -e.select.p90Dd : -Infinity),
      (c) => byCell.get(c)!.some((e) => e.select.robust >= 0.5 * topRobust)
    ),
    2,
    'lower drawdown: lowest selection p90 DD with robust ≥ 50% of the best'
  );
  take(ranked(balancedOf), 2, 'balanced: best qualified selection robust ÷ selection p90 DD');

  const coverWith = (pred: (cell: string) => boolean, why: string) => {
    if ([...chosen.keys()].some(pred)) return;
    take(
      ranked((e) => e.centre.net, pred),
      1,
      why
    );
  };
  const d1Of = (c: string) => cellOf(c).d1;

  for (const f of families) coverWith((c) => d1Of(c)!.family === f, `coverage: D1 family ${f}`);
  coverWith((c) => d1Of(c)!.gate, 'coverage: decline gate ON');
  coverWith((c) => !d1Of(c)!.gate, 'coverage: decline gate OFF');
  coverWith((c) => protectedFamily(d1Of(c)!.family), 'coverage: a protective stop');
  take(
    ranked((e) => e.centre.net),
    quota,
    'quota: remaining qualified cells by best centre net'
  );

  const cells = [...chosen.entries()].map(([cell, why]) => {
    const own = byCell.get(cell)!;
    const order = actualProfitOrder(own as never) as unknown as Evidence[];
    const robust = [...own].sort((a, b) => b.select.robust - a.select.robust || byLabel(a, b))[0];
    const focus = [...new Set([order[0]?.label, robust?.label].filter((x): x is string => Boolean(x)))];

    return { cell, why, seeds: order.slice(0, replicates.refineSeeds).map((e) => e.label), focus };
  });

  return { cells, eligible: eligible.length, quota };
};
