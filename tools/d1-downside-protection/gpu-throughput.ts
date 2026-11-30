// GPU throughput of the ACCEPTED evaluator (Phase 9 binary gb9) on T0-shaped work, for the proposed campaign's budgets
// (EXECUTION_PLAN.md). NON-OFFICIAL benchmark (GPU_POLICY_PURPOSE=benchmark; node --no-maglev): random configurations of
// the existing D1 + RC 1/RC 2 space (Study 8's D1 box, families A–D, gate, activation) with N/original's Growth·VGT frozen,
// compact records (and, separately, the risk-envelope inputs), through the accepted server and the parallel host path at
// batch 8,192. It records throughput, kernel/host times and VRAM; it reads no result value (nothing is ranked or kept).
//   GPU_POLICY_PURPOSE=benchmark node --no-maglev --experimental-transform-types tools/d1-downside-protection/gpu-throughput.ts --door D24 --batches 3
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../../src/gpu-backend/runtime.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { openPrefixDoor } from '../../src/vg-d1-growth-joint/data.ts';
import type { D1Grid } from '../../src/vg-d1-growth-joint/books.ts';
import { d1Box } from '../../src/vg-d1-growth-joint/space.ts';
import type { D1RiskControls2, RiskConfig2 } from '../../src/d1-risk-controls-rc2/config.ts';
import { Rng } from '../../src/optimizer/rng.ts';
import { benchmarks, evalOptions } from '../../src/d1-downside-protection/subjects.ts';
import { cacheDir, researchDir } from '../../src/d1-downside-protection/context.ts';

const purpose = assertNonOfficialCpuRun('d1-downside-protection GPU throughput benchmark');

requireEngineRuntime('d1-downside-protection GPU throughput benchmark');
if (purpose !== 'benchmark') throw new Error('declare GPU_POLICY_PURPOSE=benchmark');

const opt = (k: string, d: string) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1]! : d);
const doorName = opt('door', 'D24') as 'D19' | 'D24';
const batches = Number(opt('batches', '3'));
const batchSize = Number(opt('batch', '8192'));
const hostWorkers = Number(opt('host-workers', '8'));
const door = await openPrefixDoor(doorName, 'd1-downside-protection GPU throughput benchmark (non-official)', true);
const nOrig = benchmarks()['N/original'].subject;
const rng = new Rng([20261130, doorName === 'D24' ? 24 : 19]);
const r = () => rng.next();
const task = (i: number, risk: boolean) => {
  const d1 = {} as Record<'GDX' | 'VGT', D1Grid>;
  const books: RiskConfig2['books'] = {};

  for (const s of ['GDX', 'VGT'] as const) {
    d1[s] = Object.fromEntries(d1Box.map((b) => [b.key, b.min + Math.floor(r() * (b.max - b.min + 1))])) as unknown as D1Grid;

    const fam = Math.floor(r() * 4);
    const c: D1RiskControls2 = {};

    if (fam > 0) c.protectiveStop = { mode: 'on', stopDistanceTenths: 30 + Math.floor(r() * 221), ...(r() < 0.5 ? { activation: 'entry-day' as const } : {}) };
    if (fam === 2) c.hold = { mode: 'disabled' };
    if (fam === 3) c.hold = { mode: 'adaptive', extendedHoldDays: d1[s].maximumHoldDays + 3 + Math.floor(r() * 20), progressTenths: 10 + Math.floor(r() * 141) };
    if (r() < 0.5) c.declineGate = { mode: 'on', losses: 1 + Math.floor(r() * 4), recoveryTenths: 100 + 10 * Math.floor(r() * 91), maxBlockSessions: 5 + Math.floor(r() * 246) };
    if (Object.keys(c).length) books[`D1:${s}`] = c;
  }
  return { k: `t${i}${risk ? '|risk' : ''}`, quad: { ...nOrig.quad, d1 }, controls: { version: 2, books } as RiskConfig2, options: evalOptions, detail: false, risk };
};
const ds = exportDataset(door, path.join(cacheDir, 'gpu', 'dataset'));
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
const smoke = await server.smoke();

if (!smoke.ok) throw new Error('GPU smoke self-test failed');
await server.load(ds.file);

const pipe = await HostPipeline.start({ door, workers: hostWorkers });
const vram = () => execFileSync('nvidia-smi', ['--query-gpu=memory.used,utilization.gpu', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim();
const runs: Record<string, unknown>[] = [];

for (const risk of [false, true]) {
  let n = 0;
  const t0 = performance.now();
  let roundTrip = 0;
  let peak = '';

  for (let b = 0; b < batches; b++) {
    const list = Array.from({ length: batchSize }, (_, i) => task(b * batchSize + i, risk));
    const prepared = await pipe.prepare(door, list, { returnTrades: false });
    const sub = await server.submit(prepared);
    const res = await pipe.complete(prepared, sub, info.uuid, 'full');

    roundTrip += sub.roundTripMs;
    n += res.results.filter((x) => x.status === 0).length;
    peak = vram();
  }

  const s = (performance.now() - t0) / 1000;

  runs.push({ door: doorName, risk, batchSize, batches, evaluations: n, seconds: s, evaluationsPerSecond: n / s, deviceRoundTripSeconds: roundTrip / 1000, vramMiBAndUtil: peak });
  console.log(JSON.stringify(runs.at(-1)));
}

await pipe.close();
await server.close();

const out = {
  kind: 'd1-downside-protection GPU throughput benchmark (non-official, accepted binary)',
  t: new Date().toISOString(),
  binary: { path: path.relative(path.resolve(researchDir, '../..'), serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex') },
  device: info.uuid,
  hostWorkers,
  workload: 'random D1 pair (Study 8 box) + RC 1/RC 2 controls (families A–D, gate, activation), N/original Growth·VGT frozen, V options, compact records',
  runs
};
const file = path.join(researchDir, 'results', 'throughput', `gpu-${doorName}.json`);

fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, `${JSON.stringify(out, null, 1)}\n`);
console.log(file);
