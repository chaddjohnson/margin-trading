// The overlay on a synthetic two-symbol pooled door (brief §4): funded activation; virtual-only activation while another
// book holds the slot; no impact on the other books' virtual state; no double realized loss; repeated episodes; OFF =
// the existing path; determinism. The policy is N/emergency's (AND, 9.75 %, n 1, r 1 %); the controls are N/original's;
// the D1 grids are the RC 1 test grid (10 % dip, 1 % rebound) so the paths stay short and legible.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { type Day, crash, grid, pathOf } from '../../d1-risk-controls/tests/scenarios.ts';
import { fixtureDoorOf } from '../../vg-d1-growth-joint/data.ts';
import type { EvalOptions } from '../../vg-d1-growth-joint/evaluate.ts';
import { replay as rc2Replay } from '../../vg-l0-risk-metrics/engine.ts';
import { booksOfRow, clearFixedBooks } from '../../d1-gdx-emergency-protection/run.ts';
import { runD1BookEmergency } from '../../d1-gdx-emergency-protection/book.ts';
import { runD1BookRc2 } from '../../d1-risk-controls-rc2/book.ts';
import type { D1RiskControls2 } from '../../d1-risk-controls-rc2/config.ts';
import { datasetOf } from '../../d1-risk-controls/tests/fixtures.ts';
import { baseFriction } from '../../vg-d1-growth-joint/books.ts';
import { overlayReplay } from '../engine.ts';
import { emergencyLedgerOf, ledgerInWindow } from '../ledger.ts';
import { nEmergency } from '../portfolio.ts';

const flat = (p: number, n = 3) => Array.from({ length: n }, () => p);
const n = nEmergency();
const controls = n.base.cfg!.controls!;
const base = { quad: { ...n.subject.base.quad, d1: { GDX: grid(), VGT: grid() } }, controls };
const options: EvalOptions = { enabled: { 'G:GDX': false, 'G:VGT': false } };
// VGT flat (never trades) / VGT dips one session before GDX and then holds the slot in profit to the end
const vgtFlat: Day[] = crash.map(() => flat(100));
const vgtHolds: Day[] = [
  flat(100),
  flat(100),
  flat(100),
  { open: 95, closes: [95, 89.5, 89, 90, 90.5] },
  ...Array.from({ length: crash.length - 4 }, (_, i) => flat(91 + i * 0.3))
];
const doorOf = (label: string, vgt: Day[]) => fixtureDoorOf(label, { GDX: pathOf(crash), VGT: pathOf(vgt) });
const run = (door: ReturnType<typeof doorOf>, on: boolean) =>
  overlayReplay(door, { base, overlay: on ? n.overlay : null }, { purpose: 'parity-test', options });
const book = (x: ReturnType<typeof run>, b: string) => x.books.find((y) => y.book === b)!;
const stripEm = <T extends object>(b: T) => {
  const { em, ...rest } = b as T & { em?: unknown };

  void em;
  return rest;
};

test('OFF is the existing path exactly; the study engine with no policy equals it on a pooled door', () => {
  for (const vgt of [vgtFlat, vgtHolds]) {
    const door = doorOf('nem-off', vgt);
    const off = run(door, false);
    const ref = rc2Replay(door, base, options);

    assert.ok(
      isDeepStrictEqual(
        { ...off, overlay: undefined, gdx: undefined, purpose: undefined },
        { ...ref, overlay: undefined, gdx: undefined, purpose: undefined }
      )
    );
    clearFixedBooks();
    const s = booksOfRow(door, { id: 't', cfg: null, quad: base.quad, controls } as never, null, options);

    clearFixedBooks();
    assert.ok(
      isDeepStrictEqual(s.books.map(stripEm), ref.books),
      'the study engine with policy null differs from RC 2'
    );
  }
});

test('funded activation: the funded lot is sold by the emergency exit itself — one sale, one realized loss — and arms the restriction', () => {
  const door = doorOf('nem-funded', vgtFlat);
  const off = run(door, false);
  const on = run(door, true);
  const L = emergencyLedgerOf(on);
  const gdxLots = on.result.lots.filter((l) => l.book === 'D1:GDX');

  assert.equal(L.counts.emergencyExits, 2);
  assert.equal(L.counts.funded, 2);
  assert.equal(L.counts.virtualOnly, 0);
  assert.equal(L.counts.restrictionActivations, 2); // repeated episodes
  assert.equal(L.counts.fromFunded, 2);
  assert.equal(L.counts.releases, 2);
  for (const e of L.exits) {
    const lot = gdxLots.find((l) => l.id === e.lot)!;
    const v = book(on, 'D1:GDX').trades.find((t) => t.id === e.trade)!;

    assert.equal(e.scope, 'funded');
    assert.equal(lot.trade.id, e.trade);
    assert.equal(lot.fills.length, 1, 'exactly one sale of the funded lot');
    assert.equal(lot.fills[0]!.reason, e.reason);
    assert.equal(lot.fills[0]!.raw, e.fillRaw);
    assert.equal(lot.fills[0]!.t, v.fills[0]!.t);
    assert.ok(Math.abs(lot.net - v.vNet) < 1e-9, 'the funded lot is its virtual trade at the same $100,000 principal');
  }
  // the gap exit realizes MORE than the threshold (a stop is not a loss cap); the level exit exactly the threshold
  const [gap, low] = L.exits;

  assert.equal(gap!.kind, 'gap');
  assert.equal(gap!.fillRaw, door.sym.GDX.ds.bOpen[door.sym.GDX.ds.sBarStart[door.dates.indexOf(gap!.session)]!]);
  assert.ok(gap!.lossAtFill > 0.0975 && gap!.fundedNet! < -9750);
  assert.equal(low!.kind, 'low');
  assert.equal(low!.fillRaw, low!.level);
  assert.equal(Math.round(low!.fundedNet! * 100) / 100, -9750);
  assert.ok(-low!.fundedNet! * 10000 >= 975 * 100_000);
  // no double realized loss: realized = Σ fills; the only GDX sales are the funded lots' single fills
  const realized = on.result.lots.reduce((a, l) => a + l.fills.reduce((b, f) => b + f.net, 0), 0);

  assert.ok(Math.abs(realized - on.result.realized) < 1e-6);
  // the restriction prevents the incumbent's re-entry of 2021-03-11 (released at that close; eligible 2021-03-12)
  assert.ok(book(off, 'D1:GDX').trades.some((t) => door.dates[t.dS] === '2021-03-11'));
  assert.ok(!book(on, 'D1:GDX').trades.some((t) => door.dates[t.dS] === '2021-03-11'));
  assert.equal(L.episodes[0]!.released!.date, '2021-03-11');
  assert.equal(L.episodes[0]!.released!.eligibleFrom, '2021-03-12');
  assert.deepEqual(
    L.episodes[0]!.refusals.map((r) => r.date),
    ['2021-03-10', '2021-03-11']
  );
  // D1·VGT's virtual book is untouched
  assert.deepEqual(book(on, 'D1:VGT'), book(off, 'D1:VGT'));
});

test('virtual-only activation while D1·VGT holds the slot: nothing funded is sold, the portfolio is unchanged, the restriction is armed', () => {
  const door = doorOf('nem-virtual', vgtHolds);
  const off = run(door, false);
  const on = run(door, true);
  const L = emergencyLedgerOf(on);

  assert.equal(on.result.lots.filter((l) => l.book === 'D1:GDX').length, 0);
  assert.equal(L.counts.emergencyExits, 2);
  assert.equal(L.counts.virtualOnly, 2);
  assert.equal(L.counts.funded, 0);
  assert.equal(L.counts.fromVirtualOnly, 2);
  for (const e of L.exits) {
    assert.equal(e.scope, 'virtual');
    assert.equal(e.lot, null);
    assert.equal(e.fundedNet, null);
    assert.match(e.allocator, /^refused: slot occupied \(held by D1:VGT lot 1/);
    assert.match(e.note, /^VIRTUAL ONLY/);
  }
  for (const p of L.episodes) assert.equal(p.armed.scope, 'virtual');
  // the funded ledger, the marks and every other book are identical to OFF: a virtual exit sells nothing
  assert.deepEqual(on.result.lots, off.result.lots);
  assert.deepEqual(on.result.markChanges, off.result.markChanges);
  assert.deepEqual(Array.from(on.result.daily), Array.from(off.result.daily));
  assert.equal(on.result.realized, off.result.realized);
  assert.deepEqual(book(on, 'D1:VGT'), book(off, 'D1:VGT'));
  // the D1·GDX virtual book itself changed (it is restricted)
  assert.notDeepEqual(book(on, 'D1:GDX').trades, book(off, 'D1:GDX').trades);
});

test('reporting windows restrict the ledger without changing the run; determinism', () => {
  const door = doorOf('nem-window', vgtFlat);
  const a = run(door, true);
  const b = run(door, true);

  assert.deepEqual(emergencyLedgerOf(a), emergencyLedgerOf(b));
  assert.deepEqual(a.result, b.result);

  const L = emergencyLedgerOf(a);
  const w = ledgerInWindow(L, '2021-03-12', door.to);

  assert.deepEqual(w.window, { from: '2021-03-12', to: door.to });
  assert.equal(w.counts.emergencyExits, 1); // the second exit (2021-03-18) only
  assert.equal(w.counts.restrictionActivations, 1);
  assert.equal(w.exits[0]!.session, '2021-03-18');
  assert.equal(ledgerInWindow(L, door.from, door.to).counts.emergencyExits, L.counts.emergencyExits);
});

test('precedence: a gap through an ACTIVE trailing stop and the emergency level keeps the trailing-stop exit and arms nothing', () => {
  // a dip-buy at ~90 (day 5), a rise to 98 (the net-profit trailing stop becomes active), then a gap to 78 — below the
  // 9.75 % level (~81.7) and below the trailing stop: RC 1's precedence keeps the active trailing stop's opening print
  const days: Day[] = [
    ...crash.slice(0, 5),
    { open: 91, closes: [93, 96, 98] },
    { open: 78, closes: [78, 77] },
    flat(77),
    flat(77)
  ];
  const ds = datasetOf(pathOf(days));
  const opts = { armStart: 0, accountingStart: 0, endIndex: ds.sessionCount - 1, friction: baseFriction };
  const gdxControls = controls.books['D1:GDX'] as D1RiskControls2;
  const on = runD1BookEmergency(ds, 'GDX', grid(), gdxControls, n.overlay.policy, opts);
  const off = runD1BookRc2(ds, 'GDX', grid(), gdxControls, opts);
  const t = on.trades[0]!;

  assert.equal(t.fills[0]!.reason, 'trailing stop gap');
  assert.equal(t.fills[0]!.raw, 78);
  assert.deepEqual(on.trades, off.trades);
  assert.equal(on.em.summary.emergencyExits, 0);
  assert.equal(on.em.summary.restrictionActivations, 0);
  assert.ok(on.em.trades[0]!.activeSessions > 0, 'the emergency stop was active on that session');
  // the gap went through the level: had the trailing stop not been active, it would have been an emergency exit
  assert.ok(78 <= on.em.trades[0]!.lastActiveLevel!);
});
