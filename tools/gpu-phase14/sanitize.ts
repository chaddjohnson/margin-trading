// gpu-phase11: tools/gpu-phase9/sanitize.ts plus `--emergency <mode>`: two of every three subjects carry seeded per-D1-book
// emergency policies (the CPU check is src/d1-emergency/evaluate.ts runWithEmergency). Phase 9's header follows.
// gpu-phase9 (copy of tools/gpu-phase5/sanitize.ts with this study's namespace; itself a copy of tools/gpu-phase3/sanitize.ts, this study's namespace) gate H4 (Phase 2 T0, unchanged checks; the batch is encoded and decoded by the parallel host path): the evaluator's real kernels under compute-sanitizer (memcheck with leak checking, racecheck,
// initcheck, synccheck). A batch covering every Growth structural value, both D1 books with RC 2 controls and the pool
// in detail and risk modes (with blackouts and period boundaries) runs on a short window; the GPU results must still
// equal the CPU's and every tool must report zero errors. Logs: results/sanitizer/<tool>.txt; record: results/sanitizer/sanitizer.json.
//   node --experimental-transform-types tools/gpu-phase14/sanitize.ts [--door W-QUIET] [--per 1] [--random N] [--out-dir sanitizer] [--host-workers 4]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { runWithEmergency } from '../../src/d1-emergency/evaluate.ts';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import type { EvalOptions } from '../../src/vg-d1-growth-joint/evaluate.ts';
import { deepDiff } from '../../src/gpu-phase1/compare.ts';
import { type DoorKey, cacheDir, openDoor, resultsDir, writeJson } from '../../src/gpu-phase14/context.ts';
import { type EmergencyMode, emergencyOf, growthStrata, randomSubjects, referenceSubjects } from '../../src/gpu-phase14/subjects.ts';
import { createHash } from 'node:crypto';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { computeSanitizer, serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
// GPU Phase 12: a D1-only pool batch (five books, seeded mixed policies) in the same sanitized server process
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import type { PoolTask } from '../../src/gpu-backend/client.ts';
import { poolFixtureDoor } from '../../src/gpu-phase14/fixtures.ts';
import { randomCappedPoolSubjects, randomCooledPoolSubjects } from '../../src/gpu-phase14/poolSubjects.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import { canonicalCandidate } from '../../src/d1-pools/config.ts';
import { evaluatePoolDetail, runPoolCandidate } from '../../src/d1-pools/evaluate.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const doorName = opt('door', 'W-QUIET') as DoorKey;
const door = await openDoor(doorName, 'T0 sanitizer');
const ds = exportDataset(door, cacheDir);
const subjects = [
  ...referenceSubjects(),
  ...growthStrata(Number(opt('per', '1')), 'SAN'),
  ...randomSubjects(Number(opt('random', '0')), 'SAN-R')
];
const options: EvalOptions = {
  ...vOptions,
  blackouts: [{ first: door.dates[40]!, last: door.dates[60]! }],
  boundaries: [door.dates[100]!, door.dates[150]!]
};
const emMode = opt('emergency', 'off') as EmergencyMode;
const tasks = subjects.map((s, i) => {
  const em = i % 3 === 0 ? null : emergencyOf(emMode, s.key, 'SAN-EM');

  return {
    k: s.key,
    quad: s.quad,
    controls: s.controls,
    options: i % 2 ? options : vOptions,
    detail: true,
    risk: true,
    ...(em ? { emergency: em } : {})
  };
});
const poolN = Number(opt('pool', '0'));
const pdoor = poolFixtureDoor(3, { n: 5, sessions: Number(opt('pool-sessions', '240')) });
const pds = exportPoolDataset(pdoor, cacheDir);
const pt = topologyOf(pdoor.symbols, [...pdoor.symbols].reverse());
// GPU Phase 13: per-book unconditional maximum holds; GPU Phase 14: post-cap reentry cooldowns — subjects i % 4 = 0 and 3
// capped on every book with cooldowns (mode mixed), 1 neither, 2 capped only (mode mixed)
const cooled = randomCooledPoolSubjects(pt, poolN, 'SAN-POOL', 'mixed', 'all', 'mixed');
const capped = randomCappedPoolSubjects(pt, poolN, 'SAN-POOL', 'mixed', 'mixed');
const uncapped = randomCappedPoolSubjects(pt, poolN, 'SAN-POOL', 'mixed', 'off');
const only = (m: Record<string, unknown> | undefined, drop: string) => {
  const books = Object.fromEntries(Object.entries(m ?? {}).filter(([b]) => b !== drop));

  return Object.keys(books).length ? { version: 1 as const, books } : null;
};
const poolTasks: PoolTask[] = cooled.map((c0, i) => (i % 4 === 1 ? uncapped[i]! : i % 4 === 2 ? capped[i]! : c0)).map((x, i) => {
  // every fourth subject with its last book disabled (its policy, cap and cooldown dropped with it), half with blackouts and periods
  const disabled = i % 4 === 3 ? pt.books.at(-1)!.id : null;
  const dropEm = disabled && x.cand.emergency?.books[disabled];
  const dropCap = disabled && x.cand.cap?.books[disabled];
  const cand = dropEm || dropCap
    ? canonicalCandidate({
        ...x.cand,
        emergency: dropEm ? only(x.cand.emergency!.books, disabled) : x.cand.emergency,
        cap: dropCap ? only(x.cand.cap!.books, disabled) : (x.cand.cap ?? null),
        cooldown: x.cand.cooldown ? only(x.cand.cooldown.books, disabled) : null
      })
    : x.cand;

  return {
    k: x.key,
    pool: cand,
    options: {
      ...(disabled ? { enabled: { [disabled]: false } } : {}),
      ...(i % 2 ? { blackouts: [{ first: pdoor.dates[40]!, last: pdoor.dates[60]! }], boundaries: [pdoor.dates[100]!, pdoor.dates[150]!] } : {})
    },
    detail: true,
    risk: true
  };
});
const outDir = path.join(resultsDir, opt('out-dir', 'sanitizer'));

fs.mkdirSync(outDir, { recursive: true });
const tools = opt('tools', 'memcheck,racecheck,initcheck,synccheck').split(',');
const version = execFileSync(computeSanitizer, ['--version']).toString().trim();
const rows: unknown[] = [];

for (const tool of tools) {
  const log = path.join(outDir, `${tool}.txt`);
  const extra = tool === 'memcheck' ? ['--leak-check', 'full'] : [];
  const server = GpuServer.start({
    binary: serverBinary,
    libDir: toolkitLib,
    wrapper: [
      computeSanitizer,
      '--tool',
      tool,
      ...extra,
      '--error-exitcode',
      '17',
      '--log-file',
      log,
      '--print-limit',
      '50'
    ],
    watchdogS: 7200
  });
  const t0 = Date.now();
  const smoke = await server.smoke();
  await server.load(ds.file);
  const pipe = await HostPipeline.start({ door, workers: Number(opt('host-workers', '4')) });
  const prepared = await pipe.prepare(door, tasks, { returnTrades: true, returnSeries: true });
  const r = await pipe.complete(prepared, await server.submit(prepared), undefined, 'full');

  await pipe.close();
  let identical = 0;

  r.results.forEach((g, i) => {
    const s = subjects[i]!;
    const x = runWithEmergency(door, s.quad, s.controls, tasks[i]!.emergency ?? null, tasks[i]!.options, true, false, { cache: false });
    const d =
      g.status === 0
        ? deepDiff(
            x.books.map((b) => b.trades),
            g.books.map((b) => b.trades),
            '$',
            [],
            1
          ).length +
          deepDiff(
            { ...x.result, refusals: 0 },
            { ...g.pool!, refusals: 0, lots: g.pool!.lots.map((l, j) => ({ ...l, trade: x.result.lots[j]?.trade })) },
            '$',
            [],
            1
          ).length
        : 1;

    if (d === 0) identical++;
  });

  // the D1-only pool batch (a v3 dataset loaded into the same process: the reload path, then the pool kernels)
  let poolIdentical = 0;

  if (poolTasks.length) {
    await server.load(pds.file);

    const ppipe = await HostPipeline.start({ door: pdoor, workers: Number(opt('host-workers', '4')) });
    const pp = await ppipe.prepare(pdoor, poolTasks, { returnTrades: true, returnSeries: true });
    const pr = await ppipe.complete(pp, await server.submit(pp), undefined, 'full');

    await ppipe.close();
    pr.results.forEach((g, i) => {
      const t = poolTasks[i]!;
      const x = runPoolCandidate(pdoor, t.pool, t.options, true, false, { cache: false });

      if (
        g.status === 0 &&
        canonHash(x.books.map((b) => bookView(b as never))) === canonHash(g.books.map((b) => bookView(b as never))) &&
        canonHash(poolView(x.result as never)) === canonHash(poolView(g.pool as never)) &&
        canonHash(evaluatePoolDetail(pdoor, t.pool, t.options, { cache: false })) === canonHash(g.record)
      )
        poolIdentical++;
    });
  }
  await server.close();
  await new Promise((res) => setTimeout(res, 2000));
  const text = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
  // memcheck / initcheck / synccheck: "ERROR SUMMARY: n errors"; racecheck: "RACECHECK SUMMARY: h hazards displayed (n errors, w warnings)"
  const summary =
    /ERROR SUMMARY: (\d+) error/.exec(text) ?? /RACECHECK SUMMARY: \d+ hazards? displayed \((\d+) errors?/.exec(text);
  const warnings = /RACECHECK SUMMARY: \d+ hazards? displayed \(\d+ errors?, (\d+) warnings?\)/.exec(text);
  const row = {
    tool,
    extra,
    subjects: tasks.length,
    smoke: smoke.ok,
    identical,
    poolSubjects: poolTasks.length,
    poolCapSubjects: poolTasks.filter((t) => t.pool.cap).length,
    poolCooldownSubjects: poolTasks.filter((t) => t.pool.cooldown).length,
    poolIdentical,
    errors: summary ? Number(summary[1]) : null,
    warnings: warnings ? Number(warnings[1]) : null,
    seconds: Math.round((Date.now() - t0) / 1000),
    log: path.relative(process.cwd(), log),
    summaryLines: text.trim().split('\n').slice(-3)
  };

  rows.push(row);
  console.log(JSON.stringify(row));
}
writeJson(path.join(outDir, 'sanitizer.json'), {
  kind: 'gpu-phase14 compute-sanitizer (requests from the host pipeline)',
  emergency: emMode,
  emergencySubjects: tasks.filter((t) => t.emergency).length,
  t: new Date().toISOString(),
  door: doorName,
  version,
  binary: serverBinary,
  binarySha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'),
  rows
});
