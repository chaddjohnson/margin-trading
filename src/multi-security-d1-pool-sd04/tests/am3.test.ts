// MSD1-SD04 AM3 engineering tests (CPU, data-safe: synthetic measurements and ledgers, SD03's sealed JSON banks; no price
// row is read). GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test \
//   src/multi-security-d1-pool-sd04/tests/am3.test.ts
import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  AM3_PLAN_GPU_JOB_HOURS,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  ORIGINAL_CEILINGS,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  TIMING_PILOT_LIMITS,
  cutoffKeys,
  cutoffs
} from '../context.ts';
import { GATE_CHARGE, type LedgerRow, launchRefusal, usage } from '../jobs.ts';
import { type Sizing, plannedHoursOf, validateSizing } from '../stages.ts';
import { worstCase } from '../plan.ts';
import {
  ALLOWANCE,
  type Counts,
  type JobTimingRow,
  type Measurements,
  MULTIPLIER,
  SCENARIOS,
  doorModel,
  driftOf,
  forecastOf,
  measurementsOf,
  project,
  remainingOf,
  requestedOf,
  secondsOf,
  timingJobs,
  timingPlanOf,
  worstCounts
} from '../am3.ts';

const DOORS = ['D19', 'D21', 'D23', 'D24'] as const;
const t = (s: number) => new Date(Date.UTC(2026, 11, 12, 0, 0, s)).toISOString();

describe('AM3 constants (PROTOCOL-1.1.0.md §2)', () => {
  it('raises the GPU-hour ceilings to 55 / 49.5 and keeps the evaluation ceilings (AM3 history; AM4 bound in am4.test)', () => {
    assert.equal(CEILING_GPU_JOB_HOURS, 55);
    assert.equal(AM3_PLAN_GPU_JOB_HOURS, 49.5);
    assert.equal(CEILING_EVALUATIONS, 40_000_000);
    assert.equal(PLAN_EVALUATIONS, 36_000_000);
    assert.deepEqual(ORIGINAL_CEILINGS, {
      evaluations: 40_000_000,
      gpuJobHours: 24,
      planEvaluations: 36_000_000,
      planGpuJobHours: 21.6
    });
    assert.deepEqual(TIMING_PILOT_LIMITS, { evaluations: 250_000, gpuJobHours: 0.5 });
    assert.equal(MULTIPLIER, 1.25);
    assert.equal(ALLOWANCE, 0.01);
  });
});

describe('ledger usage (A2, review finding 1)', () => {
  const none = () => null;

  it('pairs start → end in order (the existing ledger shape: start, end, start, end)', () => {
    const rows: LedgerRow[] = [
      { t: t(0), kind: 'start', job: 'a', stage: 's', planned: 100 },
      { t: t(10), kind: 'end', job: 'a', stage: 's', wallSeconds: 10, requested: 50, gateCharge: GATE_CHARGE },
      { t: t(20), kind: 'start', job: 'a', stage: 's', planned: 100 },
      { t: t(25), kind: 'end', job: 'a', stage: 's', wallSeconds: 5, requested: 60, gateCharge: GATE_CHARGE }
    ];
    const u = usage(rows, none);

    assert.equal(u.jobs, 2);
    assert.equal(u.gpuJobHours * 3600, 15);
    assert.equal(u.requested, 110 + 2 * GATE_CHARGE);
    assert.deepEqual(u.unpaired, []);
    assert.deepEqual(u.superseded, []);
  });
  it('charges a killed run up to its resume at its planned bound, never double-counting the resumed end', () => {
    const rows: LedgerRow[] = [
      { t: t(0), kind: 'start', job: 'k', stage: 's', planned: 1000 },
      { t: t(2700), kind: 'start', job: 'k', stage: 's', planned: 1000 },
      { t: t(2880), kind: 'end', job: 'k', stage: 's', wallSeconds: 180, requested: 300, gateCharge: GATE_CHARGE }
    ];
    const u = usage(rows, none);

    assert.equal(u.gpuJobHours * 3600, 2700 + 180);
    assert.equal(u.requested, 1000 + GATE_CHARGE + 300 + GATE_CHARGE);
    assert.deepEqual(u.unpaired, []);
    assert.deepEqual(u.superseded, ['k']);
  });
  it('keeps the last start without an end open (unpaired), counted to its last event and its bound', () => {
    const rows: LedgerRow[] = [{ t: t(0), kind: 'start', job: 'o', stage: 's', planned: 500 }];
    const u = usage(rows, () => Date.parse(t(42)));

    assert.equal(u.gpuJobHours * 3600, 42);
    assert.equal(u.requested, 500 + GATE_CHARGE);
    assert.deepEqual(u.unpaired, ['o']);
  });
  it('ignores note rows written after an end', () => {
    const rows: LedgerRow[] = [
      { t: t(0), kind: 'start', job: 'n', stage: 's', planned: 10 },
      { t: t(3), kind: 'end', job: 'n', stage: 's', wallSeconds: 3, requested: 7, gateCharge: GATE_CHARGE },
      { t: t(4), kind: 'note', job: 'n', stage: 's', outcome: 'post-end: failed: x' }
    ];
    const u = usage(rows, none);

    assert.equal(u.gpuJobHours * 3600, 3);
    assert.deepEqual(u.unpaired, []);
  });
});

describe('launch guard (A2, review finding 2)', () => {
  const o = { job: 'j', planned: 1_000_000, plannedHours: 0.5, diskBytes: 1e9 };
  const free = 300 * 1024 ** 3;

  it('accepts within the AM3 ceilings and refuses beyond them', () => {
    assert.equal(launchRefusal({ requested: 0, gpuJobHours: 54 }, o, free), null);
    assert.match(launchRefusal({ requested: 0, gpuJobHours: 54.6 }, o, free)!, /GPU-job hours/);
    assert.match(launchRefusal({ requested: 39_500_000 - GATE_CHARGE, gpuJobHours: 0 }, o, free)!, /requested/);
    assert.match(launchRefusal({ requested: 0, gpuJobHours: 0 }, o, 100.5 * 1024 ** 3)!, /reserve/);
  });
  it('refuses every non-finite, negative or fractional input (never fails open on NaN)', () => {
    for (const bad of [
      { u: { requested: Number.NaN, gpuJobHours: 0 }, o },
      { u: { requested: 0, gpuJobHours: Number.NaN }, o },
      { u: { requested: 0, gpuJobHours: 0 }, o: { ...o, planned: Number.NaN } },
      { u: { requested: 0, gpuJobHours: 0 }, o: { ...o, plannedHours: Number.NaN } },
      { u: { requested: 0, gpuJobHours: 0 }, o: { ...o, diskBytes: Number.NaN } },
      { u: { requested: 0, gpuJobHours: 0 }, o: { ...o, planned: 1.5 } },
      { u: { requested: 0, gpuJobHours: 0 }, o: { ...o, plannedHours: -1 } },
      { u: { requested: 0, gpuJobHours: 0 }, o: { ...o, planned: Number.POSITIVE_INFINITY } }
    ])
      assert.match(launchRefusal(bad.u, bad.o, free)!, /non-finite/);
    assert.match(launchRefusal({ requested: 0, gpuJobHours: 0 }, o, Number.NaN)!, /non-finite/);
  });
});

// a synthetic, valid AM3 sizing record (the shape size-am3 seals)
const sizingFixture = (): Sizing => {
  const model: Sizing['model'] = {
    secondsPerEvaluation: {},
    sliceCallSeconds: {},
    overheadSeconds: {},
    parseSeconds: {},
    multipliers: { evaluation: 1.25, overhead: 1.25, allowance: 0.01 }
  };

  for (const d of DOORS) {
    model.secondsPerEvaluation[`nominal ${d}`] = 0.0016;
    model.secondsPerEvaluation[`p1 ${d}`] = 0.0025;
    model.secondsPerEvaluation[`p2 ${d}`] = 0.004;
    model.sliceCallSeconds[`slice-detail ${d}`] = d === 'D19' ? 0 : 2;
    model.sliceCallSeconds[`slice-diagnostics ${d}`] = d === 'D19' ? 0 : 3;
    model.overheadSeconds[`job ${d}`] = 20;
    model.overheadSeconds[`first ${d}`] = 5;
    model.parseSeconds[d] = 15;
  }
  return { decision: 'GO', plan: 'A', runnerUps: 1, diagnosticDraws: 256, model };
};

describe('sizing record validation (A2, review finding 2)', () => {
  it('accepts the complete Plan A record', () => assert.deepEqual(validateSizing(sizingFixture()), []));
  it('refuses a missing, misnamed, non-finite or out-of-design field', () => {
    const cases: [string, (s: Sizing) => void, RegExp][] = [
      ['runnerUps missing', (s) => delete (s as Partial<Sizing>).runnerUps, /runnerUps/],
      ['runnerUps 0', (s) => (s.runnerUps = 0), /runnerUps/],
      ['diagnosticDraws 128', (s) => (s.diagnosticDraws = 128), /diagnosticDraws/],
      ['plan C', (s) => (s.plan = 'C'), /plan C/],
      ['STOP', (s) => (s.decision = 'STOP'), /decision STOP/],
      ['p1 rate missing', (s) => delete s.model.secondsPerEvaluation['p1 D23'], /p1 D23/],
      ['p2 rate NaN', (s) => (s.model.secondsPerEvaluation['p2 D21'] = Number.NaN), /p2 D21/],
      ['slice-detail D24 zero', (s) => (s.model.sliceCallSeconds['slice-detail D24'] = 0), /slice-detail D24/],
      ['job overhead missing', (s) => delete s.model.overheadSeconds['job D19'], /job D19/],
      ['parse missing', (s) => delete s.model.parseSeconds.D21, /parseSeconds D21/],
      ['multiplier 1.1', (s) => (s.model.multipliers.overhead = 1.1), /multipliers.overhead/],
      ['allowance 0', (s) => (s.model.multipliers.allowance = 0), /allowance/]
    ];

    for (const [name, mutate, re] of cases) {
      const s = sizingFixture();

      mutate(s);
      assert.match(validateSizing(s).join('; '), re, name);
    }
  });
  it('plans a job at (evaluation × 1.25 + overhead × 1.25) × 1.01 and refuses a missing entry or bad count', () => {
    const s = sizingFixture();
    const h = plannedHoursOf(s, 'D21', { nominal: 1000, p1: 2000, p2: 394 }, { sliceDetail: 1, sliceDiagnostics: 1 });
    const e = 1000 * 0.0016 + 2000 * 0.0025 + 394 * 0.004 + 2 + 3;

    assert.ok(Math.abs(h - ((e * 1.25 + 20 * 1.25) * 1.01) / 3600) < 1e-12);
    // a D19 job has no slice calls; a slice call on D19 would be charged 0 s by design (C19 has no previous fold)
    assert.ok(plannedHoursOf(s, 'D19', { nominal: 10 }) > 0);
    delete s.model.overheadSeconds['job D23'];
    assert.throws(() => plannedHoursOf(s, 'D23', { p2: 394 }), /missing/);
    assert.throws(() => plannedHoursOf(sizingFixture(), 'D21', { p1: Number.NaN }), /counts/);
    assert.throws(() => plannedHoursOf(sizingFixture(), 'D21', { p1: 2.5 }), /counts/);
  });
});

// synthetic measurements: original pilot (D19, D24) + four timing jobs per door
const call = (n: number, ms: number) => ({ n, fresh: n, ms });
const job = (id: string, calls: Record<string, ReturnType<typeof call>>, wall: number, door: number) => ({
  id,
  kind: id,
  calls,
  ledger: { wallSeconds: wall, phases: { door, session: 1, lab: 1, body: 1, close: 1 }, parsed: [] }
});
const fixtureMeasurements = (): Measurements => {
  const original = {
    D19: { 'nominal-five': call(2000, 2000), 'p1-five': call(1024, 1800), 'p2-five': call(786, 1900) },
    D24: {
      'nominal-five': call(2000, 3200),
      'p1-five': call(1024, 2600),
      'p2-five': call(786, 3100),
      'slice-detail': call(4, 1600),
      'slice-diagnostics': call(128, 1900)
    }
  };
  const timing = Object.fromEntries(
    DOORS.map((d) => {
      const sl: Record<string, ReturnType<typeof call>> = d === 'D19'
        ? {}
        : { sliceDetail: call(14, 2500), sliceDiagnostics: call(256, 3000) };

      return [
        d,
        [
          // J1: 20 s of calls, door phase 12 s (5 symbols parsed: 12 − 2 = 10 s), wall 50 s → overhead 50 − 20 − 10 = 20
          job('J1', { census: call(4000, 6000), p1RoundA: call(3072, 8000), p2: call(1182, 6000), ...sl }, 50, 12),
          // J2: door 10 s (parse 8 s), wall 45 s → overhead 45 − 20 − 8 = 17
          job('J2', { census: call(3000, 6000), p1RoundA: call(3072, 8000), p2: call(1182, 6000), ...sl }, 45, 10),
          // J3: door 2 s (memoized), wall 36 s → overhead 36 − 20 − 0 = 16
          job('J3', { census: call(3000, 6000), p1RoundA: call(3072, 8000), p2: call(1182, 6000), ...sl }, 36, 2),
          // J4: cached door 1 s → overhead 40 − 25 = 15
          job('J4', { p1RoundB: call(9252, 20000), p2: call(1182, 4000), p2RunnerUp: call(394, 1000) }, 40, 1)
        ]
      ];
    })
  );
  return measurementsOf(original, timing);
};

describe('the amended sizing model (PROTOCOL-1.1.0.md §4)', () => {
  const m = fixtureMeasurements();

  it('uses shape-specific rates: the maximum per mode and door, never a proxy across modes', () => {
    const d24 = doorModel(m, 'D24');

    assert.equal(d24.secondsPerEvaluation.nominal, Math.max(3.2 / 2000, 6 / 4000, 6 / 3000));
    assert.equal(d24.secondsPerEvaluation.p1, Math.max(2.6 / 1024, 8 / 3072, 20 / 9252));
    assert.equal(d24.secondsPerEvaluation.p2, Math.max(3.1 / 786, 6 / 1182, 4 / 1182, 1 / 394));
    // slice modes per CALL (latency-bound), never per evaluation and never the P1/P2 rate
    assert.equal(d24.sliceCallSeconds['slice-detail'], 2.5);
    assert.equal(d24.sliceCallSeconds['slice-diagnostics'], 3);
    assert.equal(doorModel(m, 'D19').sliceCallSeconds['slice-detail'], 0);
  });
  it('charges the per-job overhead (own parse excluded) to every job, and the parse and first-job surplus per process', () => {
    // D19 (no slice calls): J1 50 − 20 − 10 = 20; J2 45 − 20 − 8 = 17; J3 36 − 20 − 0 = 16; J4 40 − 25 − 0 = 15
    const d19 = doorModel(m, 'D19');

    assert.deepEqual(m.jobOverhead.D19, [17, 16, 15]);
    assert.equal(d19.jobOverheadSeconds, 17);
    assert.equal(d19.firstJobSurplusSeconds, 20 - 17);
    assert.equal(d19.parse11Seconds, ((10 + 8) * 11) / 10);
    // D21 (slice calls 5.5 s inside the calls, never in the overhead): J2 11.5, J3 10.5, J4 15; J1 14.5 → no surplus
    assert.deepEqual(m.jobOverhead.D21, [11.5, 10.5, 15]);
    assert.equal(doorModel(m, 'D21').firstJobSurplusSeconds, 0);
  });
  it('refuses a door without a measurement of a mode', () => {
    const bad = { ...m, rates: { ...m.rates } };

    delete bad.rates['p2 D23'];
    assert.throws(() => doorModel(bad, 'D23'), /p2 D23/);
  });
  it('splits each cutoff into evaluation and overhead seconds from exact counts', () => {
    const dm = doorModel(m, 'D23');
    const n: Counts = {
      census: 10,
      p1Evaluations: 20,
      p2Evaluations: 30,
      sliceDetailCalls: 2,
      sliceDiagnosticCalls: 1,
      jobs: 5,
      roundProcesses: 3,
      gateCharges: 5 * GATE_CHARGE
    };
    const s = secondsOf(dm, n);

    assert.equal(
      s.evaluation,
      10 * dm.secondsPerEvaluation.nominal +
        20 * dm.secondsPerEvaluation.p1 +
        30 * dm.secondsPerEvaluation.p2 +
        2 * dm.sliceCallSeconds['slice-detail'] +
        dm.sliceCallSeconds['slice-diagnostics']
    );
    assert.equal(s.overhead, 5 * dm.jobOverheadSeconds + 3 * (dm.parse11Seconds + dm.firstJobSurplusSeconds));
  });
});

describe('worst-case counts (PROTOCOL.md §11.3, Plan A)', () => {
  it('reproduces the frozen worst case exactly: 5,544 jobs and 32,475,807 requested', () => {
    const w = worstCase();
    let req = 0;
    let jobs = 0;

    for (const c of cutoffKeys) {
      const n = worstCounts(c);

      req += requestedOf(c, n, c === 'C19' ? 0 : 2 * 1023, c === 'C19' ? 0 : 50 * 256);
      jobs += n.jobs;
      assert.equal(n.sliceDetailCalls, c === 'C19' ? 0 : 462);
      assert.equal(n.sliceDiagnosticCalls, c === 'C19' ? 0 : 50);
    }
    assert.equal(jobs, 5544);
    assert.equal(req, w.evaluations);
    assert.equal(req, 32_475_807);
  });
  it('never forecasts more remaining work than the worst case (any campaign state)', () => {
    for (const c of cutoffKeys) {
      const r = remainingOf(c);
      const w = worstCounts(c);

      assert.ok(r.jobs <= w.jobs, `${c} jobs`);
      assert.ok(r.census <= w.census, `${c} census`);
      assert.ok(r.p1Evaluations <= w.p1Evaluations, `${c} P1`);
      assert.ok(r.p2Evaluations <= w.p2Evaluations, `${c} P2`);
      assert.ok(r.requested <= requestedOf(c, w, c === 'C19' ? 0 : 2046, c === 'C19' ? 0 : 12_800), `${c} requested`);
    }
  });
});

describe('the GO rule: binding scenario ≤ the planning bound (AM4 53.0 h; AM3 49.5 h) AND ≤ 36,000,000 requested', () => {
  const m = fixtureMeasurements();
  const zero: Counts = {
    census: 0,
    p1Evaluations: 0,
    p2Evaluations: 0,
    sliceDetailCalls: 0,
    sliceDiagnosticCalls: 0,
    jobs: 0,
    roundProcesses: 0,
    gateCharges: 0
  };
  const only = (n: Partial<Counts>) => () => ({ ...zero, ...n });

  it('applies the multipliers to the forecast only, the allowance on the forecast, and adds the spend unmultiplied', () => {
    const p = project(m, { requested: 1000, gpuJobHours: 2 }, only({ census: 3600 * 100, jobs: 100 }));
    const evalH = cutoffKeys.reduce((a, c) => a + 100 * doorModel(m, cutoffs[c].door).secondsPerEvaluation.nominal, 0);
    const ovH = cutoffKeys.reduce((a, c) => a + (100 * doorModel(m, cutoffs[c].door).jobOverheadSeconds) / 3600, 0);

    for (const [k, mul] of Object.entries(SCENARIOS)) {
      const s = p.scenarios[k as keyof typeof SCENARIOS];

      assert.ok(Math.abs(s.forecastHours - (evalH * mul.evaluation + ovH * mul.overhead) * 1.01) < 1e-9, k);
      assert.ok(Math.abs(s.totalHours - (2 + s.forecastHours)) < 1e-12, k);
    }
    assert.ok(p.scenarios.binding.totalHours > p.scenarios.evaluation125.totalHours);
    assert.ok(p.scenarios.evaluation125.totalHours > p.scenarios.expected.totalHours);
    assert.equal(p.requested, 1000 + Math.ceil(p.forecastRequested * 1.01));
  });
  it('decides at the exact bounds (hours)', () => {
    const counts = only({ jobs: 1000 });
    const f = project(m, { requested: 0, gpuJobHours: 0 }, counts).scenarios.binding.forecastHours;
    const at = project(m, { requested: 0, gpuJobHours: PLAN_GPU_JOB_HOURS - f - 1e-9 }, counts);
    const over = project(m, { requested: 0, gpuJobHours: PLAN_GPU_JOB_HOURS - f + 1e-6 }, counts);

    assert.ok(at.scenarios.binding.totalHours <= PLAN_GPU_JOB_HOURS);
    assert.equal(at.decision, 'GO');
    assert.equal(over.decision, 'STOP');
    // the expected scenario alone under the bound does not make a GO
    assert.ok(over.scenarios.expected.totalHours < PLAN_GPU_JOB_HOURS);
  });
  it('decides at the exact bounds (requested)', () => {
    const counts = only({ jobs: 1 });
    const F = project(m, { requested: 0, gpuJobHours: 0 }, counts);
    const need = F.requested; // ceil(forecast × 1.01)
    const at = project(m, { requested: PLAN_EVALUATIONS - need, gpuJobHours: 0 }, counts);
    const over = project(m, { requested: PLAN_EVALUATIONS - need + 1, gpuJobHours: 0 }, counts);

    assert.equal(at.requested, PLAN_EVALUATIONS);
    assert.equal(at.decision, 'GO');
    assert.equal(over.decision, 'STOP');
  });
  it('refuses (STOP) on a non-finite projection', () => {
    const bad = { ...m, jobOverhead: { ...m.jobOverhead, D24: [Number.NaN] } };

    assert.throws(() => project(bad, { requested: 0, gpuJobHours: 0 }), /job overhead D24/);
    assert.equal(project(m, { requested: 0, gpuJobHours: Number.NaN }).decision, 'STOP');
  });
});

describe('reprojection and drift (PROTOCOL-1.1.0.md §5)', () => {
  const sz = sizingFixture();
  const rows: JobTimingRow[] = [
    {
      cutoff: 'C21',
      round: 'A',
      superset: 'X',
      job: 'sd04-C21-A-X',
      timing: { census: { n: 1000, ms: 2000 }, p1: { n: 2000, ms: 6000 }, slices: { n: 14, ms: 2000 } },
      plannedHours: 0.01
    },
    {
      cutoff: 'C21',
      round: 'B',
      superset: 'X',
      job: 'sd04-C21-B-X',
      timing: { p1: { n: 1000, ms: 2500 }, p2: { n: 394, ms: 1576 } },
      plannedHours: 0.01
    },
    {
      cutoff: 'C21',
      round: 'C',
      superset: 'Y',
      job: 'sd04-C21-C-Y',
      timing: { p2: { n: 394, ms: 1 } },
      plannedHours: 0
    }
  ];
  const ledger: LedgerRow[] = [
    { t: t(0), kind: 'end', job: 'sd04-C21-A-X', stage: 'A', outcome: 'complete', wallSeconds: 40 },
    { t: t(1), kind: 'end', job: 'sd04-C21-B-X', stage: 'B', outcome: 'complete', wallSeconds: 24.076 },
    { t: t(2), kind: 'end', job: 'sd04-C21-C-Y', stage: 'C', outcome: 'failed: x', wallSeconds: 9 }
  ];

  it('measures drift against the expected model from the timing log and complete ledger ends only', () => {
    const d = driftOf(sz, rows, ledger);
    const expEval = 1000 * 0.0016 + 2000 * 0.0025 + 2 + (1000 * 0.0025 + 394 * 0.004);
    const actEval = 10 + 4.076;

    assert.equal(d.jobs, 2);
    assert.ok(Math.abs(d.evaluation - actEval / expEval) < 1e-12);
    assert.ok(Math.abs(d.overhead - (40 - 10 + (24.076 - 4.076)) / 40) < 1e-12);
  });
  it('applies max(1.25, drift) per part to the remaining forecast only, + 1 %; the spend is added unmultiplied', () => {
    const n = { ...worstCounts('C21'), requested: 1_000_000 };
    const slow = forecastOf(
      sz.model,
      [{ cutoff: 'C21', counts: n }],
      { evaluation: 1.6, overhead: 0.9 },
      { requested: 5, gpuJobHours: 3 }
    );
    const ok = forecastOf(
      sz.model,
      [{ cutoff: 'C21', counts: n }],
      { evaluation: 1, overhead: 1 },
      { requested: 5, gpuJobHours: 3 }
    );

    assert.deepEqual(slow.multipliers, { evaluation: 1.6, overhead: 1.25, allowance: 0.01 });
    assert.deepEqual(ok.multipliers, { evaluation: 1.25, overhead: 1.25, allowance: 0.01 });
    assert.ok(slow.projected.gpuJobHours > ok.projected.gpuJobHours);
    assert.ok(Math.abs(ok.projected.gpuJobHours - (3 + ok.forecast.gpuJobHours)) < 1e-12);
    assert.equal(ok.projected.evaluations, 5 + Math.ceil(1_000_000 * 1.01));
  });
  it('does not fit when the bounds would be exceeded, and fails closed on NaN', () => {
    const n = { ...worstCounts('C24'), requested: 0 };

    assert.equal(
      forecastOf(
        sz.model,
        [{ cutoff: 'C24', counts: n }],
        { evaluation: 1, overhead: 1 },
        { requested: 0, gpuJobHours: PLAN_GPU_JOB_HOURS - 0.1 }
      ).fits,
      false
    );
    assert.equal(
      forecastOf(sz.model, [], { evaluation: 1, overhead: 1 }, { requested: 0, gpuJobHours: PLAN_GPU_JOB_HOURS }).fits,
      true
    );
    assert.equal(
      forecastOf(sz.model, [], { evaluation: 1, overhead: 1 }, { requested: 0, gpuJobHours: PLAN_GPU_JOB_HOURS + 1e-9 })
        .fits,
      false
    );
    assert.equal(
      forecastOf(sz.model, [], { evaluation: 1, overhead: 1 }, { requested: 36_000_001, gpuJobHours: 0 }).fits,
      false
    );
    assert.equal(
      forecastOf(sz.model, [], { evaluation: Number.NaN, overhead: 1 }, { requested: 0, gpuJobHours: Number.NaN }).fits,
      false
    );
  });
});

describe('the supplemental timing confirmation (PROTOCOL-1.1.0.md §3)', () => {
  it('predeclares four jobs per door group: J1 cold-first, J2 cold-parse, J3 cold-memoized, J4 = J1 cached', () => {
    const j = timingJobs();

    assert.deepEqual(
      j.map((x) => [x.id, x.kind, x.superset]),
      [
        ['J1', 'cold-first', 'DE+GDX+XME+KBE+XBI'],
        ['J2', 'cold-parse', 'IBB+XLB+EWA+SLV+XLV'],
        ['J3', 'cold-memoized', 'DE+GDX+IBB+XME+XLB'],
        ['J4', 'cached', 'DE+GDX+XME+KBE+XBI']
      ]
    );
    const s = (x: string) => x.split('+');

    assert.equal(new Set([...s(j[0]!.superset), ...s(j[1]!.superset)]).size, 10);
    assert.ok(s(j[2]!.superset).every((x) => [...s(j[0]!.superset), ...s(j[1]!.superset)].includes(x)));
  });
  it('fits the 250,000-requested sublimit with the gate charges (exact counts from the sealed banks)', () => {
    let total = 0;

    for (const d of DOORS)
      for (const p of timingPlanOf(d)) {
        total += p.planned + GATE_CHARGE;
        assert.equal(p.sliceItems.length > 0, d !== 'D19' && p.cold, `${d} ${p.J.id} slices`);
        assert.equal(p.diagItems.length, d !== 'D19' && p.cold ? 256 : 0, `${d} ${p.J.id} diagnostics`);
        assert.equal(p.census.length > 0, p.cold, `${d} ${p.J.id} census`);
      }
    assert.equal(total, 131_532);
    assert.ok(total <= TIMING_PILOT_LIMITS.evaluations);
  });
});
