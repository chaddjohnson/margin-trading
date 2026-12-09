// MSD1-SD03 selection, phenotype bank and refinement plan (PROTOCOL.md §10), frozen before any official evaluation. Every
// rule reads ONLY a cutoff's training evidence (qualify.ts Evidence on the cutoff's door): the centre, its detailed
// replay, the SELECTION family (2 × 128) and the Q1–Q6 verdict. The confirmation family (3 × 128) decides qualification
// (Q3, Q4) and NOTHING else: no ranking, tie, role, bank or refinement input reads it.
//
// ROBUST LEADER (brief §3): among the qualified members, the robust net R = ½ P50 + ½ P10 of the selection draws
// (A01's select.robust). The near-equivalence band = members with R ≥ R* − 2 % · |R*| (R* = the best R). Inside the band
// the SELECTION-ONLY lower-tail criterion decides: the highest selection P10 net; then the lower selection p90 marked DD,
// the lower centre banked-capital DD (liquidation), the lower centre marked DD, the lower centre principal loss
// (liquidation), the fewer active inputs (complexity), the canonical id, the label. Outside the band: R descending, then
// the same ties. A symbol without a qualified member ABSTAINS at that cutoff (no leader; never a relaxed cap).
//
// THE BANK (3–5 useful, distinct representatives; none invented): in this order, each the first member of its role's
// ordering whose id AND funded-lot ledger (centre signature) differ from every earlier pick:
//   1 robust-leader        the leader;
//   2 frequent-recovery    qualified, R ≥ 50 % of the leader's R, average hold (centre sessions held ÷ funded lots)
//                          ≤ ⅔ of the leader's: the robust ordering;
//   3 extended-recovery    qualified, R ≥ 50 % of the leader's, average hold ≥ 1.5 × the leader's: the robust ordering;
//   4 lower-risk           qualified, R ≥ 50 % of the leader's, selection p90 marked DD below the leader's: the lowest
//                          selection p90 DD, then R descending, then the robust ordering's ties;
//   5 plain-d1             qualified plain phenotypes (family A, no gate, cap OFF, emergency OFF): the robust ordering
//                          (when the leader is itself plain the role is reported as filled by the leader).
// A role without an eligible distinct member is a reported SHORTFALL. The bank never exceeds 5.
// DIAGNOSTIC SEED BANK (report-only; never advanced automatically): the first 3 NON-qualified members of A01's ordering
// (fewest failed gates, then R, BD, DD, PL, id, label) with distinct ledgers, labelled non-qualified.
import type { Evidence } from './qualify.ts';
import { actualProfitOrder } from '../vg-l0-full-joint/qualify.ts';
import { PLAIN_CELL, cellOf, families, protectedFamily } from './space.ts';
import { refineQuotaFull, replicates } from './budget.ts';

const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export const centreBd = (e: Evidence) => e.envelope.centre.bankedDdLiquidation;
export const centrePl = (e: Evidence) => e.envelope.centre.principalLossLiquidation;
export const avgHold = (e: Evidence) => (e.centre.lots > 0 ? e.centre.sessionsHeld / e.centre.lots : Infinity);
export const BAND = 0.02;

const ties = (a: Evidence, b: Evidence) =>
  cmp(a.select.p90Dd, b.select.p90Dd) ||
  cmp(centreBd(a), centreBd(b)) ||
  cmp(a.centre.dd, b.centre.dd) ||
  cmp(centrePl(a), centrePl(b)) ||
  cmp(a.activeInputs, b.activeInputs) ||
  cmpStr(a.id, b.id) ||
  cmpStr(a.label, b.label);

// THE robust ordering of a set of QUALIFIED members (the band rule)
export const robustOrder = (q: readonly Evidence[]): Evidence[] => {
  if (!q.length) return [];

  const best = Math.max(...q.map((e) => e.select.robust));
  const floor = best - BAND * Math.abs(best);
  const inBand = (e: Evidence) => e.select.robust >= floor;

  return [...q].sort(
    (a, b) =>
      cmp(inBand(a) ? 0 : 1, inBand(b) ? 0 : 1) ||
      (inBand(a) && inBand(b) ? cmp(b.select.p10, a.select.p10) : cmp(b.select.robust, a.select.robust)) ||
      ties(a, b)
  );
};

// A01's ordering over all members (qualified first by failed-gate count) — the diagnostic seed bank's
export const a01Order = (ev: readonly Evidence[]): Evidence[] =>
  [...ev].sort(
    (a, b) =>
      cmp(a.failed.length, b.failed.length) ||
      cmp(b.select.robust, a.select.robust) ||
      cmp(centreBd(a), centreBd(b)) ||
      cmp(a.centre.dd, b.centre.dd) ||
      cmp(centrePl(a), centrePl(b)) ||
      cmpStr(a.id, b.id) ||
      cmpStr(a.label, b.label)
  );

export const leaderOf = (ev: readonly Evidence[]) => robustOrder(ev.filter((e) => e.qualified))[0] ?? null;

export type Role = 'robust-leader' | 'frequent-recovery' | 'extended-recovery' | 'lower-risk' | 'plain-d1';
export const ROLES: readonly Role[] = [
  'robust-leader',
  'frequent-recovery',
  'extended-recovery',
  'lower-risk',
  'plain-d1'
];

export interface BankPick {
  role: Role;
  label: string;
  id: string;
  signature: string;
  why: string;
}
export interface Bank {
  members: number;
  qualified: number;
  leader: string | null;
  picks: BankPick[];
  shortfalls: { role: Role; reason: string }[];
  alsoFilled: { role: Role; by: string }[]; // a role whose best member is an earlier pick (reported, not duplicated)
  diagnostic: { label: string; id: string; failed: string[]; reasons: string[] }[];
  abstain: boolean;
}

export const bankOf = (ev: readonly Evidence[]): Bank => {
  const q = ev.filter((e) => e.qualified);
  const order = robustOrder(q);
  const leader = order[0] ?? null;
  const picks: BankPick[] = [];
  const shortfalls: Bank['shortfalls'] = [];
  const alsoFilled: Bank['alsoFilled'] = [];
  const distinct = (e: Evidence) => !picks.some((p) => p.id === e.id || p.signature === e.centre.signature);
  const take = (role: Role, list: readonly Evidence[], why: string, empty: string) => {
    const e = list.find(distinct);

    if (e) {
      picks.push({ role, label: e.label, id: e.id, signature: e.centre.signature, why });
      return;
    }

    const same = list[0];

    if (same)
      alsoFilled.push({
        role,
        by: picks.find((p) => p.id === same.id || p.signature === same.centre.signature)!.label
      });
    else shortfalls.push({ role, reason: empty });
  };
  const diagnostic = (() => {
    const out: Bank['diagnostic'] = [];
    const seen = new Set<string>();

    for (const e of a01Order(ev.filter((x) => !x.qualified))) {
      if (out.length >= 3) break;
      if (seen.has(e.centre.signature) || seen.has(e.id)) continue;
      seen.add(e.centre.signature);
      seen.add(e.id);
      out.push({ label: e.label, id: e.id, failed: e.failed, reasons: e.reasons });
    }
    return out;
  })();

  if (!leader)
    return {
      members: ev.length,
      qualified: 0,
      leader: null,
      picks: [],
      shortfalls: ROLES.map((role) => ({ role, reason: 'no qualified member: the symbol abstains at this cutoff' })),
      alsoFilled: [],
      diagnostic,
      abstain: true
    };

  const R = leader.select.robust;
  const useful = (e: Evidence) => e.select.robust >= 0.5 * R;
  const h = avgHold(leader);

  take('robust-leader', [leader], 'the band rule: best selection P10 among R within 2 % of the best', '');
  take(
    'frequent-recovery',
    order.filter((e) => useful(e) && avgHold(e) <= (2 / 3) * h),
    'shorter occupancy: average hold ≤ ⅔ of the leader’s, R ≥ 50 % of the leader’s (robust ordering)',
    'no distinct qualified member with average hold ≤ ⅔ of the leader’s and R ≥ 50 % of the leader’s'
  );
  take(
    'extended-recovery',
    order.filter((e) => useful(e) && avgHold(e) >= 1.5 * h),
    'longer occupancy: average hold ≥ 1.5 × the leader’s, R ≥ 50 % of the leader’s (robust ordering)',
    'no distinct qualified member with average hold ≥ 1.5 × the leader’s and R ≥ 50 % of the leader’s'
  );
  take(
    'lower-risk',
    order
      .filter((e) => useful(e) && e.select.p90Dd < leader.select.p90Dd)
      .sort((a, b) => cmp(a.select.p90Dd, b.select.p90Dd) || cmp(b.select.robust, a.select.robust) || ties(a, b)),
    'the lowest selection p90 marked DD below the leader’s, R ≥ 50 % of the leader’s',
    'no distinct qualified member with a lower selection p90 DD and R ≥ 50 % of the leader’s'
  );
  take(
    'plain-d1',
    robustOrder(q.filter((e) => e.plainPhenotype)),
    'the best qualified plain-D1 phenotype (family A, no gate, cap OFF, emergency OFF; robust ordering)',
    'no qualified plain-D1 phenotype'
  );

  return {
    members: ev.length,
    qualified: q.length,
    leader: leader.label,
    picks,
    shortfalls,
    alsoFilled,
    diagnostic,
    abstain: false
  };
};

export const selectionSummary = (e: Evidence) => ({
  symbol: e.symbol,
  label: e.label,
  id: e.id,
  stage: e.stage,
  cell: e.cell,
  laneCell: e.laneCell,
  d1Structure: e.d1Structure,
  activation: e.activation,
  cap: e.cap,
  emergency: e.emergency,
  plainPhenotype: e.plainPhenotype,
  qualified: e.qualified,
  failed: e.failed,
  reasons: e.reasons,
  centreNet: e.centre.net,
  centreDd: e.centre.dd,
  centreBdLiq: centreBd(e),
  centrePlLiq: centrePl(e),
  lots: e.centre.lots,
  avgHoldSessions: avgHold(e),
  interest: e.centre.interest,
  costs: e.centre.costs,
  selectRobust: e.select.robust,
  selectMedian: e.select.median,
  selectP10: e.select.p10,
  selectP90Dd: e.select.p90Dd,
  confirmRobust: e.confirm.robust,
  confirmP10: e.confirm.p10,
  confirmP90Dd: e.confirm.p90Dd,
  confirmP90BdLiq: e.envelope.confirm.bankedDd.liquidation.p90,
  confirmP90PlLiq: e.envelope.confirm.principalLoss.liquidation.p90,
  secondary35: e.secondary35.qualified,
  confirmBreachShare40: e.policyTail.confirm.markedDd.share,
  signature: e.centre.signature
});

// ----- the refinement plan (from a symbol's BROAD evidence only) -----
// The PLAIN cell is ALWAYS refined (the protected lane): seeds = its broad members in A01's ordering (qualified first,
// then the fewest failed gates) — up to 24. The full cells: A01's refineCells rule (profit 4, robust 4, lower drawdown 2,
// balanced 2, the coverage safeguards — every D1 family, the gate both ways, a protective stop — then the remaining
// qualified cells by best centre net) with quota 5 over the qualified members of the FULL lanes (laneCell D.<f><g>);
// each refined full cell seeded by ≤ 24 of its qualified broad members in NL0's original order (actual-profit).

export interface RefinePlan {
  cells: { cell: string; why: string[]; seeds: string[]; focus: string[] }[];
  eligible: number;
  quota: number;
}

const balancedOf = (e: Evidence) => e.select.robust / Math.max(1, e.select.p90Dd);

export const refineCells = (broad: readonly Evidence[]): RefinePlan => {
  const quota = refineQuotaFull;
  const full = broad.filter((e) => e.laneCell !== PLAIN_CELL);
  const qualified = full.filter((e) => e.qualified);
  const byCell = new Map<string, Evidence[]>();

  for (const e of qualified) byCell.set(e.laneCell!, [...(byCell.get(e.laneCell!) ?? []), e]);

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
  const d1Of = (c: string) => cellOf(c).d1!;

  for (const f of families) coverWith((c) => d1Of(c).family === f, `coverage: D1 family ${f}`);
  coverWith((c) => d1Of(c).gate, 'coverage: decline gate ON');
  coverWith((c) => !d1Of(c).gate, 'coverage: decline gate OFF');
  coverWith((c) => protectedFamily(d1Of(c).family), 'coverage: a protective stop');
  take(
    ranked((e) => e.centre.net),
    quota,
    'quota: remaining qualified cells by best centre net'
  );

  const cells = [...chosen.entries()].map(([cell, why]) => {
    const own = byCell.get(cell)!;
    const order = actualProfitOrder(own as never) as unknown as Evidence[];
    const robust = [...own].sort((a, b) => b.select.robust - a.select.robust || cmpStr(a.label, b.label))[0];
    const focus = [...new Set([order[0]?.label, robust?.label].filter((x): x is string => Boolean(x)))];

    return { cell, why, seeds: order.slice(0, replicates.refineSeeds).map((e) => e.label), focus };
  });

  // the protected plain cell
  const plain = a01Order(broad.filter((e) => e.laneCell === PLAIN_CELL));

  if (plain.length) {
    const qualifiedPlain = plain.filter((e) => e.qualified);
    const robust = [...(qualifiedPlain.length ? qualifiedPlain : plain)].sort(
      (a, b) => b.select.robust - a.select.robust || cmpStr(a.label, b.label)
    )[0]!;
    const top = plain[0]!;

    cells.push({
      cell: PLAIN_CELL,
      why: ['protected plain-D1 lane (always refined)'],
      seeds: plain.slice(0, replicates.refineSeeds).map((e) => e.label),
      focus: [...new Set([top.label, robust.label])]
    });
  }

  return { cells, eligible: eligible.length, quota };
};
