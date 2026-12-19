// MSD1-A05A fitness: the centre view of a pool record and the neighbourhood statistics (SD03 lanes / SD04, ER-1, ER-3).
//   centre      net, marked DD (rec.dd), the liquidation-basis principal loss and banked DD of the risk envelope, funded
//               lots per book, the funded-lot ledger signature; plausible = no error, net > 0, the re-40-25-25 envelope
//               passes and every member book funded ≥ 1 lot (Q1, Q2, Q6 at the centre)
//   violation   SD03's constraint measure (vg-l0-risk-envelope-pilot/fitness.ts): net max(0,−net)/1e5 (+0.01 when not
//               positive), each envelope metric's relative excess, 0.5 per unfunded book, 1 for an error; rounded to 1e-6
//   rung fit    R = ½ P50 + ½ P10 of the neighbour nets (a failed neighbour −C0), P90 of the marked DD, principal loss and
//               banked DD (a failed neighbour C0); objectives [−centre net, −R, P90 DD] (minimized), violation adds the
//               P90 excesses (SD03 fitOfArm / violationArm)
import type { PoolRec } from '../d1-pools/evaluate.ts';
import { C0, LIMITS, r2, r6 } from './context.ts';
import type { Genome } from './domain.ts';

export interface Envelope {
  bankedDdMarked: number;
  bankedDdLiquidation: number;
  principalLossMarked: number;
  principalLossLiquidation: number;
}
export type Rec = PoolRec & { error?: string; envelope?: Envelope };

export interface Point {
  id: string;
  genes: number[];
  net: number;
  dd: number;
  pl: number;
  bd: number;
  lots: Record<string, number>;
  funded: number;
  books: number;
  signature: string;
  error: string | null;
  plausible: boolean;
  violation: number;
}

export const quantile = (sorted: readonly number[], q: number) => {
  if (!sorted.length) return Number.NaN;

  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);

  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
};

export const pointOf = (g: Genome, rec: Rec): Point => {
  const books = Object.keys(rec.books ?? {});
  const lots = Object.fromEntries(books.map((b) => [b, rec.books[b]!.lots]));
  const funded = books.filter((b) => (lots[b] ?? 0) > 0).length;
  const error = rec.error ?? null;
  const env = rec.envelope;
  const net = error ? -C0 : rec.net;
  const dd = error ? C0 : rec.dd;
  const pl = error || !env ? C0 : env.principalLossLiquidation;
  const bd = error || !env ? C0 : env.bankedDdLiquidation;
  const plausible =
    !error &&
    net > 0 &&
    dd <= LIMITS.markedDd &&
    pl <= LIMITS.principalLoss &&
    bd <= LIMITS.bankedDd &&
    funded === books.length;
  const excess = (v: number, lim: number) => Math.max(0, v - lim) / lim;
  const violation = error
    ? 1
    : r6(
        Math.max(0, -net) / 1e5 +
          (net > 0 ? 0 : 0.01) +
          excess(dd, LIMITS.markedDd) +
          excess(pl, LIMITS.principalLoss) +
          excess(bd, LIMITS.bankedDd) +
          0.5 * (books.length - funded)
      );

  return {
    id: g.id,
    genes: g.genes,
    net,
    dd,
    pl,
    bd,
    lots,
    funded,
    books: books.length,
    signature: rec.signature ?? '',
    error,
    plausible,
    violation
  };
};

export interface Nb {
  n: number;
  failed: number;
  p10: number;
  p50: number;
  robust: number;
  p90Dd: number;
  p90Pl: number;
  p90Bd: number;
}

// ER-8: an empty family (every draw dropped: a centre whose active genes cannot move) has no robustness evidence and
// scores as all-failed (−C0 net, C0 risk), never as the centre's own value
export const nbOf = (draws: readonly Point[]): Nb => {
  if (!draws.length) return { n: 0, failed: 0, p10: -C0, p50: -C0, robust: -C0, p90Dd: C0, p90Pl: C0, p90Bd: C0 };

  const nets = draws.map((d) => (d.error ? -C0 : d.net)).sort((a, b) => a - b);
  const q90 = (f: (d: Point) => number) => quantile(draws.map((d) => (d.error ? C0 : f(d))).sort((a, b) => a - b), 0.9);
  const p10 = quantile(nets, 0.1);
  const p50 = quantile(nets, 0.5);

  return {
    n: draws.length,
    failed: draws.filter((d) => d.error).length,
    p10,
    p50,
    robust: r2(0.5 * p50 + 0.5 * p10),
    p90Dd: q90((d) => d.dd),
    p90Pl: q90((d) => d.pl),
    p90Bd: q90((d) => d.bd)
  };
};

export interface Fit {
  id: string;
  rung: string;
  centre: Point;
  nb: Nb;
  violation: number;
  objectives: [number, number, number];
}

export const fitOf = (rung: string, centre: Point, nb: Nb): Fit => {
  const ex = (v: number, lim: number) => Math.max(0, v - lim) / lim;

  return {
    id: centre.id,
    rung,
    centre,
    nb,
    violation: r6(centre.violation + ex(nb.p90Dd, LIMITS.markedDd) + ex(nb.p90Pl, LIMITS.principalLoss) + ex(nb.p90Bd, LIMITS.bankedDd)),
    objectives: [-centre.net, -nb.robust, nb.p90Dd]
  };
};

// the constrained order of centre points (feasible first by centre net descending; infeasible by violation ascending;
// ties by id) — the screen's rank order (SD03 rankOrder over centre objectives)
export const centreOrder = (a: Point, b: Point) =>
  a.violation === 0 && b.violation === 0
    ? b.net - a.net || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    : a.violation === 0
      ? -1
      : b.violation === 0
        ? 1
        : a.violation - b.violation || b.net - a.net || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// the constrained order of fits (feasible by R descending, then centre net; infeasible by violation)
export const fitOrder = (a: Fit, b: Fit) =>
  a.violation === 0 && b.violation === 0
    ? b.nb.robust - a.nb.robust || b.centre.net - a.centre.net || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    : a.violation === 0
      ? -1
      : b.violation === 0
        ? 1
        : a.violation - b.violation || b.nb.robust - a.nb.robust || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
