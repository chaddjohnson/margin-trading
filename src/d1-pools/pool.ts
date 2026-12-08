// The N-book POOLED REPLAY (GPU Phase 12, research/gpu-phase12/DESIGN.md §3.1): Priority 3's runPool
// (src/vg-d1-growth-joint/pool.ts) generalized, statement for statement, from its four fixed books and two symbols to an
// explicit book list, symbol list and same-instant order. The ALLOCATION POLICY is runPool's, unchanged: one exclusive
// funded slot; a virtual trade can be funded only at its own decision (dT) from the state known at dT (grant iff no lot
// is open and no order is reserved; refusals never feed back into a book); same-instant decisions in the tie order; a
// granted decision reserves the budget until its fill (the book's own fill), then opens the funded lot, which exits
// exactly as its virtual trade does; marks at every print of the held (or just closed / opened) lot's symbol and at every
// close; strict minute, session and period drawdown trackers.
//
// runPool itself is NOT changed (Strategy Lab's portfolio runner fingerprints its import closure): the generalization
// lives here and the equivalence is a test (src/d1-pools/tests/pool.test.ts: runPoolN with legacySpec(first, tieOrder) on
// Priority 3's four books gives runPool's result exactly — every lot, fill, decision, refusal, mark, drawdown, daily and
// series value — on random quads under every option). The only topology-specific inputs are the PoolSpecN fields:
//   bookOrder   the books whose decision counters the result carries (runPool: all four, given or not)
//   tieOrder    the same-instant decision order over every book (filtered to the books given)
//   symbols     the instrument order of the timeline (filtered to the symbols with a book given); its first symbol is the
//               reference calendar (refFallback when no book is given)
//   exitOrder   the order in which the symbols printing at one instant are scanned for exits, then for fills (with ONE
//               funded slot it never changes a result: at most one lot is open and at most one order reserved)
//   symbolOf / familyOf / bookIndex   a book's symbol, family label, and the index heldAtClose reports
// The D1-only pool's spec (d1PoolSpec): its topology's books in book order, its tie order, symbols in book order, exits in
// book order, family 'D1'.
//
// The OPTIONAL POST-CAP REENTRY COOLDOWN (MSD1 A04D, GPU Phase 14; contract research/multi-security-d1-pool/assignment04d/
// FEATURE_CONTRACT.md): options.cooldown = { book: N sessions } (absent / empty = OFF: every statement below behaves and
// outputs exactly as before). A FUNDED exit fill of book b whose canonical reason is the unconditional maximum hold's
// (src/d1-hold-cap/config.ts isCapExit) on session index S arms blockedUntil[b] = S + N; a later decision of b with
// decision session dS < S + N is refused ('post-cap cooldown', tested after the blackout and before 'slot occupied'),
// never queued; the books' virtual trades are untouched (no feedback); other books are unaffected. The session index is
// the door's common calendar (every symbol shares it). The result carries cooldownRefused (per cooled book) only when the
// option is ON.
import { Tracker } from '../multi-etf-allocator/engine.ts';
import { secondsPerYear } from '../shared-margin-portfolio/strategy.ts';
import type { Dataset } from '../four-family/data.ts';
import { economics } from '../vg-d1-growth-joint/context.ts';
import type { VFill } from '../vg-d1-growth-joint/books.ts';
import type { Decisions, DrawdownView, Priority } from '../vg-d1-growth-joint/pool.ts';
import { tieOrderOf } from '../vg-d1-growth-joint/pool.ts';
import { type PoolTopology, bookIdsOf, symbolsOf } from './topology.ts';
import { isCapExit } from '../d1-hold-cap/config.ts';
import { COOLDOWN_REASON } from '../d1-cap-cooldown/config.ts';

// A virtual trade of any book (Priority 3's VTrade with the book id as a plain string)
export interface VTradeN {
  book: string;
  id: number;
  kind: string;
  dS: number;
  dT: number;
  dPrice: number;
  eS: number;
  eK: number;
  eT: number;
  eRaw: number;
  ePrice: number;
  fills: VFill[];
  open: boolean;
  vNet: number;
  vInterest: number;
}

export interface VBookN {
  book: string;
  key: string;
  trades: VTradeN[];
  signals: number;
  firstDecision: string | null;
  endIndex: number;
  standalone: { net: number; realized: number; minuteDd: number; dailyDd: number };
}

export interface PoolOptionsN {
  budget?: number;
  rate?: number;
  wholeShares?: boolean;
  fundFrom?: number;
  blackouts?: readonly { first: number; last: number }[];
  enabled?: Partial<Record<string, boolean>>;
  endIndex?: number;
  originIndex?: number;
  periods?: readonly number[];
  detail?: boolean;
  recordMarks?: boolean;
  cooldown?: Readonly<Record<string, number>> | null; // the post-cap reentry cooldown per book, in sessions (absent: OFF)
}

export interface FundingRecordN {
  book: string;
  trade: number;
  kind: string;
  s: number;
  t: number;
  price: number;
  grant: number;
  outcome: 'granted' | 'refused';
  reason: string;
  occupant: string;
  occupantBook: string | null;
}

export interface LotFillN {
  s: number;
  k: number;
  t: number;
  raw: number;
  price: number;
  partial: boolean;
  shares: number;
  principal: number;
  interest: number;
  proceeds: number;
  net: number;
  reason: string;
}

export interface LotN {
  id: number;
  book: string;
  family: string;
  symbol: string;
  trade: VTradeN;
  principal0: number;
  shares0: number;
  shares: number;
  principal: number;
  entryS: number;
  entryT: number;
  entryRaw: number;
  entryPrice: number;
  entryTs: number;
  fills: LotFillN[];
  realized: number;
  interest: number;
  open: boolean;
  net: number;
  unrealized: number;
  costs: number;
  worst: number;
  worstT: number;
  best: number;
  bestT: number;
}

export interface PoolResultN {
  endIndex: number;
  net: number;
  realized: number;
  unrealized: number;
  dd: DrawdownView;
  ddDaily: DrawdownView;
  periods: { boundary: number; equity: number; dd: DrawdownView }[];
  lots: LotN[];
  funding: FundingRecordN[];
  daily: Float64Array;
  principalAtClose: Float64Array;
  valueAtClose: Float64Array;
  heldAtClose: Int8Array;
  peakPrincipal: number;
  peakValue: number;
  sessionsHeld: number;
  decisions: Record<string, Decisions>;
  refusals: Record<string, number>;
  marks: number;
  markChanges: { t: number[]; v: number[] } | null;
  cooldownRefused?: Record<string, number>; // decisions refused by the cooldown, per cooled book (only when ON)
}

export interface PoolSpecN {
  bookOrder: readonly string[];
  tieOrder: readonly string[];
  symbols: readonly string[];
  exitOrder: readonly string[];
  refFallback: string;
  symbolOf: (book: string) => string;
  familyOf: (book: string) => string;
  bookIndex: (book: string) => number;
}

const view = (t: Tracker): DrawdownView => {
  const s = t.stats();

  return { max: s.maximum, peakT: s.peakTime, troughT: s.troughTime, recoveryT: s.recoveryTime };
};

// Priority 3's four-book topology (runPool's constants): the equivalence proof's spec
export const legacySpec = (first: Priority, tieOrder?: readonly string[]): PoolSpecN => {
  const all = ['D1:GDX', 'D1:VGT', 'G:GDX', 'G:VGT'];
  const index = new Map(tieOrderOf('D1').map((b, i) => [b as string, i]));

  if (tieOrder && new Set(tieOrder).size !== 4) throw new Error('a tie order names all four books once');
  return {
    bookOrder: all,
    tieOrder: tieOrder ?? tieOrderOf(first),
    symbols: ['GDX', 'VGT'],
    exitOrder: ['VGT', 'GDX'],
    refFallback: 'VGT',
    symbolOf: (b) => b.slice(b.indexOf(':') + 1),
    familyOf: (b) => (b.startsWith('D1') ? 'D1' : 'G'),
    bookIndex: (b) => index.get(b)!
  };
};

// The D1-only pool's spec: every topology book, its tie order, symbols and exits in book order, family D1
export const d1PoolSpec = (t: PoolTopology): PoolSpecN => {
  const ids = bookIdsOf(t);
  const syms = symbolsOf(t);
  const symOf = new Map(t.books.map((b) => [b.id, b.symbol]));
  const index = new Map(ids.map((b, i) => [b, i]));

  return {
    bookOrder: ids,
    tieOrder: t.tieOrder,
    symbols: syms,
    exitOrder: syms,
    refFallback: syms[0]!,
    symbolOf: (b) => {
      const s = symOf.get(b);

      if (s === undefined) throw new Error(`${b} is not a book of the pool`);
      return s;
    },
    familyOf: () => 'D1',
    bookIndex: (b) => index.get(b)!
  };
};

export const runPoolN = (
  datasets: Readonly<Record<string, Dataset>>,
  books: readonly VBookN[],
  spec: PoolSpecN,
  options: PoolOptionsN = {}
): PoolResultN => {
  const budget = options.budget ?? economics.budget;
  const rate = options.rate ?? economics.rate;
  const enabled = (b: string) => options.enabled?.[b] !== false;
  const order = spec.tieOrder.filter((b) => books.some((x) => x.book === b));

  const bookOf = new Map(books.map((b) => [b.book, b]));

  if (bookOf.size !== books.length) throw new Error('a book is given twice');

  // the instruments of the timeline: the symbols that have a book (the N-book engine's market securities)
  const syms = spec.symbols.filter((s) => books.some((b) => spec.symbolOf(b.book) === s));
  const ref = datasets[syms[0] ?? spec.refFallback]!;
  const sessionCount = ref.sessionCount;
  const endIndex = Math.min(options.endIndex ?? Math.max(0, ...books.map((b) => b.endIndex)), sessionCount - 1);
  const origin = options.originIndex ?? 0;
  const fundFrom = options.fundFrom ?? 0;
  const detail = options.detail ?? false;
  const cursor = new Map<string, number>(order.map((b) => [b, 0]));
  const lists = new Map<string, VTradeN[]>(order.map((b) => [b, bookOf.get(b)!.trades]));
  const lots: LotN[] = [];
  const funding: FundingRecordN[] = [];
  const decisions = Object.fromEntries(spec.bookOrder.map((b) => [b, { total: 0, granted: 0, refused: 0 }])) as Record<
    string,
    Decisions
  >;
  const refusals: Record<string, number> = {};
  let open: LotN | null = null; // the one funded slot
  let reserved: VTradeN | null = null; // a granted order awaiting its fill
  let realized = 0;
  let lotId = 0;
  let marks = 0;
  let nextExit = 0; // index of the open lot's next exit fill
  // the post-cap reentry cooldown: N per cooled book; the first eligible session index after a funded cap exit
  const cooldown = new Map<string, number>(Object.entries(options.cooldown ?? {}).filter(([b]) => bookOf.has(b)));
  const blockedUntil = new Map<string, number>();
  const cooldownRefused: Record<string, number> = Object.fromEntries(
    spec.bookOrder.filter((b) => cooldown.has(b)).map((b) => [b, 0])
  );

  const blackedOut = (s: number) => (options.blackouts ?? []).some((b) => s >= b.first && s <= b.last);
  const occupant = () =>
    open
      ? `${open.book} lot ${open.id} ($${open.principal.toFixed(2)})`
      : reserved
        ? `${reserved.book} order ($${budget.toFixed(2)})`
        : '';

  const decide = (b: string, trade: VTradeN) => {
    const d = decisions[b]!;
    let reason = '';
    let grant = 0;

    d.total++;

    if (!enabled(b)) reason = 'component disabled';
    else if (trade.dS < fundFrom) reason = 'before the funding start';
    else if (blackedOut(trade.dS)) reason = 'blackout';
    else if (open?.book === b || reserved?.book === b)
      throw new Error(`${b} decided while it holds a lot or an order (trade ${trade.id})`);
    else if (blockedUntil.has(b) && trade.dS < blockedUntil.get(b)!) {
      reason = COOLDOWN_REASON;
      cooldownRefused[b]!++;
    } else if (open || reserved) reason = 'slot occupied';
    else grant = budget;

    if (grant > 0) d.granted++;
    else {
      d.refused++;
      refusals[reason] = (refusals[reason] ?? 0) + 1;
    }

    if (detail)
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
        occupantBook: open?.book ?? reserved?.book ?? null
      });

    if (grant > 0) reserved = trade;
  };

  // every decision of every book stamped ≤ t, in time order; the same instant → the tie order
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

  const openLot = (trade: VTradeN) => {
    reserved = null;

    const ds = datasets[spec.symbolOf(trade.book)]!;
    let shares = budget / trade.ePrice;
    let principal = budget;

    if (options.wholeShares) {
      shares = Math.floor(shares + 1e-9);
      principal = shares * trade.ePrice;
    }

    if (!(shares > 0)) return;

    const lot: LotN = {
      id: ++lotId,
      book: trade.book,
      family: spec.familyOf(trade.book),
      symbol: spec.symbolOf(trade.book),
      trade,
      principal0: principal,
      shares0: shares,
      shares,
      principal,
      entryS: trade.eS,
      entryT: trade.eT,
      entryRaw: trade.eRaw,
      entryPrice: trade.ePrice,
      entryTs: ds.sTime[trade.eS]!,
      fills: [],
      realized: 0,
      interest: 0,
      open: true,
      net: 0,
      unrealized: 0,
      costs: shares * (trade.ePrice - trade.eRaw),
      worst: Infinity,
      worstT: NaN,
      best: -Infinity,
      bestT: NaN
    };

    lots.push(lot);
    open = lot;
    nextExit = 0;
  };

  const exitFill = (lot: LotN, f: VFill) => {
    const sTime = datasets[lot.symbol]!.sTime[f.s]!;
    const sold = f.partial
      ? options.wholeShares
        ? Math.floor(lot.shares * f.f + 1e-9)
        : lot.shares * f.f
      : lot.shares;
    const repaid = f.partial ? (options.wholeShares ? sold * lot.entryPrice : lot.principal * f.f) : lot.principal;
    const interest = repaid * rate * ((sTime - lot.entryTs) / secondsPerYear);
    const proceeds = sold * f.price;
    const net = proceeds - repaid - interest;

    lot.fills.push({
      s: f.s,
      k: f.k,
      t: f.t,
      raw: f.raw,
      price: f.price,
      partial: f.partial,
      shares: sold,
      principal: repaid,
      interest,
      proceeds,
      net,
      reason: f.reason
    });
    lot.realized += net;
    lot.interest += interest;
    lot.costs += sold * (f.raw - f.price);
    realized += net;
    // a FUNDED unconditional-maximum-hold exit arms the book's cooldown (S counts as session 1)
    if (isCapExit(f.reason) && cooldown.has(lot.book)) blockedUntil.set(lot.book, f.s + cooldown.get(lot.book)!);

    if (f.partial) {
      lot.shares = lot.shares - sold;
      lot.principal = lot.principal - repaid;
    } else {
      lot.shares = 0;
      lot.principal = 0;
      lot.open = false;
      lot.net = lot.realized;
      open = null;
    }
  };

  // the open lot's exit fills due at (s, k) of its symbol (in book order; a lot's fills are in time order)
  const exitsAt = (s: number, sym: string, k: number) => {
    while (open && open.symbol === sym) {
      const f = open.trade.fills[nextExit];

      if (!f || f.s !== s || f.k !== k) return;
      nextExit++;
      exitFill(open, f);
    }
  };

  // ----- the timeline -----

  const minute = new Tracker(0, ref.bTime[ref.sBarStart[origin]!]!);
  const sessionT = new Tracker(0, ref.sTime[origin]!);
  const boundaries = [...(options.periods ?? [])].sort((a, b) => a - b);
  const periodTrackers: { boundary: number; equity: number; tracker: Tracker | null }[] = boundaries.map((b) => ({
    boundary: b,
    equity: NaN,
    tracker: null
  }));
  const daily = new Float64Array(sessionCount).fill(NaN);
  const principalAtClose = new Float64Array(sessionCount);
  const valueAtClose = new Float64Array(sessionCount);
  const heldAtClose = new Int8Array(sessionCount).fill(-1);
  const bookIndex = (b: string) => spec.bookIndex(b);
  let peakPrincipal = 0;
  let peakValue = 0;
  let sessionsHeld = 0;

  const markOf = (lot: LotN, price: number, sTime: number) =>
    lot.shares * price - lot.principal - lot.principal * rate * ((sTime - lot.entryTs) / secondsPerYear);
  const lotMark = (lot: LotN, price: number, sTime: number, t: number) => {
    const m = lot.realized + markOf(lot, price, sTime);

    if (m < lot.worst) {
      lot.worst = m;
      lot.worstT = t;
    }
    if (m > lot.best) {
      lot.best = m;
      lot.bestT = t;
    }
  };
  const markChanges = options.recordMarks ? { t: [] as number[], v: [] as number[] } : null;
  const record = (value: number, t: number) => {
    if (markChanges && markChanges.v.at(-1) !== value) {
      markChanges.t.push(t);
      markChanges.v.push(value);
    }
    minute.updateStrict(value, t);
    for (const p of periodTrackers) if (p.tracker) p.tracker.updateStrict(value, t);
    marks++;
  };

  const ix = new Map<string, number>(); // the next bar index of each symbol in the current session

  for (let s = origin; s <= endIndex; s++) {
    const sTime = ref.sTime[s]!;
    const closeTime = ref.sCloseTime[s]!;
    let held = open !== null;
    const noDecision = nextDecisionTime() > closeTime;
    // Flat with nothing reserved and no decision before the close: nothing can happen inside the session.
    const skipBars = !open && !reserved && noDecision;
    // Held, quiet: no decision, no fill and no exit of the funded lot inside the session — its symbol's regular
    // minutes are marked in a tight loop with the same expressions (bit-identical marks).
    const lotNow = open as LotN | null;
    const quiet =
      lotNow !== null &&
      noDecision &&
      !reserved &&
      !(lotNow.trade.fills[nextExit] && lotNow.trade.fills[nextExit]!.s === s);

    if (quiet && lotNow) {
      const ds = datasets[lotNow.symbol]!;
      const start = ds.sBarStart[s]!;
      const count = ds.sBarCount[s]!;
      const interest = lotNow.principal * rate * ((sTime - lotNow.entryTs) / secondsPerYear);

      if (lotNow.principal > peakPrincipal) peakPrincipal = lotNow.principal;

      for (let k = 0; k < count; k++) {
        const price = ds.bClose[start + k]!;
        const mv = lotNow.shares * price;

        if (mv > peakValue) peakValue = mv;
        if (detail) lotMark(lotNow, price, sTime, ds.bTime[start + k]!);
        record(realized + (mv - lotNow.principal - interest), ds.bTime[start + k]!);
      }
    } else if (!skipBars) {
      for (const sym of syms) ix.set(sym, 0);

      for (;;) {
        // the next bar start of either symbol
        let T = Infinity;

        for (const sym of syms) {
          const ds = datasets[sym]!;
          const k = ix.get(sym)!;

          if (k < ds.sBarCount[s]!) T = Math.min(T, ds.bTime[ds.sBarStart[s]! + k]!);
        }

        if (T === Infinity) break;

        const heldBefore: string | null = open ? (open as LotN).symbol : null;

        decideUntil(T);

        // the symbols printing at T, in the exit/fill book order
        let markHeld = false;

        for (const sym of spec.exitOrder) {
          if (!syms.includes(sym)) continue;

          const ds = datasets[sym]!;
          const k = ix.get(sym)!;

          if (!(k < ds.sBarCount[s]! && ds.bTime[ds.sBarStart[s]! + k] === T)) continue;
          exitsAt(s, sym, k);
        }

        for (const sym of spec.exitOrder) {
          if (!syms.includes(sym)) continue;

          const ds = datasets[sym]!;
          const k = ix.get(sym)!;

          if (!(k < ds.sBarCount[s]! && ds.bTime[ds.sBarStart[s]! + k] === T)) continue;

          const r = reserved as VTradeN | null;

          if (r && spec.symbolOf(r.book) === sym && r.eS === s && r.eK === k) {
            openLot(r);
            // a funded lot's exits at its own fill bar (the initial risk stop may act in the fill minute)
            exitsAt(s, sym, k);
          }
        }

        // the mark: a held (before or after) lot's symbol prints at T
        const lotAfter = open as LotN | null;

        for (const sym of syms) {
          const ds = datasets[sym]!;
          const k = ix.get(sym)!;

          if (!(k < ds.sBarCount[s]! && ds.bTime[ds.sBarStart[s]! + k] === T)) continue;
          if (sym === heldBefore || sym === lotAfter?.symbol) markHeld = true;
        }

        if (lotAfter) held = true;

        if (markHeld) {
          let value = realized;

          if (lotAfter) {
            const ds = datasets[lotAfter.symbol]!;
            const price = ds.bClose[ds.sBarStart[s]! + ix.get(lotAfter.symbol)!]!;
            const mv = lotAfter.shares * price;

            if (mv > peakValue) peakValue = mv;
            if (lotAfter.principal > peakPrincipal) peakPrincipal = lotAfter.principal;
            if (detail) lotMark(lotAfter, price, sTime, T);
            value += markOf(lotAfter, price, sTime);
          }

          record(value, T);
        }

        for (const sym of syms) {
          const ds = datasets[sym]!;
          const k = ix.get(sym)!;

          if (k < ds.sBarCount[s]! && ds.bTime[ds.sBarStart[s]! + k] === T) ix.set(sym, k + 1);
        }
      }

      // the close: decisions stamped ≤ the close, the closing-print exits and fills of each symbol
      decideUntil(closeTime);

      for (const sym of spec.exitOrder) if (syms.includes(sym)) exitsAt(s, sym, datasets[sym]!.sBarCount[s]!);
      for (const sym of spec.exitOrder) {
        if (!syms.includes(sym)) continue;

        const r = reserved as VTradeN | null;
        const count = datasets[sym]!.sBarCount[s]!;

        if (r && spec.symbolOf(r.book) === sym && r.eS === s && r.eK === count) {
          openLot(r);
          exitsAt(s, sym, count);
        }
      }
    }

    const lotClose = open as LotN | null;
    let closeValue = realized;

    if (lotClose) {
      const price = datasets[lotClose.symbol]!.sClose[s]!;
      const mv = lotClose.shares * price;

      if (mv > peakValue) peakValue = mv;
      if (lotClose.principal > peakPrincipal) peakPrincipal = lotClose.principal;
      if (detail) lotMark(lotClose, price, sTime, closeTime);
      closeValue += markOf(lotClose, price, sTime);
      valueAtClose[s] = mv;
      principalAtClose[s] = lotClose.principal;
      heldAtClose[s] = bookIndex(lotClose.book);
      held = true;
    }

    record(closeValue, closeTime);
    sessionT.updateStrict(closeValue, sTime);
    daily[s] = closeValue;
    if (held) sessionsHeld++;

    // a period starts after its boundary's close: its tracker's peak is the marked net at that close
    for (const p of periodTrackers)
      if (p.boundary === s) {
        p.equity = closeValue;
        p.tracker = new Tracker(closeValue, closeTime);
      }
  }

  // the end: the open lot marked at the last close with its accrued interest (no exit cost)
  let unrealized = 0;
  const last = open as LotN | null;

  if (last) {
    const ds = datasets[last.symbol]!;
    const accrued = last.principal * rate * ((ds.sTime[endIndex]! - last.entryTs) / secondsPerYear);
    const mark = last.shares * ds.sClose[endIndex]! - last.principal - accrued;

    last.unrealized = mark;
    last.interest += accrued;
    last.net = last.realized + mark;
    unrealized = mark;
    if (last.trade.fills[nextExit] && last.trade.fills[nextExit]!.s <= endIndex)
      throw new Error(`an exit fill was skipped (lot ${last.id})`);
  }

  return {
    endIndex,
    net: realized + unrealized,
    realized,
    unrealized,
    dd: view(minute),
    ddDaily: view(sessionT),
    periods: periodTrackers.map((p) => ({
      boundary: p.boundary,
      equity: p.equity,
      dd: p.tracker ? view(p.tracker) : { max: 0, peakT: NaN, troughT: NaN, recoveryT: NaN }
    })),
    lots,
    funding,
    daily,
    principalAtClose,
    valueAtClose,
    heldAtClose,
    peakPrincipal,
    peakValue,
    sessionsHeld,
    decisions,
    refusals,
    marks,
    markChanges,
    ...(cooldown.size ? { cooldownRefused } : {})
  };
};
