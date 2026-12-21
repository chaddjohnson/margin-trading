// MSD1 A05A offline continuation (review 2, §3A/§3D): unit tests of the repaired production path in TypeScript. They
// cover the schedule binding of a job spec (MINI vs full, the planned bound, the CPU-reference variant) and the cgroup
// admission over EFFECTIVE limits. That admission takes the minimum over the job cgroup and its ancestors, and a
// missing file is lost telemetry. No market data, no GPU.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LABEL_RE, gateOf, isCpuRef, scheduleOf } from '../main.ts';
import { GATE_CHARGE, SCHEDULES, plannedBoundOf } from '../context.ts';
import { cgroupAdmission, effectiveLimit, cgroupChain } from '../guard.ts';

const GiB = 2 ** 30;
const T = { memoryHighBytes: 44 * GiB, memoryMaxBytes: 48 * GiB } as never;
const codeOf = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { code?: number }).code ?? -1;
  }
  return 0;
};
const job = (o: Record<string, unknown>) => ({ kind: 'search', size: 5, carriesForwardSliceOf: null, ...o });

test('scheduleOf binds the spec: MINI bound, full bound, mismatch refused (exit 5)', () => {
  const mini = plannedBoundOf(SCHEDULES.mini.schedule, 'search', 5, false);
  const full = plannedBoundOf(SCHEDULES.full.schedule, 'search', 5, false);

  assert.equal(mini, 352 + 64 + 29);
  assert.equal(full, 50_000 + 2_560 + 29);
  assert.equal(scheduleOf(job({ job: 'a05a-C19-SD05-38-unseeded', schedule: 'mini', plannedBound: mini }), 'fixture').version, SCHEDULES.mini.version);
  assert.equal(codeOf(() => scheduleOf(job({ job: 'a05a-C19-SD05-38-unseeded', schedule: 'mini', plannedBound: full }), 'fixture')), 5);
  assert.equal(codeOf(() => scheduleOf(job({ job: 'a05a-C19-SD05-38-unseeded', schedule: 'full', plannedBound: mini }), 'fixture')), 5);
  assert.equal(codeOf(() => scheduleOf(job({ job: 'a05a-C19-SD05-38-unseeded', plannedBound: mini }), 'fixture')), 5); // no schedule
});

test('scheduleOf: MINI on a real backend only under the acceptance scope (exit 6)', () => {
  const prev = process.env.MSD1_A05A_SCOPE;
  const mini = plannedBoundOf(SCHEDULES.mini.schedule, 'search', 5, false);

  try {
    delete process.env.MSD1_A05A_SCOPE;
    assert.equal(codeOf(() => scheduleOf(job({ job: 'a05a-ea-C19-SD05-38-unseeded', schedule: 'mini', plannedBound: mini }), 'official')), 6);
    process.env.MSD1_A05A_SCOPE = 'acceptance';
    assert.equal(codeOf(() => scheduleOf(job({ job: 'a05a-ea-C19-SD05-38-unseeded', schedule: 'mini', plannedBound: mini }), 'official')), 0);
  } finally {
    if (prev === undefined) delete process.env.MSD1_A05A_SCOPE;
    else process.env.MSD1_A05A_SCOPE = prev;
  }
});

test('the CPU-reference variant: no gate, its own bound, never on the official backend, never a GPU job on cpu-reference', () => {
  const cpuBound = plannedBoundOf(SCHEDULES.mini.schedule, 'search', 5, false, 0);
  const cpu = job({ job: 'a05a-ea-C19-SD05-38-unseeded-cpuref', variant: 'cpuref', schedule: 'mini', plannedBound: cpuBound });

  assert.equal(cpuBound, 416);
  assert.ok(isCpuRef(cpu));
  assert.equal(gateOf(cpu), 0);
  assert.equal(gateOf(job({ job: 'x' })), GATE_CHARGE);
  assert.equal(codeOf(() => scheduleOf(cpu, 'fixture')), 0);
  assert.equal(codeOf(() => scheduleOf(cpu, 'official')), 6);
  assert.equal(codeOf(() => scheduleOf({ ...cpu, plannedBound: cpuBound + 29 }, 'fixture')), 5); // a gate charged
  assert.equal(codeOf(() => scheduleOf({ ...cpu, job: 'a05a-ea-C19-SD05-38-unseeded' }, 'fixture')), 5); // id/variant
  assert.equal(codeOf(() => scheduleOf({ ...cpu, variant: 'other' }, 'fixture')), 5);
  const gpu = job({ job: 'a05a-ea-C19-SD05-38-unseeded', schedule: 'mini', plannedBound: cpuBound + 29 });

  assert.equal(codeOf(() => scheduleOf(gpu, 'cpu-reference')), 6);
  // the confirmation bound: k = 4 × 34, the previous fold (8 + 16) when carried, size + 1 concentration reruns, the gate
  assert.equal(plannedBoundOf(SCHEDULES.mini.schedule, 'confirmation', 5, false), 136 + 6 + 29);
  assert.equal(plannedBoundOf(SCHEDULES.mini.schedule, 'confirmation', 5, true, 0), 136 + 24 + 6);
});

test('labels: attempt identities of the matrix, EA and EA-3 namespaces, and the CPU-reference variant', () => {
  for (const ok of [
    'a05a-C21-SD05-12-seeded-a1-t1',
    'a05a-ea-C19-SD05-38-confirm-a2-t3',
    'a05a-ea-C19-SD05-38-unseeded-cpuref-a1-t1',
    'a05a-ea3l-C19-SD05-38-unseeded-a2-t2'
  ])
    assert.ok(LABEL_RE.test(ok), ok);
  for (const bad of ['a05a-ea4-C19-SD05-38-unseeded-a1-t1', 'a05a-C19-SD05-38-unseeded-gpuref-a1-t1', 'a05a-C25-SD05-38-plain-a1-t1'])
    assert.ok(!LABEL_RE.test(bad), bad);
});

const fakeTree = (levels: Record<string, Record<string, string>>) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'a05a-eng2-cg-'));
  let dir = root;

  for (const [name, files] of Object.entries(levels)) {
    dir = path.join(dir, name);
    fs.mkdirSync(dir);
    for (const [f, v] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), v + '\n');
  }
  return { root, dir };
};
const unit = (sliceHigh: string, unitHigh: string, extra: Record<string, string> = {}) =>
  fakeTree({
    // every non-root cgroup v2 level with the memory controller has the three files
    'user.slice': { 'memory.high': 'max', 'memory.max': 'max', 'memory.swap.max': 'max' },
    'mt.slice': { 'memory.high': sliceHigh, 'memory.max': String(48 * GiB), 'memory.swap.max': 'max' },
    'mtc-job.service': { 'memory.current': '1', 'memory.high': unitHigh, 'memory.max': 'max', 'memory.swap.max': '0', ...extra }
  });

test('effective limits: the minimum over the chain; "max" inherits; the 29 GiB regression', () => {
  // review 2: a unit with MemoryHigh=max inside a slice of 29 GiB read as unlimited (the guard projected against no
  // limit); the effective limit is the slice's 29 GiB
  const { root, dir } = unit(String(29 * GiB), 'max');

  try {
    const chain = cgroupChain(dir);

    assert.equal(chain.length, 3);
    assert.equal(effectiveLimit(chain, 'memory.high'), 29 * GiB);
    assert.equal(effectiveLimit(chain, 'memory.max'), 48 * GiB);
    assert.deepEqual(cgroupAdmission(dir, T), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cgroup admission refuses: no limit, above the frozen limits, swap, a missing file, a non-unit cgroup', () => {
  const cases: [string, () => { root: string; dir: string }, RegExp][] = [
    ['unlimited', () => unit('max', 'max'), /MemoryHigh unlimited/],
    ['above 44 G', () => unit(String(46 * GiB), 'max'), /MemoryHigh .* > the frozen/],
    ['swap', () => unit(String(40 * GiB), 'max', { 'memory.swap.max': String(GiB) }), /SwapMax/],
    ['invalid', () => unit(String(40 * GiB), 'abc'), /missing or invalid/],
    [
      'not a unit',
      () =>
        fakeTree({
          'mt.slice': { 'memory.high': String(40 * GiB), 'memory.max': String(48 * GiB) },
          'plain-dir': { 'memory.current': '1', 'memory.high': 'max', 'memory.max': 'max', 'memory.swap.max': '0' }
        }),
      /not a systemd unit/
    ]
  ];

  for (const [name, mk, re] of cases) {
    const { root, dir } = mk();

    try {
      const P = cgroupAdmission(dir, T);

      assert.ok(P.some((p) => re.test(p)), `${name}: ${P.join('; ')}`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
  // a missing memory.max file in the unit itself
  const { root, dir } = unit(String(40 * GiB), 'max');

  try {
    fs.rmSync(path.join(dir, 'memory.max'));
    assert.ok(cgroupAdmission(dir, T).some((p) => /MemoryMax missing or invalid/.test(p)));
    assert.deepEqual(cgroupAdmission(null, T), ['no readable cgroup v2 directory with memory.current']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
