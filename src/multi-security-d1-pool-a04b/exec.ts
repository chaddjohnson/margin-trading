// MSD1-A04B: the RESEARCH-ONLY DIAGNOSTIC execution adapter (PROTOCOL.md §5). UNACCEPTED: never an official evaluation,
// never Phase 13 output, never merged into `main`; purpose `diagnostic` only. It reuses the canonical pieces unchanged:
//   - the virtual books: each book's canonical standalone D1 trades (src/d1-pools/evaluate.ts booksOfPool: RC 2, cap,
//     emergency exactly as the accepted CPU reference builds them). The books never see funding or execution: every
//     scenario shares the same virtual (signal) books, so a signal, a stop, a cap or an emergency exit is exactly the
//     canonical one;
//   - the allocation policy of runPoolN (src/d1-pools/pool.ts): one exclusive funded slot; a virtual trade can be funded
//     only at its own decision, from the state known then; same-instant decisions in the topology's tie order; refusals
//     never feed back; no priority, late funding, cooldown or shadow funding is added;
//   - the risk metrics: the unchanged src/vg-l0-risk-metrics functions (portfolioPath, strictDrawdown, bankedDrawdown,
//     tradeRisk) on the ledger built here (the ledger's mark convention, generalized to entry tranches).
// Two fill models share this one code path:
//   legacy  the canonical fills: the whole order at the virtual entry fill (session, bar, raw price) and the whole
//           position at the virtual exit fill, with the book's target notional and per-side cost. At the canonical
//           target ($100,000) and cost (5 bps) it reproduces runPoolN exactly (the identity tests): lots, fills, funding,
//           marks, drawdowns, the risk envelope.
//   causal  an order lifecycle limited by observed minute volume (§5.2): an entry order is accepted at the decision,
//           released after the latency at the first causally eligible minute (a bar starting at or after the decision
//           instant — the decision minute's own bar is never used), fills at most `participation` × the bar's traded
//           shares at the bar's price proxy, accounted at the bar's END, until the target notional is reached, the window
//           ends (the remainder is cancelled; a partial position is kept) or the virtual trade's exit is known (the
//           remainder is cancelled). The exit trigger is known at the end of the virtual exit's minute (at the close for
//           a closing-print exit); the liquidation order is released after the exit latency and sells at most
//           `exitParticipation` × each eligible bar's shares until the position is flat — across sessions, never dropped.
//           The slot stays reserved from the order's acceptance until the entry is cancelled without fills or the last
//           share is sold. No closing-auction volume is used (the closing print's volume is not in the minute bars).
// Same-instant convention (causal): fills of a bar [T, T+60) are applied at T+60 before decisions stamped T+60; the
// entry deadline, the exit trigger and a minimum-fill liquidation stamped u are applied before decisions stamped u; a
// bar's fills before that bar's exit trigger (the trigger is known at the bar's end). Legacy keeps runPoolN's order
// (decisions before the same instant's exits and fills).
import { secondsPerYear } from '../shared-margin-portfolio/strategy.ts';
import type { Dataset } from '../four-family/data.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import type { Decisions } from '../vg-d1-growth-joint/pool.ts';
import type { FundingRecordN, PoolSpecN, VBookN, VTradeN } from '../d1-pools/pool.ts';
import type { Fill, Ledger, LotLedger, LotMark } from '../vg-l0-risk-metrics/ledger.ts';
import { type SessionClock, advance, clockOf, sessionCloseAfter } from './clock.ts';

export type Proxy = 'ohlc4' | 'open' | 'adverse';

// the execution parameters of one book under a scenario
export interface BookExec {
  target: number; // the entry order's target notional, $ (≤ the pool budget; the remainder stays idle)
  costBps: number; // explicit execution cost per side on every funded fill (buy × (1 + c), sell × (1 − c))
  participation: number; // entry: share of each eligible bar's traded shares (Infinity = unbounded comparator)
  exitParticipation: number;
  latency: number; // additional entry latency, scheduled regular-session minutes after the decision instant
  exitLatency: number; // additional exit latency after the exit trigger
  window: number | 'session'; // entry window: scheduled regular-session minutes from the release, or the rest of the session
  proxy: Proxy; // the bar price a fill is charged at (raw, before the cost)
  minFill: number; // 0 = off; else: at the deadline, a partial position below minFill × target is liquidated
}

export interface ExecModel {
  id: string;
  mode: 'legacy' | 'causal';
  book: (bookId: string, symbol: string) => BookExec;
}

export interface Tranche {
  s: number;
  k: number;
  t: number; // accounting instant (legacy: the bar start / close; causal: the bar end)
  raw: number;
  price: number;
  shares: number;
  principal: number;
  ts: number; // the session's midnight UTC (interest accrues from here)
  out: number; // outstanding principal of this tranche
}

export type OrderEnd =
  | 'filled'
  | 'expired-partial'
  | 'expired-unfilled'
  | 'cancelled-by-exit-partial'
  | 'cancelled-by-exit-unfilled'
  | 'min-fill-abandon'
  | 'pending-at-end';

export interface OrderRec {
  id: number;
  book: string;
  symbol: string;
  trade: number; // the virtual trade's id (per book)
  kind: string;
  decisionS: number;
  accepted: number; // the decision instant (the slot is reserved from here)
  release: number; // first instant a bar may fill
  deadline: number; // entry window end (bars starting before it)
  target: number;
  filledShares: number;
  filledPrincipal: number;
  entryBars: number; // bars with an entry fill
  firstFill: number | null;
  lastFill: number | null;
  end: OrderEnd | null;
  endT: number | null; // when the entry order ended (filled / expired / cancelled)
  virtualEntryT: number; // the canonical (virtual) fill instant and raw price
  virtualEntryRaw: number;
  virtualExitT: number | null; // the virtual exit fill instant, raw price and reason (null: open at the end)
  virtualExitRaw: number | null;
  virtualExitReason: string | null;
  trigger: number | null; // when the funded lot learnt of the exit (causal: end of the virtual exit's minute)
  exitRelease: number | null;
  exitBars: number;
  exitFirst: number | null;
  exitComplete: number | null; // the slot frees here (null: open at the end or never held)
  slotFreed: number | null;
  lot: number | null; // the funded lot (≥ 1 filled share), else null
}

export interface XLot {
  id: number;
  book: string;
  symbol: string;
  trade: VTradeN;
  order: OrderRec;
  costBps: number;
  tranches: Tranche[];
  exits: Fill[];
  exitS: number[]; // session of each exit fill
  shares: number; // outstanding
  principal: number; // outstanding
  realized: number;
  interest: number;
  costs: number;
  open: boolean; // still (partly) held at the end
  net: number;
  unrealized: number;
  marks: LotMark[];
  worst: number;
  worstT: number;
  best: number;
  bestT: number;
  slippage: { entry: number; exit: number }; // $ vs the virtual raw prices (positive = adverse); proxy + delay
}

export interface ExecResult {
  model: string;
  mode: 'legacy' | 'causal';
  endIndex: number;
  lots: XLot[];
  orders: OrderRec[];
  funding: FundingRecordN[];
  decisions: Record<string, Decisions>;
  refusals: Record<string, number>;
  daily: Float64Array; // marked net at each session close
  realized: number;
  unrealized: number;
  net: number;
  sessionsHeld: number; // sessions with funded shares at some point
  sessionsReserved: number; // sessions with the slot reserved at some point (pending orders included)
  ledger: Ledger;
}

export interface ExecOptions {
  budget?: number;
  rate?: number;
  endIndex?: number;
}

const DEFAULT_RATE = 0.11;

// ----- per-door bar volume (shares; split-adjusted with the prices — price × volume is invariant) -----

const volumes = new WeakMap<object, Float64Array>();

export const volumeOf = (door: PoolDoor, sym: string): Float64Array => {
  const sd = door.sym[sym]!;
  let v = volumes.get(sd);

  if (v) return v;

  const ds = sd.ds;

  v = new Float64Array(ds.barCount);
  for (let s = 0; s < ds.sessionCount; s++) {
    const bars = sd.history[s]!.bars;
    const start = ds.sBarStart[s]!;

    if (bars.length !== ds.sBarCount[s]) throw new Error(`${sym} ${ds.dates[s]}: history bars ≠ dataset bars`);
    for (let k = 0; k < bars.length; k++) {
      if (bars[k]!.time !== ds.bTime[start + k]) throw new Error(`${sym} ${ds.dates[s]} bar ${k}: time mismatch`);
      const x = bars[k]!.volume;

      if (!(x >= 0) || !Number.isFinite(x)) throw new Error(`${sym} ${ds.dates[s]} bar ${k}: volume ${x}`);
      v[start + k] = x;
    }
  }
  volumes.set(sd, v);
  return v;
};

const clocks = new WeakMap<object, SessionClock>();

export const clockOfDoor = (door: PoolDoor): SessionClock => {
  const sd = door.sym[door.symbols[0]!]!;
  let c = clocks.get(sd);

  if (!c) clocks.set(sd, (c = clockOf(sd.history, sd.ds.sCloseTime)));
  return c;
};

// ----- the engine -----

interface Slot {
  book: string;
  symbol: string;
  trade: VTradeN;
  ex: BookExec;
  order: OrderRec;
  phase: 'reserved' | 'pending' | 'held' | 'liquidating';
  lot: XLot | null;
  nextExit: number; // legacy: the next virtual exit fill
  trigger: number; // causal: the exit trigger instant (Infinity: the virtual trade stays open)
  xRelease: number; // causal: the liquidation's first eligible instant (Infinity until triggered)
}

export const runPoolExec = (
  door: PoolDoor,
  books: readonly VBookN[],
  spec: PoolSpecN,
  model: ExecModel,
  options: ExecOptions = {}
): ExecResult => {
  const budget = options.budget ?? 100_000;
  const rate = options.rate ?? DEFAULT_RATE;
  const causal = model.mode === 'causal';
  const order = spec.tieOrder.filter((b) => books.some((x) => x.book === b));
  const bookOf = new Map(books.map((b) => [b.book, b]));

  if (bookOf.size !== books.length) throw new Error('a book is given twice');
  if (books.length < 1 || books.length > 5) throw new Error(`${books.length} books: a pool holds 1–5 books`);

  const syms = spec.symbols.filter((s) => books.some((b) => spec.symbolOf(b.book) === s));
  const ds: Record<string, Dataset> = Object.fromEntries(syms.map((s) => [s, door.sym[s]!.ds]));
  const vol: Record<string, Float64Array> = causal ? Object.fromEntries(syms.map((s) => [s, volumeOf(door, s)])) : {};
  const ref = ds[syms[0]!]!;
  const clock = clockOfDoor(door);
  const sessionCount = ref.sessionCount;
  const endIndex = Math.min(options.endIndex ?? Math.max(0, ...books.map((b) => b.endIndex)), sessionCount - 1);
  const execOf = new Map(books.map((b) => [b.book, model.book(b.book, spec.symbolOf(b.book))]));

  for (const [b, e] of execOf) {
    if (!(e.target > 0 && e.target <= budget)) throw new Error(`${b}: target ${e.target} outside (0, budget]`);
    if (!(e.costBps >= 0)) throw new Error(`${b}: cost ${e.costBps}`);
    if (causal) {
      if (!(e.participation > 0) || !(e.exitParticipation > 0)) throw new Error(`${b}: participation must be > 0`);
      if (!(e.latency >= 0) || !(e.exitLatency >= 0)) throw new Error(`${b}: latency must be ≥ 0`);
      if (e.window !== 'session' && !(e.window > 0)) throw new Error(`${b}: window must be > 0 or 'session'`);
      if (!(e.minFill >= 0 && e.minFill <= 1)) throw new Error(`${b}: minFill outside [0, 1]`);
    }
  }
  for (const b of books)
    for (const t of b.trades)
      for (const f of t.fills) if (f.partial) throw new Error(`${b.book} trade ${t.id}: a partial virtual exit (not D1)`);
  for (const b of books)
    for (const t of b.trades)
      if (t.dT % 60 !== 0) throw new Error(`${b.book} trade ${t.id}: decision instant not on a minute boundary`);

  const cursor = new Map<string, number>(order.map((b) => [b, 0]));
  const lists = new Map<string, VTradeN[]>(order.map((b) => [b, bookOf.get(b)!.trades]));
  const lots: XLot[] = [];
  const orders: OrderRec[] = [];
  const funding: FundingRecordN[] = [];
  const decisions = Object.fromEntries(spec.bookOrder.map((b) => [b, { total: 0, granted: 0, refused: 0 }])) as Record<
    string,
    Decisions
  >;
  const refusals: Record<string, number> = {};
  let slot: Slot | null = null;
  let realized = 0;
  let lotId = 0;
  let heldInSession = false;
  let reservedInSession = false;

  const barTime = (sym: string, s: number, k: number) => {
    const d = ds[sym]!;

    return k < d.sBarCount[s]! ? d.bTime[d.sBarStart[s]! + k]! : d.sCloseTime[s]!;
  };

  // ----- interest and marks (the ledger convention: session dates, simple annual rate, 365-day year) -----

  const interestOf = (lot: XLot, sTime: number) => {
    let x = 0;

    for (const tr of lot.tranches) if (tr.out > 0) x += tr.out * rate * ((sTime - tr.ts) / secondsPerYear);
    return x;
  };

  const markValue = (lot: XLot, price: number, sTime: number) =>
    lot.shares * price - lot.principal - interestOf(lot, sTime);

  const mark = (lot: XLot, s: number, t: number, price: number) => {
    const sTime = ref.sTime[s]!;
    const interest = interestOf(lot, sTime);
    const mv = lot.shares * price;
    const pnl = lot.realized + mv - lot.principal - interest;

    lot.marks.push({
      t,
      date: door.dates[s]!,
      price,
      shares: lot.shares,
      principal: lot.principal,
      interest,
      realized: lot.realized,
      pnl,
      liq: pnl - (mv * lot.costBps) / 10_000
    });
    if (pnl < lot.worst) {
      lot.worst = pnl;
      lot.worstT = t;
    }
    if (pnl > lot.best) {
      lot.best = pnl;
      lot.bestT = t;
    }
  };

  // ----- lots -----

  const newLot = (sl: Slot): XLot => {
    const lot: XLot = {
      id: ++lotId,
      book: sl.book,
      symbol: sl.symbol,
      trade: sl.trade,
      order: sl.order,
      costBps: sl.ex.costBps,
      tranches: [],
      exits: [],
      exitS: [],
      shares: 0,
      principal: 0,
      realized: 0,
      interest: 0,
      costs: 0,
      open: true,
      net: 0,
      unrealized: 0,
      marks: [],
      worst: Infinity,
      worstT: NaN,
      best: -Infinity,
      bestT: NaN,
      slippage: { entry: 0, exit: 0 }
    };

    lots.push(lot);
    sl.lot = lot;
    sl.order.lot = lot.id;
    return lot;
  };

  const buy = (sl: Slot, s: number, k: number, t: number, raw: number, price: number, shares: number, principal: number) => {
    const lot = sl.lot ?? newLot(sl);

    lot.tranches.push({ s, k, t, raw, price, shares, principal, ts: ref.sTime[s]!, out: principal });
    lot.shares += shares;
    lot.principal += principal;
    lot.costs += shares * (price - raw);
    lot.slippage.entry += shares * (raw - sl.trade.eRaw);

    const o = sl.order;

    o.filledShares += shares;
    o.filledPrincipal += principal;
    o.entryBars++;
    if (o.firstFill === null) o.firstFill = t;
    o.lastFill = t;
  };

  // sell `sold` shares (final: the whole remainder) at (s, k, t); principal repaid pro rata over the tranches
  const sell = (
    sl: Slot,
    s: number,
    k: number,
    t: number,
    raw: number,
    price: number,
    soldIn: number,
    final: boolean,
    reason: string,
    partialFlag: boolean
  ) => {
    const lot = sl.lot!;
    const sold = final ? lot.shares : soldIn;
    const phi = final ? 1 : sold / lot.shares;
    const sTime = ref.sTime[s]!;
    let repaid = 0;
    let interest = 0;

    for (const tr of lot.tranches) {
      if (!(tr.out > 0)) continue;

      const r = final ? tr.out : tr.out * phi;

      repaid += r;
      interest += r * rate * ((sTime - tr.ts) / secondsPerYear);
      tr.out = final ? 0 : tr.out - r;
    }

    const proceeds = sold * price;
    const net = proceeds - repaid - interest;

    lot.exits.push({
      t,
      date: door.dates[s]!,
      raw,
      price,
      partial: partialFlag,
      shares: sold,
      principal: repaid,
      interest,
      proceeds,
      net,
      reason
    });
    lot.exitS.push(s);
    lot.realized += net;
    lot.interest += interest;
    lot.costs += sold * (raw - price);
    if (sl.order.virtualExitRaw !== null) lot.slippage.exit += sold * (sl.order.virtualExitRaw - raw);
    realized += net;

    const o = sl.order;

    o.exitBars++;
    if (o.exitFirst === null) o.exitFirst = t;

    if (final) {
      lot.shares = 0;
      lot.principal = 0;
      lot.open = false;
      lot.net = lot.realized;
      o.exitComplete = t;
      o.slotFreed = t;
      slot = null;
    } else {
      lot.shares -= sold;
      lot.principal -= repaid;
    }
  };

  // ----- decisions (runPoolN's policy) -----

  const occupant = () =>
    slot
      ? slot.lot && slot.lot.shares > 0
        ? `${slot.book} lot ${slot.lot.id} ($${slot.lot.principal.toFixed(2)})`
        : `${slot.book} order ($${slot.ex.target.toFixed(2)})`
      : '';

  const accept = (b: string, trade: VTradeN, ex: BookExec) => {
    const sym = spec.symbolOf(b);
    const vx = trade.fills.length ? trade.fills[0]! : null;
    const release = causal ? advance(clock, trade.dT, ex.latency) : trade.eT;
    const deadline = causal
      ? ex.window === 'session'
        ? sessionCloseAfter(clock, release)
        : advance(clock, release, ex.window)
      : trade.eT;
    const o: OrderRec = {
      id: orders.length + 1,
      book: b,
      symbol: sym,
      trade: trade.id,
      kind: trade.kind,
      decisionS: trade.dS,
      accepted: trade.dT,
      release,
      deadline,
      target: ex.target,
      filledShares: 0,
      filledPrincipal: 0,
      entryBars: 0,
      firstFill: null,
      lastFill: null,
      end: null,
      endT: null,
      virtualEntryT: trade.eT,
      virtualEntryRaw: trade.eRaw,
      virtualExitT: vx ? vx.t : null,
      virtualExitRaw: vx ? vx.raw : null,
      virtualExitReason: vx ? vx.reason : null,
      trigger: null,
      exitRelease: null,
      exitBars: 0,
      exitFirst: null,
      exitComplete: null,
      slotFreed: null,
      lot: null
    };
    // the exit trigger: known at the end of the virtual exit's minute (the close for a closing-print exit)
    const trigger = vx === null ? Infinity : vx.k < ds[sym]!.sBarCount[vx.s]! ? barTime(sym, vx.s, vx.k) + 60 : barTime(sym, vx.s, vx.k);

    orders.push(o);
    slot = {
      book: b,
      symbol: sym,
      trade,
      ex,
      order: o,
      phase: causal ? 'pending' : 'reserved',
      lot: null,
      nextExit: 0,
      trigger,
      xRelease: Infinity
    };
    reservedInSession = true;
  };

  const decide = (b: string, trade: VTradeN) => {
    if (causal) events(trade.dT); // the slot's timed events up to the decision instant (inclusive) come first

    const d = decisions[b]!;
    const ex = execOf.get(b)!;
    let reason = '';
    let grant = 0;

    d.total++;
    if (slot !== null) {
      if (!causal && (slot as Slot).book === b)
        throw new Error(`${b} decided while it holds a lot or an order (trade ${trade.id})`);
      reason = 'slot occupied';
    } else grant = ex.target;

    if (grant > 0) d.granted++;
    else {
      d.refused++;
      refusals[reason] = (refusals[reason] ?? 0) + 1;
    }
    funding.push({
      book: b,
      trade: trade.id,
      kind: trade.kind,
      s: trade.dS,
      t: trade.dT,
      price: trade.dPrice,
      grant,
      outcome: grant > 0 ? 'granted' : 'refused',
      reason,
      occupant: occupant(),
      occupantBook: slot ? (slot as Slot).book : null
    });
    if (grant > 0) accept(b, trade, ex);
  };

  const decideUntil = (t: number) => {
    for (;;) {
      let best: string | null = null;
      let bestT = Infinity;

      for (const b of order) {
        const tr = lists.get(b)![cursor.get(b)!];

        if (tr && tr.dT <= t && tr.dT < bestT) {
          best = b;
          bestT = tr.dT;
        }
      }
      if (!best) return;

      const i = cursor.get(best)!;

      cursor.set(best, i + 1);
      decide(best, lists.get(best)![i]!);
    }
  };

  const nextDecisionTime = () => {
    let t = Infinity;

    for (const b of order) {
      const tr = lists.get(b)![cursor.get(b)!];

      if (tr && tr.dT < t) t = tr.dT;
    }
    return t;
  };

  // ----- causal: the slot's timed events (entry deadline, exit trigger, minimum-fill check) up to t inclusive -----

  const freeUnfilled = (sl: Slot, at: number, end: OrderEnd) => {
    sl.order.end = end;
    sl.order.endT = at;
    sl.order.slotFreed = at;
    slot = null;
  };

  const startLiquidation = (sl: Slot, at: number) => {
    sl.phase = 'liquidating';
    sl.xRelease = advance(clock, at, sl.ex.exitLatency);
    sl.order.exitRelease = sl.xRelease;
  };

  function events(t: number) {
    for (;;) {
      const sl = slot as Slot | null;

      if (!sl) return;
      if (sl.phase === 'pending') {
        const o = sl.order;
        const next = Math.min(o.deadline, sl.trigger);

        if (next > t) return;
        if (sl.trigger <= o.deadline) {
          // the virtual exit is known while the entry order is live: cancel the remainder
          o.trigger = sl.trigger;
          if (sl.lot && sl.lot.shares > 0) {
            o.end = 'cancelled-by-exit-partial';
            o.endT = sl.trigger;
            startLiquidation(sl, sl.trigger);
          } else freeUnfilled(sl, sl.trigger, 'cancelled-by-exit-unfilled');
        } else {
          // the window ends
          if (sl.lot && sl.lot.shares > 0) {
            o.end = 'expired-partial';
            o.endT = o.deadline;
            if (sl.ex.minFill > 0 && o.filledPrincipal < sl.ex.minFill * o.target) {
              o.end = 'min-fill-abandon';
              startLiquidation(sl, o.deadline);
            } else sl.phase = 'held';
          } else freeUnfilled(sl, o.deadline, 'expired-unfilled');
        }
        continue;
      }
      if (sl.phase === 'held') {
        if (sl.trigger > t) return;
        sl.order.trigger = sl.trigger;
        startLiquidation(sl, sl.trigger);
        continue;
      }
      return; // liquidating: progresses at bars only
    }
  }

  // ----- causal fills at one bar of the slot's symbol -----

  const proxyRaw = (p: Proxy, side: 'buy' | 'sell', o: number, h: number, l: number, c: number) =>
    p === 'open' ? o : p === 'adverse' ? (side === 'buy' ? h : l) : (o + h + l + c) / 4;

  const causalBar = (sl: Slot, s: number, k: number, T: number) => {
    const d = ds[sl.symbol]!;
    const j = d.sBarStart[s]! + k;
    const v = vol[sl.symbol]![j]!;
    const u = T + 60; // the fill is accounted at the bar's end
    const ex = sl.ex;
    const o = d.bOpen[j]!;
    const h = d.bHigh[j]!;
    const l = d.bLow[j]!;
    const c = d.bClose[j]!;

    if (sl.phase === 'pending' && T >= sl.order.release && T < sl.order.deadline) {
      const raw = proxyRaw(ex.proxy, 'buy', o, h, l, c);
      const price = raw * (1 + ex.costBps / 10_000);
      const remaining = sl.order.target - sl.order.filledPrincipal;
      const want = remaining / price;
      const cap = ex.participation === Infinity ? Infinity : ex.participation * v;
      const shares = Math.min(want, cap);

      if (shares > 0) {
        const all = shares === want;

        buy(sl, s, k, u, raw, price, shares, all ? remaining : shares * price);
        if (all) {
          sl.phase = 'held';
          sl.order.end = 'filled';
          sl.order.endT = u;
        }
      }
    } else if (sl.phase === 'liquidating' && T >= sl.xRelease) {
      const lot = sl.lot!;
      const raw = proxyRaw(ex.proxy, 'sell', o, h, l, c);
      const price = raw * (1 - ex.costBps / 10_000);
      const cap = ex.exitParticipation === Infinity ? Infinity : ex.exitParticipation * v;

      if (cap > 0) {
        const final = cap >= lot.shares;
        const reason = sl.order.end === 'min-fill-abandon' ? 'minimum-fill liquidation' : (sl.order.virtualExitReason ?? 'exit');

        sell(sl, s, k, u, raw, price, final ? lot.shares : cap, final, reason, !final);
      }
    }
  };

  // ----- legacy fills (runPoolN's openLot / exitFill at the virtual fills) -----

  const legacyOpen = (sl: Slot, s: number, k: number) => {
    const trade = sl.trade;
    const ex = sl.ex;
    // the canonical prices exactly when the cost is the virtual book's; else the raw price re-costed
    const price = ex.costBps === 5 ? trade.ePrice : trade.eRaw * (1 + ex.costBps / 10_000);
    const shares = ex.target / price;

    sl.phase = 'held';
    buy(sl, s, k, trade.eT, trade.eRaw, price, shares, ex.target);
    sl.order.end = 'filled';
    sl.order.endT = trade.eT;
    sl.nextExit = 0;
  };

  const legacyExitsAt = (s: number, sym: string, k: number) => {
    while (slot && slot.phase === 'held' && slot.symbol === sym) {
      const sl: Slot = slot;
      const f = sl.trade.fills[sl.nextExit];

      if (!f || f.s !== s || f.k !== k) return;
      sl.nextExit++;
      sl.order.trigger = f.t;
      sl.order.exitRelease = f.t;

      const price = sl.ex.costBps === 5 ? f.price : f.raw * (1 - sl.ex.costBps / 10_000);

      sell(sl, s, k, f.t, f.raw, price, sl.lot!.shares, true, f.reason, false);
    }
  };

  // ----- the timeline -----

  const ix = new Map<string, number>();
  const daily = new Float64Array(sessionCount).fill(NaN);
  let sessionsHeld = 0;
  let sessionsReserved = 0;

  for (let s = 0; s <= endIndex; s++) {
    const sTime = ref.sTime[s]!;
    const closeTime = ref.sCloseTime[s]!;

    heldInSession = slot !== null && (slot as Slot).lot !== null && (slot as Slot).lot!.shares > 0;
    reservedInSession = slot !== null;

    const idle = slot === null && nextDecisionTime() > closeTime;

    if (!idle) {
      for (const sym of syms) ix.set(sym, 0);

      for (;;) {
        let T = Infinity;

        for (const sym of syms) {
          const d = ds[sym]!;
          const k = ix.get(sym)!;

          if (k < d.sBarCount[s]!) T = Math.min(T, d.bTime[d.sBarStart[s]! + k]!);
        }
        if (T === Infinity) break;

        decideUntil(T);
        if (causal) events(T);

        if (!causal) {
          for (const sym of spec.exitOrder) {
            if (!syms.includes(sym)) continue;

            const k = ix.get(sym)!;
            const d = ds[sym]!;

            if (k < d.sBarCount[s]! && d.bTime[d.sBarStart[s]! + k] === T) legacyExitsAt(s, sym, k);
          }
          for (const sym of spec.exitOrder) {
            if (!syms.includes(sym)) continue;

            const k = ix.get(sym)!;
            const d = ds[sym]!;

            if (!(k < d.sBarCount[s]! && d.bTime[d.sBarStart[s]! + k] === T)) continue;

            const sl = slot as Slot | null;

            if (sl && sl.phase === 'reserved' && sl.symbol === sym && sl.trade.eS === s && sl.trade.eK === k) {
              legacyOpen(sl, s, k);
              legacyExitsAt(s, sym, k);
            }
          }
        } else {
          const sl = slot as Slot | null;

          if (sl) {
            const k = ix.get(sl.symbol)!;
            const d = ds[sl.symbol]!;

            if (k < d.sBarCount[s]! && d.bTime[d.sBarStart[s]! + k] === T) causalBar(sl, s, k, T);
          }
        }

        // the mark: the funded lot's symbol prints at T (after the step's fills)
        const sl = slot as Slot | null;

        if (sl && sl.lot && sl.lot.shares > 0) {
          heldInSession = true;

          const d = ds[sl.symbol]!;
          const k = ix.get(sl.symbol)!;

          if (k < d.sBarCount[s]! && d.bTime[d.sBarStart[s]! + k] === T)
            mark(sl.lot, s, causal ? T + 60 : T, d.bClose[d.sBarStart[s]! + k]!);
        }
        if (slot) reservedInSession = true;

        for (const sym of syms) {
          const d = ds[sym]!;
          const k = ix.get(sym)!;

          if (k < d.sBarCount[s]! && d.bTime[d.sBarStart[s]! + k] === T) ix.set(sym, k + 1);
        }
      }

      // the close: decisions stamped ≤ the close, then (legacy) the closing-print exits and fills
      decideUntil(closeTime);
      if (causal) events(closeTime);
      else {
        for (const sym of spec.exitOrder) if (syms.includes(sym)) legacyExitsAt(s, sym, ds[sym]!.sBarCount[s]!);
        for (const sym of spec.exitOrder) {
          if (!syms.includes(sym)) continue;

          const sl = slot as Slot | null;
          const count = ds[sym]!.sBarCount[s]!;

          if (sl && sl.phase === 'reserved' && sl.symbol === sym && sl.trade.eS === s && sl.trade.eK === count) {
            legacyOpen(sl, s, count);
            legacyExitsAt(s, sym, count);
          }
        }
      }
    }

    const sl = slot as Slot | null;
    let closeValue = realized;

    if (sl && sl.lot && sl.lot.shares > 0) {
      const price = ds[sl.symbol]!.sClose[s]!;

      heldInSession = true;
      mark(sl.lot, s, closeTime, price);
      closeValue += markValue(sl.lot, price, sTime);
    }
    if (slot) reservedInSession = true;
    daily[s] = closeValue;
    if (heldInSession) sessionsHeld++;
    if (reservedInSession) sessionsReserved++;
  }

  // the end: the open lot marked at the last close with its accrued interest (no exit cost); open orders labelled
  let unrealized = 0;
  const last = slot as Slot | null;

  if (last) {
    const o = last.order;

    if (last.phase === 'pending' || last.phase === 'reserved') {
      o.end = 'pending-at-end';
      o.endT = null;
    }
    if (last.lot && last.lot.shares > 0) {
      const lot = last.lot;
      const price = ds[lot.symbol]!.sClose[endIndex]!;
      const accrued = interestOf(lot, ref.sTime[endIndex]!);
      const m = lot.shares * price - lot.principal - accrued;

      lot.unrealized = m;
      lot.interest += accrued;
      lot.net = lot.realized + m;
      unrealized = m;
    }
    if (!causal && last.phase === 'held') {
      const f = last.trade.fills[last.nextExit];

      if (f && f.s <= endIndex) throw new Error(`an exit fill was skipped (lot ${last.lot!.id})`);
    }
  }

  // ----- the ledger (vg-l0-risk-metrics/ledger.ts) -----

  const calSym = syms.includes('VGT') ? 'VGT' : door.symbols[0]!;
  const cal = door.sym[calSym]!.ds;
  const ledgerLots: LotLedger[] = lots.map((l) => {
    const one = l.tranches.length === 1;
    const shares0 = l.tranches.reduce((a, x) => a + x.shares, 0);
    const principal0 = l.tranches.reduce((a, x) => a + x.principal, 0);

    return {
      id: l.id,
      book: l.book,
      symbol: l.symbol,
      kind: l.trade.kind,
      principal0: one ? l.tranches[0]!.principal : principal0,
      shares0: one ? l.tranches[0]!.shares : shares0,
      entryT: l.tranches[0]!.t,
      entryDate: door.dates[l.tranches[0]!.s]!,
      entryRaw: one ? l.tranches[0]!.raw : l.tranches.reduce((a, x) => a + x.shares * x.raw, 0) / shares0,
      entryPrice: one ? l.tranches[0]!.price : principal0 / shares0,
      fills: l.exits,
      open: l.open,
      net: l.net,
      interest: l.interest,
      costs: l.costs,
      canonicalMae: Math.min(l.worst, l.net),
      marks: l.marks
    };
  });

  return {
    model: model.id,
    mode: model.mode,
    endIndex,
    lots,
    orders,
    funding,
    decisions,
    refusals,
    daily,
    realized,
    unrealized,
    net: realized + unrealized,
    sessionsHeld,
    sessionsReserved,
    ledger: {
      lots: ledgerLots,
      startT: cal.bTime[cal.sBarStart[0]!]!,
      endT: cal.sCloseTime[endIndex]!,
      endDate: door.dates[endIndex]!,
      costBps: 5,
      rate,
      budget
    }
  };
};
