// S1 engineering gates on real development data (PROTOCOL.md §10; brief §10), sealed before S2:
//  G1 policy OFF through the study runner = RC 2's runWithControls2 (books, pool, record, ledger) and the development
//     anchors to the cent; the engine marks rebuilt independently from raw bars (risk-metrics reconcile);
//  G2 instrumentation neutrality: an unreachable threshold reproduces BASE's books, pool and ledger;
//  G3 determinism: sample rows evaluated twice give byte-identical records;
//  G4 causal prefix: every sample row on a development prefix ending 2023-12-29 reproduces the DEV run's decisions,
//     closed trades and restriction events through that date (later bars never change earlier decisions);
//  G5 accounting: Σ lots = net and Σ per-lot window contributions = the window change (analyzeRow throws otherwise),
//     independent MAE / mark reconstruction for every sample row;
//  G6 grid identities; G7 the code digest frozen for S2.
// Outputs only booleans, counts, identities and timings (no performance figure is used).
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { replay, reconcile, toLedger } from '../../src/vg-l0-risk-metrics/engine.ts';
import { resolveDataset } from '../../src/lib/dataset.ts';
import { loadDatasetSessions } from '../../src/lib/evaluation.ts';
import { type Door, doorOf, symDoorOf } from '../../src/vg-d1-growth-joint/data.ts';
import { openDoor } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { runRow } from '../../src/d1-gdx-emergency-protection/run.ts';
import { analyzeRow, baseContextOf, windowsFor } from '../../src/d1-gdx-emergency-protection/analysis.ts';
import { EXPECTED_ROWS, grid, rowById } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { anchors, cents, dataRoot, nOriginal, resultsDir, vOptions } from '../../src/d1-gdx-emergency-protection/context.ts';
import { codeDigest, gitHead, seal } from './common.ts';

const t0 = Date.now();
const door = await openDoor('DEV', 'S1 engineering gates');
const subject = nOriginal();
const wins = windowsFor('DEV', door.to);
const strip = (b: unknown) => {
  const { em, ...rest } = b as Record<string, unknown>;

  void em;
  return rest;
};

// G1
const base = runRow(door, subject, null, vOptions);
const ref = replay(door, { quad: subject.quad, controls: subject.controls }, vOptions);
const refLedger = toLedger(ref);
const g1 = {
  booksEqual: isDeepStrictEqual(base.books.map(strip), ref.books),
  poolEqual: isDeepStrictEqual(base.result, ref.result),
  recordEqual: isDeepStrictEqual(base.rec, ref.rec),
  ledgerEqual: isDeepStrictEqual(base.ledger, refLedger),
  reconcile: reconcile(ref, refLedger),
  anchors: {
    net: cents(base.result.net) === anchors.development.net,
    dd: cents(base.result.dd.max) === anchors.development.dd,
    lots: base.result.lots.length === anchors.development.lots
  }
};

// G2
const neutral = runRow(door, subject, { family: 'AND', tBps: 9999, n: 1, rBps: 100 }, vOptions);
const g2 = {
  gdxTradesEqual: isDeepStrictEqual(neutral.gdx.trades, base.gdx.trades),
  rcEqual: isDeepStrictEqual(neutral.gdx.rc, base.gdx.rc),
  poolEqual: isDeepStrictEqual(neutral.result, base.result),
  ledgerEqual: isDeepStrictEqual(neutral.ledger, base.ledger),
  emergencyExits: neutral.gdx.em.summary.emergencyExits
};

// sample rows: every family, the grid's corners and every T at the 8 % reference
const sample = [
  'E-T0700-NONE', 'E-T0800-NONE', 'E-T1000-NONE', 'E-T0700-STAB-n01', 'E-T0800-STAB-n05', 'E-T1000-STAB-n10',
  'E-T0700-REC-r0100', 'E-T0800-REC-r0400', 'E-T1000-REC-r0800', 'E-T0700-AND-n01-r0100', 'E-T0800-AND-n10-r0800',
  'E-T0750-AND-n03-r0250', 'E-T0700-OR-n10-r0800', 'E-T0800-OR-n01-r0100', 'E-T0925-OR-n05-r0450'
];
const ctx = baseContextOf(base);

// G3 + G5
const g3: Record<string, boolean> = {};
const g5: Record<string, unknown> = {};

for (const id of sample) {
  const row = rowById(id);
  const a = runRow(door, subject, row.policy, vOptions);
  const b = runRow(door, subject, row.policy, vOptions);

  g3[id] = JSON.stringify(analyzeRow(row, a, ctx, wins)) === JSON.stringify(analyzeRow(row, b, ctx, wins));
  g5[id] = reconcile({ door, subject: { quad: subject.quad, controls: subject.controls }, options: a.options, books: a.books, result: a.result, rec: a.rec }, a.ledger);
}

// G4: a development prefix ending 2023-12-29 (the formal development access, its own bounded bytes)
const shortDoor = async (): Promise<Door> => {
  const parts = {} as Record<'GDX' | 'VGT', ReturnType<typeof symDoorOf>>;

  for (const s of ['GDX', 'VGT'] as const) {
    const w = await loadDatasetSessions({ dataset: resolveDataset(s, 'all', dataRoot), startDate: '2016-01-04', endDate: '2023-12-29', warmupSessions: 0, access: 'development' });

    parts[s] = symDoorOf(s, w.history, w.report!.dataSha256!);
  }
  return doorOf(`fixture:d1gep prefix 2023-12-29 GDX ${parts.GDX.dataSha256.slice(0, 12)} VGT ${parts.VGT.dataSha256.slice(0, 12)}`, parts, '2016-01-04', '2023-12-29');
};
const sd = await shortDoor();
const cutT = sd.sym.VGT.ds.sCloseTime[sd.sessions - 1]!;
const g4: Record<string, boolean> = {};

for (const id of ['BASE', ...sample]) {
  const row = rowById(id);
  const full = runRow(door, subject, row.policy, vOptions);
  const part = runRow(sd, subject, row.policy, vOptions);
  const closed = (x: typeof full) => x.gdx.trades.filter((t) => t.fills.length && t.fills.at(-1)!.t <= cutT);
  const lotsBy = (x: typeof full) => x.result.lots.filter((l) => !l.open && l.fills.at(-1)!.t <= cutT).map((l) => [l.book, l.trade.id, l.entryT, l.net]);
  const ev = (x: typeof full) => x.gdx.em.restriction.filter((e) => e.type !== 'restriction open at end' && e.type !== 'arming refused (restriction)' && e.t <= cutT);

  g4[id] =
    isDeepStrictEqual(closed(part), closed(full)) &&
    isDeepStrictEqual(part.gdx.trades.map((t) => t.dT), full.gdx.trades.filter((t) => t.dT <= cutT).map((t) => t.dT)) &&
    isDeepStrictEqual(lotsBy(part), lotsBy(full)) &&
    isDeepStrictEqual(ev(part), ev(full)) &&
    part.result.daily.every((v, i) => v === full.result.daily[i]);
}

// G6 + G7
const g = grid();
const g6 = { rows: g.length, expected: EXPECTED_ROWS, uniqueIds: new Set(g.map((r) => r.id)).size, uniqueEffective: new Set(g.map((r) => r.effective)).size };
const code = codeDigest();
const all = [
  g1.booksEqual, g1.poolEqual, g1.recordEqual, g1.ledgerEqual, ...Object.values(g1.anchors), g2.gdxTradesEqual, g2.rcEqual, g2.poolEqual,
  g2.ledgerEqual, g2.emergencyExits === 0, ...Object.values(g3), ...Object.values(g4), g6.rows === EXPECTED_ROWS, g6.uniqueIds === EXPECTED_ROWS,
  g6.uniqueEffective === EXPECTED_ROWS
];
const record = {
  kind: 'd1gep S1 engineering gates',
  sealedAt: new Date().toISOString(),
  head: gitHead(),
  door: { name: door.name, from: door.from, to: door.to, sessions: door.sessions },
  prefixDoor: { name: sd.name, to: sd.to, sessions: sd.sessions },
  g1,
  g2,
  g3,
  g4,
  g5,
  g6,
  code,
  pass: all.every(Boolean),
  seconds: (Date.now() - t0) / 1000
};

console.log(JSON.stringify({ ...record, code: { digest: code.digest, files: code.files.length } }, null, 1));
if (!record.pass) {
  console.error('engineering gates FAILED');
  process.exit(1);
}
if (process.argv.includes('--seal')) console.log('sealed', seal(path.join(resultsDir, 'engineering', 'gates.json'), record));
