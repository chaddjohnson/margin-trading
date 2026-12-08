// gpu-phase14 (engineering benchmark, report-only; NON-OFFICIAL, purpose benchmark): the LEGACY path's throughput — the
// joint topology (D1·GDX + D1·VGT + Growth·VGT, vOptions), the two-book D1-only topology (Growth off) and the one-book D1
// topology (D1·GDX only) — with emergency policies OFF and ON, through the parallel host path (8 workers) on the given
// binary. Run once BEFORE any engine edit (on GPU Phase 11's gb11 and the Phase 11 host path) and again on the final tree
// (gb14): the before/after comparison of the accepted legacy path. One warm-up batch (not recorded), then `reps`
// interleaved repetitions; per row the wall time split into encode / device round trip / decode, the receipt's kernel
// times, evaluations/s, VRAM, RSS and the GPU clocks, temperature and power before and after the row. Timings never
// select or tune any strategy.
//   GPU_POLICY_PURPOSE=benchmark node --no-maglev --experimental-transform-types tools/gpu-phase14/bench-legacy.ts \
//     --door D24 --n 8192 --reps 3 --binary research/gpu-phase11/build/gb11 --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import type { EvalOptions } from '../../src/vg-d1-growth-joint/evaluate.ts';
import { cacheDir, openDoor, repoRoot, writeJson, type DoorKey } from '../../src/gpu-phase14/context.ts';
import { type EmergencyMode, emergencyOf, randomSubjects } from '../../src/gpu-phase14/subjects.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type Task } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';

const purpose = process.env.GPU_POLICY_PURPOSE ?? '';

if (purpose !== 'benchmark') throw new Error('bench-legacy: GPU_POLICY_PURPOSE=benchmark is required (non-official)');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const doorName = opt('door', 'D24') as DoorKey;
const n = Number(opt('n', '8192'));
const reps = Number(opt('reps', '3'));
const workers = Number(opt('host-workers', '8'));
const binary = path.resolve(repoRoot, opt('binary', serverBinary));
const out = opt('out', 'research/gpu-phase14/results/bench/legacy.json');
const door = await openDoor(doorName, 'gpu-phase14 legacy benchmark (benchmark)');
const ds = exportDataset(door, path.join(cacheDir, 'bench'));
const server = GpuServer.start({ binary, libDir: toolkitLib });
const info = await server.info();

await server.load(ds.file);

const pipe = await HostPipeline.start({ door, workers });
const subjects = randomSubjects(n, 'BENCH-LEGACY');
const topologies: Record<string, { o: EvalOptions; modes: EmergencyMode[] }> = {
  joint: { o: vOptions, modes: ['off', 'both', 'gdx'] },
  'd1-2book': { o: { enabled: { 'G:GDX': false, 'G:VGT': false } }, modes: ['off', 'both', 'gdx'] },
  'd1-1book': { o: { enabled: { 'D1:VGT': false, 'G:GDX': false, 'G:VGT': false } }, modes: ['off', 'gdx'] }
};
const tasksOf = (o: EvalOptions, mode: EmergencyMode): Task[] =>
  subjects.map((s) => {
    const em = emergencyOf(mode, s.key, 'BENCH-LEGACY');

    return { k: s.key, quad: s.quad, controls: s.controls, options: o, detail: false, ...(em ? { emergency: em } : {}) };
  });
const smi = () => {
  const q = execFileSync('nvidia-smi', [
    '--query-gpu=memory.used,clocks.sm,clocks.mem,temperature.gpu,power.draw,utilization.gpu',
    '--format=csv,noheader,nounits'
  ])
    .toString()
    .trim()
    .split('\n')[0]!
    .split(',')
    .map((x) => Number(x.trim()));

  return { vramMiB: q[0], smMHz: q[1], memMHz: q[2], tempC: q[3], powerW: q[4], utilPct: q[5] };
};
const rows: Record<string, unknown>[] = [];
const runOnce = async (tasks: Task[]) => {
  const t0 = performance.now();
  const p = await pipe.prepare(door, tasks, { returnTrades: false });
  const t1 = performance.now();
  const raw = await server.submit(p);
  const t2 = performance.now();
  const r = await pipe.complete(p, raw, info.uuid, 'lean');
  const t3 = performance.now();

  return { r, t0, t1, t2, t3 };
};

// warm-up (not recorded): the first batch allocates the device buffers
await runOnce(tasksOf(topologies.joint!.o, 'off'));

for (let rep = 0; rep < reps; rep++)
  for (const [topo, { o, modes }] of Object.entries(topologies))
    for (const mode of modes) {
      const tasks = tasksOf(o, mode);
      const before = smi();
      const { r, t0, t1, t2, t3 } = await runOnce(tasks);
      const after = smi();
      const failed = r.results.filter((x) => x.status !== 0).length;

      rows.push({
        rep,
        topology: topo,
        mode,
        n: tasks.length,
        failed,
        emergencyBooks: r.results.reduce((a, x) => a + Object.keys(x.em).length, 0),
        wallSeconds: Math.round(t3 - t0) / 1000,
        encodeSeconds: Math.round(t1 - t0) / 1000,
        deviceRoundTripSeconds: Math.round(t2 - t1) / 1000,
        decodeSeconds: Math.round(t3 - t2) / 1000,
        kernelMs: {
          d1: r.receipt.server.d1Ms,
          growth: r.receipt.server.gMs,
          pool: r.receipt.server.poolMs,
          total: r.receipt.server.totalMs
        },
        deviceBytes: r.receipt.server.deviceBytes,
        evaluationsPerSecond: Math.round(tasks.length / ((t3 - t0) / 1000)),
        smiBefore: before,
        smiAfter: after,
        rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20)
      });
      console.log(JSON.stringify(rows.at(-1)));
    }
await pipe.close();
await server.close();

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const spread = (xs: number[]) => (xs.length ? Math.round(((Math.max(...xs) - Math.min(...xs)) / median(xs)) * 1e4) / 1e4 : 0);
const summary = Object.fromEntries(
  Object.entries(topologies).flatMap(([topo, { modes }]) =>
    modes.map((mode) => {
      const rs = rows.filter((x) => x.topology === topo && x.mode === mode) as {
        wallSeconds: number;
        kernelMs: { d1: number; pool: number; total: number };
        evaluationsPerSecond: number;
      }[];

      return [
        `${topo}/${mode}`,
        {
          medianWallSeconds: median(rs.map((x) => x.wallSeconds)),
          wallRelativeRange: spread(rs.map((x) => x.wallSeconds)),
          medianD1KernelMs: median(rs.map((x) => x.kernelMs.d1)),
          medianPoolKernelMs: median(rs.map((x) => x.kernelMs.pool)),
          medianTotalKernelMs: median(rs.map((x) => x.kernelMs.total)),
          totalKernelRelativeRange: spread(rs.map((x) => x.kernelMs.total)),
          medianEvaluationsPerSecond: median(rs.map((x) => x.evaluationsPerSecond))
        }
      ];
    })
  )
);

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 legacy-path benchmark (report-only, non-official)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  head: execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
  binary: { path: path.relative(repoRoot, binary), sha256: createHash('sha256').update(fs.readFileSync(binary)).digest('hex') },
  device: { uuid: info.uuid, name: info.device, driver: info.driver, runtime: info.runtime, compat: info.compatDigest },
  door: doorName,
  sessions: door.sessions,
  n,
  reps,
  hostWorkers: workers,
  rows,
  summary
});
console.log(JSON.stringify(summary));
