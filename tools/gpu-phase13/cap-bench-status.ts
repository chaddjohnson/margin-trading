// gpu-phase13 diagnostic (purpose parity-test; NON-OFFICIAL; never evidence of a strategy): the candidates that the capped
// throughput run P2 (tools/gpu-phase13/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --cap all)
// counted as `failed` (candidate status ≠ 0). Rebuilds the same seeded subjects (label BENCH-POOL, the first N of GDX, VGT,
// COPX, ITB, IYT on D24), evaluates them on the GPU through the host path exactly as the benchmark does, lists every
// non-zero status, and evaluates each such candidate on the CPU reference (evaluatePool) to see whether the CPU refuses it
// identically (an engine invariant, by design on both engines) or not. Then (the official path's behaviour) evaluates the
// overflowing candidates, beside 54 ordinary ones of the same set, through GpuPool (capacity escalation 512 → 1,024 → …, on
// the GPU) with the risk envelope, and compares each record and envelope with the CPU reference (poolReference, the parity
// campaign's worker function). Writes only --out (outside results/).
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase13/cap-bench-status.ts --out <json>
import path from 'node:path';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type PoolTask } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { CAND_STATUS } from '../../src/gpu-backend/layout.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase13/context.ts';
import { openPoolDoor } from '../../src/gpu-phase13/poolDoors.ts';
import { type PoolEmMode, randomCappedPoolSubjects } from '../../src/gpu-phase13/poolSubjects.ts';
import { evaluatePool } from '../../src/d1-pools/evaluate.ts';
import { GpuPool } from '../../src/gpu-backend/pool.ts';
import { canonHash } from '../../src/gpu-backend/canon.ts';
import { poolReference } from '../../src/gpu-phase13/poolRefWorker.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('cap-bench-status: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const out = path.resolve(opt('out', ''));
const capMode = opt('cap', 'all') as 'all';
const n = Number(opt('n', '8192'));

if (!opt('out', '') || out.includes(`${path.sep}results${path.sep}`)) throw new Error('cap-bench-status: --out outside results/ is required');

const ORDER = ['GDX', 'VGT', 'COPX', 'ITB', 'IYT'];
const modes: PoolEmMode[] = ['off', 'all', 'mixed'];
let server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
const rows: Record<string, unknown>[] = [];
const statusCounts: Record<string, number> = {};
const retryChecks: { size: number; tasks: number; overflowing: number; capacityRetries: number; identical: number; differ: string[] }[] = [];

for (const N of [1, 2, 3, 4, 5]) {
  const door = await openPoolDoor('D24', ORDER.slice(0, N), 'gpu-phase13 capped benchmark status diagnostic (parity-test)');
  const t = topologyOf(door.symbols);
  const ds = exportPoolDataset(door, path.join(cacheDir, 'pool-datasets'));

  if (N > 1) {
    await server.close().catch(() => undefined); // GpuPool.close() may have closed it already
    server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
  }
  await server.load(ds.file);

  const pipe = await HostPipeline.start({ door, workers: 8 });

  const retryTasks: PoolTask[] = [];
  const overflowKeys = new Set<string>();

  for (const m of modes) {
    const subs = randomCappedPoolSubjects(t, n, 'BENCH-POOL', m, capMode);
    const tasks = subs.map((s): PoolTask => ({ k: s.key, pool: s.cand, options: {}, detail: false }));
    const p = await pipe.prepare(door, tasks, { returnTrades: false });
    const raw = await server.submit(p);
    const r = await pipe.complete(p, raw, info.uuid, 'lean');

    r.results.forEach((x, i) => {
      if (x.status === 0) return;
      const s = subs[i]!;
      let cpu: { ok: boolean; error?: string } = { ok: true };

      try {
        evaluatePool(door, s.cand, {}, { cache: false });
      } catch (e) {
        cpu = { ok: false, error: (e as Error).message.slice(0, 400) };
      }
      const label = `${x.status} ${CAND_STATUS[x.status] ?? '?'}`;

      statusCounts[label] = (statusCounts[label] ?? 0) + 1;
      overflowKeys.add(s.key);
      retryTasks.push({ k: s.key, pool: s.cand, options: {}, detail: false, risk: true });
      rows.push({ size: N, mode: m, index: i, key: s.key, gpuStatus: x.status, gpuStatusText: CAND_STATUS[x.status] ?? null, info: (x as { info?: number }).info ?? null, cpu, cand: s.cand });
      console.log(JSON.stringify({ size: N, mode: m, index: i, status: label, cpu }));
    });
    // the ordinary companions (the first 18 of each mode's set)
    for (const s of subs.slice(0, 18)) if (!overflowKeys.has(s.key)) retryTasks.push({ k: s.key, pool: s.cand, options: {}, detail: false, risk: true });
  }
  if (overflowKeys.size) {
    const pool = new GpuPool({ door, session: null, server, uuid: info.uuid, ledgerFile: path.join(path.dirname(out), `ledger-${N}.jsonl`), batchSize: 64, lingerMs: 5, pipeline: pipe });
    const got = new Map<string, Record<string, unknown>>();

    await pool.run<Record<string, unknown>, PoolTask>(retryTasks, (tk, v) => got.set(tk.k, v));
    const retries = pool.counters.capacityRetries;

    await pool.close();
    let same = 0;
    const differ: string[] = [];

    for (const tk of retryTasks) {
      const { envelope, ...rec } = got.get(tk.k)! as { envelope?: { bankedDdMarked: number; bankedDdLiquidation: number; principalLossMarked: number; principalLossLiquidation: number } };
      const c = poolReference(door, { k: tk.k, pool: tk.pool, options: {}, detail: false, risk: true }).result;
      const ge = envelope ? [envelope.bankedDdMarked, envelope.bankedDdLiquidation, envelope.principalLossMarked, envelope.principalLossLiquidation] : null;
      const ok = c.ok && canonHash(rec) === c.record && !!ge && !!c.envelope && ge.every((x, i) => Object.is(x, c.envelope![i]));

      if (ok) same++;
      else differ.push(tk.k);
    }
    retryChecks.push({ size: N, tasks: retryTasks.length, overflowing: overflowKeys.size, capacityRetries: retries, identical: same, differ });
    console.log(JSON.stringify(retryChecks.at(-1)));
  }
  await pipe.close();
}
await server.close().catch(() => undefined);
writeJson(out, {
  kind: 'gpu-phase13 diagnostic: non-zero candidate statuses of the capped throughput subjects (P2 pool-cap), CPU reference beside them',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex') },
  device: info.uuid,
  subjects: { door: 'D24', symbols: ORDER, label: 'BENCH-POOL', capMode, modes, n },
  statusCounts,
  cpuRefusedIdentically: rows.filter((r) => !(r.cpu as { ok: boolean }).ok).length,
  cpuAccepted: rows.filter((r) => (r.cpu as { ok: boolean }).ok).length,
  retryChecks,
  retryIdentical: retryChecks.every((r) => r.differ.length === 0 && r.capacityRetries >= r.overflowing),
  rows
});
console.log(JSON.stringify({ statusCounts, rows: rows.length, retryChecks: retryChecks.map((r) => [r.size, r.overflowing, r.capacityRetries, `${r.identical}/${r.tasks}`]) }));
