// Assignment 2, stage A2-S10 (decision D1): the 7,125 configurations of Assignment 1's frozen fixed-setting screening
// design (src/d1-downside-protection/grid.ts, design hash 11144224…) REPLAYED on the ACCEPTED GPU evaluator (the record's
// binary, the host path) with the identical identities, door pins (D24) and conventions, and compared with the SEALED CPU
// evidence — VERIFICATION ONLY, never new search evidence; the original screening and its classification are unchanged.
// For every configuration, from the GPU outputs (books, pooled lots, record; the risk envelope and d1Risk requested):
//   identity   riskId3 = the design's canonical id; the record's signature = the sealed signature
//   summary    the screening's summary (analysis.ts summarize over risk-metrics toLedger of the GPU's lots and record) =
//              the sealed summary, every field (P&L, DD bases, principal losses, MAE distributions, streaks, exposure,
//              per-year / episode P&L, per-book counts)
//   d1         the D1 books' virtual-trade counts and RC 3 counters = the sealed per-book values
//   risk       the device envelope's principal loss (rounded to cents) = the sealed summary's; d1Risk's D1 maximum = the
//              maximum of the sealed per-book worst lot principal loss among D1 books (consistency)
//   ledgers    for the configurations of the committed ledger subset: the funded-lot rows (lotRows) = the sealed rows
// Non-official (purpose parity-test); writes only results/screening-replay/ (new files; the sealed S6 files are read).
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/d1-downside-protection/screening-replay.ts
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../../src/gpu-backend/runtime.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type TaskResult } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { compatManifest } from '../../src/gpu-backend/compat.ts';
import type { Task } from '../../src/gpu-backend/encode.ts';
import { openPrefixDoor } from '../../src/vg-d1-growth-joint/data.ts';
import { toLedger } from '../../src/vg-l0-risk-metrics/engine.ts';
import { riskId3 } from '../../src/d1-risk-controls-rc3/config.ts';
import { design } from '../../src/d1-downside-protection/grid.ts';
import { benchmarks, evalOptions } from '../../src/d1-downside-protection/subjects.ts';
import { cacheDir, developmentDoor, logDoor, repoRoot, resultsDir } from '../../src/d1-downside-protection/context.ts';
import { lotRows, summarize } from '../../src/d1-downside-protection/analysis.ts';
import { sealJson, sha256File } from '../../src/d1-downside-protection/records.ts';

const purpose = assertNonOfficialCpuRun('d1-downside-protection A2-S10 screening replay');

requireEngineRuntime('d1-downside-protection A2-S10 screening replay');
if (purpose !== 'parity-test') throw new Error('declare GPU_POLICY_PURPOSE=parity-test');

// --dry N: a development check of this tool on the first N configurations with any binary (GPU_BACKEND_BINARY); writes
// nothing and seals nothing
const dryN = process.argv.includes('--dry') ? Number(process.argv[process.argv.indexOf('--dry') + 1]) : null;
const outDir = path.join(resultsDir, 'screening-replay');
const outFile = path.join(outDir, 'replay.json');

if (dryN === null && fs.existsSync(outFile)) throw new Error('A2-S10 is sealed: results/screening-replay/replay.json exists');

const acceptance = JSON.parse(fs.readFileSync(path.join(repoRoot, 'config/gpu-backend/acceptance.json'), 'utf8')) as { status: string; binary: { path: string; sha256: string }; study: string };
const binarySha = createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex');

if (dryN === null && (acceptance.status !== 'ACCEPTED' || acceptance.binary.sha256 !== binarySha))
  throw new Error(`the replay runs on the ACCEPTED binary only (record ${acceptance.status} ${acceptance.binary.sha256.slice(0, 12)}, server ${binarySha.slice(0, 12)})`);

const readJsonl = (f: string) =>
  zlib
    .gunzipSync(fs.readFileSync(f))
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);
const sealedSummaries = new Map(readJsonl(path.join(resultsDir, 'screening', 'summaries.jsonl.gz')).map((r) => [r.id as string, r]));
const sealedLedgers = new Map(readJsonl(path.join(resultsDir, 'screening', 'ledgers-subset.jsonl.gz')).map((r) => [r.id as string, r]));
const allCfgs = design();

if (allCfgs.length !== 7125 || sealedSummaries.size !== 7125) throw new Error(`design ${allCfgs.length}, sealed summaries ${sealedSummaries.size}: expected 7,125`);

const cfgs = dryN === null ? allCfgs : allCfgs.filter((c, i) => i < dryN / 2 || sealedLedgers.has(c.id)).slice(0, dryN);

const door = await openPrefixDoor(developmentDoor, 'd1-downside-protection A2-S10 screening replay (accepted GPU; verification)', true);

if (dryN === null) logDoor(developmentDoor, 'A2-S10 screening replay on the accepted GPU (verification only)', { sessions: door.sessions, last: door.dates.at(-1) });

const bm = benchmarks();
const tasks: Task[] = cfgs.map((c) => ({ k: c.id, quad: bm[c.subject].subject.quad, controls: c.controls, options: evalOptions, detail: true, risk: true, d1Risk: true })); // detail: every lot's worst / best marks (MAE)
const ds = exportDataset(door, path.join(cacheDir, 'gpu', 'dataset'));
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();

if (!(await server.smoke()).ok) throw new Error('GPU smoke self-test failed');
await server.load(ds.file);

const pipe = await HostPipeline.start({ door, workers: 8 });
const batchOpts = { returnTrades: true, returnSeries: true, tradeCapD1: 1024, tradeCapG: 1024, lotCap: 1024, fundCap: 4096 };
const gpu = new Map<string, TaskResult>();
const g0 = Date.now();

for (let i = 0; i < tasks.length; i += 8192) {
  const list = tasks.slice(i, i + 8192);
  const prepared = await pipe.prepare(door, list, batchOpts);
  const res = await pipe.complete(prepared, await server.submit(prepared), info.uuid, 'full');

  res.results.forEach((r, j) => gpu.set(list[j]!.k, r));
}

// capacity overflows are re-evaluated ON THE GPU with doubled capacities (GpuPool's rule), never on the CPU
let capacityRetries = 0;

for (let level = 1; level <= 4; level++) {
  const again = tasks.filter((t) => [1, 2, 3, 5].includes(gpu.get(t.k)?.status ?? 0));

  if (!again.length) break;
  capacityRetries += again.length;

  const f = 2 ** level;
  const prepared = await pipe.prepare(door, again, { ...batchOpts, tradeCapD1: 1024 * f, tradeCapG: 1024 * f, lotCap: 1024 * f, fundCap: 4096 * f });
  const res = await pipe.complete(prepared, await server.submit(prepared), info.uuid, 'full');

  res.results.forEach((r, j) => gpu.set(again[j]!.k, r));
}

const gpuSeconds = (Date.now() - g0) / 1000;

await pipe.close();
await server.close();

// ----- compare with the sealed CPU evidence -----
const r2 = (x: number) => Math.round(x * 100) / 100;
const rows: { id: string; identity: boolean; signature: boolean; summary: boolean; d1: boolean; risk: boolean; ledger: boolean | null; first?: string }[] = [];
const c0 = Date.now();

for (const c of cfgs) {
  const g = gpu.get(c.id)!;
  const s = sealedSummaries.get(c.id)! as { canonicalId: string; signature: string; summary: Record<string, unknown>; d1: Record<string, { virtualTrades: number; rc: Record<string, number> }> };

  if (!g || g.status !== 0) {
    rows.push({ id: c.id, identity: false, signature: false, summary: false, d1: false, risk: false, ledger: null, first: `gpu status ${g?.status}` });
    continue;
  }

  const replay = { door, subject: { quad: bm[c.subject].subject.quad, controls: c.controls }, options: evalOptions, books: g.books, result: g.pool!, rec: g.record! } as never;
  const L = toLedger(replay);
  const summary = summarize(door, replay, L);
  const identity = riskId3(bm[c.subject].subject.quad, c.controls) === s.canonicalId && s.canonicalId === c.canonicalId;
  const signature = (g.record as { signature: string }).signature === s.signature;
  const sumEq = JSON.stringify(summary) === JSON.stringify(s.summary);
  const rc = (g.record as { rc?: Record<string, { virtualTrades: number; rc3?: Record<string, number> }> }).rc ?? {};
  const d1 = Object.entries(s.d1).every(([b, x]) => {
    const r = rc[b];

    if (!r || r.virtualTrades !== x.virtualTrades) return false;
    if (!r.rc3) return true;
    return (['declineExits', 'earlyExits', 'earlyGapExits', 'reentryArms', 'reentryBlockedSessions', 'reentryBlockedMinutes'] as const).every((k) => r.rc3![k] === (x.rc[k] ?? 0));
  });
  const env = g.envelope!;
  const d = g.d1Risk!;
  const sumPl = s.summary as { principalLossLiq: number; principalLossMarked: number };
  const risk = r2(env.principalLossLiquidation) === sumPl.principalLossLiq && r2(env.principalLossMarked) === sumPl.principalLossMarked && d.fundedLots === L.lots.filter((l) => l.book.startsWith('D1')).length;
  const led = sealedLedgers.get(c.id) as { ledgers: { lots: unknown[] } } | undefined;
  const ledger = led ? JSON.stringify(lotRows(door, L, replay)) === JSON.stringify(led.ledgers.lots) : null;
  const first = !identity ? 'identity' : !signature ? 'signature' : !sumEq ? 'summary' : !d1 ? 'd1' : !risk ? 'risk' : ledger === false ? 'ledger' : undefined;

  if (dryN !== null && first && rows.filter((x) => x.first).length < 1)
    for (const k of Object.keys(s.summary))
      if (JSON.stringify(s.summary[k]) !== JSON.stringify((summary as Record<string, unknown>)[k]))
        console.error(`dry diff ${c.id} ${k}: sealed ${JSON.stringify(s.summary[k]).slice(0, 160)} | gpu ${JSON.stringify((summary as Record<string, unknown>)[k]).slice(0, 160)}`);
  rows.push({ id: c.id, identity, signature, summary: sumEq, d1, risk, ledger, ...(first ? { first } : {}) });
}

const differing = rows.filter((r) => r.first);
const coverage = {
  configurations: rows.length,
  ledgersCompared: rows.filter((r) => r.ledger !== null).length,
  rc3Books: [...gpu.values()].reduce((a, g) => a + Object.values((g.record as { rc?: Record<string, { rc3?: unknown }> }).rc ?? {}).filter((x) => x.rc3).length, 0),
  declineExits: [...gpu.values()].reduce((a, g) => a + Object.values((g.record as { rc?: Record<string, { rc3?: { declineExits: number } }> }).rc ?? {}).reduce((s, x) => s + (x.rc3?.declineExits ?? 0), 0), 0),
  earlyExits: [...gpu.values()].reduce((a, g) => a + Object.values((g.record as { rc?: Record<string, { rc3?: { earlyExits: number } }> }).rc ?? {}).reduce((s, x) => s + (x.rc3?.earlyExits ?? 0), 0), 0)
};

if (dryN !== null) {
  console.log(JSON.stringify({ dry: true, identical: rows.length - differing.length, differing: differing.length, firstDiffering: differing.slice(0, 5), coverage, gpuSeconds }));
  process.exit(differing.length ? 2 : 0);
}
fs.mkdirSync(outDir, { recursive: true });

const rowsFile = path.join(outDir, 'rows.jsonl.gz');

if (fs.existsSync(rowsFile)) throw new Error('rows exist');
fs.writeFileSync(rowsFile, zlib.gzipSync(rows.map((r) => JSON.stringify(r)).join('\n') + '\n', { level: 9 }));
fs.chmodSync(rowsFile, 0o444);
sealJson(
  outFile,
  {
    kind: 'd1-downside-protection A2-S10 screening replay on the accepted GPU (verification only; the CPU screening unchanged)',
    t: new Date().toISOString(),
    door: developmentDoor,
    design: { configurations: cfgs.length, frozen: 'results/protocol-freeze.json (design 11144224…)' },
    sealedEvidence: {
      summaries: { file: 'research/d1-downside-protection/results/screening/summaries.jsonl.gz', sha256: sha256File(path.join(resultsDir, 'screening', 'summaries.jsonl.gz')) },
      ledgersSubset: { file: 'research/d1-downside-protection/results/screening/ledgers-subset.jsonl.gz', sha256: sha256File(path.join(resultsDir, 'screening', 'ledgers-subset.jsonl.gz')) }
    },
    acceptance: { study: acceptance.study, recordSha256: sha256File(path.join(repoRoot, 'config/gpu-backend/acceptance.json')) },
    binary: { path: path.relative(repoRoot, serverBinary), sha256: binarySha },
    compatDigest: compatManifest().digest,
    device: info.uuid,
    counts: { requested: tasks.length, unique: new Set(tasks.map((t) => t.k)).size, gpuEvaluated: gpu.size, capacityRetries },
    gpuSeconds,
    compareSeconds: (Date.now() - c0) / 1000,
    coverage,
    identical: rows.length - differing.length,
    differing: differing.length,
    firstDiffering: differing.slice(0, 20),
    rows: { file: path.relative(repoRoot, rowsFile), sha256: sha256File(rowsFile) },
    pass: differing.length === 0 && rows.length === 7125
  },
  'A2-S10 screening replay on the accepted GPU (verification)'
);
console.log(JSON.stringify({ identical: rows.length - differing.length, differing: differing.length, coverage, gpuSeconds }));
