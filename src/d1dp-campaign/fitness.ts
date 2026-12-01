// The campaign's fitness (PROTOCOL.md §6): P5-NS's selection policy P0 (Stage B's CTRL arm nl0-control@1.0.0 —
// Assignment 3's instrument: plausibility = centre net > 0, centre marked minute DD ≤ $35,000, a D1 book and Growth·VGT
// both funded; violation = the centre's net/DD excess, the rung neighbourhood's p90 DD excess (Priority 3's nbStats) and
// the funding structure) UNCHANGED, with the third NSGA-II objective replaced by the D1-ONLY risk objective:
//
//   objectives (minimized)  [ −centre net,  −robust net,  p90 over the rung's neighbourhood of the worst funded-D1
//                             principal loss (liquidation basis) ]
//   robust net              Priority 3's nbStats: ½ median + ½ p10 of the neighbours' net (the ONE robust-net statistic
//                           of the campaign, for every candidate and control: selection 2 × 128, confirmation 3 × 128)
//   D1 principal loss       record.d1Risk.principalLossLiquidation (src/d1-risk-controls-rc3/risk.ts; the Lab validates
//                           it against the all-lot envelope): the maximum over FUNDED D1 lots (D1·GDX, D1·VGT) of the lot's
//                           liquidation principal loss; Growth lots and unfunded virtual trades excluded
//   no funded D1 lot        d1Risk = null: the centre is IMPLAUSIBLE and violates the structure part (P0's "a D1 book and
//                           Growth both funded"), so "no D1 participation" never wins as "no D1 risk"; a NEIGHBOUR without
//                           a funded D1 lot counts 0 (it has no D1 principal at risk; its count is reported as noD1)
//   a failed neighbour      +∞ (as P0's DD statistic)
// The hypervolume of (−robust, p90 D1 loss) uses the reference (0, $25,000) (context.ts D1_HV_REFERENCE).
import type { Rec } from '../vg-d1-growth-joint/evaluate.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { type Fit, type Nb, bandedOrder, fundedOf, robustOf } from '../vg-l0-full-joint/fitness.ts';
import type { SRec } from '../vg-l0-full-joint/evaluate.ts';
import { plausibleArm, screenReason, screenViolation, violationArm } from '../vg-l0-risk-envelope-pilot/fitness.ts';
import type { Arm } from '../vg-l0-risk-envelope-pilot/context.ts';
import { checkD1Risk, checkEnvelope } from '../gpu-backend/lab.ts';
import type { D1Risk } from '../d1-risk-controls-rc3/risk.ts';
import { economics } from './context.ts';

export type { Arm, Fit, Nb };
export { bandedOrder, fundedOf, plausibleArm, robustOf, screenReason, screenViolation };

export interface D1Nb {
  n: number;
  failed: number;
  noD1: number; // neighbours without a funded D1 lot (counted 0)
  median: number;
  p90: number;
  p95: number;
  worst: number;
  worst10Mean: number;
}

export interface CampaignFit extends Fit {
  d1: { lots: number; centre: number | null; nb: D1Nb | null };
}

// the record's validated d1Risk (fail closed: a record without it, or an invalid one, throws)
export const d1RiskOf = (r: Rec, where = 'record'): D1Risk => {
  const x = r as SRec & { envelope?: unknown; d1Risk?: unknown };

  return checkD1Risk(x.d1Risk, checkEnvelope(x.envelope, where), where);
};

// the centre's worst funded-D1 liquidation principal loss (null: no funded D1 lot)
export const d1LossOf = (r: Rec): number | null => (r.error ? null : d1RiskOf(r).principalLossLiquidation);

export const d1NbStats = (nbs: readonly Rec[]): D1Nb => {
  let noD1 = 0;
  const xs = nbs
    .map((r) => {
      if (r.error) return Infinity;

      const v = d1RiskOf(r, 'neighbour').principalLossLiquidation;

      if (v === null) noD1++;
      return v ?? 0;
    })
    .sort((a, b) => a - b);
  const k = Math.max(1, Math.ceil(0.1 * xs.length));

  return {
    n: nbs.length,
    failed: nbs.filter((r) => r.error).length,
    noD1,
    median: quantile(xs, 0.5),
    p90: quantile(xs, 0.9),
    p95: quantile(xs, 0.95),
    worst: xs.length ? xs.at(-1)! : NaN,
    worst10Mean: xs.length ? xs.slice(xs.length - k).reduce((a, x) => a + x, 0) / k : NaN
  };
};

export const p90D1Of = (f: Fit) => (f as CampaignFit).d1?.nb?.p90 ?? Infinity;

export const fitOfCampaign = (
  rung: string,
  id: string,
  centre: SRec,
  nb: Nb | null,
  nbRecs: readonly Rec[] | null,
  arm: Arm
): CampaignFit => {
  const v = violationArm(centre, nb, nbRecs, arm);
  const d1nb = nb && nbRecs && nbRecs.length ? d1NbStats(nbRecs) : null;
  const risk = centre.error ? null : d1RiskOf(centre, 'centre');

  return {
    id,
    rung,
    centre,
    nb,
    violation: v.violation,
    parts: v.parts,
    objectives: [
      -centre.net,
      nb && Number.isFinite(nb.robust) ? -nb.robust : economics.budget,
      d1nb && Number.isFinite(d1nb.p90) ? d1nb.p90 : 1e9
    ],
    d1: { lots: risk?.fundedLots ?? 0, centre: risk?.principalLossLiquidation ?? null, nb: d1nb }
  };
};
