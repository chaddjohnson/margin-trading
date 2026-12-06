// MSD1-A04B: the research-only execution adapter (exec.ts), its clock and guards. Synthetic doors only (no market data):
// hand-made virtual books on hand-made sessions (exact expectations for each order-lifecycle case) and the Phase 12/13
// random pool fixtures (identity with the canonical engine, conservation, one slot, determinism, no look-ahead).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MarketSession } from '#types';
import { sessionOf } from '../../d1-risk-controls/tests/fixtures.ts';
import { type PoolDoor, fixturePoolDoorOf } from '../../d1-pools/door.ts';
import { topologyOf } from '../../d1-pools/topology.ts';
import { d1PoolSpec, type VBookN, type VTradeN } from '../../d1-pools/pool.ts';
import { booksOfPool } from '../../d1-pools/evaluate.ts';
import { poolFixtureDoor } from '../../gpu-phase12/fixtures.ts';
import { randomCappedPoolSubjects } from '../../gpu-phase13/poolSubjects.ts';
import { portfolioPath } from '../../vg-l0-risk-metrics/metrics.ts';
import { advance, clockOf, sessionCloseAfter } from '../clock.ts';
import { type BookExec, type ExecModel, clockOfDoor, runPoolExec } from '../exec.ts';
import { identityDiffs } from '../identity.ts';
import { sessionSeconds, summarize } from '../metrics.ts';
import { admitSymbols } from '../doors.ts';
import { allScenarioDefs, appliesTo, mainScenarios, modelOf, scenarioById, stressScenarios } from '../scenarios.ts';

const SPY = 365 * 86400;

// ----- hand-made doors and books -----

interface SpecBar {
  slot: number;
  p: number;
  v: number;
  h?: number;
  l?: number;
  o?: number;
}

const sessionWith = (date: string, bars: SpecBar[], early = false): MarketSession => {
  const s = sessionOf(
    date,
    bars.map((b) => ({ o: b.o ?? b.p, c: b.p, h: b.h ?? Math.max(b.o ?? b.p, b.p), l: b.l ?? Math.min(b.o ?? b.p, b.p), slot: b.slot })),
    { early }
  );

  s.bars.forEach((t, i) => (t.volume = bars[i]!.v));
  return s;
};

const flat = (n: number, p: number, v: number | ((k: number) => number), from = 0): SpecBar[] =>
  Array.from({ length: n }, (_x, i) => ({ slot: from + i, p, v: typeof v === 'number' ? v : v(i) }));

const doorOf = (h: Record<string, MarketSession[]>): PoolDoor => fixturePoolDoorOf('a04b-test', h, Object.keys(h));

const bt = (door: PoolDoor, sym: string, s: number, k: number) => {
  const ds = door.sym[sym]!.ds;

  return k < ds.sBarCount[s]! ? ds.bTime[ds.sBarStart[s]! + k]! : ds.sCloseTime[s]!;
};
const openPx = (door: PoolDoor, sym: string, s: number, k: number) => {
  const ds = door.sym[sym]!.ds;

  return k < ds.sBarCount[s]! ? ds.bOpen[ds.sBarStart[s]! + k]! : ds.sClosingPrint[s]!;
};

// a virtual trade decided at the close of bar dK of session dS, filled canonically at (eS, eK), exiting at (xS, xK)
const vt = (
  door: PoolDoor,
  sym: string,
  id: number,
  o: { dS: number; dK: number; eS: number; eK: number; xS?: number; xK?: number; reason?: string }
): VTradeN => {
  const eRaw = openPx(door, sym, o.eS, o.eK);
  const fills =
    o.xS === undefined
      ? []
      : [
          {
            s: o.xS,
            k: o.xK!,
            t: bt(door, sym, o.xS, o.xK!),
            raw: openPx(door, sym, o.xS, o.xK!),
            price: openPx(door, sym, o.xS, o.xK!) * (1 - 5 / 10_000),
            partial: false,
            f: 1,
            reason: o.reason ?? 'trailing stop'
          }
        ];

  return {
    book: `D1:${sym}`,
    id,
    kind: 'deep',
    dS: o.dS,
    dT: bt(door, sym, o.dS, o.dK) + 60,
    dPrice: openPx(door, sym, o.dS, o.dK),
    eS: o.eS,
    eK: o.eK,
    eT: bt(door, sym, o.eS, o.eK),
    eRaw,
    ePrice: eRaw * (1 + 5 / 10_000),
    fills,
    open: o.xS === undefined,
    vNet: 0,
    vInterest: 0
  };
};

const bookOf = (sym: string, trades: VTradeN[], end: number): VBookN => ({
  book: `D1:${sym}`,
  key: 'hand',
  trades,
  signals: trades.length,
  firstDecision: null,
  endIndex: end,
  standalone: { net: 0, realized: 0, minuteDd: 0, dailyDd: 0 }
});

const exec = (o: Partial<BookExec> = {}): BookExec => ({
  target: 2_000,
  costBps: 0,
  participation: 0.5,
  exitParticipation: 0.5,
  latency: 0,
  exitLatency: 0,
  window: 60,
  proxy: 'ohlc4',
  minFill: 0,
  ...o
});
const causal = (o: Partial<BookExec> = {}, per: Record<string, Partial<BookExec>> = {}): ExecModel => ({
  id: 'test',
  mode: 'causal',
  book: (_b, sym) => exec({ ...o, ...(per[sym] ?? {}) })
});
const run = (door: PoolDoor, books: VBookN[], model: ExecModel) =>
  runPoolExec(door, books, d1PoolSpec(topologyOf(door.symbols)), model, { endIndex: door.sessions - 1 });

const DATES = ['2017-01-03', '2017-01-04', '2017-01-06', '2017-01-09', '2017-01-10']; // 2017-01-05 a holiday

// ----- clock -----

test('clock: scheduled regular-session minutes, early closes, the close instant, holidays', () => {
  const h = [
    sessionWith(DATES[0]!, flat(3, 10, 100)),
    sessionWith(DATES[1]!, flat(3, 10, 100), true),
    sessionWith(DATES[2]!, flat(3, 10, 100))
  ];
  const door = doorOf({ AAA: h });
  const c = clockOf(h, door.sym.AAA!.ds.sCloseTime);
  const o0 = h[0]!.openTime;

  assert.equal(advance(c, o0, 0), o0);
  assert.equal(advance(c, o0, 60), o0 + 3600);
  assert.equal(advance(c, o0 - 7200, 5), o0 + 300); // before the open: starts at the open
  assert.equal(advance(c, h[0]!.closeTime, 0), h[1]!.openTime); // the close belongs to the next session
  assert.equal(advance(c, h[0]!.closeTime - 600, 15), h[1]!.openTime + 300); // 10 minutes left, 5 carried over
  assert.equal(advance(c, h[1]!.openTime, 210), h[1]!.closeTime); // an early close: 210 scheduled minutes
  assert.equal(advance(c, h[1]!.openTime, 211), h[2]!.openTime + 60); // the holiday (2017-01-05) does not count
  assert.equal(advance(c, h[2]!.closeTime, 1), Infinity);
  assert.equal(sessionCloseAfter(c, o0 + 100), h[0]!.closeTime);
  assert.equal(sessionSeconds(c, h[0]!.closeTime - 600, h[1]!.openTime + 300), 900);
});

// ----- topology guard -----

test('topology guard: 1–5 distinct known books; 0, 6, 7, duplicates and unknown books are refused', () => {
  assert.throws(() => admitSymbols([]), /zero-book/);
  assert.throws(() => admitSymbols(['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT']), /at most five/);
  assert.throws(() => admitSymbols(['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT']), /at most five/);
  assert.throws(() => admitSymbols(['COPX', 'COPX']), /duplicate/);
  assert.throws(() => admitSymbols(['QQQ']), /unknown/);
  assert.deepEqual(admitSymbols(['COPX']), ['COPX']);
  assert.deepEqual(admitSymbols(['COPX', 'DE', 'DIS', 'GDX', 'ITB']), ['COPX', 'DE', 'DIS', 'GDX', 'ITB']);
});

// ----- legacy = canonical -----

test('legacy fill model = the canonical engine exactly (random pools, 1–5 books, emergency and cap modes, sparse doors)', () => {
  let n = 0;
  let lots = 0;

  for (const nb of [1, 2, 3, 4, 5])
    for (const seed of [1, 2]) {
      const door = poolFixtureDoor(seed, { n: nb, sessions: 260, sparse: seed === 2 });
      const t = topologyOf(door.symbols);

      for (const mode of ['off', 'mixed'] as const)
        for (const cap of ['off', 'mixed'] as const)
          for (const s of randomCappedPoolSubjects(t, 2, 'A04B-TEST', mode, cap)) {
            const d = identityDiffs(door, s.cand);

            assert.deepEqual(d, [], s.key);
            n++;
            lots += 1;
          }
    }
  assert.ok(n >= 80 && lots > 0);
});

// ----- causal: hand-made cases -----

test('partial entry fills at the bars after the decision, accounted at bar ends; partial exits across bars; conservation', () => {
  const h = { AAA: [sessionWith(DATES[0]!, flat(10, 10, 100)), sessionWith(DATES[1]!, flat(10, 10, 100))] };
  const door = doorOf(h);
  const tr = vt(door, 'AAA', 1, { dS: 0, dK: 2, eS: 0, eK: 3, xS: 1, xK: 5 });
  const x = run(door, [bookOf('AAA', [tr], 1)], causal());
  const lot = x.lots[0]!;
  const o = x.orders[0]!;

  // 50 shares per bar at $10 → 4 bars (3, 4, 5, 6) for $2,000; never the decision bar (2)
  assert.equal(lot.tranches.length, 4);
  assert.deepEqual(lot.tranches.map((t) => t.k), [3, 4, 5, 6]);
  assert.equal(o.firstFill, bt(door, 'AAA', 0, 3) + 60);
  assert.equal(o.end, 'filled');
  assert.equal(o.endT, bt(door, 'AAA', 0, 6) + 60);
  assert.ok(lot.tranches.every((t) => t.t - 60 >= tr.dT));
  // exit: trigger at the end of the virtual exit minute; 50 shares per bar from bar 6 of session 1
  assert.equal(o.trigger, bt(door, 'AAA', 1, 5) + 60);
  assert.deepEqual(lot.exits.map((f) => f.partial), [true, true, true, false]);
  assert.equal(lot.exits[0]!.t, bt(door, 'AAA', 1, 6) + 60);
  assert.equal(o.exitComplete, bt(door, 'AAA', 1, 9) + 60);
  // conservation: principal, shares, interest (one day on every tranche), realized
  const sold = lot.exits.reduce((a, f) => a + f.shares, 0);
  const repaid = lot.exits.reduce((a, f) => a + f.principal, 0);
  const interest = lot.exits.reduce((a, f) => a + f.interest, 0);

  assert.ok(Math.abs(sold - 200) < 1e-9 && Math.abs(repaid - 2000) < 1e-9);
  assert.ok(Math.abs(interest - 2000 * 0.11 * (86400 / SPY)) < 1e-9);
  assert.ok(Math.abs(lot.net - (lot.exits.reduce((a, f) => a + f.proceeds, 0) - repaid - interest)) < 1e-9);
  assert.ok(Math.abs(x.net - lot.net) < 1e-9);
});

test('zero volume never fills; an unfilled order expires at its deadline and frees the slot; a competing decision is blocked until then', () => {
  const vols = (k: number) => (k >= 3 ? 0 : 100);
  const h = {
    AAA: [sessionWith(DATES[0]!, flat(20, 10, vols)), sessionWith(DATES[1]!, flat(10, 10, 100))],
    BBB: [sessionWith(DATES[0]!, flat(20, 20, 100)), sessionWith(DATES[1]!, flat(10, 20, 100))]
  };
  const door = doorOf(h);
  const a = vt(door, 'AAA', 1, { dS: 0, dK: 2, eS: 0, eK: 3, xS: 1, xK: 2 });
  // BBB decides at the close of bar 4 (refused: AAA's order is live) and at the close of bar 7 (= AAA's deadline: granted)
  const b1 = vt(door, 'BBB', 1, { dS: 0, dK: 4, eS: 0, eK: 5, xS: 0, xK: 6 });
  const b2 = vt(door, 'BBB', 2, { dS: 0, dK: 7, eS: 0, eK: 8, xS: 1, xK: 3 });
  const x = run(door, [bookOf('AAA', [a], 1), bookOf('BBB', [b1, b2], 1)], causal({ window: 5 }));
  const oa = x.orders.find((o) => o.book === 'D1:AAA')!;

  assert.equal(oa.end, 'expired-unfilled');
  assert.equal(oa.endT, bt(door, 'AAA', 0, 3) + 300);
  assert.equal(oa.filledShares, 0);
  assert.equal(oa.lot, null);
  assert.deepEqual(
    x.funding.map((f) => [f.book, f.trade, f.outcome, f.occupantBook]),
    [
      ['D1:AAA', 1, 'granted', null],
      ['D1:BBB', 1, 'refused', 'D1:AAA'],
      ['D1:BBB', 2, 'granted', null]
    ]
  );
  assert.equal(x.lots.length, 1);
  assert.equal(x.lots[0]!.book, 'D1:BBB');
});

test('a stop while the entry is pending cancels the remainder; the bar of the trigger still fills; liquidation starts after it', () => {
  const h = { AAA: [sessionWith(DATES[0]!, flat(20, 10, 20)), sessionWith(DATES[1]!, flat(20, 10, 20))] };
  const door = doorOf(h);
  const a = vt(door, 'AAA', 1, { dS: 0, dK: 2, eS: 0, eK: 3, xS: 0, xK: 6 });
  const x = run(door, [bookOf('AAA', [a], 1)], causal());
  const o = x.orders[0]!;
  const lot = x.lots[0]!;

  assert.equal(o.end, 'cancelled-by-exit-partial');
  assert.deepEqual(lot.tranches.map((t) => t.k), [3, 4, 5, 6]); // 10 shares each (0.5 × 20)
  assert.ok(o.filledPrincipal < o.target);
  assert.equal(o.trigger, bt(door, 'AAA', 0, 6) + 60);
  assert.ok(lot.exits.every((f) => f.t - 60 >= o.trigger!));
  assert.equal(lot.exits[0]!.t, bt(door, 'AAA', 0, 7) + 60);
  assert.equal(lot.open, false);
});

test('an order spanning sessions and a holiday; the gap price is charged; interest by session dates', () => {
  // AAA trades only 09:30–09:39 at $10 on 2017-01-04 and at $12 (an opening gap) on 2017-01-06 (2017-01-05 is a holiday)
  const late = flat(10, 10, 100, 380); // 15:50–15:59
  const h = {
    AAA: [sessionWith(DATES[0]!, flat(5, 10, 100)), sessionWith(DATES[1]!, late), sessionWith(DATES[2]!, flat(10, 12, 100)), sessionWith(DATES[3]!, flat(10, 12, 100))]
  };
  const door = doorOf(h);
  // decided at the close of the last minute of 2017-01-04 (= the close): released at the next open, 2017-01-06
  const a = vt(door, 'AAA', 1, { dS: 1, dK: 9, eS: 2, eK: 0, xS: 3, xK: 2 });
  const x = run(door, [bookOf('AAA', [a], 3)], causal({ exitParticipation: 0.05 }));
  const o = x.orders[0]!;
  const lot = x.lots[0]!;

  assert.equal(o.release, h.AAA[2]!.openTime);
  assert.ok(lot.tranches.every((t) => t.s === 2 && t.raw === 12));
  // exit at 5 shares per bar: 2000 / 12 = 166.67 shares → 34 bars: the liquidation carries over beyond the door's end
  assert.equal(lot.open, true);
  assert.ok(o.exitComplete === null && o.exitBars === 7);
  const sm = summarize(door, clockOfDoor(door), x);

  assert.ok(sm.openLot && sm.openLot.liquidating);
  // accrued interest at the end: one tranche session (2017-01-06) → the last session (2017-01-09): 3 days
  assert.ok(Math.abs(lot.interest - lot.exits.reduce((a2, f) => a2 + f.interest, 0) - lot.principal * 0.11 * ((3 * 86400) / SPY)) < 1e-9);
});

test('adverse liquidation: a falling market during the exit realizes below the virtual exit price', () => {
  const falling = (n: number, p0: number) => Array.from({ length: n }, (_x, i) => ({ slot: i, p: p0 - i * 0.1, v: 20 }));
  const h = { AAA: [sessionWith(DATES[0]!, flat(10, 10, 1000)), sessionWith(DATES[1]!, falling(30, 10))] };
  const door = doorOf(h);
  const a = vt(door, 'AAA', 1, { dS: 0, dK: 1, eS: 0, eK: 2, xS: 1, xK: 0 });
  const x = run(door, [bookOf('AAA', [a], 1)], causal());
  const lot = x.lots[0]!;

  assert.ok(lot.exits.length > 5);
  assert.ok(lot.slippage.exit > 0);
  assert.ok(lot.exits.every((f) => f.raw <= a.fills[0]!.raw));
});

test('minimum fill: a partial position below the threshold at the deadline is liquidated; above it is kept', () => {
  const h = { AAA: [sessionWith(DATES[0]!, flat(20, 10, 20)), sessionWith(DATES[1]!, flat(20, 10, 1000))] };
  const door = doorOf(h);
  const a = vt(door, 'AAA', 1, { dS: 0, dK: 2, eS: 0, eK: 3, xS: 1, xK: 15 });
  const low = run(door, [bookOf('AAA', [a], 1)], causal({ window: 5, minFill: 0.5 })); // 5 bars × $100 = $500 < $1,000
  const kept = run(door, [bookOf('AAA', [a], 1)], causal({ window: 5, minFill: 0.2 })); // $500 ≥ $400

  assert.equal(low.orders[0]!.end, 'min-fill-abandon');
  assert.equal(low.lots[0]!.exits.at(-1)!.reason, 'minimum-fill liquidation');
  assert.ok(low.lots[0]!.exits[0]!.t - 60 >= low.orders[0]!.deadline);
  assert.equal(kept.orders[0]!.end, 'expired-partial');
  assert.equal(kept.lots[0]!.exits.at(-1)!.reason, 'trailing stop');
});

test('a book deciding while its own position is still liquidating is refused (one slot), never an error', () => {
  const h = { AAA: [sessionWith(DATES[0]!, flat(20, 10, 1000)), sessionWith(DATES[1]!, flat(20, 10, 4))] };
  const door = doorOf(h);
  const a1 = vt(door, 'AAA', 1, { dS: 0, dK: 1, eS: 0, eK: 2, xS: 1, xK: 0 });
  const a2 = vt(door, 'AAA', 2, { dS: 1, dK: 3, eS: 1, eK: 4, xS: 1, xK: 10 });
  const x = run(door, [bookOf('AAA', [a1, a2], 1)], causal());

  assert.deepEqual(
    x.funding.map((f) => [f.trade, f.outcome, f.occupantBook]),
    [
      [1, 'granted', null],
      [2, 'refused', 'D1:AAA']
    ]
  );
});

test('latency and window boundaries; the unbounded comparator fills everything in the first eligible bar', () => {
  const h = { AAA: [sessionWith(DATES[0]!, flat(30, 10, 100)), sessionWith(DATES[1]!, flat(10, 10, 100))] };
  const door = doorOf(h);
  const a = vt(door, 'AAA', 1, { dS: 0, dK: 2, eS: 0, eK: 3, xS: 1, xK: 5 });
  const lat = run(door, [bookOf('AAA', [a], 1)], causal({ latency: 5 }));
  const unb = run(door, [bookOf('AAA', [a], 1)], causal({ participation: Infinity, exitParticipation: Infinity }));

  assert.equal(lat.lots[0]!.tranches[0]!.k, 8); // released 5 scheduled minutes after the decision instant
  assert.equal(unb.lots[0]!.tranches.length, 1);
  assert.equal(unb.lots[0]!.tranches[0]!.k, 3);
  assert.equal(unb.lots[0]!.exits.length, 1);
  assert.equal(unb.lots[0]!.exits[0]!.t, bt(door, 'AAA', 1, 6) + 60);
});

// ----- causal: random pools (invariants) -----

const SC = ['CORE-S100k-P5-L5', 'CORE-S25k-P20-L0', 'ST-W15-S50k', 'ST-MF50-W15-S100k', 'ST-ADV-S100k', 'UNB-S50k'];
const scaled = (id: string) => {
  const sc = scenarioById(id);

  // the fixtures' volumes are 1,000 shares per bar at $25–$150: participation scaled so that orders take several bars
  return modelOf({ ...sc, p: sc.p === Infinity ? Infinity : sc.p / 20, px: sc.px === Infinity ? Infinity : sc.px / 20 });
};

test('causal invariants on random pools: one slot, causal fills, conservation, deterministic replay', () => {
  for (const nb of [2, 3, 5])
    for (const seed of [1, 2]) {
      const door = poolFixtureDoor(seed, { n: nb, sessions: 220, sparse: seed === 2 });
      const t = topologyOf(door.symbols);

      for (const s of randomCappedPoolSubjects(t, 2, 'A04B-INV', 'mixed', 'mixed'))
        for (const id of SC) {
          const books = booksOfPool(door, s.cand, {}, { cache: false });
          const model = scaled(id);
          const x = runPoolExec(door, books, d1PoolSpec(s.cand.topology), model, { endIndex: door.sessions - 1 });
          const y = runPoolExec(door, books, d1PoolSpec(s.cand.topology), model, { endIndex: door.sessions - 1 });

          // deterministic
          assert.equal(x.net, y.net);
          assert.deepEqual(x.orders, y.orders);
          // one slot: the orders' reservation intervals never overlap; the ledger is one-slot (portfolioPath checks)
          const iv = x.orders.map((o) => [o.accepted, o.slotFreed ?? Infinity] as const);

          for (let i = 1; i < iv.length; i++) assert.ok(iv[i]![0] >= iv[i - 1]![1], `${s.key} ${id}: overlapping reservations`);
          portfolioPath(x.ledger);
          // causality: entry fills at bars starting at or after the release (≥ the decision instant); exits after the trigger
          for (const l of x.lots) {
            for (const tr of l.tranches) assert.ok(tr.t - 60 >= l.order.release && l.order.release >= l.order.accepted);
            for (const f of l.exits)
              assert.ok(f.t - 60 >= (l.order.end === 'min-fill-abandon' ? l.order.deadline : l.order.trigger!));
            // conservation per lot
            const bought = l.tranches.reduce((a, q) => a + q.principal, 0);

            assert.ok(bought <= l.order.target * (1 + 1e-12));
            if (!l.open) {
              const repaid = l.exits.reduce((a, f) => a + f.principal, 0);

              assert.ok(Math.abs(repaid - bought) < 1e-6 * bought);
              assert.ok(Math.abs(l.net - l.exits.reduce((a, f) => a + f.net, 0)) < 1e-9 * Math.max(1, Math.abs(l.net)));
            }
          }
          assert.ok(Math.abs(x.net - x.lots.reduce((a, l) => a + l.net, 0)) < 1e-6);
          const sm = summarize(door, clockOfDoor(door), x);

          assert.ok(sm.markedDd >= 0 && sm.bankedDdLiq >= 0 && sm.principalLossLiq >= 0);
        }
    }
});

test('no look-ahead: mutating every bar after an instant changes nothing before it (fills, decisions, marks)', () => {
  const door = poolFixtureDoor(5, { n: 3, sessions: 220, sparse: true });
  const t = topologyOf(door.symbols);
  const m = 150;
  const X = door.sym[door.symbols[0]!]!.ds.sTime[m]!; // midnight before session m
  const histories = Object.fromEntries(
    door.symbols.map((sym) => [
      sym,
      door.sym[sym]!.history.map((h, s) =>
        s < m
          ? h
          : {
              ...h,
              bars: h.bars.map((b) => ({ ...b, open: b.open * 1.3, high: b.high * 1.3, low: b.low * 1.3, close: b.close * 1.3, volume: b.volume / 7 })),
              open: h.open * 1.3,
              high: h.high * 1.3,
              low: h.low * 1.3,
              close: h.close * 1.3,
              closingPrint: h.closingPrint === undefined ? undefined : h.closingPrint * 1.3
            }
      )
    ])
  );
  const mutated = fixturePoolDoorOf('a04b-mutated', histories, door.symbols);

  for (const s of randomCappedPoolSubjects(t, 3, 'A04B-LA', 'mixed', 'mixed'))
    for (const id of SC) {
      const model = scaled(id);
      const a = runPoolExec(door, booksOfPool(door, s.cand, {}, { cache: false }), d1PoolSpec(t), model, { endIndex: door.sessions - 1 });
      const b = runPoolExec(mutated, booksOfPool(mutated, s.cand, {}, { cache: false }), d1PoolSpec(t), model, { endIndex: mutated.sessions - 1 });
      const before = <T extends { t: number }>(xs: readonly T[]) => xs.filter((f) => f.t < X);

      assert.deepEqual(before(a.funding), before(b.funding), `${s.key} ${id}: decisions`);
      for (let i = 0; i < a.lots.length; i++) {
        const la = a.lots[i]!;
        const lb = b.lots[i];

        if (la.tranches[0]!.t >= X) continue;
        assert.ok(lb, `${s.key} ${id}: lot ${i + 1} vanished`);
        assert.deepEqual(before(la.tranches), before(lb.tranches), `${s.key} ${id}: entry fills`);
        assert.deepEqual(before(la.exits), before(lb.exits), `${s.key} ${id}: exit fills`);
        assert.deepEqual(before(la.marks), before(lb.marks), `${s.key} ${id}: marks`);
      }
      for (let q = 0; q < m; q++) assert.equal(a.daily[q], b.daily[q]);
    }
});

// ----- the frozen matrix -----

test('the scenario matrix: unique ids, the core grid, COPX-only axes void for COPX-free subjects', () => {
  const all = allScenarioDefs();

  assert.equal(new Set(all.map((s) => s.id)).size, all.length);
  assert.equal(mainScenarios().length, 33);
  assert.equal(mainScenarios().filter((s) => appliesTo(s, false)).length, 9);
  assert.equal(stressScenarios().length, 40);
  assert.equal(stressScenarios().filter((s) => appliesTo(s, false)).length, 16);
  assert.equal(mainScenarios().filter((s) => s.family === 'CORE').length, 24);
  for (const s of all.filter((x) => x.mode === 'causal')) assert.ok(s.p > 0 && s.px > 0);
});

// ----- liquidity diagnostics -----

test('liquidity: coverage, zero-volume minutes, minutes to fill (scheduled), censoring and infinite ratios', async () => {
  const { inventoryOf, decisionRowsOf, decisionSummary } = await import('../liquidity.ts');
  // 10 bars at $10 with 100 shares ($1,000 per minute), bar 4 with zero volume; a second session likewise
  const vols = (k: number) => (k === 4 ? 0 : 100);
  const h = { AAA: [sessionWith(DATES[0]!, flat(10, 10, vols)), sessionWith(DATES[1]!, flat(10, 10, vols)), sessionWith(DATES[2]!, flat(10, 10, vols))] };
  const door = doorOf(h);
  const inv = inventoryOf(door, 'AAA').all!;

  assert.equal(inv.activeMinutes, 30);
  assert.equal(inv.scheduledMinutes, 3 * 390);
  assert.equal(inv.zeroVolumeBars, 3);
  assert.equal(inv.dailyDollarVolume.median, 9000);
  // a decision at the close of bar 2 (release = bar 3): $25k at 10 % → $100 per traded minute: never within 10 sessions
  // of 9 traded minutes each → censored; $500 at 10 % → bars 3, 5, 6, 7, 8 (bar 4 has no volume) → done at bar 8's end
  const tr = vt(door, 'AAA', 1, { dS: 0, dK: 2, eS: 0, eK: 3, xS: 1, xK: 5 });
  const rows = decisionRowsOf(door, 'AAA', { P: bookOf('AAA', [tr], 2) });
  const r = rows[0]!;

  assert.equal(r.entry['25000|0.1']!.censored, true);
  assert.equal(r.entryMinuteDollarVolume, 1000);
  assert.equal(r.next['1'], 1000);
  assert.equal(r.next['5'], 4000); // bars 3–7, bar 4 empty
  const sm = decisionSummary(rows, () => 'all').all!;

  assert.equal(sm.entryMinuteRatio['100000']!.median, 100);
  assert.equal(sm.entryMinutesToFill['25000|0.1']!.censored, 1);
  // a zero-volume exit minute gives an infinite ratio (kept, counted)
  const tr2 = vt(door, 'AAA', 2, { dS: 1, dK: 6, eS: 1, eK: 7, xS: 2, xK: 4 });
  const rows2 = decisionRowsOf(door, 'AAA', { P: bookOf('AAA', [tr2], 2) });
  const sm2 = decisionSummary(rows2, () => 'all').all!;

  assert.equal(sm2.exitMinuteRatio['25000']!.infinite, 1);
  assert.equal(sm2.exitMinuteRatio['25000']!.median, Infinity);
});
