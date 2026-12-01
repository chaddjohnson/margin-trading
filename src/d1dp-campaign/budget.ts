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
import { budgets, laneWorstCase } from '../vg-l0-full-joint/budgets.ts';
import type { Budget } from './search.ts';
import type { CutoffKey } from './context.ts';
import { type TrackId, structures, trackIds } from './tracks.ts';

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

// T0's matching multiplier: the largest track's strata ÷ T0's strata (9 / 3)
export const strataPerTrack = Object.fromEntries(
  trackIds.map((t) => [t, structures().filter((s) => s.track === t).length])
) as Record<TrackId, number>;
export const t0Multiplier =
  Math.max(...trackIds.filter((t) => t !== 'T0').map((t) => strataPerTrack[t])) / strataPerTrack.T0;

if (!Number.isInteger(t0Multiplier) || t0Multiplier !== 3)
  throw new Error(`T0's matching multiplier ${t0Multiplier} is not the frozen 3`);

export const replicatesOf = (track: TrackId, cutoff: CutoffKey, kind: Kind) =>
  replicatesBase[cutoff][kind] * (track === 'T0' ? t0Multiplier : 1);

// per-lane deterministic bounds (requested evaluations, rounded up to 1,000): broad no designs; refine ≤ 3 shortlisted
// members of every broad replicate of the stratum (with rounds) + 2 focus seeds; informed ≤ 16 projected seeds + 2 focus
const up = (x: number) => Math.ceil(x / 1000) * 1000;
const maxBroadReplicates = (replicatesBase.C24.broad + maxRounds) * t0Multiplier;

export const laneCaps: Record<Kind, number> = {
  broad: up(laneWorstCase(schedules.broad, 0, 0)),
  refine: up(laneWorstCase(schedules.refine, maxBroadReplicates * 3 * 25 + 2 * 128, 2)),
  informed: up(laneWorstCase(schedules.informed, 16 * 25 + 2 * 128, 2))
};

// The base plan's lane counts and requested-evaluation caps (planning; the measured pilot rates convert them to time)
export const basePlan = () => {
  const rows: { track: TrackId; strata: number; cutoff: CutoffKey; kind: Kind; lanes: number; capRequested: number }[] =
    [];

  for (const t of trackIds)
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

// the escalation ceiling: every stratum's two extra broad rounds (and two informed at C24), mirrored in T0
export const escalationPlan = () => {
  const rows: { track: TrackId; cutoff: CutoffKey; kind: Kind; lanes: number; capRequested: number }[] = [];

  for (const t of trackIds)
    for (const c of ['C19', 'C21', 'C23', 'C24'] as CutoffKey[])
      for (const k of ['broad', 'informed'] as Kind[]) {
        if (k === 'informed' && c !== 'C24') continue;

        const lanes = strataPerTrack[t] * maxRounds * (t === 'T0' ? t0Multiplier : 1);

        rows.push({ track: t, cutoff: c, kind: k, lanes, capRequested: lanes * laneCaps[k] });
      }
  return rows;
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
