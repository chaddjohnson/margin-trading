// N/emergency on the real canonical VGT/GDX files (skipped without the git-ignored data): the research window equals the
// sealed study figures; the sealed-form outcome regression (the study's own analysis of the production replay hashes to
// the sealed per-row detail); OFF equals N/original's sealed figures; a custom endpoint inside the November episode
// leaves the restriction open; a shorter run is a causal prefix of the longer one; an isolated window starts flat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { analyzeRow, baseContextOf, windowsFor } from '../../d1-gdx-emergency-protection/analysis.ts';
import { nOriginal, vOptions } from '../../d1-gdx-emergency-protection/context.ts';
import { rowById } from '../../d1-gdx-emergency-protection/policy.ts';
import { type RowRun, clearFixedBooks, runRow } from '../../d1-gdx-emergency-protection/run.ts';
import { openPlanDoor, planManualRun, researchPlan } from '../../manual-eval/execute.ts';
import { repoRoot } from '../../vg-d1-growth-joint/context.ts';
import { toLedger } from '../../vg-l0-risk-metrics/engine.ts';
import { overlayReplay } from '../engine.ts';
import { emergencyLedgerOf } from '../ledger.ts';
import { nEmergency, studyRowFigures } from '../portfolio.ts';

const hasData = ['VGT', 'GDX'].every((s) => {
  const f = path.join(repoRoot, 'data', s, 'data.csv');

  return fs.existsSync(f) && fs.statSync(f).size > 0;
});
const r2 = (x: number) => Math.round(x * 100) / 100;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const identityKeys = new Set([
  'stageKey',
  'stage',
  'stress',
  'code',
  'ms',
  'id',
  'index',
  'family',
  'tBps',
  'n',
  'rBps',
  'effective'
]);
const pinnedVal = () =>
  new Map(
    fs
      .readFileSync(
        path.join(repoRoot, 'research/d1-gdx-emergency-protection/results/validation/row-detail-map-VAL.csv'),
        'utf8'
      )
      .trim()
      .split('\n')
      .slice(1)
      .map((l) => l.split(',') as [string, string])
  );

test(
  'research window: N/emergency = the sealed study row, N/original (OFF) = its sealed figures; sealed-form detail hashes',
  { skip: !hasData, timeout: 600_000 },
  async () => {
    const door = await openPlanDoor(researchPlan(), 'n-emergency real-data test');
    const p = nEmergency();
    const f = studyRowFigures();
    const on = overlayReplay(door, p.subject, { purpose: 'parity-test', boundaries: ['2024-12-31'] });
    const off = overlayReplay(
      door,
      { base: p.subject.base, overlay: null },
      { purpose: 'parity-test', boundaries: ['2024-12-31'] }
    );

    assert.equal(String(r2(on.rec.net)), f.validation.hist_net);
    assert.equal(String(r2(on.rec.dd)), f.validation.hist_dd);
    assert.equal(String(on.rec.lots), f.validation.hist_lots);
    assert.equal(String(r2(on.result.periods[0]!.equity)), f.development.dev_net);
    assert.equal(String(r2(on.result.net - on.result.periods[0]!.equity)), f.validation.val_change);
    assert.equal(String(r2(on.result.periods[0]!.dd.max)), f.validation.val_resetDd);
    assert.deepEqual([r2(off.rec.net), r2(off.rec.dd), off.rec.lots], [482700.73, 20385.99, 44]);
    assert.equal(off.rec.signature, '54d1c2e07c2dbbfd'); // N/original's catalog / risk-metrics signature, unchanged

    const L = emergencyLedgerOf(on);

    assert.deepEqual(
      L.exits.map((e) => [e.trade, e.scope, e.lot, e.session, e.kind]),
      [
        [27, 'virtual', null, '2022-07-05', 'low'],
        [43, 'funded', 40, '2026-07-17', 'gap']
      ]
    );
    assert.equal(r2(L.exits[1]!.fundedNet!), -10436.07); // the gap made the loss larger than 9.75 %
    assert.deepEqual(
      L.episodes.map((e) => [
        e.armed.date,
        e.armed.scope,
        e.refusals.map((r) => r.date).join(' '),
        e.released?.date,
        e.released?.eligibleFrom
      ]),
      [
        ['2022-07-05', 'virtual', '2022-07-06 2022-07-07', '2022-07-07', '2022-07-08'],
        ['2026-07-17', 'funded', '2026-07-20', '2026-07-20', '2026-07-21']
      ]
    );

    // the sealed-form regression: the study's own analysis of THIS production replay = the sealed validation details
    clearFixedBooks();
    const baseRun = runRow(
      door,
      nOriginal(),
      null,
      vOptions,
      windowsFor('VAL', door.to)
        .filter((w) => w.from !== null)
        .map((w) => w.from!)
    );
    const ctx = baseContextOf(baseRun);
    const windows = windowsFor('VAL', door.to);
    const boundaries = [...new Set(windows.filter((w) => w.from !== null).map((w) => w.from!))];
    const on2 = overlayReplay(door, p.subject, { purpose: 'parity-test', boundaries });
    const run: RowRun = {
      door,
      options: on2.options,
      books: on2.books,
      gdx: on2.gdx!,
      result: on2.result,
      rec: on2.rec,
      ledger: toLedger(on2)
    };
    const studyDoorName = 'fixture:d1gep VAL GDX 77dba9b21c4b VGT 2ee06310f2fa';
    const pinned = pinnedVal();

    for (const [id, x] of [
      ['BASE', baseRun],
      ['E-T0975-AND-n01-r0100', run]
    ] as const) {
      const rec = analyzeRow(rowById(id), x, ctx, windows) as unknown as Record<string, unknown>;
      const d = Object.fromEntries(Object.entries(rec).filter(([k]) => !identityKeys.has(k)));

      d.door = { ...(d.door as object), name: studyDoorName };
      assert.equal(
        sha(JSON.stringify(d)),
        pinned.get(id),
        `${id}: the detail differs from the sealed validation record`
      );
    }
    clearFixedBooks();
  }
);

test(
  'custom endpoint inside the November episode: the restriction is open at the end; the shorter run is a causal prefix',
  { skip: !hasData, timeout: 600_000 },
  async () => {
    const p = nEmergency();
    const short = planManualRun(
      { mode: 'custom', from: '2016-01-04', to: '2026-11-20', execution: 'continuous' },
      'continuous'
    );
    const long = planManualRun(
      { mode: 'custom', from: '2016-01-04', to: '2026-12-01', execution: 'continuous' },
      'continuous'
    );
    const dS = await openPlanDoor(short, 'n-emergency real-data test');
    const dL = await openPlanDoor(long, 'n-emergency real-data test');
    const a = overlayReplay(dS, p.subject, { purpose: 'parity-test' });
    const b = overlayReplay(dL, p.subject, { purpose: 'parity-test' });
    const La = emergencyLedgerOf(a);
    const Lb = emergencyLedgerOf(b);
    const nov = La.episodes.at(-1)!;

    assert.equal(nov.armed.date, '2026-11-18');
    assert.equal(nov.armed.scope, 'funded');
    assert.equal(nov.released, null);
    assert.deepEqual([nov.openAtEnd?.date, nov.openAtEnd?.ageSessions], ['2026-11-20', 2]);
    assert.equal(La.counts.openAtEnd, true);
    // causality: everything the short run decided equals the long run's
    assert.deepEqual(
      La.exits,
      Lb.exits.filter((e) => e.session <= '2026-11-20')
    );
    assert.deepEqual(La.episodes.slice(0, -1), Lb.episodes.slice(0, La.episodes.length - 1));
    assert.deepEqual(
      nov.refusals,
      Lb.episodes[La.episodes.length - 1]!.refusals.filter((r) => r.date <= '2026-11-20')
    );
    const closed = (x: typeof a) =>
      x.result.lots
        .filter((l) => !l.open)
        .map((l) => [l.book, l.trade.id, l.entryT, l.fills.map((f) => [f.t, f.raw, f.reason, f.net])]);

    assert.deepEqual(closed(a), closed(b).slice(0, closed(a).length));
    // the long run releases at the 2026-11-23 close (no new low that session AND close ≥ low × 1.01)
    const rel = Lb.episodes.at(-1)!.released!;

    assert.deepEqual(
      [rel.date, rel.reason, rel.S, rel.eligibleFrom],
      ['2026-11-23', 'stability and recovery', 1, '2026-11-24']
    );
    assert.ok(rel.close * 10000 >= rel.low * 10100);
    assert.deepEqual([r2(b.rec.net), r2(b.rec.dd), b.rec.lots], [482155.86, 21550.66, 46]);
  }
);

test(
  'an isolated (cold-start) window runs flat from its first session with the overlay',
  { skip: !hasData, timeout: 600_000 },
  async () => {
    const p = nEmergency();
    const plan = planManualRun(
      { mode: 'custom', from: '2026-11-02', to: '2026-12-01', execution: 'isolated' },
      'isolated'
    );
    const door = await openPlanDoor(plan, 'n-emergency real-data test');
    const x = overlayReplay(door, p.subject, { purpose: 'parity-test' });
    const L = emergencyLedgerOf(x);

    assert.equal(door.from, '2026-11-02');
    assert.ok(x.result.lots.every((l) => l.entryS >= 0 && door.dates[l.entryS]! >= '2026-11-02'));
    assert.equal(L.run.from, '2026-11-02');
    assert.ok(L.exits.every((e) => e.session >= '2026-11-02'));
  }
);
