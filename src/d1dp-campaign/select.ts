// The campaign's selection rules (PROTOCOL.md §10), PRECOMMITTED before any campaign result — pure functions over the
// qualification evidence of one cutoff (src/d1dp-campaign/qualify.ts). Every statistic is the SAME instrument for every
// candidate and control: robust net = Priority 3's ½ median + ½ p10 of the neighbourhood's net (selection 2 × 128 for
// ranking, confirmation 3 × 128 for Q7 and the material label); the D1 risk = the neighbourhood p90 of the worst funded-D1
// liquidation principal loss (selection for ranking, confirmation for Q7 / the label). Point nets and neighbourhood
// quantiles are never mixed in one comparison.
//
//   T0 REFERENCE (matched control) of a cutoff: among the Q1–Q6-qualified members of the re-optimized T0 (independent
//     lanes at C19/C21/C23; at C24 the union of T0's independent, refinement and informed members), the one with the
//     HIGHEST selection robust net; ties: lower selection p90 D1 loss, higher centre net, smaller id. (The strongest robust
//     T0 makes the 95 % test the most demanding; it is never replaced by a weaker T0 after results.)
//   Q7: confirmation p90 D1 loss ≤ the T0 reference's confirmation p90 D1 loss (equality passes, the standard's ≤).
//   PRIMARY of a track (T1, T1V, T3–T7): among its Q1–Q7-qualified members whose selection robust net ≥ 95 % of BOTH the T0
//     reference's and N/original's (N/original evaluated with the same instrument at the cutoff), the LOWEST selection p90
//     D1 loss; ties: higher selection robust net, higher centre net, smaller id. None → "no qualifying improvement".
//   SENSITIVITY: the same rule at 90 % and 100 % retention (report-only bands).
//   ROLES (per track, among Q1–Q7-qualified): actual-profit (highest centre net), robust-profit (highest selection robust),
//     balanced (highest selection robust ÷ max($1, selection p90 D1 loss)), lower-D1-loss (lowest selection p90 D1 loss
//     among robust ≥ 95 % of the T0 reference's); ties as the primary's.
//   MATERIAL D1-RISK IMPROVEMENT (label; evaluated on the CONFIRMATION family, independent of the selection draws): the
//     confirmation p90 D1 loss is ≥ $2,500 OR ≥ 20 % below N/original's confirmation p90 D1 loss, AND the confirmation
//     robust net ≥ 95 % of N/original's confirmation robust net.
//   PARETO SETS (report): conventional (max centre net, min centre DD, max confirmation p10 net, min confirmation p90 DD)
//     and risk (max centre net, min centre worst funded-D1 principal loss) over the Q1–Q6-qualified members.
// A track without a primary is a valid result; N/original remains the fallback, never an automatic recommendation.
export interface SEvidence {
  id: string;
  label: string;
  track: string;
  qualified16: boolean;
  centreNet: number;
  centreDd: number;
  selectRobust: number;
  confirmRobust: number;
  selectP90D1: number;
  confirmP90D1: number;
  centreD1: number | null; // the centre's worst funded-D1 liquidation principal loss (null: no funded D1 lot)
  confirmP10Net: number;
  confirmP90Dd: number;
}

const byTie = (a: SEvidence, b: SEvidence) =>
  b.selectRobust - a.selectRobust || b.centreNet - a.centreNet || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export const t0Reference = (t0: readonly SEvidence[]): SEvidence | null =>
  [...t0.filter((e) => e.qualified16)].sort(
    (a, b) =>
      b.selectRobust - a.selectRobust ||
      a.selectP90D1 - b.selectP90D1 ||
      b.centreNet - a.centreNet ||
      (a.id < b.id ? -1 : 1)
  )[0] ?? null;

export const q7 = (e: SEvidence, ref: SEvidence | null) => ref !== null && e.confirmP90D1 <= ref.confirmP90D1;

export const qualified17 = (e: SEvidence, ref: SEvidence | null) => e.qualified16 && q7(e, ref);

export const primaryOf = (
  members: readonly SEvidence[],
  ref: SEvidence | null,
  nOriginal: SEvidence,
  retention = 0.95
) => {
  if (!ref)
    return {
      primary: null,
      reason: 'no qualified T0 reference at this cutoff: Q7 and the matched rule cannot be applied'
    };

  const eligible = members.filter(
    (e) =>
      qualified17(e, ref) &&
      e.selectRobust >= retention * ref.selectRobust &&
      e.selectRobust >= retention * nOriginal.selectRobust
  );
  const primary = [...eligible].sort((a, b) => a.selectP90D1 - b.selectP90D1 || byTie(a, b))[0] ?? null;

  return {
    primary,
    reason: primary ? 'lowest selection p90 D1 loss among the retained' : 'no qualifying improvement',
    eligible: eligible.length
  };
};

export const rolesOf = (members: readonly SEvidence[], ref: SEvidence | null) => {
  const q = members.filter((e) => qualified17(e, ref));
  const first = (xs: SEvidence[]) => xs[0] ?? null;

  return {
    'actual-profit': first([...q].sort((a, b) => b.centreNet - a.centreNet || byTie(a, b))),
    'robust-profit': first([...q].sort(byTie)),
    balanced: first(
      [...q].sort(
        (a, b) =>
          b.selectRobust / Math.max(1, b.selectP90D1) - a.selectRobust / Math.max(1, a.selectP90D1) || byTie(a, b)
      )
    ),
    'lower-D1-loss': ref
      ? first(
          [...q.filter((e) => e.selectRobust >= 0.95 * ref.selectRobust)].sort(
            (a, b) => a.selectP90D1 - b.selectP90D1 || byTie(a, b)
          )
        )
      : null
  };
};

export const materialImprovement = (e: SEvidence, nOriginal: SEvidence) => {
  const reduction = nOriginal.confirmP90D1 - e.confirmP90D1;
  const pct = nOriginal.confirmP90D1 > 0 ? reduction / nOriginal.confirmP90D1 : 0;
  const lossOk = reduction >= 2_500 || pct >= 0.2;
  const profitOk = e.confirmRobust >= 0.95 * nOriginal.confirmRobust;

  return {
    material: lossOk && profitOk,
    reduction,
    reductionPct: pct,
    robustRetention: e.confirmRobust / nOriginal.confirmRobust,
    lossOk,
    profitOk
  };
};

const dominates = (a: number[], b: number[]) => a.every((x, i) => x <= b[i]!) && a.some((x, i) => x < b[i]!);
const front = (xs: readonly SEvidence[], obj: (e: SEvidence) => number[]) =>
  xs.filter((a) => !xs.some((b) => b !== a && dominates(obj(b), obj(a))));

export const paretoSets = (members: readonly SEvidence[]) => {
  const q = members.filter((e) => e.qualified16);

  return {
    conventional: front(q, (e) => [-e.centreNet, e.centreDd, -e.confirmP10Net, e.confirmP90Dd]).map((e) => e.id),
    risk: front(
      q.filter((e) => e.centreD1 !== null),
      (e) => [-e.centreNet, e.centreD1!]
    ).map((e) => e.id)
  };
};

export const selectTrack = (members: readonly SEvidence[], t0: readonly SEvidence[], nOriginal: SEvidence) => {
  const ref = t0Reference(t0);

  return {
    t0Reference: ref?.id ?? null,
    primary: primaryOf(members, ref, nOriginal),
    sensitivity: { '90%': primaryOf(members, ref, nOriginal, 0.9), '100%': primaryOf(members, ref, nOriginal, 1) },
    roles: rolesOf(members, ref),
    pareto: paretoSets(members),
    material: Object.fromEntries(
      members.filter((e) => qualified17(e, ref)).map((e) => [e.id, materialImprovement(e, nOriginal)])
    )
  };
};
