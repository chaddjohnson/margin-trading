// GPU Phase 12 integration (report-only; NON-OFFICIAL, purpose benchmark; never acceptance evidence): the CPU reference's
// EVALUATION-ONLY throughput for D1-only pools of 1–5 books, beside the GPU figures of the acceptance benchmark (P2,
// tools/gpu-phase12/bench-pool.ts). The same pinned D24 doors (the first N of GDX, VGT, COPX, ITB, IYT) and the same seeded
// subjects (label BENCH-POOL, mode mixed); a pool of child-process CPU evaluation workers (src/gpu-phase12/cpuEvalPool.ts,
// the CPU arm of the mini-optimizations: one evaluatePool per task, nothing hashed or replayed twice) and one in-process
// evaluation loop. Run after the acceptance campaign, with the machine otherwise idle:
//   GPU_POLICY_PURPOSE=benchmark tools/n-emergency/sandbox.sh node --no-maglev --expose-gc --experimental-transform-types \
//     docs/integrations/2026-12-04-gpu-d1-pools/scripts/cpu-pool-throughput.ts --workers 12 --n 480 --one 24 --out <json>
import os from 'node:os';
import { engineRuntime } from '../../../../src/gpu-backend/runtime.ts';
import { openPoolDoor } from '../../../../src/gpu-phase12/poolDoors.ts';
import { randomPoolSubjects } from '../../../../src/gpu-phase12/poolSubjects.ts';
import { CpuEvalPool } from '../../../../src/gpu-phase12/cpuEvalPool.ts';
import { writeJson } from '../../../../src/gpu-phase12/context.ts';
import { evaluatePool } from '../../../../src/d1-pools/evaluate.ts';
import { topologyOf } from '../../../../src/d1-pools/topology.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'benchmark') throw new Error('GPU_POLICY_PURPOSE=benchmark is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const workers = Number(opt('workers', '12'));
const n = Number(opt('n', '480'));
const nOne = Number(opt('one', '24'));
const ORDER = ['GDX', 'VGT', 'COPX', 'ITB', 'IYT'];
const rows: Record<string, unknown>[] = [];

for (const N of [1, 2, 3, 4, 5]) {
  const symbols = ORDER.slice(0, N);
  const door = await openPoolDoor('D24', symbols, 'gpu-phase12 integration CPU throughput (benchmark)');
  const t = topologyOf(door.symbols);
  const tasks = randomPoolSubjects(t, n, 'BENCH-POOL', 'mixed').map((s) => ({ k: s.key, pool: s.cand, options: {}, detail: false }));
  const o0 = performance.now();

  for (const x of tasks.slice(0, nOne)) evaluatePool(door, x.pool, {}, { cache: false });

  const oneMs = performance.now() - o0;
  const pool = new CpuEvalPool(workers, { kind: 'pool-market', name: 'D24', symbols });

  await pool.start();

  const p0 = performance.now();
  let done = 0;

  await pool.run(tasks as never, () => void done++);

  const poolMs = performance.now() - p0;

  await pool.close();
  rows.push({
    size: N,
    symbols,
    oneProcess: { n: nOne, seconds: Math.round(oneMs) / 1000, evaluationsPerSecond: Math.round((nOne / oneMs) * 1e5) / 100 },
    pool: { workers, n: done, seconds: Math.round(poolMs) / 1000, evaluationsPerSecond: Math.round((done / poolMs) * 1e5) / 100, bookEvaluationsPerSecond: Math.round(((done * N) / poolMs) * 1e5) / 100 }
  });
  console.log(JSON.stringify(rows.at(-1)));
}
writeJson(opt('out', 'cpu-pool-throughput.json'), {
  kind: 'gpu-phase12 integration: CPU reference evaluation-only throughput of D1-only pools (report-only)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  host: { cpus: os.cpus().length, model: os.cpus()[0]?.model },
  door: 'D24 (pinned development door)',
  subjects: `randomPoolSubjects(topology, ${n}, 'BENCH-POOL', 'mixed') — the acceptance benchmark's subjects`,
  rows
});
