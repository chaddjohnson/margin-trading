// MSD1-A05A E3 guard (brief 2026-12-19 §3.3): every rule with mocked telemetry, and the Linux reader on disposable fake
// /proc and cgroup trees (each essential file omitted alone and together, invalid values, stale readings, start-up and
// teardown races). Nothing reads the host's real counters except the thresholds file (frozen, repository).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import {
  type GuardThresholds,
  JobGuard,
  LinuxTelemetry,
  type Sample,
  type SafePoint,
  loadThresholds,
  thresholdsOf
} from '../guard.ts';
import { THRESHOLDS_FILE } from '../main.ts';

const repo = path.resolve(import.meta.dirname, '../../..');
const T: GuardThresholds = loadThresholds(path.join(repo, THRESHOLDS_FILE));
const GiB = 2 ** 30;
const tmp = fs.mkdtempSync(path.join(process.env.A05A_TMP ?? os.tmpdir(), 'a05a-guard-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('thresholds come from the frozen file (stricter values)', () => {
  assert.equal(T.runtimeFloorBytes, 8 * GiB);
  assert.equal(T.memoryHighBytes, 44 * GiB);
  assert.equal(T.pagingPagesPerSecond, 256);
  assert.equal(T.memoryPsiSomeAvg10, 5);
  assert.equal(T.diskAwaitMs, 40.16);
  assert.equal(T.slowCheckpointMs, 30_000);
  assert.equal(T.degradationMs, 30_000);
  assert.equal(T.diskReserveBytes, 100 * GiB);
  assert.equal(T.diskWarnBytes, 120 * GiB);
  assert.equal(T.vramHeadroomMiB, 3072);
  assert.throws(() => thresholdsOf({}), /THRESHOLDS/);
});

// ----- a scripted source -----
let clock = 0;
const healthy = (over: Partial<Sample> = {}): Sample => ({
  mono: clock,
  memAvailable: 40 * GiB,
  pagesInOut: 1000,
  psiMemorySome: 0.1,
  slice: { current: 2 * GiB, peak: 3 * GiB, high: 44 * GiB, oom: 0, oomKill: 0 },
  disks: [{ path: '/', freeBytes: 400 * GiB }],
  vramFreeMiB: 30_000,
  ...over
});
const scripted = (samples: (() => Sample)[]) => {
  let i = 0;

  return { read: () => samples[Math.min(i++, samples.length - 1)]!() };
};
const sp = (over: Partial<SafePoint> = {}): SafePoint => ({
  where: 'batch',
  items: 1024,
  evalsDone: 0,
  remainingWriteBytes: 256 * 2 ** 20,
  checkpointMs: 5,
  stopRequest: null,
  interference: null,
  ...over
});
const guard = (samples: (() => Sample)[], ctx: Partial<ConstructorParameters<typeof JobGuard>[2]> = {}) =>
  new JobGuard(T, scripted(samples), { sliceExpected: true, gpuStage: false, declaredVramPeakMiB: 12_288, ...ctx }, () => clock);

test('healthy telemetry continues', () => {
  clock = 0;
  assert.equal(guard([() => healthy()]).check(sp()).action, 'continue');
});

test('each essential reading missing alone, and all together, is critical (telemetry-lost) and latched', () => {
  const cases: [string, Partial<Sample>][] = [
    ['MemAvailable', { memAvailable: null }],
    ['pswpin/pswpout', { pagesInOut: null }],
    ['memory PSI', { psiMemorySome: null }],
    ['statvfs', { disks: null }],
    ['memory.current', { slice: { current: null, peak: 1, high: null, oom: 0, oomKill: 0 } }],
    ['memory.peak', { slice: { current: 1, peak: null, high: null, oom: 0, oomKill: 0 } }],
    ['memory.events', { slice: { current: 1, peak: 1, high: null, oom: null, oomKill: 0 } }],
    ['memory.events', { slice: { current: 1, peak: 1, high: null, oom: 0, oomKill: null } }],
    ['the D1 slice cgroup', { slice: null }],
    ['MemAvailable', { memAvailable: Number.NaN }],
    ['MemAvailable', { memAvailable: -1 }]
  ];

  for (const [name, over] of cases) {
    clock = 0;
    const g = guard([() => healthy(over)]);
    const v = g.check(sp());

    assert.equal(v.action, 'critical', name);
    assert.equal(v.cause, 'telemetry-lost', name);
    assert.ok(v.why.includes(name), `${name}: ${v.why}`);
    assert.equal(g.check(sp()).action, 'critical', `${name}: latched`);
  }
  clock = 0;
  const all = guard([() => healthy({ memAvailable: null, pagesInOut: null, psiMemorySome: null, disks: null, slice: null })]).check(sp());

  assert.equal(all.cause, 'telemetry-lost');
  for (const n of ['MemAvailable', 'pswpin', 'PSI', 'statvfs', 'slice']) assert.ok(all.why.includes(n), n);
});

test('slice telemetry is not essential outside a slice; VRAM is essential only in a GPU stage', () => {
  clock = 0;
  assert.equal(guard([() => healthy({ slice: null })], { sliceExpected: false }).check(sp()).action, 'continue');
  assert.equal(guard([() => healthy({ vramFreeMiB: null })]).check(sp()).action, 'continue');
  const v = guard([() => healthy({ vramFreeMiB: null })], { gpuStage: true }).check(sp());

  assert.equal(v.cause, 'telemetry-lost');
});

test('a stale reading is critical; a read error is critical', () => {
  clock = 20_000;
  const v = guard([() => healthy({ mono: 0 })]).check(sp());

  assert.equal(v.cause, 'telemetry-stale');
  const g = new JobGuard(T, { read: () => { throw new Error('EIO'); } }, { sliceExpected: true, gpuStage: false, declaredVramPeakMiB: 0 }, () => 0);

  assert.equal(g.check(sp()).cause, 'telemetry-lost');
});

test('an OOM event during the job is critical', () => {
  clock = 0;
  // amended 2026-12-20 (review 2 §3D): high null is now lost telemetry; this test is about the OOM event only
  const g = guard([() => healthy(), () => healthy({ slice: { current: 1, peak: 1, high: 44 * GiB, oom: 0, oomKill: 1 } })]);

  assert.equal(g.check(sp()).action, 'continue');
  assert.equal(g.check(sp()).cause, 'oom-event');
});

test('projected memory: imminent OOM by MemAvailable and by MemoryHigh; near limit holds', () => {
  clock = 0;
  // 1,024 items × 1 MiB learned per item = 1 GiB growth; MemAvailable 8.5 GiB − floor 8 GiB < 1 GiB
  const g1 = guard([() => healthy({ memAvailable: 8.5 * GiB })], { bytesPerItemFloor: 2 ** 20 });

  assert.equal(g1.check(sp()).cause, 'imminent-oom');
  const g2 = guard([() => healthy({ slice: { current: 43.5 * GiB, peak: 43.5 * GiB, high: 44 * GiB, oom: 0, oomKill: 0 } })], { bytesPerItemFloor: 2 ** 20 });

  assert.equal(g2.check(sp()).cause, 'imminent-oom');
  const g3 = guard([() => healthy({ slice: { current: 37.5 * GiB, peak: 38 * GiB, high: 44 * GiB, oom: 0, oomKill: 0 } })]);
  const v3 = g3.check(sp());

  assert.equal([v3.action, v3.cause].join(), 'hold,near-limit');
  // the per-item growth is learned from the job itself
  clock = 0;
  const g4 = guard([
    () => healthy({ slice: { current: 1 * GiB, peak: 1 * GiB, high: 44 * GiB, oom: 0, oomKill: 0 } }),
    () => healthy({ slice: { current: 25 * GiB, peak: 25 * GiB, high: 44 * GiB, oom: 0, oomKill: 0 } })
  ]);

  assert.equal(g4.check(sp({ evalsDone: 0 })).action, 'continue');
  assert.equal(g4.check(sp({ evalsDone: 1024 })).cause, 'imminent-oom', '24 GiB per 1,024 items again would pass MemoryHigh');
});

test('storage: hard reserve critical, warning hold (after the remaining writes)', () => {
  clock = 0;
  assert.equal(guard([() => healthy({ disks: [{ path: '/', freeBytes: 100.1 * GiB }] })]).check(sp()).cause, 'disk-reserve');
  assert.equal(guard([() => healthy({ disks: [{ path: '/', freeBytes: 119 * GiB }] })]).check(sp()).cause, 'disk-warning');
  assert.equal(guard([() => healthy({ disks: [{ path: '/', freeBytes: 121 * GiB }] })]).check(sp()).action, 'continue');
});

test('GPU stage: VRAM below declared peak + 3,072 MiB is critical', () => {
  clock = 0;
  assert.equal(guard([() => healthy({ vramFreeMiB: 15_000 })], { gpuStage: true }).check(sp()).cause, 'vram-reserve');
  assert.equal(guard([() => healthy({ vramFreeMiB: 15_500 })], { gpuStage: true }).check(sp()).action, 'continue');
});

test('dispatch stop is immediate and not latched; interference is a latched hold', () => {
  clock = 0;
  const g = guard([() => healthy()]);
  const v = g.check(sp({ stopRequest: 'stop file' }));

  assert.equal([v.action, v.cause, v.latched].join(), 'stop,dispatch-stop,false');
  assert.equal(g.check(sp()).action, 'continue', 'a stop is not latched');
  const h = guard([() => healthy()]);

  assert.equal(h.check(sp({ interference: 'declared' })).cause, 'platform-interference');
  assert.equal(h.check(sp()).action, 'hold', 'latched');
});

test('memory floor: the first reading stops dispatch, 15 s below it is a latched hold, recovery resets', () => {
  clock = 0;
  const low = () => healthy({ mono: clock, memAvailable: 7.9 * GiB });
  const g = guard([low, low, () => healthy({ mono: clock }), low, low]);

  assert.equal(g.check(sp({ items: 0 })).action, 'stop');
  clock = 10_000;
  assert.equal(g.check(sp({ items: 0 })).action, 'stop');
  clock = 12_000;
  assert.equal(g.check(sp({ items: 0 })).action, 'continue', 'recovered');
  clock = 13_000;
  assert.equal(g.check(sp({ items: 0 })).action, 'stop', 'the timer restarts');
  clock = 29_000;
  assert.equal(g.check(sp({ items: 0 })).cause, 'below-floor');
  assert.equal(g.latched?.action, 'hold');
});

test('the most severe of concurrent conditions wins; the others are reported', () => {
  clock = 0;
  const v = guard([() => healthy({ memAvailable: 7 * GiB, disks: [{ path: '/', freeBytes: 50 * GiB }] })]).check(sp({ stopRequest: 'stop', interference: 'declared' }));

  assert.equal([v.action, v.cause].join(), 'critical,disk-reserve');
  assert.ok(v.warnings.some((w) => /hold platform-interference/.test(w) && /stop below-floor/.test(w) && /stop dispatch-stop/.test(w)), v.warnings.join());
  // below the floor a batch is not projected as an imminent OOM: the floor rule stops it
  clock = 0;
  const f = guard([() => healthy({ memAvailable: 7.9 * GiB })]).check(sp({ items: 4096 }));

  assert.equal([f.action, f.cause].join(), 'stop,below-floor');
});

test('slow durable checkpoints hold', () => {
  clock = 0;
  assert.equal(guard([() => healthy()]).check(sp({ checkpointMs: 31_000 })).cause, 'slow-checkpoint');
  assert.equal(guard([() => healthy()]).check(sp({ checkpointMs: 29_000 })).action, 'continue');
});

test('paging alone is not a hold; paging AND degradation sustained 30 s is', () => {
  // paging 1,000 pages/s throughout; PSI healthy → continue
  clock = 0;
  let pages = 0;
  const step = (psi: number) => () => healthy({ mono: clock, pagesInOut: (pages += 5000), psiMemorySome: psi });
  const g1 = guard(Array.from({ length: 12 }, () => step(0.1)));

  for (let k = 0; k < 12; k++, clock += 5000) assert.equal(g1.check(sp({ items: 0, evalsDone: k * 100 })).action, 'continue');
  // with memory PSI above 5 %: warning first, the hold only after 30 s sustained
  clock = 0;
  pages = 0;
  const g2 = guard(Array.from({ length: 12 }, () => step(9)));
  const acts: string[] = [];

  for (let k = 0; k < 12; k++, clock += 5000) acts.push(g2.check(sp({ items: 0, evalsDone: k * 100 })).action);
  assert.equal(acts[0], 'continue');
  assert.ok(acts.includes('hold'));
  assert.equal(g2.latched?.cause, 'paging-degradation');
  assert.ok(g2.log.some((x) => x.verdict.warnings.some((w) => /not yet sustained/.test(w))));
});

test('throughput degradation (below 50 % of the warm median) counts as degradation with paging', () => {
  clock = 0;
  let pages = 0;
  let done = 0;
  const g = guard(Array.from({ length: 30 }, () => () => healthy({ mono: clock, pagesInOut: (pages += 5000) })));
  const acts: string[] = [];

  for (let k = 0; k < 30; k++, clock += 5000) {
    done += k < 10 ? 1000 : 100; // a fall to 10 % of the warm rate
    acts.push(g.check(sp({ items: 0, evalsDone: done })).action);
  }
  assert.ok(acts.slice(0, 10).every((a) => a === 'continue'));
  assert.equal(g.latched?.cause, 'paging-degradation');
});

// ----- the Linux reader on disposable fake trees -----
const fakeProc = (dir: string, o: { meminfo?: string | null; vmstat?: string | null; psi?: string | null } = {}) => {
  fs.mkdirSync(path.join(dir, 'pressure'), { recursive: true });
  const w = (f: string, t: string | null | undefined, d: string) => {
    if (t === null) return;
    fs.writeFileSync(path.join(dir, f), t ?? d);
  };

  w('meminfo', o.meminfo, 'MemTotal: 65000000 kB\nMemAvailable: 41000000 kB\n');
  w('vmstat', o.vmstat, 'pswpin 10\npswpout 20\npgmajfault 3\n');
  w('pressure/memory', o.psi, 'some avg10=0.50 avg60=0.10 avg300=0.00 total=1\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n');
  return dir;
};
const fakeSlice = (dir: string, files: Record<string, string | null>) => {
  fs.mkdirSync(dir, { recursive: true });
  const all: Record<string, string> = {
    'memory.current': '1048576\n',
    'memory.peak': '2097152\n',
    'memory.events': 'low 0\nhigh 0\nmax 0\noom 0\noom_kill 0\n',
    'memory.high': '47244640256\n'
  };

  for (const [k, v] of Object.entries({ ...all, ...files })) {
    const p = path.join(dir, k);

    if (v === null) fs.rmSync(p, { force: true });
    else fs.writeFileSync(p, v);
  }
  return dir;
};
let n = 0;
const linuxGuard = (procO: Parameters<typeof fakeProc>[1], sliceFiles: Record<string, string | null> | 'absent') => {
  const d = path.join(tmp, `t${n++}`);
  const proc = fakeProc(path.join(d, 'proc'), procO);
  const slice = sliceFiles === 'absent' ? path.join(d, 'no-such-slice') : fakeSlice(path.join(d, 'slice'), sliceFiles);
  const src = new LinuxTelemetry({ proc, cgroupDir: slice, disks: [tmp], now: () => 0 });

  return { g: new JobGuard({ ...T, diskReserveBytes: 0, diskWarnBytes: 0 }, src, { sliceExpected: true, gpuStage: false, declaredVramPeakMiB: 0 }, () => 0), src, slice };
};

test('Linux reader: a healthy fake tree continues', () => {
  const { g, src } = linuxGuard({}, {});
  const s = src.read({ slice: true, gpu: false });

  assert.equal(s.memAvailable, 41000000 * 1024);
  assert.equal(s.pagesInOut, 30);
  assert.equal(s.psiMemorySome, 0.5);
  // amended 2026-12-20 (review 2 §3D): the reader also reports the effective memory.max (max here: no limit → null)
  assert.deepEqual(s.slice, { current: 1048576, peak: 2097152, high: 47244640256, oom: 0, oomKill: 0, max: null });
  assert.equal(g.check(sp({ items: 0 })).action, 'continue');
});

test('Linux reader: each cgroup file omitted, invalid or "max" is named; all omitted together', () => {
  const cases: [Record<string, string | null>, string][] = [
    [{ 'memory.current': null }, 'memory.current'],
    [{ 'memory.peak': null }, 'memory.peak'],
    [{ 'memory.events': null }, 'memory.events'],
    [{ 'memory.current': 'max\n' }, 'memory.current'],
    [{ 'memory.peak': '-5\n' }, 'memory.peak'],
    [{ 'memory.current': '12abc\n' }, 'memory.current'],
    [{ 'memory.events': 'low 0\nhigh 0\n' }, 'memory.events']
  ];

  for (const [files, name] of cases) {
    const v = linuxGuard({}, files).g.check(sp({ items: 0 }));

    assert.equal(v.cause, 'telemetry-lost', name);
    assert.ok(v.why.includes(name), `${name}: ${v.why}`);
  }
  const v = linuxGuard({}, { 'memory.current': null, 'memory.peak': null, 'memory.events': null }).g.check(sp({ items: 0 }));

  for (const name of ['memory.current', 'memory.peak', 'memory.events']) assert.ok(v.why.includes(name), name);
});

test('Linux reader: /proc files omitted or invalid fail closed', () => {
  for (const [o, name] of [
    [{ meminfo: null }, 'MemAvailable'],
    [{ meminfo: 'MemTotal: 1 kB\n' }, 'MemAvailable'],
    [{ vmstat: null }, 'pswpin'],
    [{ vmstat: 'pswpin 1\n' }, 'pswpin'],
    [{ psi: null }, 'PSI'],
    [{ psi: 'some avg10=x\n' }, 'PSI']
  ] as [Parameters<typeof fakeProc>[1], string][]) {
    const v = linuxGuard(o, {}).g.check(sp({ items: 0 }));

    assert.equal(v.cause, 'telemetry-lost', name);
    assert.ok(v.why.includes(name), `${name}: ${v.why}`);
  }
});

test('start-up and teardown races: the slice absent while expected, or vanishing between checks, fails closed', () => {
  assert.equal(linuxGuard({}, 'absent').g.check(sp({ items: 0 })).cause, 'telemetry-lost');
  const { g, slice } = linuxGuard({}, {});

  assert.equal(g.check(sp({ items: 0 })).action, 'continue');
  fs.rmSync(slice, { recursive: true });
  const v = g.check(sp({ items: 0 }));

  assert.equal(v.cause, 'telemetry-lost');
  assert.ok(v.why.includes('slice'));
  // legitimate absence needs explicit lifecycle evidence: a job not in a slice declares sliceExpected false
  const d = path.join(tmp, 'noslice');
  const src = new LinuxTelemetry({ proc: fakeProc(path.join(d, 'proc'), {}), cgroupDir: null, disks: [tmp], now: () => 0 });
  const free = new JobGuard({ ...T, diskReserveBytes: 0, diskWarnBytes: 0 }, src, { sliceExpected: false, gpuStage: false, declaredVramPeakMiB: 0 }, () => 0);

  assert.equal(free.check(sp({ items: 0 })).action, 'continue');
});

test('statvfs failure on a job filesystem fails closed', () => {
  const d = path.join(tmp, 'statfs');
  const src = new LinuxTelemetry({ proc: fakeProc(path.join(d, 'proc'), {}), cgroupDir: null, disks: [path.join(d, 'missing-dir')], now: () => 0 });
  const v = new JobGuard(T, src, { sliceExpected: false, gpuStage: false, declaredVramPeakMiB: 0 }, () => 0).check(sp({ items: 0 }));

  assert.equal(v.cause, 'telemetry-lost');
  assert.ok(v.why.includes('statvfs'));
});
