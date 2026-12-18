// margin-replay: the trade/position/summary accounting on synthetic canonical ledgers (closed trades, a positive and a
// negative open position, a partial exit, reconciliation failures, stale marks, the one-slot rule, emergency exits).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AccountingError, type AccountingInput, account } from '../accounting.ts';
import type { Fill, Ledger, LotLedger, LotMark } from '../../../src/vg-l0-risk-metrics/ledger.ts';

const COST_BPS = 5;
const RATE = 0.11;
const NOTIONAL = 100_000;
const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09'];
const at = (d: string, hhmm: string) => Date.parse(`${d}T${hhmm}:00-05:00`) / 1000; // EST
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

interface ExitSpec {
  date: string;
  time: string;
  raw: number;
  fraction: number; // of the original shares
  reason: string;
}

// A canonical lot (src/vg-l0-risk-metrics/ledger.ts conventions): 5 bps per side, 11 % simple interest on the
// outstanding principal by calendar day; open lots marked at the last close without any exit cost.
const lotOf = (id: number, book: string, entryDate: string, entryRaw: number, exits: ExitSpec[], mark?: { date: string; price: number; lowest?: number }): LotLedger => {
  const symbol = book.split(':')[1]!;
  const entryPrice = entryRaw * (1 + COST_BPS / 10_000);
  const shares0 = NOTIONAL / entryPrice;
  const entryT = at(entryDate, '09:35');
  let left = shares0;
  const fills: Fill[] = exits.map((e) => {
    const shares = shares0 * e.fraction;
    const price = e.raw * (1 - COST_BPS / 10_000);
    const principal = shares * entryPrice;
    const interest = principal * RATE * (days(entryDate, e.date) / 365);
    const proceeds = shares * price;

    left -= shares;
    return {
      t: at(e.date, e.time),
      date: e.date,
      raw: e.raw,
      price,
      partial: left > 1e-9,
      shares,
      principal,
      interest,
      proceeds,
      net: proceeds - principal - interest,
      reason: e.reason
    };
  });
  const realized = fills.reduce((s, f) => s + f.net, 0);
  const open = left > 1e-9;
  const marks: LotMark[] = [];

  if (open) {
    const m = mark!;
    const principal = left * entryPrice;
    const interest = principal * RATE * (days(entryDate, m.date) / 365);
    const pnl = realized + left * m.price - principal - interest;

    if (m.lowest !== undefined) marks.push({ t: entryT + 60, date: entryDate, price: m.lowest, shares: left, principal, interest: 0, realized, pnl: realized + left * m.lowest - principal, liq: 0 });
    marks.push({ t: at(m.date, '16:00'), date: m.date, price: m.price, shares: left, principal, interest, realized, pnl, liq: pnl - (left * m.price * COST_BPS) / 10_000 });
  }

  const net = open ? marks.at(-1)!.pnl : realized;
  const costs = shares0 * (entryPrice - entryRaw) + fills.reduce((s, f) => s + f.shares * (f.raw - f.price), 0);
  const interest = fills.reduce((s, f) => s + f.interest, 0) + (open ? marks.at(-1)!.interest : 0);

  return {
    id,
    book,
    symbol,
    kind: 'test setup',
    principal0: NOTIONAL,
    shares0,
    entryT,
    entryDate,
    entryRaw,
    entryPrice,
    fills,
    open,
    net,
    interest,
    costs,
    canonicalMae: Math.min(net, ...marks.map((k) => k.pnl)),
    marks
  };
};

const inputOf = (lots: LotLedger[], over: Partial<AccountingInput> = {}): AccountingInput => {
  const endDate = dates.at(-1)!;
  const L: Ledger = { lots, startT: at(dates[0]!, '09:30'), endT: at(endDate, '16:00'), endDate, costBps: COST_BPS, rate: RATE, budget: NOTIONAL };
  const realized = lots.reduce((s, l) => s + l.fills.reduce((a, f) => a + f.net, 0), 0);
  const net = lots.reduce((s, l) => s + l.net, 0);
  const r2 = (x: number) => Math.round(x * 100) / 100;

  return {
    ledger: L,
    dates,
    engine: { net, realized, unrealized: net - realized, dd: 0 },
    period: {
      net: r2(net),
      realizedPnl: r2(realized),
      unrealizedAtEnd: r2(net - realized),
      interest: r2(lots.reduce((s, l) => s + l.interest, 0)),
      costs: r2(lots.reduce((s, l) => s + l.costs, 0)),
      grossTradingPnl: 0
    },
    lastBarOf: (_s, d) => at(d, '15:59'),
    ...over
  };
};

const closedA = () => lotOf(1, 'G:VGT', '2026-12-01', 100, [{ date: '2026-12-03', time: '11:00', raw: 104, fraction: 1, reason: 'trailing stop' }]);
const closedB = () => lotOf(2, 'D1:GDX', '2026-12-04', 50, [{ date: '2026-12-07', time: '09:30', raw: 48, fraction: 1, reason: 'protective stop gap' }]);

test('closed trades: gross − costs − financing = net, chronological, with the cumulative realized net', () => {
  const A = account(inputOf([closedB(), closedA()]));

  assert.deepEqual(A.closed.map((t) => t.trade), [1, 2]);
  for (const t of A.closed) {
    assert.ok(Math.abs(t.grossPnl - t.costs - t.financing - t.netPnl) < 1e-9);
    assert.equal(t.notional, NOTIONAL);
    assert.ok(Math.abs(t.returnPct - (t.netPnl / NOTIONAL) * 100) < 1e-12);
  }
  // lot 1: +4 % on raw prices, 2 calendar days of 11 % interest, 5 bps a side
  const t1 = A.closed[0]!;
  const shares = NOTIONAL / (100 * 1.0005);

  assert.ok(Math.abs(t1.grossPnl - shares * 4) < 1e-9);
  assert.ok(Math.abs(t1.financing - (NOTIONAL * 0.11 * 2) / 365) < 1e-9);
  assert.ok(Math.abs(t1.costs - shares * (100 * 0.0005 + 104 * 0.0005)) < 1e-9);
  assert.equal(t1.book, 'Growth');
  assert.equal(t1.holdingSessions, 3);
  assert.equal(A.closed[1]!.book, 'D1');
  assert.ok(Math.abs(A.closed[1]!.cumulativeRealizedNet - (A.closed[0]!.netPnl + A.closed[1]!.netPnl)) < 1e-9);
  assert.equal(A.open.length, 0);
  assert.equal(A.totals.netUnrealized, 0);
  assert.ok(Math.abs(A.totals.combinedNet - A.totals.realizedNet) < 1e-9);
});

for (const [name, markPrice] of [
  ['positive', 53],
  ['negative', 47]
] as const)
  test(`an open position (${name}) is marked at the last close, never closed, with no hypothetical exit cost`, () => {
    const openLot = lotOf(3, 'D1:GDX', '2026-12-08', 50, [], { date: '2026-12-09', price: markPrice, lowest: 46.5 });
    const A = account(inputOf([closedA(), openLot]));
    const o = A.open[0]!;
    const shares = NOTIONAL / (50 * 1.0005);
    const accrued = (NOTIONAL * 0.11 * 1) / 365;

    assert.equal(A.closed.length, 1);
    assert.equal(A.open.length, 1);
    assert.ok(Math.abs(o.grossUnrealized - shares * (markPrice - 50)) < 1e-9);
    assert.ok(Math.abs(o.accruedFinancing - accrued) < 1e-9);
    assert.ok(Math.abs(o.entryCostOpenShares - shares * 50 * 0.0005) < 1e-9);
    assert.ok(Math.abs(o.netUnrealized - (shares * markPrice - NOTIONAL - accrued)) < 1e-9);
    assert.equal(Math.sign(o.netUnrealized), name === 'positive' ? 1 : -1);
    assert.ok(Math.abs(o.liquidationNetUnrealized - (o.netUnrealized - o.hypotheticalExitCost)) < 1e-9);
    assert.ok(o.hypotheticalExitCost > 0);
    assert.equal(o.staleMark, false);
    assert.equal(o.markEt, '2026-12-09 16:00 ET');
    assert.equal(o.lastBarEt, '2026-12-09 15:59 ET');
    assert.ok(Math.abs(A.totals.combinedNet - (A.totals.realizedNet + A.totals.netUnrealized)) < 1e-9);
    assert.ok(Math.abs(A.totals.netUnrealized - o.netUnrealized) < 1e-9);
    assert.ok(Math.abs(A.totals.realizedNet - A.closed[0]!.netPnl) < 1e-9);
    assert.ok(o.maeToDate! <= Math.min(0, o.netUnrealized));
    // breakdowns reconcile to the totals
    for (const list of Object.values(A.breakdowns))
      assert.ok(Math.abs(list.reduce((s, b) => s + b.combinedNet, 0) - A.totals.combinedNet) < 1e-9);
    assert.deepEqual(A.breakdowns.bySymbol.map((b) => [b.key, b.closedTrades, b.openPositions]), [['GDX', 0, 1], ['VGT', 1, 0]]);
  });

test('a partial exit of a still-open lot is realized; its remainder is unrealized', () => {
  const lot = lotOf(4, 'D1:VGT', '2026-12-02', 200, [{ date: '2026-12-04', time: '10:00', raw: 210, fraction: 0.5, reason: 'profit target (partial)' }], {
    date: '2026-12-09',
    price: 205
  });
  const A = account(inputOf([lot]));
  const o = A.open[0]!;

  assert.equal(A.closed.length, 0);
  assert.ok(o.realizedFromPartialExits > 0);
  assert.ok(Math.abs(A.totals.realizedNet - lot.fills[0]!.net) < 1e-9);
  assert.ok(Math.abs(A.totals.combinedNet - lot.net) < 1e-9);
  assert.ok(Math.abs(o.shares - lot.shares0 / 2) < 1e-9);
});

test('inconsistent accounting fails closed', () => {
  const base = inputOf([closedA(), closedB()]);

  assert.throws(() => account({ ...base, engine: { ...base.engine, net: base.engine.net + 1 } }), AccountingError);
  assert.throws(() => account({ ...base, period: { ...base.period, costs: base.period.costs + 1 } }), AccountingError);

  const broken = closedA();

  broken.fills[0]!.net += 5; // a fill whose net is not proceeds − principal − interest
  assert.throws(() => account(inputOf([broken])), AccountingError);

  const overlap = lotOf(2, 'D1:GDX', '2026-12-02', 50, [{ date: '2026-12-07', time: '09:30', raw: 48, fraction: 1, reason: 'stop' }]);

  assert.throws(() => account(inputOf([closedA(), overlap])), /one slot/);

  const unknownBook = lotOf(5, 'X:SPY', '2026-12-08', 50, [{ date: '2026-12-09', time: '10:00', raw: 51, fraction: 1, reason: 'x' }]);

  assert.throws(() => account(inputOf([unknownBook])), /unknown book/);
});

test('a mark before the last close is disclosed as stale', () => {
  const lot = lotOf(6, 'D1:GDX', '2026-12-07', 50, [], { date: '2026-12-08', price: 51 });
  const A = account(inputOf([lot]));

  assert.equal(A.open[0]!.staleMark, true);
  assert.match(A.open[0]!.staleNote!, /before the run's last close/);
});

test('funded emergency exits must be exactly the trades an emergency stop closed', () => {
  const em = lotOf(7, 'D1:GDX', '2026-12-04', 50, [{ date: '2026-12-08', time: '09:36', raw: 45.1, fraction: 1, reason: 'emergency stop' }]);

  assert.equal(account(inputOf([closedA(), em], { emergencyFundedExits: [{ lot: 7, session: '2026-12-08', reason: 'emergency stop' }] })).closed[1]!.emergencyExit, true);
  assert.throws(() => account(inputOf([closedA(), em], { emergencyFundedExits: [] })), /emergency/);
  assert.throws(() => account(inputOf([closedA(), em])), /emergency exit in a run without the overlay/);
});
