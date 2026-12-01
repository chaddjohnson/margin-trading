// The precommitted, fold-local T7V TRIGGER (PROTOCOL_R2.md §5; revision 1 §5's rule, unchanged; the user's Assignment 3
// brief §4.2). Evaluated INDEPENDENTLY at each cutoff from that cutoff's sealed training-only qualification records; an
// earlier fold's decision never enters a later one; no later fold, slice or validation result is read.
//
//   PRE-TRIGGER T0 REFERENCE  the T0 reference rule (select.ts t0Reference: the Q1–Q6-qualified T0 member with the
//                             highest selection robust net; ties lower selection p90 D1 loss, higher centre net, id) over
//                             T0's MAIN qualification record (its base, mirrored-round and refinement members, plus the
//                             informed members at C24) — frozen in this record before any T7V or matching work
//   T7V RUNS AT THE CUTOFF    iff a T1V member is Q1–Q7-qualified against that reference (Q7: confirmation p90 D1 loss ≤
//                             the reference's; equality passes) with selection robust net ≥ 95 % of the reference's
//                             (equality passes) AND its selection p90 D1 loss is strictly BELOW every Q1–Q7-qualified T1
//                             member's (a tie with the best T1 member does not fire), or no T1 member is Q1–Q7-qualified
//   FAIL CLOSED               no Q1–Q6-qualified T0 member → no reference → T7V does not run ("no qualified T0
//                             reference: the matched rule cannot be applied"); no T1V member eligible → does not run; a
//                             non-finite statistic never satisfies a comparison (NaN compares false)
// The record names every input (the qualification files and their sha256, every T1V candidate's statistics, the qualified
// T1 members, the best T1 p90) and the reason. It is sealed, and committed, BEFORE any T7V job, any T0 matching round
// and the cutoff's selection; a selection without it, or without the T7V work it authorizes, is refused. It is never
// rewritten: a later, more complete T0 reference never cancels an authorized T7V track (no retroactive change).
import path from 'node:path';
import type { CutoffKey } from './context.ts';
import { resultsDir } from './context.ts';
import { type SEvidence, q7, qualified17, t0Reference } from './select.ts';

export const triggerFile = (c: CutoffKey, root = resultsDir) => path.join(root, 't7v', `${c}.json`);
export const RETENTION = 0.95;

export interface TriggerDecision {
  run: boolean;
  reason: string;
  reference: SEvidence | null;
  t1v: {
    id: string;
    label: string;
    qualified16: boolean;
    q7: boolean;
    selectRobust: number;
    retention: number | null;
    selectP90D1: number;
    eligible: boolean;
    belowT1: boolean;
  }[];
  t1Qualified: { id: string; label: string; selectP90D1: number }[];
  t1BestSelectP90D1: number | null;
  firing: string[];
}

export const t7vTrigger = (
  t0: readonly SEvidence[],
  t1: readonly SEvidence[],
  t1v: readonly SEvidence[]
): TriggerDecision => {
  const ref = t0Reference(t0);

  if (!ref)
    return {
      run: false,
      reason:
        'fail closed: no Q1–Q6-qualified T0 member at this cutoff — no matched T0 reference, so Q7 and the 95 % test cannot be applied; T7V does not run',
      reference: null,
      t1v: t1v.map((e) => ({
        id: e.id,
        label: e.label,
        qualified16: e.qualified16,
        q7: false,
        selectRobust: e.selectRobust,
        retention: null,
        selectP90D1: e.selectP90D1,
        eligible: false,
        belowT1: false
      })),
      t1Qualified: [],
      t1BestSelectP90D1: null,
      firing: []
    };

  const t1q = t1.filter((e) => qualified17(e, ref));
  const t1Best = t1q.length ? Math.min(...t1q.map((e) => e.selectP90D1)) : null;
  const rows = t1v.map((e) => {
    const q = q7(e, ref);
    const eligible = e.qualified16 && q && e.selectRobust >= RETENTION * ref.selectRobust;
    const belowT1 = t1Best === null ? true : e.selectP90D1 < t1Best;

    return {
      id: e.id,
      label: e.label,
      qualified16: e.qualified16,
      q7: q,
      selectRobust: e.selectRobust,
      retention: ref.selectRobust !== 0 ? e.selectRobust / ref.selectRobust : null,
      selectP90D1: e.selectP90D1,
      eligible,
      belowT1: eligible && belowT1
    };
  });
  const firing = rows.filter((r) => r.eligible && r.belowT1).map((r) => r.id);
  const eligibleN = rows.filter((r) => r.eligible).length;
  const reason = firing.length
    ? `T7V runs: ${firing.length} Q1–Q7-qualified T1V member(s) with selection robust net ≥ 95 % of the pre-trigger T0 reference's and a selection p90 D1 loss below ${t1Best === null ? 'every qualified T1 member (none qualified)' : `the best Q1–Q7-qualified T1 member's ${t1Best}`}`
    : eligibleN === 0
      ? 'T7V does not run: no T1V member is Q1–Q7-qualified with selection robust net ≥ 95 % of the pre-trigger T0 reference'
      : `T7V does not run: ${eligibleN} eligible T1V member(s), none with a selection p90 D1 loss strictly below the best Q1–Q7-qualified T1 member's ${String(t1Best)}`;

  return {
    run: firing.length > 0,
    reason,
    reference: ref,
    t1v: rows,
    t1Qualified: t1q.map((e) => ({ id: e.id, label: e.label, selectP90D1: e.selectP90D1 })),
    t1BestSelectP90D1: t1Best,
    firing
  };
};
