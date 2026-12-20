// MSD1-A05A selection and qualification (PROTOCOL.md §8.2–§8.5 with AMENDMENTS A1) — the TypeScript implementation used
// by the job flow. tools/multi-security-d1-pool/a05a/selection.py is the independent Python reference: the sealing step
// recomputes every list, verdict and primary with it and blocks on any disagreement (two implementations, one rule).
//   robustOrder   band R ≥ R* − 2 %·|R*| first by selection P10 desc, the rest by R desc; ties: selection P90 marked DD,
//                 centre banked DD (liq.), centre marked DD, centre principal loss (liq.), active inputs, id, key (asc)
//   confirmList   the first 10 of the robust order over the composition's 30 selection-ranked centres; the plain arm's
//                 first centre is always listed (it replaces the 10th when absent)
//   qualify       Q1–Q6 (re-40-25-25@1.0.0; unrounded confirmation P90 / P10; detail identity)
//   primary       A1: the first of the robust order RECOMPUTED over the QUALIFIED confirmed centres; none = abstain
//   armLeaders    D-R1 §5 supplementary (report-only, segregated): per arm, the first of the robust order recomputed over
//                 that arm's qualified confirmed centres — never changes the pooled primary
import { LIMITS } from './context.ts';
import type { Arm } from './context.ts';

export const BAND = 0.02;
export const K_CONFIRM = 10;

export interface Ranked {
  id: string;
  key: string;
  arm: Arm;
  selR: number;
  selP10: number;
  selP90Dd: number;
  centreBankedDd: number;
  centreMarkedDd: number;
  centrePrincipalLoss: number;
  activeInputs: number;
}

const cmp = (a: number | string, b: number | string) => (a > b ? 1 : a < b ? -1 : 0);
const ties = (a: Ranked, b: Ranked) =>
  cmp(a.selP90Dd, b.selP90Dd) ||
  cmp(a.centreBankedDd, b.centreBankedDd) ||
  cmp(a.centreMarkedDd, b.centreMarkedDd) ||
  cmp(a.centrePrincipalLoss, b.centrePrincipalLoss) ||
  cmp(a.activeInputs, b.activeInputs) ||
  cmp(a.id, b.id) ||
  cmp(a.key, b.key);

export const robustOrder = <T extends Ranked>(cs: readonly T[]): T[] => {
  if (!cs.length) return [];

  const best = Math.max(...cs.map((c) => c.selR));
  const floor = best - BAND * Math.abs(best);
  const inBand = (c: T) => c.selR >= floor;

  return [...cs].sort(
    (a, b) =>
      cmp(inBand(a) ? 0 : 1, inBand(b) ? 0 : 1) ||
      (inBand(a) && inBand(b) ? cmp(b.selP10, a.selP10) : cmp(b.selR, a.selR)) ||
      ties(a, b)
  );
};

export const confirmList = <T extends Ranked>(cs: readonly T[], k = K_CONFIRM): T[] => {
  const order = robustOrder(cs);
  const out = order.slice(0, k);
  const plain = order.find((c) => c.arm === 'plain');

  if (plain && !out.some((c) => c.arm === 'plain')) return [...out.slice(0, k - 1), plain];
  return out;
};

export interface Evidence {
  centre: { net: number; markedDd: number; principalLoss: number; bankedDd: number };
  confirm: { p90MarkedDd: number; p90PrincipalLoss: number; p90BankedDd: number; p10Net: number };
  stress10: { net: number; pass: boolean };
  fundedBooks: number;
  books: number;
  detailIdentity: boolean;
}

export interface Verdict {
  qualified: boolean;
  gates: Record<'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6', boolean>;
  failed: string[];
  detailIdentity: boolean;
}

export class EvidenceError extends Error {
  readonly exitCode = 5;
}
const count = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

// detailIdentity must be a recorded verdict and the book counts sane (books ≥ 1, 0 ≤ funded ≤ books): otherwise the
// evidence cannot be qualified at all (EvidenceError blocks the job; review 2: absent detailIdentity and 0 of 0 books
// qualified)
export const qualify = (e: Evidence): Verdict => {
  if (typeof (e as { detailIdentity?: unknown }).detailIdentity !== 'boolean')
    throw new EvidenceError('evidence without a detailIdentity verdict: blocked');
  if (!count(e.books) || e.books < 1 || !count(e.fundedBooks) || e.fundedBooks < 0 || e.fundedBooks > e.books)
    throw new EvidenceError(`evidence books ${String(e.books)} / funded ${String(e.fundedBooks)}: blocked`);
  const ce = e.centre;
  const cf = e.confirm;
  const gates = {
    Q1: ce.net > 0,
    Q2: ce.markedDd <= LIMITS.markedDd && ce.principalLoss <= LIMITS.principalLoss && ce.bankedDd <= LIMITS.bankedDd,
    Q3:
      cf.p90MarkedDd <= LIMITS.markedDd &&
      cf.p90PrincipalLoss <= LIMITS.principalLoss &&
      cf.p90BankedDd <= LIMITS.bankedDd,
    Q4: cf.p10Net > 0,
    Q5: e.stress10.net > 0 && e.stress10.pass,
    Q6: e.fundedBooks === e.books
  };

  return {
    qualified: Object.values(gates).every(Boolean) && e.detailIdentity === true,
    gates,
    failed: Object.entries(gates)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    detailIdentity: e.detailIdentity
  };
};

export const primary = <T extends Ranked>(confirmed: readonly T[], verdicts: Record<string, Verdict>) => {
  const order = robustOrder(confirmed.filter((c) => verdicts[c.id]?.qualified));

  return { primary: order[0] ?? null, order };
};

// Brief 2026-12-19 §5 supplementary within-arm leader confirmation (report-only, segregated): each arm is ranked within
// its OWN ten with its own band; its pre-confirmation leader is confirmed separately when absent from the pooled ten
// (evidence is reused only for a leader that IS in the pooled ten: same job, same confirmation families). The pooled
// list, verdicts and primary are computed without it and never read it.
export const ARMS_ORDER: readonly Arm[] = ['seeded', 'unseeded', 'plain'];

export const armLeaderSupplement = <T extends Ranked>(pool: readonly T[], pooledIds: readonly string[]): T[] =>
  ARMS_ORDER.flatMap((arm) => {
    const leader = robustOrder(pool.filter((c) => c.arm === arm))[0];

    return leader && !pooledIds.includes(leader.id) ? [leader] : [];
  });

export type LeaderStatus = 'qualified' | 'failed' | 'unconfirmed' | 'abstained';

// the report: per arm, the within-arm leader and its status (from the pooled evidence when it is pooled, else from the
// supplementary record), next to the pooled arm representative (the arm's first qualified centre in the pooled order)
export const armLeaderReport = <T extends Ranked>(
  pool: readonly T[],
  pooled: readonly T[],
  verdicts: Record<string, Verdict>, // pooled confirmations
  supplementary: Record<string, Verdict | null> // supplementary confirmations (null: not confirmed)
) =>
  ARMS_ORDER.map((arm) => {
    const leader = robustOrder(pool.filter((c) => c.arm === arm))[0] ?? null;
    const inPooled = Boolean(leader && pooled.some((c) => c.id === leader.id));
    const v = leader ? (inPooled ? verdicts[leader.id] : supplementary[leader.id]) : null;
    const status: LeaderStatus = !leader
      ? 'abstained'
      : v === undefined || v === null
        ? 'unconfirmed'
        : v.qualified
          ? 'qualified'
          : 'failed';
    const representative = primary(
      pooled.filter((c) => c.arm === arm),
      verdicts
    ).primary;

    return {
      arm,
      leader: leader?.id ?? null,
      evidence: !leader ? null : inPooled ? 'pooled (reused: same job and confirmation families)' : 'supplementary',
      status,
      pooledRepresentative: representative?.id ?? null
    };
  });
