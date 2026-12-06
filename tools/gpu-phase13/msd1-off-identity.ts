// gpu-phase13 (PROTOCOL.md gate MO; NON-OFFICIAL, purpose parity-test): the OFF IDENTITY of the multi-security study's
// sealed configurations under the changed engine (the MSD1 A04 brief §3: "OFF identity replay for all 21 frozen A01
// candidates … A03 representative 2/3/4/5-book OFF configurations, at least the 12 shortlisted selected centers and
// COPX-free references … Verify omitted vs explicit OFF normalization. Do not overwrite or reopen A01–A03 official jobs").
// Nothing of the study is rerun or written: its sealed records are READ through git (the research branch's commit below,
// never the working tree), each configuration is rebuilt with A02's exact mapping (cfg.d1.VGT → d1['D1:<SYM>'],
// cfg.controls.books['D1:VGT'] → controls['D1:<SYM>']; emergency OFF; no cap) and evaluated on a pinned D24 pool door of its
// symbols (src/gpu-phase13/poolDoors.ts: verified byte prefixes through 2024-12-31) by
//   GPU   gb13 through the GPU client (search record + risk envelope), and
//   CPU   the reference src/d1-pools/evaluate.ts (search record + envelopeOfPool),
// and compared with:
//   A03   the sealed per-configuration centre (S3 / S4 job records: every centre field, the envelope bit for bit) and the
//         candidate identity (dp1-) sealed in the selection — for every pool of the shortlist, the COPX-free references
//         (assignment03/NEXT.md §2) and one pool per size and category, both its primary-only and its selected configuration;
//   A01   the 21 frozen candidates as one-book pools: centre net, drawdown and lots exactly, the envelope within A03's
//         established relative 1e-9 (P0-EQ).
// Omitted vs explicit OFF: every configuration's candidate with cap absent / null / { books: {} } / every book { mode:
// 'off' } canonicalizes to one candidate, identity and evaluation key, and the GPU record of the explicit all-OFF form
// equals the omitted one bit for bit.
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase13/msd1-off-identity.ts --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { canonHash } from '../../src/gpu-backend/canon.ts';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase13/context.ts';
import { resolvePoolDoor } from '../../src/gpu-phase13/poolDoorSpec.ts';
import { clearPoolDoorCache } from '../../src/gpu-phase13/poolDoors.ts';
import { type PoolCandidate, canonicalCandidate, candidateId, poolEvalKey } from '../../src/d1-pools/config.ts';
import { envelopeOfPool, evaluatePool, runPoolCandidate } from '../../src/d1-pools/evaluate.ts';
import { bookIdsOf, topologyOf } from '../../src/d1-pools/topology.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('msd1-off-identity: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const out = opt('out', '');

if (!out) throw new Error('--out <json> is required');

// the study's sealed records, read through git at the research branch's A03-complete commit (never the working tree)
const COMMIT = 'b779bb5b8b3908b879ff5347d5ccbf2d7ba6f766';
const S = 'research/multi-security-d1-pool';
const FROZEN_SHA256 = '1ada4ff84b65f359a4288cda1eaa196482d570f86014c235a6a5c27c911dee0e';
const show = (p: string) => execFileSync('git', ['show', `${COMMIT}:${p}`], { cwd: repoRoot, maxBuffer: 1 << 30 });
const blob = (p: string) => execFileSync('git', ['rev-parse', `${COMMIT}:${p}`], { cwd: repoRoot }).toString().trim();
const frozenBytes = show(`${S}/frozen_candidates.json`);

if (createHash('sha256').update(frozenBytes).digest('hex') !== FROZEN_SHA256) throw new Error('frozen_candidates.json differs from the A01 seal');

type Cfg = { d1: { VGT: PoolCandidate['d1'][string] }; controls: { books: Record<string, unknown> } | null };
type FrozenC = { role: string; cfg: Cfg; training: { centreNet: number; centreDd: number; lots: number; centreEnvelope: Record<string, number> } };
const fc = JSON.parse(frozenBytes.toString()) as { symbols: { symbol: string; candidates: FrozenC[] }[] };
const frozen = new Map<string, FrozenC>();

for (const s of fc.symbols) for (const c of s.candidates) frozen.set(`${s.symbol}:${c.role}`, c);

const sel = JSON.parse(show(`${S}/assignment03/results/selection/selection.json`).toString()) as {
  shortlist: string[];
  pools: { pool: string; category: string; size: number; primary: { key: string; id: string }; selected: { key: string; id: string } | null }[];
};
const COPX_FREE = ['DE+DIS+ITB', 'DE+ITB+IYT', 'DE+ITB', 'DE+DIS+ITB+VGT', 'DE+DIS+VGT', 'DE+ITB+IYT+VGT', 'DE+GDX+ITB', 'DE+GDX', 'DE+DIS+GDX+ITB', 'DE+GDX+ITB+VGT', 'DE+DIS+GDX+ITB+VGT', 'DE+DIS+GDX+VGT'];
const chosen = new Set<string>([...sel.shortlist, ...COPX_FREE]);

for (const size of [2, 3, 4, 5])
  for (const cat of ['neither', 'VGT only', 'GDX only', 'both']) {
    const p = sel.pools.find((x) => x.size === size && x.category === cat);

    if (p) chosen.add(p.pool);
  }

// the pool candidate of a configuration key ("COPX:A2+DE:P"), A02's mapping exactly
const candOf = (key: string, cap: unknown = undefined): PoolCandidate => {
  const parts = key.split('+').map((p) => p.split(':') as [string, string]);
  const d1: PoolCandidate['d1'] = {};
  const controls: NonNullable<PoolCandidate['controls']> = {};

  for (const [sym, role] of parts) {
    const c = frozen.get(`${sym}:${role}`)!;

    d1[`D1:${sym}`] = c.cfg.d1.VGT;

    const k = c.cfg.controls?.books['D1:VGT'];

    if (k) controls[`D1:${sym}`] = k as never;
  }
  return canonicalCandidate({ topology: topologyOf(parts.map((p) => p[0])), d1, controls: Object.keys(controls).length ? controls : null, emergency: null, ...(cap === undefined ? {} : { cap }) });
};
// the sealed centre of a configuration (S3: primary-only, S4: the others)
const sealedCentre = (pool: string, key: string) => {
  for (const stage of ['S3', 'S4']) {
    const f = `${S}/assignment03/results/${stage}/a03-${stage}-${pool.replaceAll('+', '.')}-D24.json`;
    let r: { configurations: { key: string; id: string; centre: Record<string, unknown>; envelope: Record<string, number> }[] };

    try {
      r = JSON.parse(show(f).toString());
    } catch {
      continue;
    }
    const c = r.configurations.find((x) => x.key === key);

    if (c) return { file: f, blob: blob(f), ...c };
  }
  throw new Error(`no sealed centre for ${key}`);
};

const t0 = Date.now();
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
const rows: Record<string, unknown>[] = [];
let bad = 0;
const ENV = ['bankedDdMarked', 'bankedDdLiquidation', 'principalLossMarked', 'principalLossLiquidation'] as const;
const rel9 = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const evalBoth = async (door: Awaited<ReturnType<typeof resolvePoolDoor>>, cand: PoolCandidate) => {
  const ids = bookIdsOf(cand.topology);
  const off = canonicalCandidate({ ...cand, cap: { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'off' }])) } });
  const forms = [cand, canonicalCandidate({ ...cand, cap: null }), canonicalCandidate({ ...cand, cap: { version: 1, books: {} } }), off];
  const normalized = forms.every((f) => JSON.stringify(f) === JSON.stringify(cand) && candidateId(f) === candidateId(cand) && poolEvalKey('D24', f, {}) === poolEvalKey('D24', cand, {}));
  // the explicit all-OFF form is built from the RAW object (not the canonical one) to exercise the encoder's own path
  const explicitOff = { ...cand, cap: { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'off' }])) } } as PoolCandidate;
  const res = (await server.evaluate(door, [
    { k: 'omitted', pool: cand, options: {}, detail: false, risk: true },
    { k: 'explicit-off', pool: explicitOff, options: {}, detail: false, risk: true }
  ], { returnTrades: true }, info.uuid)).results;
  const cpu = evaluatePool(door, cand, {}, { cache: false });
  const env = envelopeOfPool(door, runPoolCandidate(door, cand, {}, false, false, { cache: false }), {});

  return { gpu: res[0]!, gpuOff: res[1]!, cpu, env, normalized };
};

// one door at a time (a pool door holds every symbol's minute series): opened, exported, loaded, used, released
const gc = (globalThis as { gc?: () => void }).gc;
const doorOf = async (symbols: string[]) => {
  clearPoolDoorCache();
  gc?.();

  const d = await resolvePoolDoor({ kind: 'pool-market', name: 'D24', symbols } as never, 'gpu-phase13 MSD1 OFF identity');

  await server.load(exportPoolDataset(d, path.join(cacheDir, 'msd1-off-identity-datasets')).file);
  return d;
};

// ----- A03 configurations -----
for (const p of sel.pools.filter((x) => chosen.has(x.pool))) {
  const door = await doorOf(p.pool.split('+'));

  for (const [label, r] of [['primary', p.primary], ['selected', p.selected]] as const) {
    if (!r) continue;

    const cand = candOf(r.key);
    const sealed = sealedCentre(p.pool, r.key);
    const x = await evalBoth(door, cand);
    const g = x.gpu.record as unknown as Record<string, unknown>;
    const c = x.cpu as unknown as Record<string, unknown>;
    const fields = Object.keys(sealed.centre).filter((k) => k !== 'timeInMarket');
    const diff = fields.filter((k) => JSON.stringify(g[k]) !== JSON.stringify(sealed.centre[k]) || JSON.stringify(c[k]) !== JSON.stringify(sealed.centre[k]));
    const tim = Math.round((Number(c.sessionsHeld) / Number(c.sessions)) * 1e4) / 1e4 === sealed.centre.timeInMarket;
    const envOk = ENV.every((k) => Object.is(x.gpu.envelope?.[k], sealed.envelope[k]) && Object.is(x.env[k], sealed.envelope[k]));
    const ok = x.gpu.status === 0 && candidateId(cand) === r.id && sealed.id === r.id && diff.length === 0 && tim && envOk && canonHash(x.gpu.record) === canonHash(x.cpu) && x.gpuOff.status === 0 && canonHash(x.gpuOff.record) === canonHash(x.gpu.record) && x.normalized;

    if (!ok) bad++;
    rows.push({ set: 'A03', pool: p.pool, size: p.size, category: p.category, role: label, key: r.key, id: r.id, sealed: { file: sealed.file, blob: sealed.blob }, idEqual: candidateId(cand) === r.id, fieldsCompared: fields.length, differing: diff, timeInMarket: tim, envelopeBitEqual: envOk, gpuEqualsCpu: canonHash(x.gpu.record) === canonHash(x.cpu), explicitOffEqualsOmitted: canonHash(x.gpuOff.record) === canonHash(x.gpu.record), normalized: x.normalized, net: x.cpu.net, pass: ok });
    console.log(`${ok ? 'ok  ' : 'FAIL'} A03 ${r.key}: id ${candidateId(cand) === r.id}, ${fields.length - diff.length}/${fields.length} centre fields, envelope ${envOk}, GPU = CPU ${canonHash(x.gpu.record) === canonHash(x.cpu)}, explicit OFF ${canonHash(x.gpuOff.record) === canonHash(x.gpu.record)}${diff.length ? ` differing ${diff.join(',')}` : ''}`);
  }
}

// ----- A01: the 21 frozen candidates as one-book pools (one door per symbol) -----
for (const sym of [...new Set([...frozen.keys()].map((k) => k.split(':')[0]!))]) {
  const door = await doorOf([sym]);

  for (const [k, f] of [...frozen].filter(([key]) => key.startsWith(`${sym}:`))) {
  const cand = candOf(k);
  const x = await evalBoth(door, cand);
  const t = f.training;
  const checks = {
    centreNet: x.cpu.net === t.centreNet && x.gpu.record!.net === t.centreNet,
    centreDd: x.cpu.dd === t.centreDd && x.gpu.record!.dd === t.centreDd,
    lots: x.cpu.lots === t.lots && x.gpu.record!.lots === t.lots,
    envelope: ENV.every((e) => rel9(x.env[e], t.centreEnvelope[e]!) && Object.is(x.gpu.envelope?.[e], x.env[e])),
    gpuEqualsCpu: canonHash(x.gpu.record) === canonHash(x.cpu),
    explicitOff: x.gpuOff.status === 0 && canonHash(x.gpuOff.record) === canonHash(x.gpu.record),
    normalized: x.normalized
  };
  const ok = x.gpu.status === 0 && Object.values(checks).every(Boolean);

  if (!ok) bad++;
  rows.push({ set: 'A01', key: k, checks, net: x.cpu.net, pass: ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'} A01 ${k}: ${Object.entries(checks).filter(([, v]) => !v).map(([n]) => n).join(',') || 'all equal'}`);
  }
}
await server.close();

const a03 = rows.filter((r) => r.set === 'A03');
const checks = {
  'every A03 row: the identity, every sealed centre field, the envelope bit for bit, GPU = CPU, explicit OFF = omitted': a03.every((r) => r.pass),
  'A03 rows: the 12 shortlisted and 12 COPX-free pools (selected and primary-only) and every size 2-5': sel.shortlist.every((p) => a03.some((r) => r.pool === p && r.role === 'selected')) && COPX_FREE.every((p) => a03.some((r) => r.pool === p)) && [2, 3, 4, 5].every((n) => a03.some((r) => r.size === n)),
  'every A01 frozen candidate (21) reproduces its sealed C24 centre and envelope (A03 P0-EQ tolerance)': rows.filter((r) => r.set === 'A01').length === 21 && rows.filter((r) => r.set === 'A01').every((r) => r.pass)
};
const pass = bad === 0 && Object.values(checks).every(Boolean);

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase13 MSD1 OFF identity (MO)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot }).toString().trim(),
  sealedSource: { commit: COMMIT, frozenCandidatesSha256: FROZEN_SHA256 },
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'), compat: info.compatDigest },
  device: info.uuid,
  counts: { a03: a03.length, a01: rows.length - a03.length, pools: chosen.size },
  rows,
  checks,
  wallSeconds: Math.round((Date.now() - t0) / 1000),
  pass
});
console.log(`${pass ? 'PASS' : 'FAIL'} MSD1 OFF identity: ${rows.length - bad}/${rows.length} rows`);
process.exit(pass ? 0 : 1);
