// The replicate rounds and T0's mirrored / matching rounds (src/d1dp-campaign/rounds.ts; PROTOCOL_R2.md §8) on synthetic
// lane results (no data, no GPU): the 2 % union trigger per stratum over its last replicate group, the first-feasible-fit
// trigger, eligibility (a stratum runs round k only after round k − 1), T0 mirroring on all four strata ×3, T0's own
// trigger, the T7V phase's matching round (only for a round T0 has not run), and the refusals.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CutoffKey } from '../context.ts';
import { roundReplicates } from '../budget.ts';
import { type RoundDecision, decideRound } from '../rounds.ts';
import { type TrackId, strataOfTrack, unconditionalTracks } from '../tracks.ts';
import type { LaneResult } from '../search.ts';
import { lane } from './fixtures.ts';

const c: CutoffKey = 'C19';
const flat = { robust: 100_000, net: 120_000, p90: 5000 };

// every stratum of the tracks, replicates of rounds 0 … upTo, with `better` (stratum → replicate) improved by 10 %
const lanesFor = (
  tracks: TrackId[],
  upTo: Record<string, number>,
  better: Record<string, number[]> = {},
  empty: Record<string, number[]> = {}
) => {
  const out = new Map<TrackId, LaneResult[]>();

  for (const t of tracks) {
    const ls: LaneResult[] = [];

    for (const st of strataOfTrack(t)) {
      const reps: number[] = [];

      for (let k = 0; k <= (upTo[t] ?? 0); k++) reps.push(...roundReplicates(t, c, 'broad', k));
      for (const r of reps) {
        const fits = (empty[st.id] ?? []).includes(r)
          ? []
          : [(better[st.id] ?? []).includes(r) ? { ...flat, robust: 110_000 } : flat];

        ls.push(lane(st.id, r, fits));
      }
    }
    out.set(t, ls);
  }
  return (t: TrackId) => out.get(t) ?? [];
};

describe('replicate rounds (main phase)', () => {
  it('no stratum fires: no job, T0 does not run', () => {
    const d = decideRound({
      c,
      stage: 'broad',
      phase: 'main',
      k: 1,
      lanes: lanesFor([...unconditionalTracks], {}),
      previous: null,
      t0RoundsRun: []
    });

    assert.equal(d.strata.length, 46);
    assert.equal(d.jobs.length, 0);
    assert.equal(d.t0.runs, false);
  });

  it('a challenger stratum improving > 2 % in its last base replicate fires; T0 mirrors on all four strata × 3', () => {
    const d = decideRound({
      c,
      stage: 'broad',
      phase: 'main',
      k: 1,
      lanes: lanesFor([...unconditionalTracks], {}, { 'T1/GDX/clamp': [202] }),
      previous: null,
      t0RoundsRun: []
    });

    assert.deepEqual(
      d.strata.filter((s) => s.fired).map((s) => s.stratum),
      ['T1/GDX/clamp']
    );
    assert.deepEqual(d.jobs, [
      {
        track: 'T0',
        part: 'r1',
        strata: ['T0/r2-neither', 'T0/r2-VGT-stop', 'T0/r2-GDX-stop', 'T0/r2-both-stops'],
        replicates: [207, 208, 209]
      },
      { track: 'T1', part: 'r1', strata: ['T1/GDX/clamp'], replicates: [203] }
    ]);
    assert.match(d.t0.reason, /mirrored/);
  });

  it('an improvement BEFORE the last replicate does not fire (only the last round counts)', () => {
    const d = decideRound({
      c,
      stage: 'broad',
      phase: 'main',
      k: 1,
      lanes: lanesFor([...unconditionalTracks], {}, { 'T1/GDX/clamp': [201] }),
      previous: null,
      t0RoundsRun: []
    });

    assert.equal(d.jobs.length, 0);
  });

  it("T0's own trigger over its last group of three base replicates makes T0 run (no challenger job)", () => {
    const d = decideRound({
      c,
      stage: 'broad',
      phase: 'main',
      k: 1,
      lanes: lanesFor([...unconditionalTracks], {}, { 'T0/r2-neither': [205] }),
      previous: null,
      t0RoundsRun: []
    });

    assert.deepEqual(
      d.jobs.map((j) => `${j.track} ${j.part}`),
      ['T0 r1']
    );
    assert.match(d.t0.reason, /its own trigger/);
  });

  it('a first feasible fit in the last replicate fires', () => {
    const d = decideRound({
      c,
      stage: 'broad',
      phase: 'main',
      k: 1,
      lanes: lanesFor([...unconditionalTracks], {}, {}, { 'T6/cooldown/GDX': [201] }),
      previous: null,
      t0RoundsRun: []
    });

    assert.deepEqual(
      d.strata.filter((s) => s.fired).map((s) => s.stratum),
      ['T6/cooldown/GDX']
    );
    assert.deepEqual(d.strata.find((s) => s.fired)!.trigger!.newStructures, ['T6/cooldown/GDX']);
  });

  it('round 2: only strata that ran round 1 are eligible; T0 eligible iff it ran round 1', () => {
    const lanes1 = lanesFor([...unconditionalTracks], {}, { 'T1/GDX/clamp': [202], 'T5/sma/GDX': [201] });
    const d1 = decideRound({ c, stage: 'broad', phase: 'main', k: 1, lanes: lanes1, previous: null, t0RoundsRun: [] });
    // round 1 ran: T1/GDX/clamp R203 improves again; T5/sma/GDX (never fired) improves in R202 but is not eligible
    const lanes2 = (t: TrackId) => [
      ...lanes1(t).filter((l) => !(l.structure === 'T5/sma/GDX' && l.replicate === 202)),
      ...(t === 'T1' ? [lane('T1/GDX/clamp', 203, [{ ...flat, robust: 125_000 }])] : []),
      ...(t === 'T5' ? [lane('T5/sma/GDX', 202, [{ ...flat, robust: 150_000 }])] : []),
      ...(t === 'T0' ? strataOfTrack('T0').flatMap((s) => [207, 208, 209].map((r) => lane(s.id, r, [flat]))) : [])
    ];
    const d2 = decideRound({ c, stage: 'broad', phase: 'main', k: 2, lanes: lanes2, previous: d1, t0RoundsRun: [1] });

    assert.equal(d2.strata.find((s) => s.stratum === 'T5/sma/GDX')!.ranPrevious, false);
    assert.deepEqual(
      d2.strata.filter((s) => s.fired).map((s) => s.stratum),
      ['T1/GDX/clamp']
    );
    assert.deepEqual(
      d2.jobs.map((j) => `${j.track} ${j.part} ${j.replicates.join(',')}`),
      ['T0 r2 210,211,212', 'T1 r2 204']
    );
  });

  it('refusals: round 3, informed before C24, round 2 without round 1', () => {
    const lanes = lanesFor([...unconditionalTracks], {});

    assert.throws(
      () => decideRound({ c, stage: 'broad', phase: 'main', k: 3, lanes, previous: null, t0RoundsRun: [] }),
      /outside/
    );
    assert.throws(
      () => decideRound({ c, stage: 'informed', phase: 'main', k: 1, lanes, previous: null, t0RoundsRun: [] }),
      /C24 only/
    );
    assert.throws(
      () => decideRound({ c, stage: 'broad', phase: 'main', k: 2, lanes, previous: null, t0RoundsRun: [] }),
      /needs the sealed decision/
    );
    assert.throws(
      () => decideRound({ c, stage: 'broad', phase: 'main', k: 1, lanes: () => [], previous: null, t0RoundsRun: [] }),
      /lacks the lanes/
    );
  });
});

describe('the T7V phase: T7V rounds and T0 matching rounds', () => {
  const t7 = (better: string[]) => lanesFor(['T7V'], {}, Object.fromEntries(better.map((s) => [s, [202]])));

  it('T7V fires round 1 and T0 has not run round 1: a matching round m1 on all four T0 strata', () => {
    const d = decideRound({
      c,
      stage: 'broad',
      phase: 't7v',
      k: 1,
      lanes: t7(['T7V/V+B']),
      previous: null,
      t0RoundsRun: []
    });

    assert.deepEqual(
      d.strata.map((s) => s.track).filter((t, i, a) => a.indexOf(t) === i),
      ['T7V']
    );
    assert.deepEqual(
      d.jobs.map((j) => `${j.track} ${j.part} ${j.strata.length} ${j.replicates.join(',')}`),
      ['T0 m1 4 207,208,209', 'T7V r1 1 203']
    );
  });

  it('T0 already ran round 1 (main): no second mirror', () => {
    const d = decideRound({
      c,
      stage: 'broad',
      phase: 't7v',
      k: 1,
      lanes: t7(['T7V/V']),
      previous: null,
      t0RoundsRun: [1]
    });

    assert.deepEqual(
      d.jobs.map((j) => `${j.track} ${j.part}`),
      ['T7V r1']
    );
    assert.match(d.t0.reason, /already ran/);
  });

  it('no T7V stratum fires: no job at all', () => {
    const d: RoundDecision = decideRound({
      c,
      stage: 'broad',
      phase: 't7v',
      k: 1,
      lanes: t7([]),
      previous: null,
      t0RoundsRun: []
    });

    assert.equal(d.jobs.length, 0);
    assert.equal(d.t0.runs, false);
  });
});
