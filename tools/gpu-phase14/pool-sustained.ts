// gpu-phase14 (PROTOCOL.md gate A6, the D1-only pool process of the bounded reliability run; NON-OFFICIAL, purpose
// parity-test): tools/gpu-phase14/sustained.ts's method on the POOL path, run concurrently with the legacy process —
// the GpuPool (batch 8,192, pipelined, one host pipeline per door) evaluates rounds of fresh seeded FIVE-book pool
// genomes, rotating real pinned development doors (D19, D21, D23, D24; different symbol sets) and evaluation mixes
// (mixed policies; every book ON with detail + risk; all options: frictions, native arming, funding start, blackouts,
// periods; a disabled book). Throughout: CPU parity samples of every round (canonical record hashes, CPU reference
// workers), repeatability of a fixed batch per door, telemetry every 30 s, an atomically rewritten summary. Refuses a
// duration outside 30–60 minutes (--smoke: 1–5 minutes into a path containing /dev/, never evidence). Amendment A2: a
// round under the stop-slippage stress is screened first; a candidate refused by BOTH engines with the same reason ('a
// profitable protective exit' / 'a profitable emergency exit') is set aside and recorded (engineRefusals).
//   node --no-maglev --expose-gc --experimental-transform-types tools/gpu-phase14/pool-sustained.ts --minutes 32 --out-dir <dir>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cacheDir, writeJson } from '../../src/gpu-phase14/context.ts';
import { type PoolDoorName, openPoolDoor } from '../../src/gpu-phase14/poolDoors.ts';
import { randomCooledPoolSubjects } from '../../src/gpu-phase14/poolSubjects.ts';
import { PoolRefPool } from '../../src/gpu-phase14/poolRefPool.ts';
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
const dir = opt('out-dir', 'research/gpu-phase14/results/sustained/pool');
const smoke = args.includes('--smoke');

if (smoke ? !(minutes >= 1 && minutes <= 5 && dir.includes('/dev/')) : !(minutes >= 30 && minutes <= 60))
  throw new Error(`a bounded run lasts 30–60 minutes (got ${minutes}); longer endurance needs the user's approval`);

const hostWorkers = Number(opt('host-workers', '8'));
const parityN = Number(opt('parity-n', '48'));
const repeatEvery = Number(opt('repeat-every', '4'));
const roundTasks = Number(opt('round', '16384'));
const doors: { name: PoolDoorName; symbols: string[] }[] = [
  { name: 'D19', symbols: ['GDX', 'VGT', 'DE', 'ITB', 'IYT'] },
  { name: 'D21', symbols: ['DE', 'DIS', 'GDX', 'VGT', 'ITB'] },
  { name: 'D23', symbols: ['ITB', 'IYT', 'DE', 'VGT', 'DIS'] },
  { name: 'D24', symbols: ['GDX', 'VGT', 'DIS', 'ITB', 'IYT'] }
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
// the canonical engine's refusals under the stop-slippage stress (src/d1-risk-controls/book.ts; the sealed emergency book)
const SLIPPAGE_REFUSALS = new Set(['a profitable protective exit', 'a profitable emergency exit']);

fs.mkdirSync(path.join(dir, 'ledger'), { recursive: true });

const summaryFile = path.join(dir, 'summary.json');
const roundsFile = path.join(dir, 'rounds.jsonl');
const t0 = Date.now();
const deadline = t0 + minutes * 60_000;
const S = {
  kind: 'gpu-phase14 bounded reliability run of the D1-only pool path (A6, the pool process)',
  started: new Date(t0).toISOString(),
  runtime: engineRuntime(),
  minutes,
  binarySha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'),
  rounds: 0,
  evaluations: 0,
  parity: { samples: 0, mismatches: 0, cpuRefused: 0, gpuRefused: 0, examples: [] as unknown[] },
  repeat: { checks: 0, tasks: 0, mismatches: 0 },
  // gpu-phase14: the cap mode of the rounds (alternating by door cycle) and the capped subjects evaluated
  cap: { roundsMixed: 0, roundsOff: 0, cappedTasks: 0 },
  // GPU Phase 14: the rounds whose subjects carry post-cap reentry cooldowns (caps on every book, cooldown mode mixed)
  cooldown: { rounds: 0, cooledTasks: 0 },
  failures: [] as { t: string; round: number; error: string }[],
  screen: { rounds: 0, tasks: 0 },
  engineRefusals: [] as { t: string; round: number; door: string; mix: string; k: string; gpu: string; cpu: string }[],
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
// --from-round n (development smoke runs only): start at round n (its door, mix and seeds), e.g. to replay a given round
if (args.includes('--from-round') && !smoke) throw new Error('--from-round is for --smoke development runs only');
let round = smoke ? Number(opt('from-round', '0')) : 0;

while (Date.now() < deadline) {
  const spec = doors[Math.floor(round / mixNames.length) % doors.length]!;
  const door = await openPoolDoor(spec.name, spec.symbols, 'gpu-phase14 pool sustained');
  const t = topologyOf(door.symbols, round % 2 ? [...door.symbols].reverse() : undefined);
  const ds = exportPoolDataset(door, path.join(cacheDir, 'pool-sustained'));
  const pipe = await HostPipeline.start({ door, workers: hostWorkers });
  const ref = new PoolRefPool(Number(opt('ref-workers', '4')), { kind: 'pool-market', name: spec.name, symbols: spec.symbols });

  await server.load(ds.file);
  await ref.start();
  for (let m = 0; m < mixNames.length && Date.now() < deadline; m++, round++) {
    const mixName = mixNames[round % mixNames.length]!;
    const mix = mixOf(door, mixName);
    // GPU Phase 13: rounds with per-book unconditional maximum holds; GPU Phase 14: rounds with caps on every book and
    // post-cap reentry cooldowns (mode mixed) — by door cycle: cooled, capped (mode mixed), uncapped
    const cyc = Math.floor(round / mixNames.length) % 3;
    const capMode = cyc === 0 ? 'all' : cyc === 1 ? 'mixed' : 'off';
    const cdMode = cyc === 0 ? 'mixed' : 'off';
    const generated: PoolTask[] = randomCooledPoolSubjects(t, roundTasks, `POOL-STRESS-${round}`, mix.mode, capMode, cdMode).map((x) => {
      let cand = x.cand;
      const dis = mix.options.enabled ? Object.keys(mix.options.enabled)[0]! : null;

      if (dis && cand.emergency?.books[dis]) {
        const books = Object.fromEntries(Object.entries(cand.emergency.books).filter(([b]) => b !== dis));

        cand = canonicalCandidate({ ...cand, emergency: Object.keys(books).length ? { version: 1, books } : null });
      }
      if (dis && cand.cap?.books[dis]) {
        const books = Object.fromEntries(Object.entries(cand.cap.books).filter(([b]) => b !== dis));

        const cdBooks = Object.fromEntries(Object.entries(cand.cooldown?.books ?? {}).filter(([b]) => b !== dis));

        cand = canonicalCandidate({
          ...cand,
          cap: Object.keys(books).length ? { version: 1, books } : null,
          cooldown: Object.keys(cdBooks).length ? { version: 1, books: cdBooks } : null
        });
      }
      return { k: x.key, pool: cand, options: mix.options, detail: mix.detail, ...(mix.risk ? { risk: true } : {}) };
    });
    let tasks = generated;

    // amendment A2: under the stop-slippage stress the canonical engine refuses a candidate whose protective or emergency
    // exit is profitable (RC 2's invariant; layout statuses 13 and 51), and the GpuPool stops the job on it, as on the
    // official path. Such a round is first screened on the GPU through the host pipeline (per-candidate status, the
    // GpuPool's level-0 capacities); a candidate is set aside only if its status is one of those two refusals AND the CPU
    // reference refuses the same candidate with the same reason (recorded in engineRefusals). Every other candidate —
    // any other status included — goes through the GpuPool round as before, where a failure is a failure.
    if ((mix.options.friction?.stopSlippageBps ?? 0) !== 0) {
      const screened = new Map<string, { status: number; statusText: string; errInfo: number }>();

      for (let i = 0; i < generated.length; i += 8192) {
        const part = generated.slice(i, i + 8192);
        const p = await pipe.prepare(door, part, { tradeCapD1: 512, tradeCapG: 512, lotCap: 512, fundCap: 2048, record: true });
        const r = await pipe.complete(p, await server.submit(p), info.uuid, 'lean');

        r.results.forEach((x, j) => screened.set(part[j]!.k, { status: x.status, statusText: x.statusText, errInfo: x.errInfo }));
      }

      const suspects = generated.filter((x) => SLIPPAGE_REFUSALS.has(screened.get(x.k)!.statusText));

      S.screen.rounds++;
      S.screen.tasks += generated.length;
      if (suspects.length) {
        const cpu = await ref.run(suspects.map((x) => ({ ...x, risk: false })), 4);

        await ref.release();
        suspects.forEach((x, i) => {
          const g = screened.get(x.k)!;
          const c = cpu[i]!;
          const row = { t: new Date().toISOString(), round, door: spec.name, mix: mixName, k: x.k, gpu: `${g.statusText} (${g.errInfo})`, cpu: c.ok ? 'accepted' : (c.error ?? '').split('\n')[0]! };

          if (!c.ok && row.cpu === g.statusText) S.engineRefusals.push(row);
          else S.failures.push({ t: row.t, round, error: `screen: ${x.k} refused on the GPU (${row.gpu}) but the CPU reference gives "${row.cpu}"` });
        });
        tasks = generated.filter((x) => !suspects.includes(x));
        log(`round ${round} ${spec.name} ${mixName}: screen set aside ${suspects.length} candidate(s) refused by both engines (${[...new Set(suspects.map((x) => screened.get(x.k)!.statusText))].join(', ')})`);
      }
      if (S.failures.length) break;
    }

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
    if (capMode !== 'off') S.cap.roundsMixed++;
    else S.cap.roundsOff++;
    S.cap.cappedTasks += tasks.filter((x) => !!x.pool.cap).length;
    if (cdMode !== 'off') S.cooldown.rounds++;
    S.cooldown.cooledTasks += tasks.filter((x) => !!x.pool.cooldown).length;

    const b = (S.byDoor[spec.name] ??= { rounds: 0, evaluations: 0, seconds: 0 });

    b.rounds++;
    b.evaluations += tasks.length;
    b.seconds = Math.round((b.seconds + secs) * 10) / 10;
    fs.appendFileSync(roundsFile, `${JSON.stringify({ t: new Date().toISOString(), round, door: spec.name, symbols: spec.symbols, tie: t.tieOrder, mix: mixName, capMode, cdMode, tasks: tasks.length, seconds: Math.round(secs * 10) / 10, evPerS: Math.round(tasks.length / secs) })}\n`);
    log(`round ${round} ${spec.name} ${mixName} cap ${capMode} cooldown ${cdMode}: ${tasks.length} in ${secs.toFixed(1)} s; parity ${S.parity.samples}/${S.parity.mismatches} mismatches; repeat ${S.repeat.tasks}/${S.repeat.mismatches}`);
    save();
  }
  await ref.close();
  await pipe.close();
  if (S.failures.length) break;
}
clearInterval(tele);
await server.close();
S.finished = new Date().toISOString();
S.pass = S.failures.length === 0 && S.parity.mismatches === 0 && S.repeat.mismatches === 0 && S.rounds > 0 && S.repeat.checks > 0 && S.cap.roundsMixed > 0 && S.cap.cappedTasks > 0 && S.cooldown.rounds > 0 && S.cooldown.cooledTasks > 0;
save();
log(`${S.pass ? 'PASS' : 'FAIL'}: ${S.rounds} rounds, ${S.evaluations} evaluations, parity ${S.parity.samples} samples (${S.parity.mismatches} mismatches), repeat ${S.repeat.tasks} (${S.repeat.mismatches})`);
process.exitCode = S.pass ? 0 : 2;
