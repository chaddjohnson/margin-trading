// gpu-phase11 engineering smoke (NON-OFFICIAL, purpose parity-test; never acceptance evidence): the emergency CPU
// reference (src/d1-emergency/evaluate.ts) in this process vs the GPU evaluator (serial host path) on a few subjects with
// emergency policies; prints the first differing fields. Used while porting; the acceptance gates use parity.ts.
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase12/em-smoke.ts \
//     [--door D24 | --fixture 3] [--n 20] [--mode mixed] [--options base] [--detail] [--risk] [--binary <gb>]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import type { EvalOptions } from '../../src/vg-d1-growth-joint/evaluate.ts';
import { evaluateDetailEm, evaluateEm, runWithEmergency } from '../../src/d1-emergency/evaluate.ts';
import { emergencyLabel } from '../../src/d1-emergency/config.ts';
import { deepDiff } from '../../src/gpu-phase1/compare.ts';
import { cacheDir } from '../../src/gpu-phase12/context.ts';
import { type DoorSpec, resolveDoor } from '../../src/gpu-phase12/doorSpec.ts';
import { type EmergencyMode, emergencyOf, randomSubjects, referenceSubjects } from '../../src/gpu-phase12/subjects.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { envelopeOf } from '../../src/gpu-phase12/envelope.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type Task } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';

assertNonOfficialCpuRun('gpu-phase12 emergency smoke');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const flag = (k: string) => args.includes(`--${k}`);
const spec: DoorSpec = args.includes('--fixture')
  ? { kind: 'fixture', seed: Number(opt('fixture', '0')), sessions: Number(opt('sessions', '420')) }
  : { kind: 'market', name: opt('door', 'D24') as never };
const door = await resolveDoor(spec, 'gpu-phase12 emergency smoke');
const options: EvalOptions = {
  base: vOptions,
  slip25: { ...vOptions, friction: { stopSlippageBps: 25 } },
  nextopen: { ...vOptions, friction: { stopFill: 'next-open' as const } },
  cost20: { ...vOptions, friction: { costBps: 20 } },
  all: { ...vOptions, friction: { costBps: 20, rate: 0.14, stopSlippageBps: 25, stopFill: 'next-open' as const }, d1Arm: 'native' as const }
}[opt('options', 'base')]!;
const n = Number(opt('n', '20'));
const mode = opt('mode', 'mixed') as EmergencyMode;
const detail = flag('detail');
const risk = flag('risk');
const subjects = [...(flag('refs') ? referenceSubjects() : []), ...randomSubjects(n, `SMOKE-${opt('label', 'X')}`)];
const tasks: Task[] = subjects.map((s) => ({
  k: s.key,
  quad: s.quad,
  controls: s.controls,
  options,
  detail,
  ...(risk ? { risk: true } : {}),
  emergency: emergencyOf(mode, s.key, `SMOKE-${opt('label', 'X')}`)
}));
const binary = opt('binary', serverBinary);
const server = GpuServer.start({ binary, libDir: toolkitLib });
const info = await server.info();

await server.load(exportDataset(door, `${cacheDir}/smoke`).file);

const g = await server.evaluate(door, tasks, { returnTrades: true, returnSeries: true }, info.uuid);
let identical = 0;
const bad: unknown[] = [];
const counts = { exits: 0, gap: 0, entry: 0, ties: 0, competing: 0, activations: 0, refused: 0, releases: 0, openAtEnd: 0, cpuThrows: 0 };

for (const [i, t] of tasks.entries()) {
  const r = g.results[i]!;
  let x;
  let rec;

  try {
    x = runWithEmergency(door, t.quad, t.controls, t.emergency, t.options, detail, false, { cache: false });
    rec = (detail ? evaluateDetailEm : evaluateEm)(door, t.quad, t.controls, t.emergency, t.options, { cache: false });
  } catch (e) {
    counts.cpuThrows++;
    if (r.status !== 0) identical++;
    else bad.push({ k: t.k, cpu: (e as Error).message, gpu: 'ok' });
    continue;
  }
  if (r.status !== 0) {
    bad.push({ k: t.k, cpu: 'ok', gpu: r.statusText, info: r.errInfo });
    continue;
  }
  for (const l of Object.values((rec as { em?: Record<string, Record<string, number | boolean>> }).em ?? {})) {
    counts.exits += l.exits as number;
    counts.gap += l.gapExits as number;
    counts.entry += l.entrySession as number;
    counts.ties += l.ties as number;
    counts.competing += l.competing as number;
    counts.activations += l.activations as number;
    counts.refused += l.refusedMinutes as number;
    counts.releases += l.releases as number;
    counts.openAtEnd += l.openAtEnd ? 1 : 0;
  }

  const env = risk ? envelopeOf(door, x, t.options) : null;
  const gEnv = r.envelope
    ? [r.envelope.bankedDdMarked, r.envelope.bankedDdLiquidation, r.envelope.principalLossMarked, r.envelope.principalLossLiquidation]
    : null;
  const same = {
    books: canonHash(x.books.map(bookView)) === canonHash(r.books.map(bookView)),
    pool: canonHash(poolView(x.result)) === canonHash(poolView(r.pool!)),
    record: canonHash(rec) === canonHash(r.record),
    envelope: JSON.stringify(env) === JSON.stringify(gEnv)
  };

  if (same.books && same.pool && same.record && same.envelope) identical++;
  else
    bad.push({
      k: t.k,
      em: emergencyLabel(t.emergency),
      same,
      books: same.books ? null : deepDiff(x.books.map(bookView), r.books.map(bookView), 'books', [], 6),
      record: same.record ? null : deepDiff(rec, r.record, 'record', [], 8),
      pool: same.pool ? null : deepDiff(poolView(x.result), poolView(r.pool!), 'pool', [], 4)
    });
}
await server.close();

const binarySha = createHash('sha256').update(fs.readFileSync(binary)).digest('hex').slice(0, 16);

console.log(JSON.stringify({ door: door.name, mode, n: tasks.length, identical, binary: binarySha, counts, bad: bad.slice(0, 4) }, null, 1));
process.exit(bad.length ? 1 : 0);
