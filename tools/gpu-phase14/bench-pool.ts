// gpu-phase14 (engineering benchmark, report-only; NON-OFFICIAL, purpose benchmark): the D1-only POOL path's throughput by
// pool size on real pinned development data — D24 doors of N = 1…5 symbols (GDX, VGT, COPX, ITB, IYT in that order: the
// first N), seeded pool subjects (every book searchable over Assignment 3's structures; emergency OFF, all ON, mixed),
// `n` candidates per batch through the parallel host path, one warm-up batch, `reps` interleaved repetitions; per row the
// wall time split (encode / device round trip / decode), the receipt's kernel times, evaluations/s and book-evaluations/s,
// VRAM, RSS, clocks, temperature and power. With --cpu, the CPU reference's throughput on the same subjects (one process,
// and `--cpu-workers` child processes) for the matched speedup. Timings never select or tune any strategy.
//   GPU_POLICY_PURPOSE=benchmark node --no-maglev --experimental-transform-types tools/gpu-phase14/bench-pool.ts \
//     --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --binary <gb> [--cpu] --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type PoolTask } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { CAPACITY_STATUSES } from '../../src/gpu-backend/layout.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase14/context.ts';
import { type PoolDoorName, openPoolDoor } from '../../src/gpu-phase14/poolDoors.ts';
import { type PoolCapMode, type PoolCooldownMode, type PoolEmMode, randomCooledPoolSubjects } from '../../src/gpu-phase14/poolSubjects.ts';
import { PoolRefPool } from '../../src/gpu-phase14/poolRefPool.ts';
import { evaluatePool } from '../../src/d1-pools/evaluate.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'benchmark') throw new Error('bench-pool: GPU_POLICY_PURPOSE=benchmark is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const doorName = opt('door', 'D24') as PoolDoorName;
const sizes = opt('sizes', '1,2,3,4,5').split(',').map(Number);
const modes = opt('modes', 'off,all,mixed').split(',') as PoolEmMode[];
// GPU Phase 13: --cap off|mixed|all|common gives every subject that cap mode (src/gpu-phase14/poolSubjects.ts capOfMode)
const capMode = opt('cap', 'off') as PoolCapMode;
// GPU Phase 14: --cooldown off|mixed|all|common gives every capped book that cooldown mode (poolSubjects.ts cooldownOfMode)
const cdMode = opt('cooldown', 'off') as PoolCooldownMode;
const n = Number(opt('n', '8192'));
const reps = Number(opt('reps', '3'));
const workers = Number(opt('host-workers', '8'));
const binary = path.resolve(repoRoot, opt('binary', serverBinary));
const out = opt('out', 'research/gpu-phase14/results/bench/pool.json');
const ORDER = opt('symbols', 'GDX,VGT,DE,ITB,IYT').split(',');
const smi = () => {
  const q = execFileSync('nvidia-smi', ['--query-gpu=memory.used,clocks.sm,clocks.mem,temperature.gpu,power.draw,utilization.gpu', '--format=csv,noheader,nounits'])
    .toString()
    .trim()
    .split('\n')[0]!
    .split(',')
    .map((x) => Number(x.trim()));

  return { vramMiB: q[0], smMHz: q[1], memMHz: q[2], tempC: q[3], powerW: q[4], utilPct: q[5] };
};
const server = GpuServer.start({ binary, libDir: toolkitLib });
const info = await server.info();
const rows: Record<string, unknown>[] = [];
const cpu: Record<string, unknown>[] = [];
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const spread = (xs: number[]) => (xs.length ? Math.round(((Math.max(...xs) - Math.min(...xs)) / median(xs)) * 1e4) / 1e4 : 0);

for (const N of sizes) {
  const door = await openPoolDoor(doorName, ORDER.slice(0, N), 'gpu-phase14 pool benchmark (benchmark)');
  const t = topologyOf(door.symbols);
  const ds = exportPoolDataset(door, path.join(cacheDir, 'pool-datasets'));

  await server.load(ds.file);

  const pipe = await HostPipeline.start({ door, workers });
  const taskSets = Object.fromEntries(
    modes.map((m) => [m, randomCooledPoolSubjects(t, n, 'BENCH-POOL', m, capMode, cdMode).map((s): PoolTask => ({ k: s.key, pool: s.cand, options: {}, detail: false }))])
  ) as Record<string, PoolTask[]>;
  // amendment A3: a capacity status (CAPACITY_STATUSES: trade, lot, fill or funding-log capacity) is not a failure. As the
  // official path does (GpuPool, src/gpu-backend/pool.ts: capacity 512 · 2^level, at most four escalations), such a candidate
  // is re-evaluated ON THE GPU at the next capacity level, inside the timed window; `failed` counts only a candidate whose
  // status is still non-zero afterwards, and `capacityRetries` the re-evaluations.
  const runOnce = async (tasks: PoolTask[]) => {
    const t0 = performance.now();
    const p = await pipe.prepare(door, tasks, { returnTrades: false });
    const t1 = performance.now();
    const raw = await server.submit(p);
    const t2 = performance.now();
    const r = await pipe.complete(p, raw, info.uuid, 'lean');
    let capacityRetries = 0;
    let pending = r.results.flatMap((x, i) => (CAPACITY_STATUSES.has(x.status) ? [i] : []));

    for (let level = 1; pending.length > 0 && level <= 4; level++) {
      const caps = 512 * 2 ** level;
      const q = await pipe.prepare(
        door,
        pending.map((i) => tasks[i]!),
        { returnTrades: false, tradeCapD1: caps, tradeCapG: caps, lotCap: caps, fundCap: caps * 4 }
      );
      const rr = await pipe.complete(q, await server.submit(q), info.uuid, 'lean');

      capacityRetries += pending.length;
      pending.forEach((i, j) => (r.results[i] = rr.results[j]!));
      pending = pending.filter((i) => CAPACITY_STATUSES.has(r.results[i]!.status));
    }
    const t3 = performance.now();

    return { r, t0, t1, t2, t3, capacityRetries };
  };

  await runOnce(taskSets[modes[0]!]!); // warm-up (device buffers, JIT)
  for (let rep = 0; rep < reps; rep++)
    for (const m of modes) {
      const tasks = taskSets[m]!;
      const before = smi();
      const { r, t0, t1, t2, t3, capacityRetries } = await runOnce(tasks);
      const after = smi();
      const wall = (t3 - t0) / 1000;

      rows.push({
        size: N,
        mode: m,
        rep,
        n: tasks.length,
        failed: r.results.filter((x) => x.status !== 0).length,
        capacityRetries,
        emergencyBooks: r.results.reduce((a, x) => a + Object.keys(x.em).length, 0),
        wallSeconds: Math.round(wall * 1000) / 1000,
        encodeSeconds: Math.round(t1 - t0) / 1000,
        deviceRoundTripSeconds: Math.round(t2 - t1) / 1000,
        decodeSeconds: Math.round(t3 - t2) / 1000,
        kernelMs: { d1: r.receipt.server.d1Ms, pool: r.receipt.server.poolMs, total: r.receipt.server.totalMs },
        deviceBytes: r.receipt.server.deviceBytes,
        evaluationsPerSecond: Math.round(tasks.length / wall),
        bookEvaluationsPerSecond: Math.round((tasks.length * N) / wall),
        smiBefore: before,
        smiAfter: after,
        rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20)
      });
      console.log(JSON.stringify(rows.at(-1)));
    }
  await pipe.close();

  if (args.includes('--cpu')) {
    // the CPU reference on the same subjects: one process (the per-evaluation cost) and a child-process pool
    const sample = taskSets.mixed ?? taskSets[modes[0]!]!;
    const one = sample.slice(0, Number(opt('cpu-one', '24')));
    const c0 = performance.now();

    for (const tk of one) evaluatePool(door, tk.pool, tk.options, { cache: false });

    const oneMs = performance.now() - c0;
    const wn = Number(opt('cpu-workers', '12'));
    const many = sample.slice(0, Number(opt('cpu-many', '480')));
    const ref = new PoolRefPool(wn, { kind: 'pool-market', name: doorName, symbols: door.symbols });

    await ref.start();

    const c1 = performance.now();

    await ref.run(many.map((x) => ({ ...x })), 4);

    const manyMs = performance.now() - c1;

    await ref.close();
    cpu.push({
      size: N,
      oneProcess: { n: one.length, seconds: Math.round(oneMs) / 1000, evaluationsPerSecond: Math.round((one.length / oneMs) * 1e5) / 100 },
      pool: { workers: wn, n: many.length, seconds: Math.round(manyMs) / 1000, evaluationsPerSecond: Math.round((many.length / manyMs) * 1e5) / 100 }
    });
    console.log(JSON.stringify(cpu.at(-1)));
  }
}
await server.close();

const summary = Object.fromEntries(
  sizes.flatMap((N) =>
    modes.map((m) => {
      const rs = rows.filter((x) => x.size === N && x.mode === m) as {
        wallSeconds: number;
        kernelMs: { d1: number; pool: number; total: number };
        evaluationsPerSecond: number;
        bookEvaluationsPerSecond: number;
        smiAfter: { vramMiB: number };
      }[];

      return [
        `${N}/${m}`,
        {
          medianWallSeconds: median(rs.map((x) => x.wallSeconds)),
          wallRelativeRange: spread(rs.map((x) => x.wallSeconds)),
          medianD1KernelMs: median(rs.map((x) => x.kernelMs.d1)),
          medianPoolPhaseMs: median(rs.map((x) => x.kernelMs.pool)),
          medianTotalKernelMs: median(rs.map((x) => x.kernelMs.total)),
          medianEvaluationsPerSecond: median(rs.map((x) => x.evaluationsPerSecond)),
          medianBookEvaluationsPerSecond: median(rs.map((x) => x.bookEvaluationsPerSecond)),
          peakVramMiB: Math.max(...rs.map((x) => x.smiAfter.vramMiB))
        }
      ];
    })
  )
);

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 D1-pool benchmark (report-only, non-official)',
  capMode,
  cdMode,
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  head: execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
  binary: { path: path.relative(repoRoot, binary), sha256: createHash('sha256').update(fs.readFileSync(binary)).digest('hex') },
  device: { uuid: info.uuid, name: info.device, driver: info.driver, runtime: info.runtime },
  door: doorName,
  symbols: ORDER,
  n,
  reps,
  hostWorkers: workers,
  rows,
  cpu,
  summary
});
console.log(JSON.stringify(summary));
