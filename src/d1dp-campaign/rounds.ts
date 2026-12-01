// The campaign's REPLICATE ROUNDS (escalation) and T0's MIRRORED / MATCHING rounds (PROTOCOL_R2.md §8; AMENDMENTS.md
// AM1). Precommitted before any campaign result; development-only triggers (the cutoff's own training lanes).
//
// THE UNION TRIGGER (revision 1's rule, unchanged: P5-NS's 2 % union rule per STRATUM). For a stratum s at cutoff c and
// stage (broad; informed at C24), round k (1 … 2) runs iff s ran round k − 1 (round 0 = the base) and that last round
// raised the union of s's feasible rung-3 / shortlist fits — its hypervolume of (−robust net, p90 D1 loss) against
// (0, $25,000), its best robust net or its best centre net — by more than 2 %, or gave s its first feasible fit
// (lanes.ts roundTrigger). "The last round" = the last replicate group: for round 0 the last replicatesPerRound
// replicates of the base (challengers: the last base replicate; T0: the last 3), for round k − 1 ≥ 1 its replicates.
// A fired challenger stratum runs ONE more replicate in round k (budget.ts roundReplicates).
//
// T0'S MIRRORED ROUNDS (main phase: the unconditional tracks, before any qualification). T0 runs round k on ALL FOUR of
// its strata, 3 replicates each, iff at least one stratum of any unconditional track — T0's own strata included, each
// with the same union trigger over its last group — fires round k at (c, stage). (A challenger firing round k has run
// round k − 1, which made T0 run round k − 1, so T0's rounds are consecutive; at most 2.)
//
// THE T7V PHASE (only after the cutoff's sealed T7V trigger fired; t7v.ts). T7V's strata take the same union trigger.
// T0 runs a MATCHING round k (parts m1, m2: the replicate numbers its round k would have had) on all four strata iff a
// T7V stratum fires round k and T0 has not already run round k at (c, stage); T0 thus never exceeds two extra rounds per
// cutoff and stage, and no round is mirrored twice. A matching round never changes the sealed pre-trigger T0 reference
// or the sealed trigger: its lanes are qualified separately (qualification part 'match') and enter only the FINAL T0
// reference of the cutoff's selection (select.ts; PROTOCOL_R2.md §10).
import fs from 'node:fs';
import path from 'node:path';
import { type CutoffKey, resultsDir } from './context.ts';
import { readJson } from './records.ts';
import { type Kind, maxRounds, replicatesPerRound, roundReplicates, roundThreshold } from './budget.ts';
import { type UnionState, roundTrigger, unionState } from './lanes.ts';
import type { LaneResult } from './search.ts';
import { type TrackId, strataOfTrack, unconditionalTracks } from './tracks.ts';

export type Phase = 'main' | 't7v';
export type RoundStage = Extract<Kind, 'broad' | 'informed'>;

export const roundFile = (c: CutoffKey, stage: RoundStage, phase: Phase, k: number, root = resultsDir) =>
  path.join(root, 'rounds', `${c}-${stage}-${phase}-${k}.json`);

export interface StratumRound {
  stratum: string;
  track: TrackId;
  ranPrevious: boolean; // the stratum ran round k − 1 (round 0: the base)
  lastGroup: number[]; // the replicates of that last round
  before: UnionState | null;
  after: UnionState | null;
  trigger: ReturnType<typeof roundTrigger> | null;
  fired: boolean;
}

export interface RoundJob {
  track: TrackId;
  part: string; // r<k> (a track's own round), m<k> (T0's matching round in the T7V phase)
  strata: string[];
  replicates: number[];
}

export interface RoundDecision {
  kind: 'd1dp-campaign replicate round decision';
  cutoff: CutoffKey;
  stage: RoundStage;
  phase: Phase;
  k: number;
  rule: string;
  threshold: number;
  strata: StratumRound[];
  t0: { runs: boolean; part: string | null; reason: string; replicates: number[] };
  jobs: RoundJob[];
}

// the replicate numbers of round j (0 = base) of a track's stage at a cutoff
const groupOf = (t: TrackId, c: CutoffKey, stage: RoundStage, j: number) =>
  j === 0 ? roundReplicates(t, c, stage, 0).slice(-replicatesPerRound(t)) : roundReplicates(t, c, stage, j);
const upTo = (t: TrackId, c: CutoffKey, stage: RoundStage, j: number) => {
  const out = new Set<number>();

  for (let i = 0; i <= j; i++) for (const r of roundReplicates(t, c, stage, i)) out.add(r);
  return out;
};

// one stratum's trigger for round k: `ranPrev` = it ran round k − 1; `lanes` = its sealed lanes of the stage so far
export const stratumRound = (
  t: TrackId,
  stratum: string,
  c: CutoffKey,
  stage: RoundStage,
  k: number,
  ranPrev: boolean,
  lanes: readonly LaneResult[]
): StratumRound => {
  const last = groupOf(t, c, stage, k - 1);

  if (!ranPrev)
    return {
      stratum,
      track: t,
      ranPrevious: false,
      lastGroup: last,
      before: null,
      after: null,
      trigger: null,
      fired: false
    };

  const all = upTo(t, c, stage, k - 1);
  const mine = lanes.filter((l) => l.structure === stratum && all.has(l.replicate));
  const lastSet = new Set(last);

  if (!last.every((r) => mine.some((l) => l.replicate === r)))
    throw new Error(
      `${c} ${stage} round ${k}: ${stratum} lacks the lanes of its last round (replicates ${last.join(',')})`
    );

  const before = unionState(mine.filter((l) => !lastSet.has(l.replicate)));
  const after = unionState(mine);
  const trigger = roundTrigger(before, after, roundThreshold);

  return { stratum, track: t, ranPrevious: true, lastGroup: last, before, after, trigger, fired: trigger.fired };
};

const rule =
  'PROTOCOL_R2.md §8: a stratum runs round k (one more replicate; T0 three) iff it ran round k − 1 and that last round raised the union of its feasible rung-3 / shortlist fits (hypervolume of (−robust, p90 D1 loss) vs (0, $25,000), best robust net or best centre net) by > 2 % or gave it its first feasible fit; at most 2 rounds per stratum, cutoff and stage. Main phase: T0 runs round k on all four strata iff any stratum of any unconditional track (T0 included) fires round k. T7V phase: T0 runs a matching round k iff a T7V stratum fires round k and T0 has not run round k at this cutoff and stage.';

export interface RoundInputs {
  c: CutoffKey;
  stage: RoundStage;
  phase: Phase;
  k: number;
  lanes: (t: TrackId) => readonly LaneResult[]; // the track's sealed lanes of this stage (every part so far)
  previous: RoundDecision | null; // the same phase's decision for round k − 1 (null for k = 1)
  t0RoundsRun: number[]; // the rounds T0 has run at (c, stage) in any phase so far (main rounds, matching rounds)
}

export const decideRound = (x: RoundInputs): RoundDecision => {
  if (!(x.k >= 1 && x.k <= maxRounds)) throw new Error(`round ${x.k} outside 1…${maxRounds}`);
  if (x.stage === 'informed' && x.c !== 'C24') throw new Error('informed rounds run at C24 only');
  if (
    x.k > 1 &&
    (!x.previous || x.previous.k !== x.k - 1 || x.previous.phase !== x.phase || x.previous.stage !== x.stage)
  )
    throw new Error(`round ${x.k} needs the sealed decision of round ${x.k - 1} (same phase and stage)`);

  const ranPrev = (t: TrackId, stratum: string) => {
    if (x.k === 1) return true;
    if (t === 'T0') return x.t0RoundsRun.includes(x.k - 1);
    return x.previous!.strata.some((s) => s.stratum === stratum && s.fired);
  };
  const challengers: TrackId[] = x.phase === 'main' ? unconditionalTracks.filter((t) => t !== 'T0') : ['T7V'];
  const strata: StratumRound[] = [];

  for (const t of challengers)
    for (const st of strataOfTrack(t))
      strata.push(stratumRound(t, st.id, x.c, x.stage, x.k, ranPrev(t, st.id), x.lanes(t)));
  if (x.phase === 'main')
    for (const st of strataOfTrack('T0'))
      strata.push(stratumRound('T0', st.id, x.c, x.stage, x.k, ranPrev('T0', st.id), x.lanes('T0')));

  const jobs: RoundJob[] = [];

  for (const t of challengers) {
    const fired = strata.filter((s) => s.track === t && s.fired).map((s) => s.stratum);

    if (fired.length)
      jobs.push({ track: t, part: `r${x.k}`, strata: fired, replicates: roundReplicates(t, x.c, x.stage, x.k) });
  }

  const anyFired = strata.some((s) => s.fired);
  const t0Strata = strataOfTrack('T0').map((s) => s.id);
  let t0: RoundDecision['t0'];

  if (x.phase === 'main') {
    const own = strata.filter((s) => s.track === 'T0' && s.fired).map((s) => s.stratum);
    const others = strata.filter((s) => s.track !== 'T0' && s.fired).map((s) => s.stratum);

    t0 = anyFired
      ? {
          runs: true,
          part: `r${x.k}`,
          reason: `round ${x.k} fired on ${[...others, ...own].join(', ')} (T0 runs it on all four strata: ${others.length ? 'mirrored' : 'its own trigger'})`,
          replicates: roundReplicates('T0', x.c, x.stage, x.k)
        }
      : { runs: false, part: null, reason: `no stratum fired round ${x.k}`, replicates: [] };
  } else if (!anyFired) t0 = { runs: false, part: null, reason: `no T7V stratum fired round ${x.k}`, replicates: [] };
  else if (x.t0RoundsRun.includes(x.k))
    t0 = {
      runs: false,
      part: null,
      reason: `T7V fired round ${x.k}, which T0 already ran at this cutoff and stage (no second mirror)`,
      replicates: []
    };
  else
    t0 = {
      runs: true,
      part: `m${x.k}`,
      reason: `T7V fired round ${x.k} (${strata
        .filter((s) => s.fired)
        .map((s) => s.stratum)
        .join(', ')}), which T0 had not run: a matching round on all four T0 strata`,
      replicates: roundReplicates('T0', x.c, x.stage, x.k)
    };
  if (t0.runs) jobs.unshift({ track: 'T0', part: t0.part!, strata: t0Strata, replicates: t0.replicates });

  return {
    kind: 'd1dp-campaign replicate round decision',
    cutoff: x.c,
    stage: x.stage,
    phase: x.phase,
    k: x.k,
    rule,
    threshold: roundThreshold,
    strata,
    t0,
    jobs
  };
};

// the rounds T0 ran at (c, stage) according to sealed decisions (main r<k> and matching m<k>)
export const t0RoundsOf = (decisions: readonly (RoundDecision | null)[]) =>
  decisions.filter((d): d is RoundDecision => Boolean(d?.t0.runs)).map((d) => d.k);

export const readDecision = (f: string): RoundDecision | null => (fs.existsSync(f) ? readJson<RoundDecision>(f) : null);
