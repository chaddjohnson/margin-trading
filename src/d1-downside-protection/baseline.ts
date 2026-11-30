// Stage S1 — the development-prefix reproduction of the immutable benchmarks (BRIEF §2, §4). Non-official CPU diagnostic
// (GPU_POLICY_PURPOSE=cpu-reference or diagnostic; node --no-maglev). Reads ONLY the development door D24 (Priority 3's
// verified byte prefixes of the canonical VGT and GDX files through 2024-12-31).
//
//   node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
//     src/d1-downside-protection/baseline.ts            (with GPU_POLICY_PURPOSE=cpu-reference)
//
// For N/original and New L0: the pooled replay on D24 (RC 2's runner, the manual-eval path), equal to the cent to the sealed
// D24 targets (net, DD, lots); the independent re-marking of every funded lot (risk-metrics toLedger + reconcile); the
// study's per-lot and portfolio diagnostics; and the standalone D1 diagnostics (each D1 book alone in the pool: the
// single-family identity) — descriptive controls, never summed into a pool figure.
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../gpu-backend/runtime.ts';
import { openPrefixDoor, verifyDoorFile } from '../vg-d1-growth-joint/data.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';
import { reconcile, replay, toLedger } from '../vg-l0-risk-metrics/engine.ts';
import { lotRows, summarize } from './analysis.ts';
import { d24Targets, d24TargetsSource, developmentDoor, log, logDoor, r2, resultsDir } from './context.ts';
import { rel, sealJson, sealText, sha256File } from './records.ts';
import { type BenchmarkKey, benchmarkKeys, benchmarks, evalOptions } from './subjects.ts';

const purpose = assertNonOfficialCpuRun('d1-downside-protection baseline');

requireEngineRuntime('d1-downside-protection baseline');

const dry = process.argv.includes('--dry'); // a check run: written to the cache, never sealed
const outDir = dry ? path.join(resultsDir, '..', 'cache', 'dry', 'baseline') : path.join(resultsDir, 'baseline');

if (!dry && fs.existsSync(path.join(outDir, 'baseline.json'))) throw new Error('S1 is sealed: results/baseline/baseline.json exists (do not rerun)');
const writeText = (file: string, text: string, label: string) => {
  if (!dry) return sealText(file, text, label);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return 'dry';
};

const pins = { GDX: verifyDoorFile('D24', 'GDX'), VGT: verifyDoorFile('D24', 'VGT') };
const door = await openPrefixDoor(developmentDoor, 'd1-downside-protection S1 baseline', true);

logDoor(developmentDoor, 'S1 baseline reproduction (development only)', {
  sha256: { GDX: door.sym.GDX.dataSha256, VGT: door.sym.VGT.dataSha256 },
  sessions: door.sessions,
  last: door.dates.at(-1)
});
log(`D24 open: ${door.sessions} sessions ${door.dates[0]} → ${door.dates.at(-1)}`);

const csvOf = (rows: ReturnType<typeof lotRows>) => {
  const cols = [
    'id', 'book', 'kind', 'entryDate', 'entryTime', 'entryRaw', 'principal', 'exitDate', 'exitTime', 'exitRaw', 'reason', 'net',
    'returnPct', 'interest', 'costs', 'holdDays', 'holdSessions', 'canonicalMae', 'maeFloored', 'maePct', 'maeTime',
    'maeSessionsFromEntry', 'maeMinutesFromEntry', 'priceMaeClose', 'priceMaeCloseTime', 'priceMaeLow', 'priceMaeLowTime',
    'principalLossMarked', 'principalLossLiq', 'realizedLoss', 'peakProfit', 'givebackToExit', 'early30m', 'earlyEntrySession',
    'earlyThrough2', 'earlyThrough5', 'preEntryDecline1', 'preEntryDecline2', 'preEntryDecline3', 'preEntryDecline4', 'preEntryDecline5'
  ];
  const v = (x: unknown) => (x === null || x === undefined ? '' : typeof x === 'number' ? String(x) : `"${String(x)}"`);
  const lines = rows.map((r) =>
    [
      r.id, r.book, r.kind, r.entryDate, r.entryTime, r.entryRaw, r.principal, r.exitDate, r.exitTime, r.exitRaw, r.reason, r.net,
      r.returnPct, r.interest, r.costs, r.holdDays, r.holdSessions, r.canonicalMae, r.maeFloored, r.maePct, r.maeTime,
      r.maeSessionsFromEntry, r.maeMinutesFromEntry, r.priceMaeClose, r.priceMaeCloseTime, r.priceMaeLow, r.priceMaeLowTime,
      r.principalLossMarked, r.principalLossLiq, r.realizedLoss, r.peakProfit, r.givebackToExit, r.early.first30m,
      r.early.entrySession, r.early.through2, r.early.through5, ...r.preEntryDecline
    ].map(v).join(',')
  );

  return `${cols.join(',')}\n${lines.join('\n')}\n`;
};

const out: Record<string, unknown> = {};
const bms = benchmarks();

for (const key of benchmarkKeys as readonly BenchmarkKey[]) {
  const b = bms[key];
  const t0 = performance.now();
  const r = replay(door, b.subject, evalOptions);
  const ms = performance.now() - t0;
  const L = toLedger(r);
  const rc = reconcile(r, L);
  const target = d24Targets[key];
  const equal = r2(r.rec.net) === target.net && r2(r.rec.dd) === target.dd && r.rec.lots === target.lots;

  if (!equal)
    throw new Error(`${key}: D24 net ${r2(r.rec.net)} / DD ${r2(r.rec.dd)} / lots ${r.rec.lots} ≠ sealed ${target.net} / ${target.dd} / ${target.lots}`);
  log(`${key}: D24 $${r2(r.rec.net)} / DD $${r2(r.rec.dd)} / ${r.rec.lots} lots = sealed (${(ms / 1000).toFixed(2)} s)`);

  const rows = lotRows(door, L, r);
  const summary = summarize(door, r, L);
  // standalone D1 diagnostics: each D1 book alone in the pool (Growth and the other D1 book disabled)
  const standalone: Record<string, unknown> = {};

  for (const only of ['D1:GDX', 'D1:VGT'] as const) {
    const other = only === 'D1:GDX' ? 'D1:VGT' : 'D1:GDX';
    const o: EvalOptions = { enabled: { 'G:GDX': false, 'G:VGT': false, [other]: false } };
    const rs = replay(door, b.subject, o);
    const Ls = toLedger(rs);

    reconcile(rs, Ls);

    const book = rs.books.find((x) => x.book === only)!;
    // to the cent (the pool's lot ledger and the book's own tracker differ by sub-cent arithmetic-order residue)
    const identity = r2(rs.rec.net) === r2(book.standalone.net) && r2(rs.rec.dd) === r2(book.standalone.minuteDd);

    standalone[only] = {
      options: o,
      singleFamilyIdentity: identity, // the pool with one book equals that book's own standalone run, to the cent
      identityResidue: { net: rs.rec.net - book.standalone.net, dd: rs.rec.dd - book.standalone.minuteDd },
      bookStandalone: { net: r2(book.standalone.net), minuteDd: r2(book.standalone.minuteDd), virtualTrades: book.trades.length },
      summary: summarize(door, rs, Ls),
      lots: lotRows(door, Ls, rs)
    };
  }

  const slug = key.replace('/', '-').replace(' ', '-');
  const csvFile = path.join(outDir, `lots-${slug}.csv`);
  const csvSha = writeText(csvFile, csvOf(rows), `S1 ${key} D24 funded-lot ledger (CSV)`);

  out[key] = {
    label: b.label,
    id: b.id,
    provenance: b.provenance,
    subject: b.subject,
    cfg: b.cfg,
    options: evalOptions,
    record: { ...r.rec, net: r2(r.rec.net), dd: r2(r.rec.dd) },
    sealedTarget: target,
    equalToSealed: equal,
    replaySeconds: ms / 1000,
    reconciliation: rc,
    summary,
    lots: rows,
    lotsCsv: { file: rel(csvFile), sha256: csvSha },
    virtualBooks: r.books.map((x) => ({ book: x.book, key: x.key, trades: x.trades.length, standalone: x.standalone })),
    standaloneD1: standalone
  };
}

const record = {
  kind: 'd1-downside-protection S1 baseline (development prefix)',
  purpose,
  door: { name: developmentDoor, sessions: door.sessions, first: door.dates[0], last: door.dates.at(-1), pins },
  targetsSource: { file: rel(d24TargetsSource.file), sha256: sha256File(d24TargetsSource.file) },
  benchmarks: out
};

if (dry) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'baseline.json'), JSON.stringify(record));
  log('S1 dry run written (not sealed)');
} else {
  sealJson(path.join(outDir, 'baseline.json'), record, 'S1 baseline reproduction on D24 (N/original, New L0, standalone D1)');
  log('S1 sealed');
}
