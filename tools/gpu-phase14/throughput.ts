// gpu-phase11 (PROTOCOL.md §6 gate P2, report-only): THROUGHPUT AND RESOURCES of the OFF and ON paths on representative
// workloads, NON-OFFICIAL (purpose benchmark): the same seeded subjects evaluated through the parallel host path (8 workers,
// batch 8,192) on the final binary — OFF (no policy), ON with policies on both D1 books ('both'), ON on one book ('gdx') —
// in two topologies: the joint portfolio (D1·GDX + D1·VGT + Growth·VGT, vOptions) and the multi-security D1 pool (both D1
// books, Growth off: the topology of research/multi-security-d1-pool). Three repetitions each, interleaved; per run the
// wall time, the device kernel times of the receipt (D1, Growth, pool, total), the host encode/decode time, evaluations
// per second, the peak VRAM and the process RSS. Timings never select or tune anything; the comparison with the accepted
// baseline is the sealed-replay wall time (gate A3: the identical Assignment 3 job on gb9 in Phase 9 and on gb11 here).
//   GPU_POLICY_PURPOSE=benchmark node --no-maglev --experimental-transform-types tools/gpu-phase14/throughput.ts \
//     --door D24 --n 8192 --out research/gpu-phase14/results/throughput/throughput.json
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

if (purpose !== 'benchmark') throw new Error('throughput: GPU_POLICY_PURPOSE=benchmark is required (non-official)');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const doorName = opt('door', 'D24') as DoorKey;
const n = Number(opt('n', '8192'));
const reps = Number(opt('reps', '3'));
const out = opt('out', 'research/gpu-phase14/results/throughput/throughput.json');
const door = await openDoor(doorName, 'gpu-phase14 throughput (benchmark)');
const ds = exportDataset(door, path.join(cacheDir, 'throughput'));
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();

await server.load(ds.file);

const pipe = await HostPipeline.start({ door, workers: 8 });
const subjects = randomSubjects(n, 'THROUGHPUT');
const topologies: Record<string, EvalOptions> = {
  joint: vOptions,
  'multi-security-d1': { enabled: { 'G:GDX': false, 'G:VGT': false } }
};
const modes: EmergencyMode[] = ['off', 'both', 'gdx'];
const tasksOf = (o: EvalOptions, mode: EmergencyMode): Task[] =>
  subjects.map((s) => {
    const em = emergencyOf(mode, s.key, 'THROUGHPUT');

    return { k: s.key, quad: s.quad, controls: s.controls, options: o, detail: false, ...(em ? { emergency: em } : {}) };
  });
const vram = () => Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits']).toString().trim().split('\n')[0]);
const rows: Record<string, unknown>[] = [];

for (let rep = 0; rep < reps; rep++)
  for (const [topo, o] of Object.entries(topologies))
    for (const mode of modes) {
      const tasks = tasksOf(o, mode);
      const t0 = performance.now();
      const p = await pipe.prepare(door, tasks, { returnTrades: false });
      const t1 = performance.now();
      const raw = await server.submit(p);
      const t2 = performance.now();
      const r = await pipe.complete(p, raw, info.uuid, 'lean');
      const t3 = performance.now();
      const failed = r.results.filter((x) => x.status !== 0).length;
      const emBooks = r.results.reduce((a, x) => a + Object.keys(x.em).length, 0);

      rows.push({
        rep,
        topology: topo,
        mode,
        n: tasks.length,
        failed,
        emergencyBooks: emBooks,
        wallSeconds: Math.round((t3 - t0) / 10) / 100,
        encodeSeconds: Math.round((t1 - t0) / 10) / 100,
        deviceRoundTripSeconds: Math.round((t2 - t1) / 10) / 100,
        decodeSeconds: Math.round((t3 - t2) / 10) / 100,
        kernelMs: { d1: r.receipt.server.d1Ms, growth: r.receipt.server.gMs, pool: r.receipt.server.poolMs, total: r.receipt.server.totalMs },
        evaluationsPerSecond: Math.round(tasks.length / ((t3 - t0) / 1000)),
        vramMiB: vram(),
        rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20)
      });
      console.log(JSON.stringify(rows.at(-1)));
    }
await pipe.close();
await server.close();

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const summary = Object.fromEntries(
  Object.keys(topologies).flatMap((topo) =>
    modes.map((mode) => {
      const rs = rows.filter((x) => x.topology === topo && x.mode === mode) as { wallSeconds: number; kernelMs: { d1: number; total: number }; evaluationsPerSecond: number }[];

      return [
        `${topo}/${mode}`,
        { medianWallSeconds: median(rs.map((x) => x.wallSeconds)), medianD1KernelMs: median(rs.map((x) => x.kernelMs.d1)), medianTotalKernelMs: median(rs.map((x) => x.kernelMs.total)), medianEvaluationsPerSecond: median(rs.map((x) => x.evaluationsPerSecond)) }
      ];
    })
  )
);
const ratio = (a: string, b: string) => {
  const x = summary[a] as { medianWallSeconds: number; medianD1KernelMs: number };
  const y = summary[b] as { medianWallSeconds: number; medianD1KernelMs: number };

  return { wall: Math.round((x.medianWallSeconds / y.medianWallSeconds) * 1000) / 1000, d1Kernel: Math.round((x.medianD1KernelMs / y.medianD1KernelMs) * 1000) / 1000 };
};

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 throughput of the OFF and ON paths (report-only benchmark)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex') },
  device: info.uuid,
  door: doorName,
  sessions: door.sessions,
  n,
  reps,
  hostWorkers: 8,
  rows,
  summary,
  onOverOff: {
    joint: { both: ratio('joint/both', 'joint/off'), gdx: ratio('joint/gdx', 'joint/off') },
    multiSecurityD1: { both: ratio('multi-security-d1/both', 'multi-security-d1/off'), gdx: ratio('multi-security-d1/gdx', 'multi-security-d1/off') }
  }
});
console.log(JSON.stringify(summary));
