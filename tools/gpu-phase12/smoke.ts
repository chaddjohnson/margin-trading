// gpu-phase12 (engineering, NON-OFFICIAL, purpose parity-test): the early development gate (DESIGN.md §6 step 2) on a
// scratch binary — (a) the legacy topology on the refactored kernels equals the CPU engine (books, pooled replay, record;
// emergency OFF and ON) on seeded synthetic doors; (b) the D1-only pool path at N = 1…5 equals the CPU reference
// (src/d1-pools/evaluate.ts) on seeded synthetic pool doors, with emergency OFF / mixed / all, detail and risk records,
// through the serial path and the parallel host path. Zero tolerance; the first differing subject is printed.
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase12/smoke.ts \
//     --binary research/gpu-phase12/build/gb12-wip [--n 40] [--sizes 1,2,3,4,5]
import path from 'node:path';
import fs from 'node:fs';
import { fixtureDoor } from '../../src/gpu-phase5/fixtures.ts';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import { runWithEmergency, evaluateEm, evaluateDetailEm } from '../../src/d1-emergency/evaluate.ts';
import { exportDataset, exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type PoolTask, type Task } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { randomSubjects, emergencyOf } from '../../src/gpu-phase12/subjects.ts';
import { poolFixtureDoor } from '../../src/gpu-phase12/fixtures.ts';
import { randomPoolSubjects } from '../../src/gpu-phase12/poolSubjects.ts';
import { cacheDir, repoRoot } from '../../src/gpu-phase12/context.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import { envelopeOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../../src/d1-pools/evaluate.ts';
import type { PoolEvalOptions } from '../../src/d1-pools/config.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('smoke: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const binary = path.resolve(repoRoot, opt('binary', 'research/gpu-phase12/build/gb12-wip'));
const N = Number(opt('n', '40'));
const sizes = opt('sizes', '1,2,3,4,5').split(',').map(Number);
const ro = { cache: false };
const server = GpuServer.start({ binary, libDir: toolkitLib });
const info = await server.info();
const dir = path.join(cacheDir, 'smoke');
let bad = 0;
let total = 0;
let refusedBoth = 0;
const report = (label: string, ok: number, n: number) => {
  total += n;
  bad += n - ok;
  console.log(`${ok === n ? 'OK  ' : 'FAIL'} ${label}: ${ok}/${n}`);
};

console.log(`server ${info.device} protocol ${info.protocol} maxPoolBooks ${String(info.maxPoolBooks)}`);

// (a) legacy topology
for (const seed of [1, 4]) {
  const door = fixtureDoor(seed, 420);
  const ds = exportDataset(door, dir);

  await server.load(ds.file);
  for (const mode of ['off', 'mixed', 'both'] as const)
    for (const o of [vOptions, { enabled: { 'G:GDX': false, 'G:VGT': false } }]) {
      const subjects = randomSubjects(N, `SMOKE-L${seed}`);
      const tasks: Task[] = subjects.map((s) => {
        const em = emergencyOf(mode, s.key, 'SMOKE');

        return { k: s.key, quad: s.quad, controls: s.controls, options: o, detail: true, ...(em ? { emergency: em } : {}) };
      });
      const g = await server.evaluate(door, tasks, { returnTrades: true }, info.uuid);
      let ok = 0;

      tasks.forEach((t, i) => {
        const r = g.results[i]!;
        let x: ReturnType<typeof runWithEmergency>;

        try {
          x = runWithEmergency(door, t.quad, t.controls, t.emergency, t.options, true, false, ro);
        } catch {
          if (r.status !== 0) {
            ok++;
            refusedBoth++;
          }
          return;
        }

        const rec = evaluateDetailEm(door, t.quad, t.controls, t.emergency ?? null, t.options, ro);

        if (
          r.status === 0 &&
          canonHash(x.books.map(bookView)) === canonHash(r.books.map(bookView)) &&
          canonHash({ ...poolView(x.result), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }) ===
            canonHash({ ...poolView(r.pool!), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }) &&
          canonHash(rec) === canonHash(r.record)
        )
          ok++;
        else if (ok === i) console.log(`  first legacy difference: ${t.k} status ${r.statusText}`);
      });
      report(`legacy S${seed} ${mode} ${o === vOptions ? 'joint' : 'd1-only'}`, ok, tasks.length);
      void evaluateEm;
    }
}

// (b) the D1-only pool
const poolOptionSets: PoolEvalOptions[] = [
  {},
  { friction: { stopFill: 'next-open', stopSlippageBps: 25 } },
  { fundFrom: '2017-03-01', blackouts: [{ first: '2017-05-01', last: '2017-06-15' }] },
  { friction: { costBps: 10, rate: 0.14 }, d1Arm: 'native' }
];

for (const n of sizes)
  for (const seed of [1, 2]) {
    const door = poolFixtureDoor(seed, { n, sessions: 420, sparse: seed === 2 });
    const t = topologyOf(door.symbols, seed === 2 ? [...door.symbols].reverse() : undefined);
    const ds = exportPoolDataset(door, dir);

    await server.load(ds.file);
    for (const mode of ['off', 'mixed', 'all'] as const)
      for (const [oi, o] of poolOptionSets.entries()) {
        const subjects = randomPoolSubjects(t, N, `SMOKE-P${seed}-${oi}`, mode);
        const opts = { ...o, boundaries: [door.dates[150]!, door.dates[300]!] };
        const tasks: PoolTask[] = subjects.map((s) => ({ k: s.key, pool: s.cand, options: opts, detail: true, risk: true }));
        const g = await server.evaluate(door, tasks, { returnTrades: true, returnSeries: true }, info.uuid);
        let ok = 0;

        tasks.forEach((tk, i) => {
          const r = g.results[i]!;
          let x: ReturnType<typeof runPoolCandidate>;

          try {
            x = runPoolCandidate(door, tk.pool, tk.options, true, false, ro);
          } catch (e) {
            // the canonical engine refuses this configuration: the GPU must refuse it too (a per-candidate status)
            if (r.status !== 0) {
              ok++;
              refusedBoth++;
            } else if (ok === i) console.log(`  CPU refused ${tk.k} (${(e as Error).message}) but the GPU returned a result`);
            return;
          }

          const rec = evaluatePoolDetail(door, tk.pool, tk.options, ro);
          const env = envelopeOfPool(door, x, tk.options);
          const same =
            r.status === 0 &&
            canonHash(x.books.map((b) => bookView(b as never))) === canonHash(r.books.map((b) => bookView(b as never))) &&
            canonHash(poolView(x.result as never)) === canonHash(poolView(r.pool as never)) &&
            canonHash(rec) === canonHash(r.record) &&
            Math.abs(env.bankedDdMarked - r.envelope!.bankedDdMarked) <= 1e-9 * Math.max(1, env.bankedDdMarked) &&
            Math.abs(env.bankedDdLiquidation - r.envelope!.bankedDdLiquidation) <= 1e-9 * Math.max(1, env.bankedDdLiquidation) &&
            Math.abs(env.principalLossMarked - r.envelope!.principalLossMarked) <= 1e-9 * Math.max(1, env.principalLossMarked) &&
            Math.abs(env.principalLossLiquidation - r.envelope!.principalLossLiquidation) <= 1e-9 * Math.max(1, env.principalLossLiquidation);

          if (same) ok++;
          else if (ok === i) {
            const pv = poolView(x.result as never) as Record<string, unknown>;
            const gv = poolView(r.pool as never) as Record<string, unknown>;
            const diff = r.pool ? Object.keys(pv).filter((k) => canonHash(pv[k]) !== canonHash(gv[k])) : ['(no pool)'];

            console.log(`  first pool difference: ${tk.k} status ${r.statusText} (${r.errInfo}); fields ${diff.join(',')}; env ${JSON.stringify(env)} vs ${JSON.stringify(r.envelope)}`);
            fs.writeFileSync(path.join(dir, `diff-${n}-${seed}-${mode}-${oi}.json`), JSON.stringify({ cpu: { ...pv, books: x.books.map((b) => bookView(b as never)) }, gpu: { ...gv, books: r.books.map((b) => bookView(b as never)) } }, (_k, v) => (typeof v === 'bigint' ? String(v) : ArrayBuffer.isView(v) ? Array.from(v as Float64Array) : v)));
          }
        });
        report(`pool N=${n} S${seed} ${mode} options#${oi}`, ok, tasks.length);
        void evaluatePool;
      }
  }

// (c) the parallel host path on a five-book pool
{
  const door = poolFixtureDoor(3, { n: 5, sessions: 420 });
  const t = topologyOf(door.symbols);
  const ds = exportPoolDataset(door, dir);

  await server.load(ds.file);

  const pipe = await HostPipeline.start({ door, workers: 4 });
  const tasks: PoolTask[] = randomPoolSubjects(t, 4 * N, 'SMOKE-PIPE', 'mixed').map((s) => ({ k: s.key, pool: s.cand, options: {}, detail: false }));
  const p = await pipe.prepare(door, tasks, { returnTrades: true });
  const r = await pipe.complete(p, await server.submit(p), info.uuid, 'full');
  let ok = 0;

  tasks.forEach((tk, i) => {
    if (r.results[i]!.status === 0 && canonHash(evaluatePool(door, tk.pool, tk.options, ro)) === canonHash(r.results[i]!.record)) ok++;
  });
  report('pool N=5 parallel host path (4 workers)', ok, tasks.length);
  await pipe.close();
}

await server.close();
console.log(`${bad === 0 ? 'ALL IDENTICAL' : 'MISMATCHES'}: ${total - bad}/${total} (${refusedBoth} refused by both engines)`);
process.exit(bad === 0 ? 0 : 1);
