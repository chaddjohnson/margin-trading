// margin-replay on the real VGT/GDX minute data (skipped when the local files do not reach a case's end date): the sealed
// research-window figures and lots, the earlier CLI evidence of the N/emergency integration, open positions marked at a
// profit and at a loss, repeatability, and the fail-closed data paths. Run from the repository root (the engine reads its
// configuration relative to it), e.g. `npm test` or `node --no-maglev --experimental-transform-types --test <this file>`.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { commonCompleteEndpoint } from '../../../src/lib/canonicalPrefix.ts';
import { EXIT, ReplayError, parseArgs } from '../args.ts';
import { type ReplayResult, runReplay, summaryOf } from '../run.ts';

process.env.GPU_POLICY_PURPOSE ??= 'parity-test';

const endpoint = (() => {
  try {
    return commonCompleteEndpoint(['VGT', 'GDX'], 'data').endpoint;
  } catch {
    return null;
  }
})();
const needs = (date: string) => (endpoint !== null && endpoint >= date ? false : `the local VGT/GDX data do not reach ${date} (latest common: ${endpoint})`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'margin-replay-realdata-test-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const run = (variant: string, to: string, extra: string[] = []) => runReplay(parseArgs([variant, '--to', to, '--no-out', ...extra]));
const r2 = (x: number) => Math.round(x * 100) / 100;
const code = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    assert.ok(e instanceof ReplayError, String(e));
    return e.code;
  }
  return 'no error';
};
const totalsOf = (x: ReplayResult) => {
  const t = x.accounting.totals;

  return { combined: r2(t.combinedNet), realized: r2(t.realizedNet), unrealized: r2(t.netUnrealized), dd: r2(x.main.r.rec.dd), lots: x.main.L.lots.length };
};

// research/vg-l0-risk-metrics/results/tables/trades.csv: the sealed N/original lots through 2026-10-30
const sealedLots = () => {
  const [head, ...rows] = fs.readFileSync('research/vg-l0-risk-metrics/results/tables/trades.csv', 'utf8').trim().split('\n');
  const cols = head!.split(',');

  return rows
    .map((r) => Object.fromEntries(r.split(',').map((v, i) => [cols[i]!, v])))
    .filter((r) => r.subject === 'N/original');
};

test('N/original through 2026-10-30 equals the sealed figures and every sealed lot (lot 44 open at a loss)', { skip: needs('2026-10-30') }, async () => {
  const x = await run('N/original', '2026-10-30');
  const sealed = sealedLots();

  // realized: the unrounded engine sum (488,265.48); the sealed lot rows, each rounded to cents, sum to 488,265.49
  assert.deepEqual(totalsOf(x), { combined: 482_700.73, realized: 488_265.48, unrealized: -5_564.76, dd: 20_385.99, lots: 44 });
  assert.ok(Math.abs(sealed.filter((s) => s.open === 'false').reduce((a, s) => a + Number(s.net), 0) - x.accounting.totals.realizedNet) <= 43 * 0.005);
  assert.equal(x.full?.r.rec.net !== undefined && r2(x.full.r.rec.net), 482_700.73);
  assert.equal(x.trajectory?.identical, true);
  assert.equal(sealed.length, 44);

  const closed = new Map(x.accounting.closed.map((t) => [t.trade, t]));
  const open = new Map(x.accounting.open.map((t) => [t.trade, t]));

  assert.equal(closed.size + open.size, 44);
  for (const s of sealed) {
    const id = Number(s.id);
    const c = closed.get(id);
    const o = open.get(id);
    const t = c ?? o;

    assert.ok(t, `lot ${id}`);
    assert.equal(t.bookKey, s.book, `lot ${id} book`);
    assert.equal(t.entryEt.slice(0, 10), s.entry, `lot ${id} entry`);
    assert.equal(o !== undefined, s.open === 'true', `lot ${id} open`);
    if (c) {
      assert.equal(c.exitEt.slice(0, 10), s.exit, `lot ${id} exit`);
      assert.equal(c.exitReason, s.reason, `lot ${id} reason`);
      assert.equal(r2(c.netPnl), Number(s.net), `lot ${id} net`);
      assert.equal(r2(c.mae ?? NaN), Number(s.canonicalMae), `lot ${id} MAE`);
    }
    if (o) {
      assert.equal(r2(o.netUnrealized), Number(s.net), `open lot ${id} net`);
      assert.equal(r2(o.maeToDate ?? NaN), Number(s.canonicalMae), `open lot ${id} MAE`);
    }
  }

  const o = x.accounting.open[0]!;

  assert.equal(x.accounting.open.length, 1);
  assert.deepEqual([o.trade, o.bookKey, o.markEt, o.staleMark], [44, 'D1:GDX', '2026-10-30 16:00 ET', false]);
  assert.ok(o.netUnrealized < 0);
});

test('an open position marked at a profit: lot 44 at the 2026-10-28 close is its sealed peak profit', { skip: needs('2026-10-30') }, async () => {
  const x = await run('N/original', '2026-10-28');
  const lot44 = sealedLots().find((r) => r.id === '44')!;
  const o = x.accounting.open[0]!;

  assert.equal(lot44.peakDate, '2026-10-28');
  assert.equal(x.accounting.open.length, 1);
  assert.equal(o.trade, 44);
  assert.equal(r2(o.netUnrealized), Number(lot44.peakProfit)); // 2,917.79
  assert.equal(r2(o.liquidationNetUnrealized), Number(lot44.peakProfitLiq)); // 2,866.26
  assert.ok(Math.abs(o.grossUnrealized - o.entryCostOpenShares - o.accruedFinancing - o.netUnrealized) < 1e-6);
  assert.equal(r2(x.accounting.totals.combinedNet), r2(x.accounting.totals.realizedNet + o.netUnrealized));

  // repeatability: the same request gives a byte-identical summary
  const y = await run('N/original', '2026-10-28');

  assert.equal(JSON.stringify(summaryOf(y)), JSON.stringify(summaryOf(x)));
});

test('N/emergency equals the integration evidence (2024-12-31, 2026-10-30, 2026-11-20 open at a loss, 2026-12-01)', { skip: needs('2026-12-01') }, async () => {
  const want: Record<string, ReturnType<typeof totalsOf>> = {
    '2024-12-31': { combined: 388_031.02, realized: 388_031.02, unrealized: 0, dd: 19_459.83, lots: 32 },
    '2026-10-30': { combined: 481_378.6, realized: 486_943.36, unrealized: -5_564.76, dd: 21_550.66, lots: 44 },
    '2026-11-20': { combined: 480_493.03, realized: 482_676.84, unrealized: -2_183.82, dd: 21_550.66, lots: 46 },
    '2026-12-01': { combined: 482_155.86, realized: 482_155.86, unrealized: 0, dd: 21_550.66, lots: 46 }
  };

  for (const [to, w] of Object.entries(want)) {
    const x = await run('N/emergency', to);

    assert.deepEqual(totalsOf(x), w, to);
    assert.ok(x.emergency, to);
    assert.deepEqual(
      x.accounting.closed.filter((t) => t.emergencyExit).map((t) => t.trade),
      x.emergency!.exits.filter((e) => e.scope === 'funded').map((e) => e.lot),
      to
    );
  }
});

test('N/original through 2026-12-01 equals the integration evidence', { skip: needs('2026-12-01') }, async () => {
  assert.deepEqual(totalsOf(await run('N/original', '2026-12-01')), { combined: 477_002.83, realized: 477_002.83, unrealized: 0, dd: 25_794.56, lots: 46 });
});

test('a date without a session means the session before it', { skip: needs('2026-10-30') }, async () => {
  const x = await run('N/original', '2026-10-25'); // Sunday

  assert.equal(x.effectiveEnd, '2026-10-23');
  assert.equal(x.main.door.dates.at(-1), '2026-10-23');
});

test('fail closed: an end beyond the local data, a dataset manifest of other files, a bad end date', { skip: endpoint === null ? 'no local VGT/GDX data' : false }, async () => {
  const beyond = new Date(Date.parse(`${endpoint}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);

  assert.equal(await code(() => run('N/original', beyond)), EXIT.data);
  assert.equal(await code(() => run('N/original', '2015-12-31')), EXIT.usage);

  const manifest = path.join(tmp, 'MANIFEST.json');

  fs.writeFileSync(
    manifest,
    JSON.stringify({ kind: 'margin-replay dataset', id: 'other', symbols: { VGT: { bytes: 1, sha256: '0'.repeat(64) }, GDX: { bytes: 1, sha256: '0'.repeat(64) } } })
  );
  assert.equal(await code(() => run('N/original', '2016-03-01', ['--manifest', manifest])), EXIT.data);
  fs.writeFileSync(manifest, '{ not json');
  assert.equal(await code(() => run('N/original', '2016-03-01', ['--manifest', manifest])), EXIT.data);
});
