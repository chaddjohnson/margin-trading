// gpu-phase14 (PROTOCOL.md gate MO; NON-OFFICIAL, purpose parity-test): the OFF IDENTITY of the multi-security study's
// sealed COPX-FREE configurations under the changed engine (the MSD1 A04D brief §3.3: "Verify unaffected A01–A04C COPX-free
// records using historical hashes and the eligible subset of prior accepted references"; COPX is excluded by the owner, so
// no COPX configuration is evaluated): the 18 COPX-free A01 frozen candidates, the primary-only and selected configurations
// of all 56 COPX-free A03 pools, and EVERY A04 S1 arm of those pools (OFF and every common and single cap; the cooldown
// OFF) against A04's sealed bit-exact detail-record hash and envelope. GPU Phase 13's header (MSD1 A04) follows.
// gpu-phase13: the OFF IDENTITY of the multi-security study's
// sealed configurations under the changed engine (the MSD1 A04 brief §3: "OFF identity replay for all 21 frozen A01
// candidates … A03 representative 2/3/4/5-book OFF configurations, at least the 12 shortlisted selected centers and
// COPX-free references … Verify omitted vs explicit OFF normalization. Do not overwrite or reopen A01–A03 official jobs").
// Nothing of the study is rerun or written: its sealed records are READ through git (the research branch's commit below,
// never the working tree), each configuration is rebuilt with A02's exact mapping (cfg.d1.VGT → d1['D1:<SYM>'],
// cfg.controls.books['D1:VGT'] → controls['D1:<SYM>']; emergency OFF; no cap) and evaluated on a pinned D24 pool door of its
// symbols (src/gpu-phase14/poolDoors.ts: verified byte prefixes through 2024-12-31) by
//   GPU   gb14 through the GPU client (search record + risk envelope), and
//   CPU   the reference src/d1-pools/evaluate.ts (search record + envelopeOfPool),
// and compared with:
//   A03   the sealed per-configuration centre (S3 / S4 job records: every centre field, the envelope bit for bit) and the
//         candidate identity (dp1-) sealed in the selection — for every pool of the shortlist, the COPX-free references
//         (assignment03/NEXT.md §2) and one pool per size and category, both its primary-only and its selected configuration;
//   A01   the 21 frozen candidates as one-book pools: centre net, drawdown and lots exactly, the envelope within A03's
//         established relative 1e-9 (P0-EQ).
// Omitted vs explicit OFF: every configuration's candidate with cap absent / null / { books: {} } / every book { mode:
// 'off' } canonicalizes to one candidate, identity and evaluation key, and the GPU record of the explicit all-OFF form
// equals the omitted one bit for bit. GPU Phase 14: the same for the COOLDOWN (absent / null / { books: {} } / every book
// off, on uncapped and capped candidates); every A04 arm's GPU detail record with the explicit all-OFF cooldown equals the
// omitted one and A04's sealed detailHash; the CPU reference's detail record equals it for the four A04D grid caps
// (common 5, 15, 30, 60) of every pool's primary-only row.
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase14/msd1-off-identity.ts --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { canonHash } from '../../src/gpu-backend/canon.ts';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase14/context.ts';
import { resolvePoolDoor } from '../../src/gpu-phase14/poolDoorSpec.ts';
import { clearPoolDoorCache } from '../../src/gpu-phase14/poolDoors.ts';
import { type PoolCandidate, canonicalCandidate, candidateId, poolEvalKey } from '../../src/d1-pools/config.ts';
import { envelopeOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../../src/d1-pools/evaluate.ts';
import { bookIdsOf, topologyOf } from '../../src/d1-pools/topology.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('msd1-off-identity: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const out = opt('out', '');

if (!out) throw new Error('--out <json> is required');

// the study's sealed records, read through git at the research branch's A03-complete commit (never the working tree)
// (GPU Phase 14: the study branch's commit with A01–A04C complete and A04D's feature contract frozen; A04's sealed S1 records)
const COMMIT = 'd59c8e34cc84cfa2c6c47054c0b6b4f75cce64f4';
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

for (const s of fc.symbols) if (s.symbol !== 'COPX') for (const c of s.candidates) frozen.set(`${s.symbol}:${c.role}`, c);

const sel = JSON.parse(show(`${S}/assignment03/results/selection/selection.json`).toString()) as {
  shortlist: string[];
  pools: { pool: string; category: string; size: number; primary: { key: string; id: string }; selected: { key: string; id: string } | null }[];
};
const COPX_FREE = ['DE+DIS+ITB', 'DE+ITB+IYT', 'DE+ITB', 'DE+DIS+ITB+VGT', 'DE+DIS+VGT', 'DE+ITB+IYT+VGT', 'DE+GDX+ITB', 'DE+GDX', 'DE+DIS+GDX+ITB', 'DE+GDX+ITB+VGT', 'DE+DIS+GDX+ITB+VGT', 'DE+DIS+GDX+VGT'];
// GPU Phase 14: every COPX-free pool (56); never a COPX one
const chosen = new Set<string>(sel.pools.filter((x) => !x.pool.split('+').includes('COPX')).map((x) => x.pool));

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
// the explicit OFF forms of a candidate (cap and cooldown): every one canonicalizes to the candidate itself
const offForms = (cand: PoolCandidate) => {
  const ids = bookIdsOf(cand.topology);
  const allOff = { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'off' }])) };
  const capForms = cand.cap ? [] : [{ cap: null }, { cap: { version: 1, books: {} } }, { cap: allOff }];
  const cdForms = [{ cooldown: null }, { cooldown: { version: 1, books: {} } }, { cooldown: allOff }];

  return [...capForms, ...cdForms].map((x) => canonicalCandidate({ ...cand, ...x }));
};
const normalizedOf = (cand: PoolCandidate) =>
  offForms(cand).every((f) => JSON.stringify(f) === JSON.stringify(cand) && candidateId(f) === candidateId(cand) && poolEvalKey('D24', f, {}) === poolEvalKey('D24', cand, {}));
// the explicit all-OFF form built from the RAW object (not the canonical one) to exercise the encoder's own path: the
// cooldown every book off, and (for an uncapped candidate) the cap every book off
const explicitOffOf = (cand: PoolCandidate) => {
  const ids = bookIdsOf(cand.topology);
  const allOff = { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'off' }])) };

  return { ...cand, ...(cand.cap ? {} : { cap: allOff }), cooldown: allOff } as PoolCandidate;
};
const evalBoth = async (door: Awaited<ReturnType<typeof resolvePoolDoor>>, cand: PoolCandidate) => {
  const normalized = normalizedOf(cand);
  const explicitOff = explicitOffOf(cand);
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

  const d = await resolvePoolDoor({ kind: 'pool-market', name: 'D24', symbols } as never, 'gpu-phase14 MSD1 OFF identity');

  await server.load(exportPoolDataset(d, path.join(cacheDir, 'msd1-off-identity-datasets')).file);
  return d;
};

// ----- A04 (GPU Phase 14): every S1 arm of the pool's rows (OFF, common and single caps), cooldown OFF -----
const a04Rows: Record<string, unknown>[] = [];
let a04Bad = 0;
const capOfLabel = (label: string) =>
  label === 'OFF'
    ? null
    : { version: 1, books: Object.fromEntries(label.split(',').map((x) => { const [b, d] = x.split('='); return [b!, { mode: 'on', days: Number(d) }]; })) };
const a04Pool = async (door: Awaited<ReturnType<typeof resolvePoolDoor>>, pool: string) => {
  const f = `${S}/assignment04/results/S1/a04-S1-${pool.replaceAll('+', '.')}-D24.json`;
  const job = JSON.parse(show(f).toString()) as { rows: { role: string; key: string; id: string; arms: { arm: string; cap: string; id: string; figures: { detailHash: string; envelope: Record<string, number> } }[] }[] };

  for (const row of job.rows) {
    const base = candOf(row.key);
    const tasks: { k: string; pool: PoolCandidate; options: Record<string, never>; detail: true; risk: true }[] = [];
    const cands = row.arms.map((a) => {
      const cap = capOfLabel(a.cap);

      return canonicalCandidate({ ...base, ...(cap ? { cap } : {}) });
    });

    cands.forEach((c, i) => {
      tasks.push({ k: `${row.arms[i]!.arm}|omitted`, pool: c, options: {}, detail: true, risk: true });
      tasks.push({ k: `${row.arms[i]!.arm}|explicit-off`, pool: explicitOffOf(c), options: {}, detail: true, risk: true });
    });

    const res = (await server.evaluate(door, tasks, { returnTrades: true, returnSeries: true }, info.uuid)).results;

    for (const [i, a] of row.arms.entries()) {
      const c = cands[i]!;
      const g = res[2 * i]!;
      const gx = res[2 * i + 1]!;
      const hash = g.status === 0 ? canonHash(g.record) : '';
      // the CPU reference for the A04D grid's common caps of the primary-only row
      const cpuChecked = row.role === 'primary' && ['common:5', 'common:15', 'common:30', 'common:60'].includes(a.arm);
      const cpuHash = cpuChecked ? canonHash(evaluatePoolDetail(door, c, {}, { cache: false })) : null;
      const checks = {
        id: candidateId(c) === a.id,
        normalized: normalizedOf(c),
        detailHash: g.status === 0 && hash === a.figures.detailHash,
        envelope: ENV.every((e) => Object.is(g.envelope?.[e], a.figures.envelope[e])),
        explicitOff: gx.status === 0 && canonHash(gx.record) === hash,
        cpu: cpuHash === null || cpuHash === a.figures.detailHash
      };
      const ok = Object.values(checks).every(Boolean);

      if (!ok) a04Bad++;
      a04Rows.push({ pool, role: row.role, key: row.key, arm: a.arm, id: a.id, sealed: { file: f, blob: blob(f) }, cpuChecked, checks, pass: ok });
    }
    console.log(`${row.arms.every((_, i) => (a04Rows.at(-row.arms.length + i) as { pass: boolean }).pass) ? 'ok  ' : 'FAIL'} A04 ${pool} ${row.role}: ${row.arms.length} arms`);
  }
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
  await a04Pool(door, p.pool);
}

// ----- A01: the 18 COPX-free frozen candidates as one-book pools (one door per symbol) -----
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
  'every A03 row: the identity, every sealed centre field, the envelope bit for bit, GPU = CPU, explicit OFF (cap and cooldown) = omitted': a03.every((r) => r.pass),
  'A03 rows: every COPX-free pool (56; primary-only and selected), the 12 COPX-free references, every size 2-5; no COPX row': chosen.size === 56 && [...chosen].every((p) => a03.some((r) => r.pool === p && r.role === 'primary')) && COPX_FREE.every((p) => a03.some((r) => r.pool === p)) && [2, 3, 4, 5].every((n) => a03.some((r) => r.size === n)) && a03.every((r) => !String(r.pool).includes('COPX')),
  'every A01 COPX-free frozen candidate (18) reproduces its sealed C24 centre and envelope (A03 P0-EQ tolerance)': rows.filter((r) => r.set === 'A01').length === 18 && rows.filter((r) => r.set === 'A01').every((r) => r.pass),
  "every A04 S1 arm of the 56 COPX-free pools (both rows; OFF and every cap): the identity, A04's sealed detail-record hash and envelope bit for bit, explicit cooldown OFF = omitted": a04Bad === 0 && a04Rows.length >= 3000 && a04Rows.every((r) => r.pass),
  "the CPU reference = A04's sealed detail hash for the A04D grid's common caps (5, 15, 30, 60) of every pool's primary-only row": a04Rows.filter((r) => r.cpuChecked).length === 4 * 56
};
const pass = bad === 0 && a04Bad === 0 && Object.values(checks).every(Boolean);

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 MSD1 OFF identity (MO)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot }).toString().trim(),
  sealedSource: { commit: COMMIT, frozenCandidatesSha256: FROZEN_SHA256 },
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'), compat: info.compatDigest },
  device: info.uuid,
  counts: { a03: a03.length, a01: rows.length - a03.length, pools: chosen.size, a04Arms: a04Rows.length, a04CpuChecked: a04Rows.filter((r) => r.cpuChecked).length },
  rows,
  a04: a04Rows,
  checks,
  wallSeconds: Math.round((Date.now() - t0) / 1000),
  pass
});
console.log(`${pass ? 'PASS' : 'FAIL'} MSD1 OFF identity: ${rows.length - bad}/${rows.length} rows, A04 arms ${a04Rows.length - a04Bad}/${a04Rows.length}`);
process.exit(pass ? 0 : 1);
