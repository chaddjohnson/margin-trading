// gpu-phase12 (PROTOCOL.md gate A6, the D1-only pool process of the bounded reliability run; NON-OFFICIAL, purpose
// parity-test): tools/gpu-phase12/sustained.ts's method on the POOL path, run concurrently with the legacy process —
// the GpuPool (batch 8,192, pipelined, one host pipeline per door) evaluates rounds of fresh seeded FIVE-book pool
// genomes, rotating real pinned development doors (D19, D21, D23, D24; different symbol sets) and evaluation mixes
// (mixed policies; every book ON with detail + risk; all options: frictions, native arming, funding start, blackouts,
// periods; a disabled book). Throughout: CPU parity samples of every round (canonical record hashes, CPU reference
// workers), repeatability of a fixed batch per door, telemetry every 30 s, an atomically rewritten summary. Refuses a
// duration outside 30–60 minutes (--smoke: 1–5 minutes into a path containing /dev/, never evidence).
//   node --no-maglev --expose-gc --experimental-transform-types tools/gpu-phase12/pool-sustained.ts --minutes 32 --out-dir <dir>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cacheDir, writeJson } from '../../src/gpu-phase12/context.ts';
import { type PoolDoorName, openPoolDoor } from '../../src/gpu-phase12/poolDoors.ts';
import { randomPoolSubjects } from '../../src/gpu-phase12/poolSubjects.ts';
import { PoolRefPool } from '../../src/gpu-phase12/poolRefPool.ts';
import { canonHash } from '../../src/gpu-backend/canon.ts';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type PoolTask } from '../../src/gpu-backend/client.ts';
import { GpuPool } from '../../src/gpu-backend/pool.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import { type PoolEvalOptions, canonicalCandidate } from '../../src/d1-pools/config.ts';
import type { PoolDoor } from '../../src/d1-pools/door.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('pool-sustained: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const minutes = Number(opt('minutes', '32'));
const dir = opt('out-dir', 'research/gpu-phase12/results/sustained/pool');
const smoke = args.includes('--smoke');

if (smoke ? !(minutes >= 1 && minutes <= 5 && dir.includes('/dev/')) : !(minutes >= 30 && minutes <= 60))
  throw new Error(`a bounded run lasts 30–60 minutes (got ${minutes}); longer endurance needs the user's approval`);

const hostWorkers = Number(opt('host-workers', '8'));
const parityN = Number(opt('parity-n', '48'));
const repeatEvery = Number(opt('repeat-every', '4'));
const roundTasks = Number(opt('round', '16384'));
const doors: { name: PoolDoorName; symbols: string[] }[] = [
  { name: 'D19', symbols: ['GDX', 'VGT', 'COPX', 'ITB', 'IYT'] },
  { name: 'D21', symbols: ['DE', 'DIS', 'GDX', 'VGT', 'ITB'] },
  { name: 'D23', symbols: ['COPX', 'IYT', 'DE', 'VGT', 'DIS'] },
  { name: 'D24', symbols: ['GDX', 'VGT', 'COPX', 'ITB', 'IYT'] }
];
const mixOf = (door: PoolDoor, mix: string): { options: PoolEvalOptions; detail: boolean; risk?: boolean; mode: 'mixed' | 'all' } => {
  const at = (q: number) => door.dates[Math.floor(q * (door.sessions - 1))]!;

  return mix === 'mixed'
    ? { options: {}, detail: false, mode: 'mixed' }
    : mix === 'all-on detail+risk'
      ? { options: {}, detail: true, risk: true, mode: 'all' }
      : mix === 'all-options'
        ? {
            options: {
              friction: { costBps: 20, rate: 0.14, stopSlippageBps: 25, stopFill: 'next-open' },
              d1Arm: 'native',
              fundFrom: at(0.1),
              blackouts: [{ first: at(0.4), last: at(0.43) }],
              boundaries: [at(0.5), at(0.75)]
            },
            detail: true,
            mode: 'mixed'
          }
        : { options: { enabled: { [`D1:${door.symbols.at(-1)}`]: false } }, detail: false, mode: 'mixed' };
};
const mixNames = ['mixed', 'all-on detail+risk', 'all-options', 'disabled-book'];

fs.mkdirSync(path.join(dir, 'ledger'), { recursive: true });

const summaryFile = path.join(dir, 'summary.json');
const roundsFile = path.join(dir, 'rounds.jsonl');
const t0 = Date.now();
const deadline = t0 + minutes * 60_000;
const S = {
  kind: 'gpu-phase12 bounded reliability run of the D1-only pool path (A6, the pool process)',
  started: new Date(t0).toISOString(),
  runtime: engineRuntime(),
  minutes,
  binarySha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'),
  rounds: 0,
  evaluations: 0,
  parity: { samples: 0, mismatches: 0, cpuRefused: 0, gpuRefused: 0, examples: [] as unknown[] },
  repeat: { checks: 0, tasks: 0, mismatches: 0 },
  failures: [] as { t: string; round: number; error: string }[],
  byDoor: {} as Record<string, { rounds: number; evaluations: number; seconds: number }>,
  telemetry: [] as unknown[],
  finished: null as string | null,
  pass: false
};
const save = () => {
  const tmp = `${summaryFile}.tmp`;

  writeJson(tmp, S);
  fs.renameSync(tmp, summaryFile);
};
const log = (s: string) => console.log(`[pool-sustained ${new Date().toISOString().slice(11, 19)}Z] ${s}`);
const tele = setInterval(() => {
  try {
    const q = execFileSync('nvidia-smi', ['--query-gpu=utilization.gpu,memory.used,power.draw,temperature.gpu,clocks.sm', '--format=csv,noheader,nounits']).toString().trim().split(',').map((x) => Number(x));

    S.telemetry.push({ t: new Date().toISOString(), util: q[0], vramMiB: q[1], powerW: q[2], tempC: q[3], smMHz: q[4], rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20), evaluations: S.evaluations });
    save();
  } catch {
    /* telemetry is report-only */
  }
}, 30000);

tele.unref();

const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
// GpuPool.close() closes its server: one server shared by the rounds is wrapped so that only this process closes it
const shared = new Proxy(server, { get: (t, p) => (p === 'close' ? async () => undefined : (Reflect.get(t, p, t) as unknown)) }) as GpuServer;
const repeatSets = new Map<string, { tasks: PoolTask[]; hashes: string[] }>();
let round = 0;

while (Date.now() < deadline) {
  const spec = doors[Math.floor(round / mixNames.length) % doors.length]!;
  const door = await openPoolDoor(spec.name, spec.symbols, 'gpu-phase12 pool sustained');
  const t = topologyOf(door.symbols, round % 2 ? [...door.symbols].reverse() : undefined);
  const ds = exportPoolDataset(door, path.join(cacheDir, 'pool-sustained'));
  const pipe = await HostPipeline.start({ door, workers: hostWorkers });
  const ref = new PoolRefPool(Number(opt('ref-workers', '4')), { kind: 'pool-market', name: spec.name, symbols: spec.symbols });

  await server.load(ds.file);
  await ref.start();
  for (let m = 0; m < mixNames.length && Date.now() < deadline; m++, round++) {
    const mixName = mixNames[round % mixNames.length]!;
    const mix = mixOf(door, mixName);
    const tasks: PoolTask[] = randomPoolSubjects(t, roundTasks, `POOL-STRESS-${round}`, mix.mode).map((x) => {
      let cand = x.cand;
      const dis = mix.options.enabled ? Object.keys(mix.options.enabled)[0]! : null;

      if (dis && cand.emergency?.books[dis]) {
        const books = Object.fromEntries(Object.entries(cand.emergency.books).filter(([b]) => b !== dis));

        cand = canonicalCandidate({ ...cand, emergency: Object.keys(books).length ? { version: 1, books } : null });
      }
      return { k: x.key, pool: cand, options: mix.options, detail: mix.detail, ...(mix.risk ? { risk: true } : {}) };
    });
    const pool = new GpuPool({ door, session: null, server: shared, uuid: info.uuid, ledgerFile: path.join(dir, 'ledger', `round-${String(round).padStart(5, '0')}.jsonl`), batchSize: 8192, lingerMs: 25, pipeline: pipe });
    const values = new Map<string, unknown>();
    const rt0 = Date.now();

    try {
      await pool.run(tasks, (tk, v) => values.set((tk as PoolTask).k, v));
      await pool.close();
    } catch (e) {
      S.failures.push({ t: new Date().toISOString(), round, error: (e as Error).message.slice(0, 400) });
      log(`round ${round} failed: ${(e as Error).message.slice(0, 200)}`);
      break;
    }

    const secs = (Date.now() - rt0) / 1000;
    // CPU parity samples (every round): the canonical record of a seeded sample, the risk envelope stripped (the record)
    const sample = tasks.filter((_x, i) => i % Math.floor(tasks.length / parityN) === 0).slice(0, parityN);
    const cpu = await ref.run(sample.map((x) => ({ ...x, risk: false })), 4);

    sample.forEach((x, i) => {
      const g = values.get(x.k) as Record<string, unknown> | undefined;
      const rec: Record<string, unknown> = { ...(g ?? {}) };

      delete rec.envelope;

      S.parity.samples++;
      if (!cpu[i]!.ok) {
        S.parity.cpuRefused++;
        if (g) S.parity.mismatches++;
        return;
      }
      if (!g) {
        S.parity.gpuRefused++;
        S.parity.mismatches++;
        return;
      }
      if (canonHash(rec) !== cpu[i]!.record) {
        S.parity.mismatches++;
        if (S.parity.examples.length < 5) S.parity.examples.push({ round, k: x.k });
      }
    });
    await ref.release();

    // repeatability: the first round of each door keeps a fixed batch; every repeatEvery-th round re-evaluates it
    const key = `${spec.name}|${t.tieOrder.join(',')}`;

    if (!repeatSets.has(key)) repeatSets.set(key, { tasks: tasks.slice(0, 512), hashes: tasks.slice(0, 512).map((x) => canonHash(values.get(x.k))) });
    else if (round % repeatEvery === 0) {
      const rs = repeatSets.get(key)!;
      const again = new Map<string, unknown>();
      const p2 = new GpuPool({ door, session: null, server: shared, uuid: info.uuid, ledgerFile: path.join(dir, 'ledger', `repeat-${round}.jsonl`), batchSize: 8192, lingerMs: 25, pipeline: pipe });

      await p2.run(rs.tasks, (tk, v) => again.set((tk as PoolTask).k, v));
      await p2.close();
      S.repeat.checks++;
      S.repeat.tasks += rs.tasks.length;
      S.repeat.mismatches += rs.tasks.filter((x, i) => canonHash(again.get(x.k)) !== rs.hashes[i]).length;
    }

    S.rounds++;
    S.evaluations += tasks.length;

    const b = (S.byDoor[spec.name] ??= { rounds: 0, evaluations: 0, seconds: 0 });

    b.rounds++;
    b.evaluations += tasks.length;
    b.seconds = Math.round((b.seconds + secs) * 10) / 10;
    fs.appendFileSync(roundsFile, `${JSON.stringify({ t: new Date().toISOString(), round, door: spec.name, symbols: spec.symbols, tie: t.tieOrder, mix: mixName, tasks: tasks.length, seconds: Math.round(secs * 10) / 10, evPerS: Math.round(tasks.length / secs) })}\n`);
    log(`round ${round} ${spec.name} ${mixName}: ${tasks.length} in ${secs.toFixed(1)} s; parity ${S.parity.samples}/${S.parity.mismatches} mismatches; repeat ${S.repeat.tasks}/${S.repeat.mismatches}`);
    save();
  }
  await ref.close();
  await pipe.close();
  if (S.failures.length) break;
}
clearInterval(tele);
await server.close();
S.finished = new Date().toISOString();
S.pass = S.failures.length === 0 && S.parity.mismatches === 0 && S.repeat.mismatches === 0 && S.rounds > 0 && S.repeat.checks > 0;
save();
log(`${S.pass ? 'PASS' : 'FAIL'}: ${S.rounds} rounds, ${S.evaluations} evaluations, parity ${S.parity.samples} samples (${S.parity.mismatches} mismatches), repeat ${S.repeat.tasks} (${S.repeat.mismatches})`);
process.exitCode = S.pass ? 0 : 2;
