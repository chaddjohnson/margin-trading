// gpu-phase14 (PROTOCOL.md gate CDB; NON-OFFICIAL, purpose parity-test): the post-cap reentry cooldown's census.
//   A. PLANTED scenarios (src/gpu-phase14/cooldownScenarios.ts: real D1 books on seeded synthetic pool doors, each the first
//      instance of a predeclared event class found by a deterministic CPU enumeration): the CPU reference and the GPU must
//      agree bit for bit (record, books, pooled replay with its funding log, envelope); the class predicate and the
//      independent window rule must hold on the GPU's own outputs; the books must equal the cap-only candidate's (the
//      cooldown never alters a virtual book); the EXPIRY TWIN (N + 1 on the book whose decision was granted at the expiry
//      open) must refuse that decision by the cooldown, on both engines.
//   B. CENSUS on the CPU reference: seeded cooled candidates on synthetic pool doors (sizes 3 and 5) and a real pinned D24
//      five-book door (the six eligible symbols; no COPX) — the independent window rule on every detail funding log, the
//      record counters = the funding log, the books = the cap-only candidate's, and the REMOVAL ORACLE (the cooldown-refused
//      trades removed from the books and the cap-only allocator replayed: the same lots, nets, drawdown and closes — refused,
//      never queued, no other effect). (The GPU equality on such subjects is gate CDA.)
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase14/cooldown-census.ts --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase14/context.ts';
import {
  CLASSES,
  type CdRun,
  type CdScenario,
  cooldownScenarios,
  expiryTwin,
  windowViolations,
  windowsOf
} from '../../src/gpu-phase14/cooldownScenarios.ts';
import { poolFixtureDoor } from '../../src/gpu-phase14/fixtures.ts';
import { randomCooledPoolSubjects } from '../../src/gpu-phase14/poolSubjects.ts';
import { resolvePoolDoor } from '../../src/gpu-phase14/poolDoorSpec.ts';
import {
  booksOfPool,
  datasetsOfPool,
  envelopeOfPool,
  evaluatePool,
  evaluatePoolDetail,
  runPoolCandidate
} from '../../src/d1-pools/evaluate.ts';
import { d1PoolSpec, runPoolN } from '../../src/d1-pools/pool.ts';
import { canonicalCandidate } from '../../src/d1-pools/config.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import type { PoolDoor } from '../../src/d1-pools/door.ts';
import { COOLDOWN_REASON } from '../../src/d1-cap-cooldown/config.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('cooldown-census: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const out = opt('out', '');

if (!out) throw new Error('--out <json> is required');

const t0 = Date.now();
const ro = { cache: false };
const cdOf = (c: CdScenario['cand']) =>
  Object.fromEntries(Object.entries(c.cooldown?.books ?? {}).map(([b, v]) => [b, (v as { sessions: number }).sessions]));
const capOnly = (c: CdScenario['cand']) => canonicalCandidate({ ...c, cooldown: null });

// ----- A. planted scenarios: CPU = GPU, the class predicate and the window rule on the GPU outputs -----
const search = cooldownScenarios();
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
const planted: Record<string, unknown>[] = [];
let plantedBad = 0;
const loaded = new Set<string>();

const both = async (sc: CdScenario) => {
  const ds = exportPoolDataset(sc.door, path.join(cacheDir, 'cooldown-census-datasets'));

  if (!loaded.has(ds.file)) {
    await server.load(ds.file);
    loaded.clear();
    loaded.add(ds.file);
  }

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
  const gpuRun = { books: g!.books as never, result: g!.pool as never } as CdRun;

  return { x, rec, g: g!, gpuRun, same };
};

for (const sc of search.scenarios) {
  const r = await both(sc);
  const cd = cdOf(sc.cand);
  const classOnGpu = r.g.status === 0 && CLASSES[sc.name]!.pred(r.gpuRun, sc.door, sc.cand);
  const violations = r.g.status === 0 ? windowViolations(r.gpuRun, cd) : ['GPU status'];
  const booksUnchanged =
    canonHash(booksOfPool(sc.door, capOnly(sc.cand), sc.options, ro).map((b) => bookView(b as never))) ===
    canonHash(r.x.books.map((b) => bookView(b as never)));
  // the expiry twin (N + 1): the decision granted at the old expiry open is refused by the cooldown on both engines
  let twin: Record<string, unknown> | null = null;

  if (sc.name === 'expiry-open-granted') {
    const tw = expiryTwin(sc, r.x);

    if (!tw) twin = { ok: false, why: 'no expiry decision of a first window' };
    else {
      const q = await both(tw.twin);
      const refusedCpu = q.x.result.funding.some((f) => f.book === tw.book && f.trade === tw.trade && f.reason === COOLDOWN_REASON);
      const refusedGpu = (q.g.pool?.funding ?? []).some((f) => f.book === tw.book && f.trade === tw.trade && f.reason === COOLDOWN_REASON);

      twin = { book: tw.book, trade: tw.trade, cpuEqualsGpu: q.same, refusedCpu, refusedGpu, ok: q.same && refusedCpu && refusedGpu };
    }
  }

  const pass = r.same && classOnGpu && violations.length === 0 && booksUnchanged && (twin === null || twin.ok === true);
  const ws = windowsOf(r.x, cd);

  if (!pass && !sc.optional) plantedBad++;
  planted.push({
    name: sc.name,
    optional: !!sc.optional,
    source: sc.source,
    cpuEqualsGpu: r.same,
    classOnGpu,
    windowViolations: violations.slice(0, 3),
    booksUnchanged,
    twin,
    windows: ws.length,
    refused: r.x.result.funding.filter((f) => f.reason === COOLDOWN_REASON).length,
    recCooldown: r.rec.cooldown ?? null,
    pass
  });
  console.log(`${pass ? 'ok  ' : sc.optional ? 'opt ' : 'FAIL'} ${sc.name}: CPU = GPU ${r.same}, class on GPU ${classOnGpu}, violations ${violations.length}, books unchanged ${booksUnchanged}${twin ? `, twin ${JSON.stringify(twin)}` : ''} — ${sc.source}`);
}
await server.close();

// ----- B. the CPU census on seeded cooled candidates -----
const census = {
  subjects: 0,
  cooledBooks: 0,
  windows: 0,
  refusals: 0,
  bindingRefusals: 0,
  multiRefusalWindows: 0,
  sameSessionRefusals: 0,
  expiryOpenGranted: 0,
  violations: 0,
  counterMismatches: 0,
  booksChanged: 0,
  oracleMismatches: 0,
  examples: [] as string[]
};
const run = (door: PoolDoor, label: string, n: number) => {
  const t = topologyOf([...door.symbols]);

  for (const [capMode, cdMode] of [
    ['all', 'mixed'],
    ['all', 'all'],
    ['common', 'common'],
    ['mixed', 'single']
  ] as const)
    for (const s of randomCooledPoolSubjects(t, n, `CDB-${label}`, 'mixed', capMode, cdMode)) {
      if (!s.cand.cooldown) continue;

      const cd = cdOf(s.cand);
      const bad = (why: string) => {
        census.violations++;
        if (census.examples.length < 8) census.examples.push(`${label} ${s.key}: ${why}`);
      };
      const x = runPoolCandidate(door, s.cand, {}, true, false, ro);
      const ws = windowsOf(x, cd);

      census.subjects++;
      census.cooledBooks += Object.keys(cd).length;
      census.windows += ws.length;
      for (const v of windowViolations(x, cd)) bad(v);
      for (const w of ws) {
        const rs = x.result.funding.filter((f) => f.book === w.book && f.reason === COOLDOWN_REASON && f.t > w.t && f.s < w.until);

        census.refusals += rs.length;
        census.bindingRefusals += rs.filter((f) => f.occupantBook === null).length;
        census.sameSessionRefusals += rs.filter((f) => f.s === w.s).length;
        if (rs.length >= 2) census.multiRefusalWindows++;
        if (x.result.funding.some((f) => f.book === w.book && f.s === w.until && f.outcome === 'granted')) census.expiryOpenGranted++;
      }
      // the record counters = the funding log
      const rec = evaluatePool(door, s.cand, {}, ro);

      for (const b of Object.keys(cd))
        if (rec.cooldown?.[b]?.refused !== x.result.funding.filter((f) => f.book === b && f.reason === COOLDOWN_REASON).length) {
          census.counterMismatches++;
          bad(`${b}: record counter ≠ funding log`);
        }
      // the books = the cap-only candidate's
      if (canonHash(booksOfPool(door, capOnly(s.cand), {}, ro).map((b) => bookView(b as never))) !== canonHash(x.books.map((b) => bookView(b as never)))) {
        census.booksChanged++;
        bad('the books differ from the cap-only candidate');
      }
      // the removal oracle
      const blocked = new Set(x.result.funding.filter((f) => f.reason === COOLDOWN_REASON).map((f) => `${f.book}#${f.trade}`));
      const books = x.books.map((b) => ({ ...b, trades: b.trades.filter((tr) => !blocked.has(`${b.book}#${tr.id}`)) }));
      const y = runPoolN(datasetsOfPool(door), books, d1PoolSpec(s.cand.topology), { detail: true, endIndex: door.sessions - 1 });
      const sameOracle =
        y.net === x.result.net &&
        canonHash(y.dd) === canonHash(x.result.dd) &&
        canonHash(y.lots.map((l) => [l.book, l.trade.id, l.net, l.fills.map((f) => f.t)])) ===
          canonHash(x.result.lots.map((l) => [l.book, l.trade.id, l.net, l.fills.map((f) => f.t)])) &&
        canonHash(y.daily) === canonHash(x.result.daily);

      if (!sameOracle) {
        census.oracleMismatches++;
        bad('the removal oracle differs');
      }
    }
};

for (const seed of [0, 1, 2, 3])
  for (const n of [3, 5]) run(poolFixtureDoor(seed, { n, sessions: 420 }), `S${seed}-${n}`, 40);
run(await resolvePoolDoor({ kind: 'pool-market', name: 'D24', symbols: ['DE', 'DIS', 'GDX', 'ITB', 'IYT'] } as never, 'gpu-phase14 cooldown census'), 'D24-5', 25);

const required = Object.entries(CLASSES).filter(([, c]) => !c.optional).map(([k]) => k);
const names = planted.filter((p) => p.pass).map((p) => p.name as string);
const checks = {
  'every required class found by the deterministic search': required.every((k) => !search.missing.includes(k)),
  'every planted scenario: CPU = GPU, the class on the GPU outputs, the window rule, books unchanged (and the expiry twin)': plantedBad === 0 && required.every((k) => names.includes(k)),
  'census: zero violations (window rule, counters, books unchanged, removal oracle)': census.violations === 0 && census.counterMismatches === 0 && census.booksChanged === 0 && census.oracleMismatches === 0,
  'census: at least 2,000 armed windows and 1,000 cooldown refusals': census.windows >= 2000 && census.refusals >= 1000,
  'census: binding refusals, several refusals in one window, expiry-open grants': census.bindingRefusals > 0 && census.multiRefusalWindows > 0 && census.expiryOpenGranted > 0
};
const pass = Object.values(checks).every(Boolean);

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 cooldown census (CDB)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  head: execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'), compat: info.compatDigest },
  device: info.uuid,
  search: { searched: search.searched, found: search.scenarios.map((s) => s.name), missing: search.missing },
  planted,
  census,
  checks,
  wallSeconds: Math.round((Date.now() - t0) / 1000),
  pass
});
console.log(`${pass ? 'PASS' : 'FAIL'} cooldown census: planted ${planted.filter((p) => p.pass).length}/${planted.length} (missing ${search.missing.join(', ') || 'none'}), census ${census.windows} windows, ${census.refusals} refusals, ${census.violations} violations; failing ${Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(' | ') || 'none'}`);
process.exit(pass ? 0 : 1);
