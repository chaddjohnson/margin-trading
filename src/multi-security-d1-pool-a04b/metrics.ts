// MSD1-A04B per-replay figures (PROTOCOL.md §7). Risk: the unchanged canonical metric functions
// (src/vg-l0-risk-metrics/metrics.ts portfolioPath, strictDrawdown, bankedDrawdown, realizedDrawdown, tradeRisk) on the
// replay's ledger — in the legacy fill model they equal the canonical record exactly (identity.ts); in the causal model
// they are the same definitions applied to a NON-CANONICAL diagnostic ledger (labelled so in every report). Execution
// figures (orders, fills, delays, slippage, occupancy, displacement) are this study's descriptive diagnostics.
import type { PoolDoor } from '../d1-pools/door.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import {
  bankedDrawdown,
  markedDrawdown,
  portfolioPath,
  realizedDrawdown,
  strictDrawdown,
  tradeRisk
} from '../vg-l0-risk-metrics/metrics.ts';
import type { SessionClock } from './clock.ts';
import type { ExecResult, OrderRec, XLot } from './exec.ts';

export const LIMITS = { markedDd: 40_000, principalLoss: 25_000, bankedDd: 25_000, secondaryMarkedDd: 35_000 } as const;

const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const max0 = (xs: number[]) => xs.reduce((a, x) => (x > a ? x : a), 0);

export const riskOf = (x: ExecResult) => {
  const L = x.ledger;
  const pts = portfolioPath(L);
  const dd = strictDrawdown(
    pts.map((p) => ({ t: p.t, v: p.m })),
    0,
    pts[0]!.t
  );
  const trades = L.lots.map((l) => tradeRisk(l, L.endT));

  return {
    pts,
    markedDd: dd.max,
    markedDdPeakT: dd.peakT,
    markedDdTroughT: dd.troughT,
    bankedDdLiq: bankedDrawdown(pts, 'liquidation').max,
    bankedDdMarked: bankedDrawdown(pts, 'marked').max,
    principalLossLiq: max0(trades.map((t) => t.principalLossLiq)),
    principalLossMarked: max0(trades.map((t) => t.principalLossMarked)),
    realizedDd: realizedDrawdown(pts).max,
    trades
  };
};

// scheduled regular-session seconds in [a, b] (a ≤ b), on the door's clock
export const sessionSeconds = (c: SessionClock, a: number, b: number) => {
  if (!(b > a)) return 0;

  let x = 0;
  let lo = 0;
  let hi = c.sessions;

  while (lo < hi) {
    const mid = (lo + hi) >> 1;

    if (c.closeT[mid]! > a) hi = mid;
    else lo = mid + 1;
  }
  for (let s = lo; s < c.sessions && c.openT[s]! < b; s++)
    x += Math.max(0, Math.min(b, c.closeT[s]!) - Math.max(a, c.openT[s]!));
  return x;
};

const q = (xs: number[], f: number) => (xs.length ? r4(quantile([...xs].sort((u, v) => u - v), f)) : null);
const dist = (xs: number[]) => ({
  n: xs.length,
  p10: q(xs, 0.1),
  median: q(xs, 0.5),
  p90: q(xs, 0.9),
  max: xs.length ? r4(Math.max(...xs)) : null
});

// the realized-equity DD of A04 (metrics.ts realizedEquityDd): the cumulative closed-lot net ordered by exit date
const realizedEquityDd = (lots: readonly XLot[], dates: readonly string[]) => {
  const closed = lots
    .map((l, i) => ({ l, i }))
    .filter((y) => !y.l.open)
    .sort((a, b) => {
      const da = dates[a.l.exitS.at(-1)!]!;
      const db = dates[b.l.exitS.at(-1)!]!;

      return da < db ? -1 : da > db ? 1 : a.i - b.i;
    });
  let eq = 0;
  let peak = 0;
  let dd = 0;

  for (const { l } of closed) {
    eq += l.net;
    peak = Math.max(peak, eq);
    dd = Math.max(dd, peak - eq);
  }
  return dd;
};

export interface SummaryOptions {
  canonicalGranted?: ReadonlySet<string> | null; // "book|trade" funded by the canonical replay (displacement)
  boundaries?: readonly number[]; // session indices: period (slice) figures after each boundary close
}

export const summarize = (door: PoolDoor, clock: SessionClock, x: ExecResult, o: SummaryOptions = {}) => {
  const risk = riskOf(x);
  const dates = door.dates;
  const ds = door.sym[door.symbols[0]!]!.ds;
  const sessions = x.endIndex + 1;
  const lots = x.lots;
  const orders = x.orders;
  const closed = lots.filter((l) => !l.open);

  // annual marked P&L (A04 / recordOfPool convention: Σ of the close-to-close changes by calendar year)
  const annualMarked: Record<string, number> = {};
  let prev = 0;

  for (let s = 0; s <= x.endIndex; s++) {
    const v = x.daily[s]!;

    if (Number.isNaN(v)) continue;

    const y = dates[s]!.slice(0, 4);

    annualMarked[y] = (annualMarked[y] ?? 0) + (v - prev);
    prev = v;
  }

  const annualRealized: Record<string, number> = {};

  for (const l of closed) {
    const y = dates[l.exitS.at(-1)!]!.slice(0, 4);

    annualRealized[y] = (annualRealized[y] ?? 0) + l.net;
  }

  // principal-days (session dates)
  let principalDays = 0;

  for (const l of lots) {
    const ev: { s: number; d: number }[] = [
      ...l.tranches.map((t) => ({ s: t.s, d: t.principal })),
      ...l.exits.map((f, i) => ({ s: l.exitS[i]!, d: -f.principal }))
    ].sort((a, b) => a.s - b.s || b.d - a.d);
    let p = 0;
    let from = ev[0]?.s ?? 0;

    for (const e of ev) {
      principalDays += p * ((ds.sTime[e.s]! - ds.sTime[from]!) / 86400);
      p += e.d;
      from = e.s;
    }
    if (l.open) principalDays += p * ((ds.sTime[x.endIndex]! - ds.sTime[from]!) / 86400);
  }

  const mins = (a: number | null, b: number | null) => (a === null || b === null ? null : sessionSeconds(clock, a, b) / 60);
  const liquidated = (y: OrderRec) => y.exitComplete !== null && y.virtualExitT !== null && y.end !== 'min-fill-abandon';
  const carried = (y: OrderRec) => liquidated(y) && sessionsBetween(ds.sTime, ds.sCloseTime, y.virtualExitT!, y.exitComplete!) > 0;

  // per-book figures
  const books = [...new Set([...Object.keys(x.decisions)])];
  const perBook = Object.fromEntries(
    books.map((b) => {
      const bl = lots.filter((l) => l.book === b);
      const bo = orders.filter((y) => y.book === b);

      return [
        b,
        {
          decisions: x.decisions[b]!.total,
          granted: x.decisions[b]!.granted,
          refused: x.decisions[b]!.refused,
          orders: bo.length,
          ordersFilled: bo.filter((y) => y.end === 'filled').length,
          ordersUnfilled: bo.filter((y) => y.filledShares === 0).length,
          liquidations: bo.filter(liquidated).length,
          liquidationsCarried: bo.filter(carried).length,
          liquidationsOpenAtEnd: bo.filter((y) => y.exitComplete === null && y.lot !== null && (y.trigger !== null || y.end === 'min-fill-abandon')).length,
          minutesToFullFill: dist(bo.flatMap((y) => (y.end === 'filled' ? [mins(y.accepted, y.lastFill)!] : []))),
          exitDelayMinutes: dist(bo.flatMap((y) => (liquidated(y) ? [mins(y.virtualExitT, y.exitComplete)!] : []))),
          lots: bl.length,
          net: r2(bl.reduce((a, l) => a + l.net, 0)),
          filledPrincipal: r2(bo.reduce((a, y) => a + y.filledPrincipal, 0)),
          targetPrincipal: r2(bo.reduce((a, y) => a + y.target, 0)),
          costs: r2(bl.reduce((a, l) => a + l.costs, 0)),
          interest: r2(bl.reduce((a, l) => a + l.interest, 0)),
          slippageEntry: r2(bl.reduce((a, l) => a + l.slippage.entry, 0)),
          slippageExit: r2(bl.reduce((a, l) => a + l.slippage.exit, 0))
        }
      ];
    })
  );

  // orders: fill rate, time to fill, delays
  const fillRate = orders.map((y) => y.filledPrincipal / y.target);
  const toFirst = orders.flatMap((y) => (y.firstFill === null ? [] : [mins(y.accepted, y.firstFill)!]));
  const toLast = orders.flatMap((y) => (y.end === 'filled' ? [mins(y.accepted, y.lastFill)!] : []));
  const exitDelay = orders.flatMap((y) =>
    y.exitComplete !== null && y.virtualExitT !== null && y.end !== 'min-fill-abandon' ? [mins(y.virtualExitT, y.exitComplete)!] : []
  );
  const exitDelaySessions = orders.flatMap((y) =>
    y.exitComplete !== null && y.virtualExitT !== null && y.end !== 'min-fill-abandon'
      ? [sessionsBetween(ds.sTime, ds.sCloseTime, y.virtualExitT, y.exitComplete)]
      : []
  );
  const ends: Record<string, number> = {};

  for (const y of orders) ends[y.end ?? 'none'] = (ends[y.end ?? 'none'] ?? 0) + 1;

  // compact per-order rows (deduplication by decision instant across subjects; distributions): book, virtual trade id,
  // decision instant, target, filled principal, end state, minutes to the first / full fill, exit delay in minutes and in
  // sessions (virtual exit → liquidation complete), the lot's net
  const lotById = new Map(lots.map((l) => [l.id, l]));
  const orderRows = orders.map((y) => [
    y.book,
    y.trade,
    y.accepted,
    y.target,
    r2(y.filledPrincipal),
    y.end ?? 'none',
    y.firstFill === null ? null : r2(mins(y.accepted, y.firstFill)!),
    y.end === 'filled' ? r2(mins(y.accepted, y.lastFill)!) : null,
    liquidated(y) ? r2(mins(y.virtualExitT, y.exitComplete)!) : null,
    liquidated(y) ? sessionsBetween(ds.sTime, ds.sCloseTime, y.virtualExitT!, y.exitComplete!) : null,
    y.lot === null ? null : r2(lotById.get(y.lot)!.net)
  ]);

  // displacement vs the canonical funded set
  let displacement = null as null | Record<string, unknown>;

  if (o.canonicalGranted) {
    const mine = new Set(x.funding.filter((f) => f.outcome === 'granted').map((f) => `${f.book}|${f.trade}`));
    const lost: Record<string, number> = {};
    const added: Record<string, number> = {};

    for (const k of o.canonicalGranted) if (!mine.has(k)) lost[k.split('|')[0]!] = (lost[k.split('|')[0]!] ?? 0) + 1;
    for (const k of mine) if (!o.canonicalGranted.has(k)) added[k.split('|')[0]!] = (added[k.split('|')[0]!] ?? 0) + 1;
    displacement = {
      canonicalGranted: o.canonicalGranted.size,
      granted: mine.size,
      lostVsCanonical: lost,
      newVsCanonical: added,
      lost: Object.values(lost).reduce((a, v) => a + v, 0),
      new: Object.values(added).reduce((a, v) => a + v, 0)
    };
  }

  // the open position at the end (terminal exposure) and its liquidation state
  const last = lots.at(-1);
  const openLot =
    last && last.open
      ? {
          book: last.book,
          shares: last.shares,
          principal: r2(last.principal),
          marketValue: r2(last.shares * door.sym[last.symbol]!.ds.sClose[x.endIndex]!),
          mark: r2(last.unrealized),
          liquidating: last.order.trigger !== null || last.order.end === 'min-fill-abandon',
          orderEnd: last.order.end
        }
      : null;
  const pendingAtEnd = orders.filter((y) => y.end === 'pending-at-end').length;

  // periods (fold slices): the slice net and the slice DD reset at each boundary close
  const periods = (o.boundaries ?? []).map((b) => {
    const t = ds.sCloseTime[b]!;
    const atB = x.daily[b]!;

    return {
      boundary: dates[b]!,
      equity: r2(atB),
      after: r2(x.net - atB),
      dd: r2(markedDrawdown(risk.pts, 'marked', t).max),
      bankedDdLiq: r2(bankedDrawdown(risk.pts, 'liquidation', t).max)
    };
  });

  const turnover = lots.reduce(
    (a, l) => a + l.tranches.reduce((u, t) => u + t.principal, 0) + l.exits.reduce((u, f) => u + f.proceeds, 0),
    0
  );
  const qualified =
    risk.markedDd <= LIMITS.markedDd && risk.principalLossLiq <= LIMITS.principalLoss && risk.bankedDdLiq <= LIMITS.bankedDd;

  return {
    net: r2(x.net),
    realized: r2(x.realized),
    unrealized: r2(x.unrealized),
    markedDd: r2(risk.markedDd),
    bankedDdLiq: r2(risk.bankedDdLiq),
    bankedDdMarked: r2(risk.bankedDdMarked),
    principalLossLiq: r2(risk.principalLossLiq),
    principalLossMarked: r2(risk.principalLossMarked),
    realizedDd: r2(risk.realizedDd),
    realizedEquityDd: r2(realizedEquityDd(lots, dates)),
    riskQualified: qualified,
    secondary35: risk.markedDd <= LIMITS.secondaryMarkedDd,
    lots: lots.length,
    wins: closed.filter((l) => l.net > 0).length,
    losses: closed.filter((l) => l.net < 0).length,
    interest: r2(lots.reduce((a, l) => a + l.interest, 0)),
    costs: r2(lots.reduce((a, l) => a + l.costs, 0)),
    slippageEntry: r2(lots.reduce((a, l) => a + l.slippage.entry, 0)),
    slippageExit: r2(lots.reduce((a, l) => a + l.slippage.exit, 0)),
    orders: orders.length,
    orderEnds: ends,
    fillRate: dist(fillRate),
    filledPrincipal: r2(orders.reduce((a, y) => a + y.filledPrincipal, 0)),
    targetPrincipal: r2(orders.reduce((a, y) => a + y.target, 0)),
    minutesToFirstFill: dist(toFirst),
    minutesToFullFill: dist(toLast),
    exitDelayMinutes: dist(exitDelay),
    exitDelaySessions: dist(exitDelaySessions),
    exitCarryover: exitDelaySessions.filter((d) => d > 0).length,
    decisions: Object.values(x.decisions).reduce((a, d) => a + d.total, 0),
    granted: Object.values(x.decisions).reduce((a, d) => a + d.granted, 0),
    refused: Object.values(x.decisions).reduce((a, d) => a + d.refused, 0),
    sessions,
    sessionsHeld: x.sessionsHeld,
    sessionsReserved: x.sessionsReserved,
    timeInMarket: r4(x.sessionsHeld / sessions),
    reservation: r4(x.sessionsReserved / sessions),
    principalDays: Math.round(principalDays),
    netPerMillionPrincipalDays: principalDays > 0 ? r2((x.net / principalDays) * 1e6) : null,
    turnover: r2(turnover),
    annualMarked: Object.fromEntries(Object.entries(annualMarked).map(([k, v]) => [k, r2(v)])),
    annualRealized: Object.fromEntries(Object.entries(annualRealized).map(([k, v]) => [k, r2(v)])),
    perBook,
    orderRows,
    displacement,
    openLot,
    pendingAtEnd,
    periods
  };
};

export type Summary = ReturnType<typeof summarize>;

// the number of session closes passed between two instants (0 = the same session)
const sessionsBetween = (sTime: Float64Array, closeT: Float64Array, a: number, b: number) => {
  let i = 0;
  let n = 0;

  while (i < closeT.length && closeT[i]! < a) i++;
  while (i < closeT.length && closeT[i]! < b) {
    n++;
    i++;
  }
  void sTime;
  return n;
};

// one order's timeline (reports: representative successful and failed orders)
export const timelineOf = (y: OrderRec, lot: XLot | undefined, dates: readonly string[]) => {
  const iso = (t: number | null) => (t === null || !Number.isFinite(t) ? null : new Date(t * 1000).toISOString().slice(0, 16));

  return {
    order: y.id,
    book: y.book,
    trade: y.trade,
    decision: iso(y.accepted),
    decisionDate: dates[y.decisionS],
    virtualEntry: iso(y.virtualEntryT),
    virtualEntryRaw: y.virtualEntryRaw,
    release: iso(y.release),
    deadline: iso(y.deadline),
    target: y.target,
    firstFill: iso(y.firstFill),
    lastFill: iso(y.lastFill),
    entryBars: y.entryBars,
    filledPrincipal: r2(y.filledPrincipal),
    fillRate: r4(y.filledPrincipal / y.target),
    end: y.end,
    endT: iso(y.endT),
    virtualExit: iso(y.virtualExitT),
    virtualExitRaw: y.virtualExitRaw,
    virtualExitReason: y.virtualExitReason,
    trigger: iso(y.trigger),
    exitRelease: iso(y.exitRelease),
    exitBars: y.exitBars,
    exitFirst: iso(y.exitFirst),
    exitComplete: iso(y.exitComplete),
    lotNet: lot ? r2(lot.net) : null,
    entryVwapRaw: lot ? r4(lot.tranches.reduce((a, t) => a + t.shares * t.raw, 0) / lot.tranches.reduce((a, t) => a + t.shares, 0)) : null,
    exitVwapRaw:
      lot && lot.exits.length ? r4(lot.exits.reduce((a, f) => a + f.shares * f.raw, 0) / lot.exits.reduce((a, f) => a + f.shares, 0)) : null,
    slippageEntry: lot ? r2(lot.slippage.entry) : null,
    slippageExit: lot ? r2(lot.slippage.exit) : null
  };
};
