// Assignment 2 (A2-S8): a copy of gpu-parity.ts (S7, unchanged) extended with T1V (the volatility-normalized decline exit:
// ≈ 35% of the random decline exits carry a `scale`, both methods) and, with --risk, the per-book `d1Risk` outputs (CPU:
// src/d1-risk-controls-rc3/risk.ts riskOf3; GPU: TaskResult.d1Risk) compared exactly beside the all-lot envelope.
// RC 3 CPU/GPU parity (S7; NON-OFFICIAL, purpose parity-test; node --no-maglev): the canonical CPU engine (RC 3's pooled
// runner and record, on worker threads) against a DEVELOPMENT build of the GPU evaluator with the RC 3 port, through the
// parallel host path. Compared per task, zero tolerance: every book trade by trade (bookView), the complete pooled result
// (poolView) and the canonical record (canonHash). Task sets:
//   screening  the 7,125 configurations of the frozen screening design (D24)
//   random     random genomes of the RC 3 space (Study 8 D1 box; RC 1/RC 2 families A–D, gate, activation; A1, A3 and the
//              restriction with every method, reference and activation; 20% drawn from the engineering limits) with
//              N/original's Growth·VGT
//   rc2        random genomes of the existing RC 1/RC 2 space only (the unchanged features through the new binary)
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/d1-downside-protection/gpu-parity.ts \
//     --door D24 --set screening --binary research/d1-downside-protection/build/gb-rc3 --out <json> [--n 2000] [--detail]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../../src/gpu-backend/runtime.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type TaskResult } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import type { Task } from '../../src/gpu-backend/encode.ts';
import { openPrefixDoor } from '../../src/vg-d1-growth-joint/data.ts';
import { fixtureDoor } from '../../src/gpu-phase2/fixtures.ts';
import type { D1Grid } from '../../src/vg-d1-growth-joint/books.ts';
import { d1Box } from '../../src/vg-d1-growth-joint/space.ts';
import { Rng } from '../../src/optimizer/rng.ts';
import type { D1RiskControls3, RiskConfig3 } from '../../src/d1-risk-controls-rc3/config.ts';
import { design } from '../../src/d1-downside-protection/grid.ts';
import { benchmarks, evalOptions } from '../../src/d1-downside-protection/subjects.ts';
import { cacheDir, repoRoot } from '../../src/d1-downside-protection/context.ts';

const purpose = assertNonOfficialCpuRun('d1-downside-protection RC 3 GPU parity');

requireEngineRuntime('d1-downside-protection RC 3 GPU parity');
if (purpose !== 'parity-test') throw new Error('declare GPU_POLICY_PURPOSE=parity-test');

const opt = (k: string, d: string) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1]! : d);
const doorName = (process.argv.includes('--fixture') ? `S${opt('fixture', '0')}` : opt('door', 'D24')) as 'D19' | 'D24';
const set = opt('set', 'screening');
const n = Number(opt('n', '2000'));
const detail = process.argv.includes('--detail');
const risk = process.argv.includes('--risk');
const fixture = process.argv.includes('--fixture') ? Number(opt('fixture', '0')) : null;
const binary = path.resolve(repoRoot, opt('binary', 'research/d1-downside-protection/build/gb-rc3'));
const out = path.resolve(repoRoot, opt('out', `research/d1-downside-protection/cache/parity-a2/${set}-${doorName}.json`));
const workers = Number(opt('workers', '12'));
const bm = benchmarks();
const rng = new Rng([20261201, set.length, doorName === 'D24' ? 24 : 19, n, fixture ?? -1]);
const R = (a: number, b: number) => a + Math.floor(rng.next() * (b - a + 1));
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rng.next() * xs.length)]!;

const randomBook = (g: D1Grid, rc3: boolean): D1RiskControls3 => {
  const c: D1RiskControls3 = {};
  const fam = R(0, 3);
  const lim = rc3 && rng.next() < 0.2; // engineering-limit draws

  if (fam > 0) c.protectiveStop = { mode: 'on', stopDistanceTenths: lim ? R(1, 400) : R(30, 250), ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {}) };
  if (fam === 2) c.hold = { mode: 'disabled' };
  if (fam === 3) c.hold = { mode: 'adaptive', extendedHoldDays: g.maximumHoldDays + R(3, 25), progressTenths: R(10, 150) };
  if (rng.next() < 0.5) c.declineGate = { mode: 'on', losses: R(1, 4), recoveryTenths: 100 + 10 * R(0, 90), maxBlockSessions: R(5, 250) };
  if (!rc3) return c;
  if (rng.next() < 0.6) {
    const vol = set === 't1v' || rng.next() < 0.35;

    c.declineExit = vol
      ? {
          mode: 'on',
          lossTenths: lim ? R(1, 200) : R(20, 100),
          lookbackSessions: lim ? R(1, 20) : R(1, 5),
          reference: 'clamp',
          scale: { method: pick(['ret', 'atr'] as const), sessions: lim ? R(2, 250) : R(10, 60), zTenths: lim ? R(1, 200) : R(5, 50) },
          ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {})
        }
      : {
          mode: 'on',
          lossTenths: lim ? R(1, 200) : R(20, 100),
          declineTenths: lim ? R(1, 300) : R(20, 150),
          lookbackSessions: lim ? R(1, 20) : R(1, 5),
          reference: pick(['clamp', 'full', 'market'] as const),
          ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {})
        };
  }
  if (rng.next() < 0.5) c.earlyStop = { mode: 'on', stopTenths: lim ? R(1, 300) : R(20, 100), sessions: lim ? R(1, 60) : R(1, 10), ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {}) };
  if (rng.next() < 0.6) {
    const method = pick(['adaptive', 'upCloses', 'sma', 'rebound', 'cooldown'] as const);

    c.reentry = {
      mode: 'on',
      severityTenths: lim ? R(1, 200) : R(5, 120),
      method,
      ...(method === 'adaptive' ? { deeperTenths: R(10, 100), reboundTenths: R(10, 80) } : {}),
      ...(method === 'rebound' ? { reboundTenths: R(10, 80) } : {}),
      ...(method === 'upCloses' ? { upCloses: R(1, 5) } : {}),
      ...(method === 'sma' ? { smaSessions: lim ? R(2, 250) : R(3, 30) } : {}),
      ...(method === 'cooldown' ? { cooldownSessions: lim ? R(1, 250) : R(1, 15) } : {}),
      ...(method !== 'cooldown' && rng.next() < 0.5 ? { maxSessions: R(5, 250) } : {})
    };
  }
  return c;
};

const tasks: Task[] = [];

if (set === 'screening') {
  if (doorName !== 'D24') throw new Error('the screening design runs on D24');
  for (const c of design()) tasks.push({ k: c.id, quad: bm[c.subject].subject.quad, controls: c.controls, options: evalOptions, detail });
} else {
  for (let i = 0; i < n; i++) {
    const d1 = {} as Record<'GDX' | 'VGT', D1Grid>;
    const books: RiskConfig3['books'] = {};

    for (const s of ['GDX', 'VGT'] as const) {
      d1[s] = Object.fromEntries(d1Box.map((b) => [b.key, R(b.min, b.max)])) as unknown as D1Grid;

      const c = randomBook(d1[s], set === 'random' || set === 't1v');

      if (Object.keys(c).length) books[`D1:${s}`] = c;
    }
    tasks.push({ k: `${set}#${i}`, quad: { ...bm['N/original'].subject.quad, d1 }, controls: { version: set === 'rc2' ? 2 : 3, books } as RiskConfig3, options: evalOptions, detail, ...(risk ? { risk: true, d1Risk: true } : {}) });
  }
}

const door = fixture !== null ? fixtureDoor(fixture, 420) : await openPrefixDoor(doorName, 'd1-downside-protection RC 3 GPU parity (non-official)', true);

// ----- CPU reference -----
const t0 = Date.now();
const cpu = new Map<string, { ok: boolean; books?: string; pool?: string; record?: string; envelope?: number[] | null; d1Risk?: unknown; error?: string; trades?: number[]; lots?: number }>();

await new Promise<void>((resolve, reject) => {
  let next = 0;
  let live = 0;
  const batch = 8;
  const feed = (w: Worker) => {
    if (next >= tasks.length) return void w.postMessage(null);
    w.postMessage(tasks.slice(next, next + batch));
    next += batch;
  };

  for (let i = 0; i < workers; i++) {
    const w = new Worker(new URL('./gpu-parity-a2-worker.ts', import.meta.url), { workerData: { door: doorName, fixture, index: i } });

    live++;
    w.on('message', (m: unknown) => {
      if (m === 'ready') return feed(w);
      for (const r of m as { k: string }[]) cpu.set(r.k, r as never);
      feed(w);
    });
    w.on('error', reject);
    w.on('exit', () => {
      if (--live === 0) resolve();
    });
  }
});

const cpuSeconds = (Date.now() - t0) / 1000;

// ----- GPU (development binary) -----
const ds = exportDataset(door, path.join(cacheDir, 'gpu', 'dataset'));
const server = GpuServer.start({ binary, libDir: toolkitLib });
const info = await server.info();
const smoke = await server.smoke();

if (!smoke.ok) throw new Error('GPU smoke self-test failed');
await server.load(ds.file);

const pipe = await HostPipeline.start({ door, workers: 8 });
const batchOpts = { returnTrades: true, returnSeries: true, tradeCapD1: 1024, tradeCapG: 1024, lotCap: 1024, fundCap: 4096 };
const g0 = Date.now();
const gpu = new Map<string, TaskResult>();

for (let i = 0; i < tasks.length; i += 8192) {
  const list = tasks.slice(i, i + 8192);
  const prepared = await pipe.prepare(door, list, batchOpts);
  const res = await pipe.complete(prepared, await server.submit(prepared), info.uuid, 'full');

  res.results.forEach((r, j) => gpu.set(list[j]!.k, r));
}

// capacity overflows (statuses 1, 2, 3, 5) are re-evaluated ON THE GPU with doubled capacities (GpuPool's rule)
let capacityRetries = 0;

for (let level = 1; level <= 4; level++) {
  const again = tasks.filter((t) => [1, 2, 3, 5].includes(gpu.get(t.k)?.status ?? 0));

  if (!again.length) break;
  capacityRetries += again.length;

  const f = 2 ** level;
  const o = { ...batchOpts, tradeCapD1: batchOpts.tradeCapD1 * f, tradeCapG: batchOpts.tradeCapG * f, lotCap: batchOpts.lotCap * f, fundCap: batchOpts.fundCap * f };
  const prepared = await pipe.prepare(door, again, o);
  const res = await pipe.complete(prepared, await server.submit(prepared), info.uuid, 'full');

  res.results.forEach((r, j) => gpu.set(again[j]!.k, r));
}

const gpuSeconds = (Date.now() - g0) / 1000;

await pipe.close();
await server.close();

// ----- compare -----
const mismatches: Record<string, unknown>[] = [];
const coverage = { d1RiskNoD1: 0, d1RiskGrowthWorst: 0, reasons: {} as Record<string, number>, rc3Books: 0, declineExits: 0, earlyExits: 0, earlyGapExits: 0, reentryArms: 0, reentryBlockedSessions: 0, entryDayExits: 0, statuses: {} as Record<string, number>, cpuErrors: 0 };

for (const t of tasks) {
  const c = cpu.get(t.k);
  const g = gpu.get(t.k);

  if (!c || !c.ok) {
    coverage.cpuErrors++;
    if (!g || g.status === 0) mismatches.push({ k: t.k, part: 'cpu error vs gpu ok', error: c?.error });
    continue;
  }
  coverage.statuses[String(g?.status)] = (coverage.statuses[String(g?.status)] ?? 0) + 1;
  if (!g || g.status !== 0) {
    mismatches.push({ k: t.k, part: 'gpu status', status: g?.status });
    continue;
  }

  const parts = { books: canonHash(g.books.map(bookView)), pool: canonHash(poolView(g.pool!)), record: canonHash(g.record) };

  for (const p of ['books', 'pool', 'record'] as const) if (parts[p] !== c[p]) mismatches.push({ k: t.k, part: p, cpu: c[p], gpu: parts[p] });
  if (t.risk) {
    const e = g.envelope;
    const ge = e ? [e.bankedDdMarked, e.bankedDdLiquidation, e.principalLossMarked, e.principalLossLiquidation] : null;

    if (JSON.stringify(ge) !== JSON.stringify(c.envelope)) mismatches.push({ k: t.k, part: 'envelope', cpu: c.envelope, gpu: ge });
    if (JSON.stringify(g.d1Risk) !== JSON.stringify(c.d1Risk)) mismatches.push({ k: t.k, part: 'd1Risk', cpu: c.d1Risk, gpu: g.d1Risk });
    else {
      const d = g.d1Risk!;

      coverage.d1RiskNoD1 += d.fundedLots === 0 ? 1 : 0;
      coverage.d1RiskGrowthWorst += d.fundedLots > 0 && g.envelope!.principalLossLiquidation > d.principalLossLiquidation! ? 1 : 0;
    }
  }

  for (const b of g.books) for (const tr of b.trades) for (const f of tr.fills) coverage.reasons[f.reason] = (coverage.reasons[f.reason] ?? 0) + 1;
  for (const l of Object.values((g.record as { rc?: Record<string, { rc3?: Record<string, number>; entryDay: number }> }).rc ?? {})) {
    coverage.entryDayExits += l.entryDay;
    if (!l.rc3) continue;
    coverage.rc3Books++;
    coverage.declineExits += l.rc3.declineExits!;
    coverage.earlyExits += l.rc3.earlyExits!;
    coverage.earlyGapExits += l.rc3.earlyGapExits!;
    coverage.reentryArms += l.rc3.reentryArms!;
    coverage.reentryBlockedSessions += l.rc3.reentryBlockedSessions!;
  }
}

const rec = {
  kind: 'd1-downside-protection A2 RC 3 + T1V + d1Risk CPU/GPU parity (non-official, development binary)',
  t: new Date().toISOString(),
  door: doorName,
  set,
  detail,
  tasks: tasks.length,
  binary: { path: path.relative(repoRoot, binary), sha256: createHash('sha256').update(fs.readFileSync(binary)).digest('hex') },
  device: info.uuid,
  serverInfo: { supported: String((info as unknown as { supported?: unknown }).supported ?? '') },
  cpuSeconds,
  gpuSeconds,
  capacityRetries,
  risk,
  fixture,
  mismatches: mismatches.length,
  firstMismatches: mismatches.slice(0, 20),
  coverage
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(rec, null, 1)}\n`);
console.log(JSON.stringify({ set, door: doorName, tasks: tasks.length, mismatches: mismatches.length, cpuSeconds, gpuSeconds, coverage }));
