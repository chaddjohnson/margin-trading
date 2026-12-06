// gpu-phase13 (PROTOCOL.md gate CB; NON-OFFICIAL, purpose parity-test): the unconditional maximum hold's census.
//   A. PLANTED scenarios (src/gpu-phase13/capScenarios.ts; hand-built doors, no market data): every precedence class at the
//      due open (gapped trailing / protective / emergency stop, E4's incumbent tie, a due conditional hold, a carried
//      buffered sale), the pre-empted later decisions (trailing, protective, emergency, buffered), the calendar edges (day N
//      versus N − 1 across a weekend, a holiday, an early close, a missing opening minute), the hold policies (adaptive; the
//      emergency window at H(s)), the post-exit paths (continuation, the decline gate, zero net) and the two-symbol
//      same-instant rule (a decision at another book's cap-exit instant is refused; a refused book's virtual cap exit):
//      the CPU reference and the GPU must agree bit for bit (record, books, pooled replay, envelope) AND show the expected
//      exit.
//   B. CENSUS on the CPU reference (the cap book's own logs): seeded capped candidates on synthetic pool doors (sizes 3 and 5)
//      and a real pinned D24 five-book door — every capped lot exits no later than its first due session (age ≥ N), the
//      due sessions = cap exits + exits kept by an at-open class, every cap exit's age ≥ N, the age offsets and the
//      pre-empted and replaced classes counted. (The GPU equality on such subjects is gate CA.)
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase13/cap-census.ts --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase13/context.ts';
import { capScenarios } from '../../src/gpu-phase13/capScenarios.ts';
import { poolFixtureDoor } from '../../src/gpu-phase13/fixtures.ts';
import { randomCappedPoolSubjects } from '../../src/gpu-phase13/poolSubjects.ts';
import { resolvePoolDoor } from '../../src/gpu-phase13/poolDoorSpec.ts';
import { booksOfPool, envelopeOfPool, evaluatePoolDetail, runPoolCandidate } from '../../src/d1-pools/evaluate.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import type { PoolDoor } from '../../src/d1-pools/door.ts';
import type { CapLog } from '../../src/d1-hold-cap/book.ts';
import { CAP_REASON } from '../../src/d1-hold-cap/config.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('cap-census: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const out = opt('out', '');

if (!out) throw new Error('--out <json> is required');

const t0 = Date.now();
const ro = { cache: false };

// ----- A. planted scenarios: CPU = GPU and the expected exit -----
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
const planted: Record<string, unknown>[] = [];
let plantedBad = 0;

for (const sc of capScenarios()) {
  const ds = exportPoolDataset(sc.door, path.join(cacheDir, 'cap-census-datasets'));

  await server.load(ds.file);

  const x = runPoolCandidate(sc.door, sc.cand, sc.options, true, false, ro);
  const rec = evaluatePoolDetail(sc.door, sc.cand, sc.options, ro);
  const env = envelopeOfPool(sc.door, x, sc.options);
  const [g] = (await server.evaluate(sc.door, [{ k: sc.name, pool: sc.cand, options: sc.options, detail: true, risk: true }], { returnTrades: true, returnSeries: true }, info.uuid)).results;
  const same =
    g!.status === 0 &&
    canonHash(g!.record) === canonHash(rec) &&
    canonHash(g!.books.map((b) => bookView(b as never))) === canonHash(x.books.map((b) => bookView(b as never))) &&
    canonHash(poolView(g!.pool as never)) === canonHash(poolView(x.result as never)) &&
    !!g!.envelope &&
    [g!.envelope.bankedDdMarked, g!.envelope.bankedDdLiquidation, g!.envelope.principalLossMarked, g!.envelope.principalLossLiquidation].every((v, i) =>
      Object.is(v, [env.bankedDdMarked, env.bankedDdLiquidation, env.principalLossMarked, env.principalLossLiquidation][i])
    );
  const expectations = sc.expect.map((e) => {
    const b = x.books.find((y) => y.book === e.book);
    const t = b?.trades[e.trade];
    const f = t?.fills.at(-1);
    const funded = x.result.lots.some((l) => l.book === e.book && (l as unknown as { trade: { id: number } }).trade.id === t?.id);
    const got = { reason: f?.reason ?? null, date: f ? sc.door.dates[f.s] : null, k: f?.k ?? null, funded };
    const ok =
      !!t &&
      (e.reason === undefined || got.reason === e.reason) &&
      (e.date === undefined || got.date === e.date) &&
      (e.k === undefined || got.k === e.k) &&
      (e.funded === undefined || got.funded === e.funded);

    return { ...e, got, ok };
  });
  const pass = same && expectations.every((e) => e.ok);

  if (!pass) plantedBad++;
  planted.push({ name: sc.name, cpuEqualsGpu: same, expectations, recCap: rec.cap ?? null, pass });
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${sc.name}: CPU = GPU ${same}; ${expectations.map((e) => `${e.book}#${e.trade} ${e.got.reason}@${e.got.date}/${e.got.k}${e.got.funded ? ' funded' : ''}`).join('; ')}`);
}
await server.close();

// ----- B. the CPU census on seeded capped candidates -----
const census = {
  subjects: 0,
  books: 0,
  dueSessions: 0,
  exits: 0,
  preempted: {} as Record<string, number>,
  replaced: {} as Record<string, number>,
  ageOffset: {} as Record<string, number>,
  violations: 0,
  examples: [] as string[]
};
const add = (m: Record<string, number>, k: string, v = 1) => (m[k] = (m[k] ?? 0) + v);
const run = (door: PoolDoor, label: string, n: number) => {
  for (const mode of ['mixed', 'all', 'common'] as const)
    for (const s of randomCappedPoolSubjects(topologyOf([...door.symbols]), n, `CB-${label}`, 'mixed', mode)) {
      const books = booksOfPool(door, s.cand, {}, ro);

      census.subjects++;
      for (const b of books) {
        const log = (b as unknown as { cap?: CapLog }).cap;

        if (!log) continue;
        census.books++;
        census.dueSessions += log.dueSessions;
        census.exits += log.exits;
        for (const [k, v] of Object.entries(log.preempted)) add(census.preempted, k, v);
        for (const [k, v] of Object.entries(log.replaced)) add(census.replaced, k, v);
        for (const t of log.trades) add(census.ageOffset, String(Math.min(4, t.age - log.days)));

        const bad = (why: string) => {
          census.violations++;
          if (census.examples.length < 5) census.examples.push(`${label} ${s.key} ${b.book}: ${why}`);
        };

        if (log.dueSessions !== log.exits + Object.values(log.preempted).reduce((a, v) => a + v, 0)) bad('due sessions ≠ exits + pre-empted');
        if (log.exits !== b.trades.filter((t) => t.fills.at(-1)?.reason === CAP_REASON).length) bad('cap exits ≠ trades closed by the cap');
        for (const t of log.trades) if (!(t.age >= log.days)) bad(`cap exit at age ${t.age} < ${log.days}`);
        const cal = door.sym[door.symbols[0]!]!.ds;

        for (const t of b.trades) {
          if (t.eS < 0) continue;

          let due = -1;

          for (let x = t.eS + 1; x < door.sessions; x++)
            if ((cal.sTime[x]! - cal.sTime[t.eS]!) / 86400 >= log.days) {
              due = x;
              break;
            }
          const f = t.fills.at(-1);

          if (due >= 0 && (!f || f.s > due)) bad(`trade ${t.id} survives its due session ${door.dates[due]}`);
        }
      }
    }
};

for (const seed of [0, 1, 2, 3])
  for (const n of [3, 5]) run(poolFixtureDoor(seed, { n, sessions: 420 }), `S${seed}-${n}`, 40);
run(await resolvePoolDoor({ kind: 'pool-market', name: 'D24', symbols: ['COPX', 'DE', 'DIS', 'GDX', 'ITB'] } as never, 'gpu-phase13 cap census'), 'D24-5', 25);

const AT_OPEN = ['trailing stop gap', 'protective stop gap', 'emergency stop gap', 'maximum hold', 'buffered intraday loss'];
const plantedNames = planted.map((p) => p.name as string);
const checks = {
  'every planted scenario: CPU = GPU and the expected exit': plantedBad === 0 && planted.length >= 25,
  'planted: every at-open class, every pre-empted class, the calendar edges, the post-exit paths and the same-instant rule': [
    'trailing-gap', 'protective-gap', 'emergency-gap', 'emergency-tie-incumbent', 'conditional-hold', 'carried-buffer',
    'preempt-trailing', 'preempt-protective', 'preempt-emergency', 'preempt-buffer', 'holiday', 'early-close',
    'missing-open-minute', 'adaptive', 'emergency-window-h3', 'continuation', 'decline-gate', 'zero-net',
    'same-instant-refused', 'one-minute-later-granted', 'refused-virtual-cap'
  ].every((n) => plantedNames.includes(n)),
  'census: zero violations (no lot survives its due session; due = exits + pre-empted; ages ≥ N)': census.violations === 0,
  'census: cap exits at day N itself and after a weekend/holiday shift': (census.ageOffset['0'] ?? 0) > 0 && Object.entries(census.ageOffset).some(([k, v]) => Number(k) >= 1 && v > 0),
  'census: the cap pre-empted later decisions (trailing / protective / buffered) and at-open classes kept their label': ['trailing stop', 'buffered intraday loss'].every((k) => (census.replaced[k] ?? 0) > 0) && AT_OPEN.filter((k) => (census.preempted[k] ?? 0) > 0).length >= 3,
  'census: at least 2,000 cap exits': census.exits >= 2000
};
const pass = Object.values(checks).every(Boolean);

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase13 cap census (CB)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  head: execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'), compat: info.compatDigest },
  device: info.uuid,
  planted,
  census,
  checks,
  wallSeconds: Math.round((Date.now() - t0) / 1000),
  pass
});
console.log(`${pass ? 'PASS' : 'FAIL'} cap census: planted ${planted.length - plantedBad}/${planted.length}, census ${census.exits} cap exits, ${census.violations} violations; failing ${Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(' | ') || 'none'}`);
process.exit(pass ? 0 : 1);
