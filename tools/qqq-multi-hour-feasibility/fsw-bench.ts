// GPU readiness (Priority 1C, PROTOCOL.md §12; non-official purposes parity-test / benchmark): the FSW CPU reference vs
// the isolated CUDA program. Outputs are parity verdicts, counts, digests and timings only — never P&L, never a ranking.
//   … fsw-bench.ts fixtures      adversarial synthetic fixtures: every trade and record bit-identical
//   … fsw-bench.ts parity        D24 door, 4,096 seeded configurations: every record; 64 full ledgers
//   … fsw-bench.ts throughput    CPU single thread and worker pools; GPU batches 256 … 65,536, block sizes, repeats
//   … fsw-bench.ts recovery      a killed GPU process and a crashing CPU worker fail cleanly
// Run inside qqqmh.slice (tools/qqq-multi-hour-feasibility/launch.sh) with GPU_POLICY_PURPOSE=parity-test|benchmark.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FIRST_SESSION } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { cacheDir, rel, repoRoot, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions } from '../../src/qqq-multi-hour-feasibility/doors.ts';
import { guardRunner, sha256Of, sliceMemory } from '../../src/qqq-multi-hour-feasibility/guard.ts';
import { runOnWorkers, sharedDataset } from '../../src/qqq-multi-hour-feasibility/bench/cpuRun.ts';
import { fixtures } from '../../src/qqq-multi-hour-feasibility/bench/fixtures.ts';
import { type FswConfig, type FswRecord, type FswTrade, datasetOf, simulate } from '../../src/qqq-multi-hour-feasibility/bench/fsw.ts';
import { decodeResults, encodeConfigs, encodeDataset, recordDiff, recordsDigest, tradeDiff, writeAtomic } from '../../src/qqq-multi-hour-feasibility/bench/io.ts';
import { mulberry32, seedOf } from '../../src/qqq-multi-hour-feasibility/stats.ts';

const g = guardRunner('qqq-multi-hour-feasibility fsw-bench');

if (g.purpose !== 'parity-test' && g.purpose !== 'benchmark') throw new Error('fsw-bench runs under purpose parity-test or benchmark');

const mode = process.argv[2];
const BIN = path.join(repoRoot, 'research', 'qqq-multi-hour-feasibility', 'build', 'fsw');
const WORK = path.join(cacheDir, 'bench');
const OUT = path.join(resultsDir, 'gpu');

fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
if (!fs.existsSync(BIN)) throw new Error(`build the FSW binary first: tools/qqq-multi-hour-feasibility/build-fsw.sh (${rel(BIN)})`);

const binSha = sha256Of(BIN);

export const configsOf = (n: number, label: string): FswConfig[] => {
  const rnd = mulberry32(seedOf(label));
  const out: FswConfig[] = [];

  for (let i = 0; i < n; i++)
    out.push({
      family: rnd() < 0.5 ? 0 : 1,
      d: 0.0025 + rnd() * 0.0275,
      r: 0.001 + rnd() * 0.009,
      wIdx: Math.floor(rnd() * 3),
      T: rnd() < 0.25 ? 0 : 0.002 + rnd() * 0.028,
      S: 0.002 + rnd() * 0.028,
      H: 15 + Math.floor(rnd() * 466),
      carry: rnd() < 0.5 ? 0 : 1,
      c: rnd() * 0.002,
      rate: 0.11
    });
  return out;
};

// nvidia-smi sampling during a GPU run (memory used MiB, utilization %). spawnSync blocks the event loop, so the sampler's
// output is read only after it has exited (the first throughput record, written before this fix, has 0 samples).
const sampler = () => {
  const p = spawn('nvidia-smi', ['--query-gpu=memory.used,utilization.gpu', '--format=csv,noheader,nounits', '-lms', '100'], { stdio: ['ignore', 'pipe', 'ignore'] });
  let buf = '';
  const closed = new Promise<void>((resolve) => p.on('close', () => resolve()));

  p.stdout.on('data', (d: Buffer) => (buf += d.toString()));
  return async () => {
    p.kill('SIGTERM');
    await closed;

    const rows = buf
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((l) => l.split(',').map((x) => Number(x.trim())));
    const mem = rows.map((r) => r[0]!);
    const util = rows.map((r) => r[1]!);

    return { samples: rows.length, memUsedMiBMax: Math.max(...mem, 0), memUsedMiBMin: Math.min(...mem), utilMax: Math.max(...util, 0), utilMean: util.length ? util.reduce((a, b) => a + b, 0) / util.length : 0 };
  };
};

const gpuRun = async (dsFile: string, configs: FswConfig[], tag: string, o: { detail?: number; repeat?: number; block?: number; maxTrades?: number; timeoutMs?: number } = {}) => {
  const cfgFile = path.join(WORK, `${tag}.qmhc`);
  const outFile = path.join(WORK, `${tag}.qmhr`);

  writeAtomic(cfgFile, encodeConfigs(configs));
  if (fs.existsSync(outFile)) fs.rmSync(outFile);

  const stop = sampler();
  const t0 = process.hrtime.bigint();
  const r = spawnSync(BIN, [dsFile, cfgFile, outFile, '--detail', String(o.detail ?? 0), '--repeat', String(o.repeat ?? 1), '--block', String(o.block ?? 128), '--max-trades', String(o.maxTrades ?? 4096)], { encoding: 'utf8', timeout: o.timeoutMs ?? 600_000, killSignal: 'SIGKILL' });
  const spawnMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const smi = await stop();

  if (r.status !== 0) throw new Error(`GPU run ${tag} failed: status ${r.status} signal ${r.signal} ${r.stderr}`);

  const t1 = process.hrtime.bigint();
  const res = decodeResults(fs.readFileSync(outFile));
  const decodeMs = Number(process.hrtime.bigint() - t1) / 1e6;

  return { res, timing: JSON.parse(r.stdout.trim()) as Record<string, number | string>, spawnMs, decodeMs, smi };
};

const d24Dataset = async () => {
  const p = buildPanel(await openDoorSessions('D24', `fsw-bench ${mode}`));
  const ds = datasetOf(p, FIRST_SESSION);
  const file = path.join(WORK, 'D24.qmhd');
  const buf = encodeDataset(ds);

  writeAtomic(file, buf);
  return { ds, file, sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length, minutes: ds.start[ds.nSess]! - ds.start[FIRST_SESSION]! };
};

const compare = (cpu: FswRecord[], gpu: FswRecord[]) => {
  let equal = 0;
  const mismatches: { index: number; field: string }[] = [];

  cpu.forEach((c, i) => {
    const f = recordDiff(c, gpu[i]!);

    if (f === null) equal++;
    else if (mismatches.length < 20) mismatches.push({ index: i, field: f });
  });
  return { compared: cpu.length, equal, mismatches };
};
const compareLedgers = (cpu: FswTrade[][], gpu: FswTrade[][]) => {
  let trades = 0;
  let equal = 0;
  const mismatches: { config: number; trade: number; field: string }[] = [];

  cpu.forEach((L, i) =>
    L.forEach((t, k) => {
      trades++;

      const u = gpu[i]?.[k];
      const f = u ? tradeDiff(t, u) : 'missing';

      if (f === null) equal++;
      else if (mismatches.length < 20) mismatches.push({ config: i, trade: k, field: f });
    })
  );
  const lengthsEqual = cpu.every((L, i) => L.length === gpu[i]?.length);

  return { trades, equal, lengthsEqual, mismatches };
};

const write = (name: string, obj: unknown) => {
  const f = path.join(OUT, name);

  fs.writeFileSync(f, `${JSON.stringify(obj, null, 1)}\n`);
  console.log(`wrote ${rel(f)}`);
};
const env = () => ({ host: os.hostname(), cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, node: process.version, purpose: g.purpose, binary: { file: rel(BIN), sha256: binSha }, freeze: g.freeze!.frozenAt });

if (mode === 'fixtures') {
  const rows = [];

  for (const f of fixtures()) {
    const tag = `fixture-${f.name.slice(0, 2)}`;
    const file = path.join(WORK, `${tag}.qmhd`);

    writeAtomic(file, encodeDataset(f.ds));

    const ledger: FswTrade[] = [];
    const cpu = simulate(f.ds, f.config, ledger);
    const gpu = await gpuRun(file, [f.config], tag, { detail: 1 });
    const rc = compare([cpu], gpu.res.records);
    const lc = compareLedgers([ledger], gpu.res.ledgers);

    rows.push({ fixture: f.name, trades: cpu.trades, reasons: ledger.map((t) => t.reason), recordEqual: rc.equal === 1, recordMismatch: rc.mismatches[0] ?? null, ledgerEqual: lc.equal === lc.trades && lc.lengthsEqual, ledger: lc });
  }
  const pass = rows.every((r) => r.recordEqual && r.ledgerEqual);

  write('fsw-parity-fixtures.json', { kind: 'FSW parity on adversarial fixtures (zero tolerance)', at: new Date().toISOString(), pass, env: env(), fixtures: rows });
  process.exitCode = pass ? 0 : 1;
} else if (mode === 'parity') {
  const D = await d24Dataset();
  const configs = configsOf(4096, 'qqq-multi-hour-feasibility|fsw|parity|v1');
  const shared = sharedDataset(D.ds);
  const tc = Date.now();
  const cpu = await runOnWorkers(shared, configs, 15, { chunk: 8 });
  const cpuMs = Date.now() - tc;
  const cpuLedgers = configs.slice(0, 64).map((c) => {
    const L: FswTrade[] = [];

    simulate(D.ds, c, L);
    return L;
  });
  const gpu = await gpuRun(D.file, configs, 'parity-4096', { detail: 64, maxTrades: 16_384 }); // run 1 used 8,192: one config overflowed (preserved record)
  const rc = compare(cpu, gpu.res.records);
  const lc = compareLedgers(cpuLedgers, gpu.res.ledgers);
  const trades = cpu.map((r) => r.trades).sort((a, b) => a - b);
  const pass = rc.equal === rc.compared && lc.equal === lc.trades && lc.lengthsEqual && gpu.res.overflow.slice(0, 64).every((x) => x === 0);

  write('fsw-parity-real.json', {
    kind: 'FSW CPU/GPU parity on the D24 development door (zero tolerance; no P&L published)',
    at: new Date().toISOString(),
    pass,
    env: env(),
    dataset: { file: rel(D.file), sha256: D.sha256, bytes: D.bytes, analysedMinutes: D.minutes, door: 'D24' },
    configs: { count: configs.length, seedLabel: 'qqq-multi-hour-feasibility|fsw|parity|v1', families: { dip: configs.filter((c) => c.family === 0).length, breakout: configs.filter((c) => c.family === 1).length } },
    records: rc,
    ledgers: { configs: 64, ...lc },
    recordsDigestCpu: recordsDigest(cpu),
    recordsDigestGpu: recordsDigest(gpu.res.records),
    tradesPerConfig: { min: trades[0], median: trades[trades.length >> 1], max: trades.at(-1), total: trades.reduce((a, b) => a + b, 0) },
    cpuWallMs: cpuMs,
    gpuTiming: gpu.timing,
    gpuSpawnMs: gpu.spawnMs
  });
  process.exitCode = pass ? 0 : 1;
} else if (mode === 'throughput') {
  const D = await d24Dataset();
  const all = configsOf(65_536, 'qqq-multi-hour-feasibility|fsw|throughput|v1');
  const rows: Record<string, unknown>[] = [];
  // CPU single thread (warm-up 4, then 32 timed)
  {
    for (const c of all.slice(0, 4)) simulate(D.ds, c);

    const cu = process.cpuUsage();
    const t0 = process.hrtime.bigint();

    for (const c of all.slice(0, 32)) simulate(D.ds, c);

    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const u = process.cpuUsage(cu);

    rows.push({ path: 'cpu', workers: 1, mode: 'single thread (main)', configs: 32, wallMs: ms, evalsPerSec: (32 * 1000) / ms, minuteStepsPerSec: (32 * D.minutes * 1000) / ms, cpuUtil: (u.user + u.system) / 1000 / ms, rssMiB: process.memoryUsage().rss / 2 ** 20 });
  }
  // CPU worker pools
  const shared = sharedDataset(D.ds);
  let cpuRef: FswRecord[] | null = null;

  for (const w of [1, 4, 8, 12, 15]) {
    const n = w === 1 ? 120 : 960;
    const set = all.slice(0, n);
    const cu = process.cpuUsage();
    const t0 = process.hrtime.bigint();
    const recs = await runOnWorkers(shared, set, w, { chunk: 8 });
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;

    if (w === 15) cpuRef = recs;
    rows.push({ path: 'cpu', workers: w, mode: 'worker threads', configs: n, wallMs: ms, evalsPerSec: (n * 1000) / ms, minuteStepsPerSec: (n * D.minutes * 1000) / ms, mainCpuMs: (process.cpuUsage(cu).user + process.cpuUsage(cu).system) / 1000, rssMiB: process.memoryUsage().rss / 2 ** 20, slice: sliceMemory() });
    console.log(`cpu ${w} workers: ${((n * 1000) / ms).toFixed(1)} configs/s`);
  }
  // GPU: warm-up, batch sizes, repeats; determinism across batch sizes on the shared prefix
  await gpuRun(D.file, all.slice(0, 256), 'warmup');

  const prefixDigests: Record<string, string> = {};

  for (const n of [256, 1024, 4096, 16_384, 65_536]) {
    const r = await gpuRun(D.file, all.slice(0, n), `tp-${n}`, { repeat: 3 });

    prefixDigests[n] = recordsDigest(r.res.records.slice(0, 256));
    rows.push({ path: 'gpu', configs: n, block: 128, repeat: 3, ...r.timing, endToEndMs: r.spawnMs + r.decodeMs, spawnMs: r.spawnMs, decodeMs: r.decodeMs, evalsPerSecKernel: (n * 1000) / Number(r.timing.kernelMsBest), evalsPerSecEndToEnd: (n * 1000) / (r.spawnMs + r.decodeMs), minuteStepsPerSecKernel: (n * D.minutes * 1000) / Number(r.timing.kernelMsBest), nvidiaSmi: r.smi });
    console.log(`gpu ${n}: kernel ${Number(r.timing.kernelMsBest).toFixed(1)} ms, end-to-end ${(r.spawnMs + r.decodeMs).toFixed(0)} ms`);
    if (n === 1024 && cpuRef) {
      const c = compare(cpuRef.slice(0, 960), r.res.records.slice(0, 960));

      rows.push({ path: 'parity', note: 'GPU batch 1,024 vs CPU 15-worker records (first 960)', ...c });
    }
  }
  for (const b of [64, 256]) {
    const r = await gpuRun(D.file, all.slice(0, 16_384), `tp-16384-b${b}`, { repeat: 3, block: b });

    rows.push({ path: 'gpu', configs: 16_384, block: b, repeat: 3, ...r.timing, endToEndMs: r.spawnMs + r.decodeMs, evalsPerSecKernel: (16_384 * 1000) / Number(r.timing.kernelMsBest), nvidiaSmi: r.smi, prefixDigest: recordsDigest(r.res.records.slice(0, 256)) });
  }
  // sustained: one 65,536 batch with 5 kernel repeats
  const sus = await gpuRun(D.file, all, 'sustained', { repeat: 5 });

  rows.push({ path: 'gpu', mode: 'sustained (5 consecutive kernels)', configs: 65_536, ...sus.timing, endToEndMs: sus.spawnMs + sus.decodeMs, nvidiaSmi: sus.smi });

  const digests = new Set(Object.values(prefixDigests));

  write('fsw-throughput.json', { kind: 'FSW throughput (no P&L published)', at: new Date().toISOString(), env: env(), dataset: { sha256: D.sha256, bytes: D.bytes, analysedMinutes: D.minutes }, deterministicAcrossBatchSizes: digests.size === 1, prefixDigests, rows });
} else if (mode === 'recovery') {
  const D = await d24Dataset();
  const all = configsOf(65_536, 'qqq-multi-hour-feasibility|fsw|throughput|v1');
  // 1. a GPU process killed mid-run
  const cfg = path.join(WORK, 'kill.qmhc');
  const out = path.join(WORK, 'kill.qmhr');

  writeAtomic(cfg, encodeConfigs(all));
  if (fs.existsSync(out)) fs.rmSync(out);

  const t0 = Date.now();
  const gpuKill = await new Promise<Record<string, unknown>>((resolve) => {
    const p = spawn(BIN, [D.file, cfg, out, '--repeat', '20'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const k = setTimeout(() => p.kill('SIGKILL'), 2000);

    p.on('exit', (code, signal) => {
      clearTimeout(k);
      resolve({ code, signal, msUntilExit: Date.now() - t0, outputExists: fs.existsSync(out), tmpLeft: fs.existsSync(`${out}.tmp`) });
    });
  });
  // the device is usable again afterwards
  const after = await gpuRun(D.file, all.slice(0, 256), 'after-kill');
  // 2. a CPU worker that crashes mid-run
  const t1 = Date.now();
  let cpuCrash: Record<string, unknown>;

  try {
    await runOnWorkers(sharedDataset(D.ds), all.slice(0, 240), 8, { chunk: 4, crashWorker: 3, crashAfter: 5, timeoutMs: 600_000 });
    cpuCrash = { rejected: false };
  } catch (e) {
    cpuCrash = { rejected: true, message: (e as Error).message, msUntilRejected: Date.now() - t1 };
  }

  const pass = gpuKill.signal === 'SIGKILL' && gpuKill.outputExists === false && after.res.records.length === 256 && cpuCrash.rejected === true;

  write('fsw-recovery.json', { kind: 'FSW failure handling', at: new Date().toISOString(), pass, env: env(), gpuKilled: gpuKill, gpuAfterKill: { ok: true, kernelMsBest: after.timing.kernelMsBest }, cpuWorkerCrash: cpuCrash });
  process.exitCode = pass ? 0 : 1;
} else if (mode === 'gpu-util') {
  // supplementary: GPU memory and utilization samples during single batches (the sampler fix); timings repeat the
  // throughput run's batches
  const D = await d24Dataset();
  const all = configsOf(65_536, 'qqq-multi-hour-feasibility|fsw|throughput|v1');
  const rows: Record<string, unknown>[] = [];
  const idle = await (async () => {
    const st = sampler();

    await new Promise((r) => setTimeout(r, 1500));
    return st();
  })();

  for (const n of [4096, 16_384, 65_536]) {
    const r = await gpuRun(D.file, all.slice(0, n), `util-${n}`, { repeat: 1 });

    rows.push({ configs: n, ...r.timing, spawnMs: r.spawnMs, decodeMs: r.decodeMs, endToEndMs: r.spawnMs + r.decodeMs, evalsPerSecEndToEnd: (n * 1000) / (r.spawnMs + r.decodeMs), nvidiaSmi: r.smi, prefixDigest: recordsDigest(r.res.records.slice(0, 256)) });
  }
  write('fsw-gpu-utilization.json', { kind: 'FSW GPU utilization and memory samples (supplement; no P&L)', at: new Date().toISOString(), env: env(), idleBefore: idle, rows });
} else throw new Error('mode: fixtures | parity | throughput | recovery | gpu-util');
