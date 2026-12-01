// The campaign's budgets (PROTOCOL.md §8). Per lane: NL0 1.0.0's unchanged per-lane schedules (src/vg-l0-full-joint/
// budgets.ts: broad = screen 512 → promote 64, 2 base islands × 256, rungs 12 × 64 and 6 × 128, one refinement pass,
// shortlist 3; refine / informed = seeds + 12 near + 12 broad designs, 4 base islands × 384, rungs 16 × 64 and 8 × 128,
// shortlist 6) with P5-NS's two-tier island rule (NL0's trigger up to NL0's cap 6 / 8; beyond, the performance components
// only, up to 16 islands). Replicates per STRATUM (seed keys R<firstReplicate + i − 1>):
//
//   cutoff           broad (base)    refinement lanes    informed (base)    replicate rounds (P5-NS's 2 % union rule)
//   C19 / C21 / C23  2               1                   —                  ≤ 2 more broad replicates per stratum
//   C24              4               2                   2                  ≤ 2 more broad, ≤ 2 more informed
//
// MATCHED CONTROL (brief §5.2): T0's three strata receive, at every cutoff and stage, the replicate count of the LARGEST
// track's strata count (9: T1, T5) divided over its three strata — ×3 every count above — so T0's aggregate independent and
// informed effort equals the largest competing track's; every replicate round any track runs at a cutoff is mirrored
// in T0 (one extra T0 round per extra track round, ×3). Requested ≠ fresh: archive hits are counted apart.
//
// REVISION 2 (AMENDMENTS.md AM1; the user's Assignment 3 brief §3.3, §4.3): T0 has FOUR strata and KEEPS the frozen
// multiplier 3 on every count (12 stratum-equivalents against T1's / T5's 9 — at least as well funded as the largest
// challenger; the extra control compute is the user's approval, challenger budgets unchanged). The multiplier is now a
// constant (3), no longer derived from a strata ratio. T7V (conditional) receives T7's ordinary per-stratum counts at a
// cutoff whose trigger fired. Replicate rounds (rounds.ts): round k of a stratum adds one replicate (T0: 3 per stratum),
// numbered after the stage's base replicates; T0 runs round k on all four strata iff any stratum of any track runs round k
// at that cutoff and stage (at most 2 rounds; a T7V round that T0 has not yet run is mirrored by a T0 matching round).
import { budgets, laneWorstCase } from '../vg-l0-full-joint/budgets.ts';
import type { Budget } from './search.ts';
import type { CutoffKey } from './context.ts';
import { type TrackId, campaignStructures, conditionalTracks, trackIds, unconditionalTracks } from './tracks.ts';

export type Kind = 'broad' | 'refine' | 'informed';

export const nl0Caps: Record<Kind, number> = {
  broad: budgets.study.broad.islandsMax,
  refine: budgets.study.refine.islandsMax,
  informed: budgets.study.informed.islandsMax
};
export const islandCaps: Record<Kind, number> = { broad: 16, refine: 16, informed: 16 };
export const schedules: Record<Kind, Budget> = {
  broad: { ...budgets.study.broad, islandsMax: islandCaps.broad },
  refine: { ...budgets.study.refine, islandsMax: islandCaps.refine },
  informed: { ...budgets.study.informed, islandsMax: islandCaps.informed }
};

// the replicate seed keys start here (never another study's)
export const firstReplicate = 201;
export const replicatesBase: Record<CutoffKey, { broad: number; refine: number; informed: number }> = {
  C19: { broad: 2, refine: 1, informed: 0 },
  C21: { broad: 2, refine: 1, informed: 0 },
  C23: { broad: 2, refine: 1, informed: 0 },
  C24: { broad: 4, refine: 2, informed: 2 }
};
export const maxRounds = 2; // extra replicate rounds per stratum, cutoff and stage (broad; informed at C24)
export const roundThreshold = 0.02;

// strata per track (revision 2: T0 4, T1 9, T1V 8, T3 3, T4 3, T5 9, T6 3, T7 7, T7V 4)
export const strataPerTrack = Object.fromEntries(
  trackIds.map((t) => [t, campaignStructures().filter((s) => s.track === t).length])
) as Record<TrackId, number>;
// T0's matching multiplier: FROZEN at 3 (revision 1 derived it as 9 / 3; revision 2 keeps the value over four strata)
export const t0Multiplier = 3;

if (strataPerTrack.T0 !== 4 || strataPerTrack.T7V !== 4)
  throw new Error(`revision 2 has 4 T0 and 4 T7V strata (found ${strataPerTrack.T0}, ${strataPerTrack.T7V})`);
if (strataPerTrack.T0 * t0Multiplier < Math.max(...trackIds.filter((t) => t !== 'T0').map((t) => strataPerTrack[t])))
  throw new Error("T0's stratum-equivalents fall below the largest challenger track's strata");

export const replicatesOf = (track: TrackId, cutoff: CutoffKey, kind: Kind) =>
  replicatesBase[cutoff][kind] * (track === 'T0' ? t0Multiplier : 1);

// one replicate round adds this many replicates per stratum (T0 ×3)
export const replicatesPerRound = (track: TrackId) => (track === 'T0' ? t0Multiplier : 1);

// the replicate seed numbers of a stage's base (round 0) and of its round k (1 … maxRounds), per stratum
export const roundReplicates = (track: TrackId, cutoff: CutoffKey, kind: Kind, k: number): number[] => {
  if (k === 0) return Array.from({ length: replicatesOf(track, cutoff, kind) }, (_v, i) => firstReplicate + i);
  if (!(k >= 1 && k <= maxRounds)) throw new Error(`replicate round ${k} outside 1…${maxRounds}`);
  if (kind === 'refine') throw new Error('refinement lanes have no replicate rounds');
  if (kind === 'informed' && cutoff !== 'C24') throw new Error('informed lanes run at C24 only');

  const n = replicatesPerRound(track);
  const from = firstReplicate + replicatesOf(track, cutoff, kind) + (k - 1) * n;

  return Array.from({ length: n }, (_v, i) => from + i);
};

// per-lane deterministic bounds (requested evaluations, rounded up to 1,000): broad no designs; refine ≤ 3 shortlisted
// members of every broad replicate of the stratum (with rounds) + 2 focus seeds; informed ≤ 16 projected seeds + 2 focus
const up = (x: number) => Math.ceil(x / 1000) * 1000;
const maxBroadReplicates = (replicatesBase.C24.broad + maxRounds) * t0Multiplier;

export const laneCaps: Record<Kind, number> = {
  broad: up(laneWorstCase(schedules.broad, 0, 0)),
  refine: up(laneWorstCase(schedules.refine, maxBroadReplicates * 3 * 25 + 2 * 128, 2)),
  informed: up(laneWorstCase(schedules.informed, 16 * 25 + 2 * 128, 2))
};

// The base plan's lane counts and requested-evaluation caps (planning; the measured pilot rates convert them to time).
// `tracks`: the unconditional tracks (the base plan) or the conditional T7V (its plan if it is triggered at every cutoff).
type PlanRow = { track: TrackId; strata: number; cutoff: CutoffKey; kind: Kind; lanes: number; capRequested: number };

export const basePlan = (tracks: readonly TrackId[] = unconditionalTracks) => {
  const rows: PlanRow[] = [];

  for (const t of tracks)
    for (const c of ['C19', 'C21', 'C23', 'C24'] as CutoffKey[])
      for (const k of ['broad', 'refine', 'informed'] as Kind[]) {
        const lanes = strataPerTrack[t] * replicatesOf(t, c, k);

        if (lanes)
          rows.push({
            track: t,
            strata: strataPerTrack[t],
            cutoff: c,
            kind: k,
            lanes,
            capRequested: lanes * laneCaps[k]
          });
      }
  return rows;
};
export const conditionalPlan = () => basePlan(conditionalTracks);

// the escalation ceiling: every stratum's two extra broad rounds (and two informed at C24); T0 ×3 per stratum (its
// mirrored rounds, including a T7V-matching round, are bounded by the same two rounds per cutoff and stage)
export const escalationPlan = (tracks: readonly TrackId[] = unconditionalTracks) => {
  const rows: { track: TrackId; cutoff: CutoffKey; kind: Kind; lanes: number; capRequested: number }[] = [];

  for (const t of tracks)
    for (const c of ['C19', 'C21', 'C23', 'C24'] as CutoffKey[])
      for (const k of ['broad', 'informed'] as Kind[]) {
        if (k === 'informed' && c !== 'C24') continue;

        const lanes = strataPerTrack[t] * maxRounds * replicatesPerRound(t);

        rows.push({ track: t, cutoff: c, kind: k, lanes, capRequested: lanes * laneCaps[k] });
      }
  return rows;
};
export const conditionalEscalationPlan = () => escalationPlan(conditionalTracks);

const sum = <R extends { lanes: number; capRequested: number }>(rows: readonly R[]) => ({
  lanes: rows.reduce((a, r) => a + r.lanes, 0),
  capRequested: rows.reduce((a, r) => a + r.capRequested, 0)
});

// the exact accounting (integers) of revision 2: unconditional base, conditional T7V base (triggered at every cutoff),
// the escalation ceilings, by track and cutoff
export const planSummary = () => {
  const base = basePlan();
  const t7v = conditionalPlan();
  const esc = escalationPlan();
  const t7vEsc = conditionalEscalationPlan();
  const by = <R extends { track: TrackId; lanes: number; capRequested: number }>(
    rows: readonly R[],
    key: (r: R) => string
  ) => {
    const out: Record<string, { lanes: number; capRequested: number }> = {};

    for (const r of rows) {
      const o = (out[key(r)] ??= { lanes: 0, capRequested: 0 });

      o.lanes += r.lanes;
      o.capRequested += r.capRequested;
    }
    return out;
  };
  const totals = {
    base: sum(base),
    conditionalBase: sum(t7v),
    escalation: sum(esc),
    conditionalEscalation: sum(t7vEsc)
  };

  return {
    laneCaps,
    replicatesBase,
    t0Multiplier,
    maxRounds,
    roundThreshold,
    strataPerTrack,
    totals: {
      ...totals,
      unconditionalCeiling: totals.base.capRequested + totals.escalation.capRequested,
      worstCaseCeiling:
        totals.base.capRequested +
        totals.conditionalBase.capRequested +
        totals.escalation.capRequested +
        totals.conditionalEscalation.capRequested
    },
    baseByTrack: by(base, (r) => r.track),
    baseByCutoff: by(base, (r) => r.cutoff),
    conditionalByCutoff: by(t7v, (r) => r.cutoff),
    escalationByTrack: by(esc, (r) => r.track),
    escalationByCutoff: by(esc, (r) => `${r.cutoff} ${r.kind}`),
    conditionalEscalationByCutoff: by(t7vEsc, (r) => `${r.cutoff} ${r.kind}`),
    rows: { base, conditionalBase: t7v, escalation: esc, conditionalEscalation: t7vEsc }
  };
};

// pilot schedules: ENGINEERING ONLY (tiny neighbourhoods; every stage path once), never selection evidence
export const pilotSchedules: Record<Kind, Budget> = {
  broad: { ...budgets.pilot.broad },
  refine: { ...budgets.pilot.refine },
  informed: { ...budgets.pilot.informed }
};
export const pilotLaneCaps: Record<Kind, number> = {
  broad: up(laneWorstCase(pilotSchedules.broad, 0, 0)),
  refine: up(laneWorstCase(pilotSchedules.refine, 3 * 3 * 5 + 2 * 16, 2)),
  informed: up(laneWorstCase(pilotSchedules.informed, 6 * 5 + 2 * 16, 2))
};
