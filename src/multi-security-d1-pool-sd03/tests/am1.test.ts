// MSD1-SD03 AM1 targeted tests (AMENDMENTS.md AM1: the owner's P1 decision). No evaluation and no market data: the sealed
// pilot-based sizing record (results/plan/sizing.json, the original STOP) is read as data only.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-sd03/tests/am1.test.ts
// Covers: the amended allocation (54 base lanes, R101–R106; rounds R107/R108, ≤ 18 lanes; L = 3; deterministic,
// symbol-free seed keys unchanged for the retained replicates), both replicate-round bounds of the projection, the AM1
// sizing math (reproduces the approved P1 projection; the 32.1 h one-decimal planning bound; STOP on a discrepancy), the
// unchanged hard ceilings and frozen planning bound, the preserved original STOP record, and the launch guard's refusal of
// over-budget execution.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CEILING_EVALUATIONS, CEILING_GPU_JOB_HOURS, seedOf, sizingAm1File, sizingFile } from '../context.ts';
import {
  REFINE_LANE_OPTIONS,
  laneCaps,
  perMemberMax,
  refineLanesOf,
  refineQuotaFull,
  replicates,
  schedules
} from '../budget.ts';
import {
  AM1,
  FROZEN_BASE_REPLICATES,
  ORIGINAL_SIZING_SHA256,
  MATCHED_MAX,
  PLANNING,
  am1Check,
  am1Decision,
  broadSpec,
  broadSpecs,
  oneDecimal,
  projectCampaign,
  symbolBound,
  symbolExpected
} from '../stages.ts';
import { laneCells } from '../space.ts';
import { launchRefusal } from '../jobs.ts';
import { sha256File, readJson } from '../records.ts';

type SizingRecord = Parameters<typeof projectCampaign>[0] & {
  used: { requested: number; gpuJobHours: number };
  projections: { L: number; requested: number; gpuJobHours: number; fits: boolean }[];
};
const original = () => readJson<SizingRecord>(sizingFile);

test('AM1 allocation: 9 cells × 6 replicates = 54 base lanes R101–R106; rounds add R107 then R108 (≤ 18 lanes)', () => {
  assert.equal(replicates.base, 6);
  assert.equal(replicates.maxRounds, 2);
  assert.equal(replicates.roundThreshold, 0.02);
  assert.equal(replicates.refineSeeds, 24);
  assert.equal(laneCells().length, 9);

  const specs = broadSpecs('C19');

  assert.equal(specs.length, 54);
  assert.deepEqual([...new Set(specs.map((s) => s.replicate))].sort(), [101, 102, 103, 104, 105, 106]);
  for (const c of laneCells()) assert.equal(specs.filter((s) => s.cell!.laneCell === c.laneCell).length, 6);
  assert.equal(specs.filter((s) => s.cell!.laneCell === 'P.A0').length / specs.length, 1 / 9);
  // the round lanes: the next replicate of every cell (stages.ts: nextReplicate = last + 1), at most two rounds
  const lastBase = Math.max(...specs.map((s) => s.replicate));
  const rounds = [1, 2].map((k) => laneCells().map((c) => broadSpec('C19', c.laneCell, lastBase + k)));

  assert.deepEqual(
    rounds.map((r) => r[0]!.replicate),
    [107, 108]
  );
  assert.equal(rounds.flat().length, 18);
  assert.equal(specs.length + rounds.flat().length, 72);
});

test('AM1 keeps the deterministic, symbol-free seed construction of the retained replicates', () => {
  const s = broadSpec('C21', 'D.B1', 104);

  assert.equal(s.key, 'C21/D/broad/D.B1/R104');
  assert.equal(s.seedKey, s.key);
  assert.ok(!/DE|GDX|IBB|XME|XLB|EWA|SLV|XLV|KBE|XBI|ITB/.test(s.seedKey));
  assert.deepEqual(seedOf(s.seedKey), seedOf('C21/D/broad/D.B1/R104'));
  // identical keys at every cutoff pattern; the six retained replicates are the first six of the frozen eight
  for (const c of ['C19', 'C21', 'C23', 'C24'] as const)
    assert.deepEqual(
      broadSpecs(c).map((x) => x.key),
      laneCells().flatMap((cell) => [101, 102, 103, 104, 105, 106].map((r) => `${c}/D/broad/${cell.laneCell}/R${r}`))
    );
});

test('the symbol-job bound counts 54 + 18 broad lanes and (1 + 5) × 3 refinement lanes', () => {
  const broadLanes = 9 * (6 + 2);
  const expected =
    broadLanes * laneCaps.broad +
    broadLanes * schedules.broad.shortlist * perMemberMax +
    (refineQuotaFull + 1) * 3 * laneCaps.refine +
    (refineQuotaFull + 1) * 3 * schedules.refine.shortlist * perMemberMax +
    MATCHED_MAX * perMemberMax;

  assert.equal(symbolBound(3), expected);
  assert.ok(symbolBound(3) < CEILING_EVALUATIONS);
});

test('refineLanesOf: the original STOP (null) refuses; AM1 L = 3 is accepted; values outside the options refuse', () => {
  assert.throws(() => refineLanesOf({ refineLanes: null }));
  assert.equal(refineLanesOf({ refineLanes: 3 }), 3);
  assert.throws(() => refineLanesOf({ refineLanes: 5 }));
  assert.ok((REFINE_LANE_OPTIONS as readonly number[]).includes(AM1.refineLanes));
});

test('the original sizing STOP record is preserved byte-identical and read-only', () => {
  assert.equal(sha256File(sizingFile), ORIGINAL_SIZING_SHA256);
  assert.equal(fs.statSync(sizingFile).mode & 0o222, 0);

  const o = original() as SizingRecord & { decision: { refineLanes: number | null } };

  assert.equal(o.decision.refineLanes, null);
  assert.notEqual(sizingAm1File, sizingFile);
});

test('unchanged hard ceilings and frozen planning bound; AM1 changes only the GPU-hour planning bound', () => {
  assert.equal(CEILING_EVALUATIONS, 220_000_000);
  assert.equal(CEILING_GPU_JOB_HOURS, 40);
  assert.deepEqual(PLANNING, { evaluations: 165_000_000, gpuJobHours: 30 });
  assert.equal(AM1.planning.evaluations, PLANNING.evaluations);
  assert.equal(AM1.planning.gpuJobHours, 32.1);
  assert.equal(FROZEN_BASE_REPLICATES, 8);
});

test('the frozen projection is reproduced exactly from the sealed measurements (base 8, one round)', () => {
  const o = original();

  for (const p of o.projections) {
    const r = projectCampaign(o, o.used, p.L, { base: FROZEN_BASE_REPLICATES, rounds: 1 });

    assert.equal(Math.round(r.requested), p.requested);
    assert.equal(Math.round(r.hours * 100) / 100, p.gpuJobHours);
  }
});

test('AM1 sizing math: P1 at L = 3 reproduces the approved 90.6 / 97.7 M and 29.8 / 32.1 h and fits', () => {
  const o = original();
  const one = projectCampaign(o, o.used, 3, { base: 6, rounds: 1 });
  const two = projectCampaign(o, o.used, 3, { base: 6, rounds: 2 });
  const c1 = am1Check(one, AM1.approved.oneRound);
  const c2 = am1Check(two, AM1.approved.twoRounds);

  assert.equal(c1.requestedMOneDecimal, 90.6);
  assert.equal(c2.requestedMOneDecimal, 97.7);
  assert.equal(c1.gpuJobHoursOneDecimal, 29.8);
  assert.equal(c2.gpuJobHoursOneDecimal, 32.1);
  assert.ok(two.hours > 32.1 && two.hours < 32.15); // fits only at the reported one-decimal precision
  assert.ok(c1.fitsPlanning && c2.fitsPlanning && c1.withinApproved && c2.withinApproved);
  assert.deepEqual(am1Decision([c1, c2]), { refineLanes: 3, stop: null });
  // the per-symbol worst case uses both rounds: 9 × (6 + 2) broad lanes
  const e1 = symbolExpected('D24', 3, o, { base: 6, rounds: 1 });
  const e2 = symbolExpected('D24', 3, o, { base: 6, rounds: 2 });

  assert.ok(e2.requested - e1.requested > 9 * o.perLane.D24.broad);
  // the reserve is ≈ 7.9 h = 19.7 % of the ceiling, not 25 %
  assert.equal(oneDecimal(CEILING_GPU_JOB_HOURS - two.hours), 7.9);
  assert.ok((CEILING_GPU_JOB_HOURS - two.hours) / CEILING_GPU_JOB_HOURS < 0.2);
});

test('AM1 sizing stops on a discrepancy: over the one-decimal bound, over the approved projection or over 165 M', () => {
  const ok = { requested: 97_000_000, hours: 32.12 };

  assert.equal(am1Decision([am1Check(ok, AM1.approved.twoRounds)]).refineLanes, 3);
  assert.equal(
    am1Decision([am1Check({ requested: 97_000_000, hours: 32.15 }, AM1.approved.twoRounds)]).refineLanes,
    null
  );
  assert.equal(am1Decision([am1Check({ requested: 98_000_000, hours: 31 }, AM1.approved.twoRounds)]).refineLanes, null);
  assert.equal(
    am1Decision([am1Check({ requested: 166_000_000, hours: 20 }, { requestedM: 200, gpuJobHours: 32.1 })]).refineLanes,
    null
  );
  // the frozen allocation (8 replicates, L = 3) does not fit AM1's bound: AM1 is specific to P1
  const o = original();

  assert.equal(
    am1Decision([am1Check(projectCampaign(o, o.used, 3, { base: 8, rounds: 2 }), AM1.approved.twoRounds)]).refineLanes,
    null
  );
});

test('the launch guard refuses over-budget execution (evaluations, GPU-job hours, disk reserve) and admits a fitting job', () => {
  const GiB = 1024 ** 3;
  const job = { job: 'sd03-C24-DE', planned: symbolBound(3), plannedHours: 0.9, diskBytes: 10 * GiB };

  assert.equal(launchRefusal({ requested: 648_031, gpuJobHours: 0.2136 }, job, 250 * GiB), null);
  assert.match(
    launchRefusal({ requested: CEILING_EVALUATIONS - job.planned, gpuJobHours: 1 }, job, 250 * GiB) ?? '',
    /requested evaluations/
  );
  assert.match(launchRefusal({ requested: 1e6, gpuJobHours: 39.2 }, job, 250 * GiB) ?? '', /GPU-job hours/);
  assert.match(launchRefusal({ requested: 1e6, gpuJobHours: 1 }, job, 105 * GiB) ?? '', /disk reserve/);
});
