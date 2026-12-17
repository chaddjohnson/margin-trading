// margin-replay — the trade/position/summary accounting of ONE replay, derived only from the canonical, engine-reconciled
// lot ledger (src/vg-l0-risk-metrics/engine.ts toLedger + reconcile: every funded lot with its fills, the interest paid
// with each fill, the per-side costs, and every minute/close mark while open) and checked against the engine's own
// record (Rec: net, realized, unrealized, drawdown) and the period attribution of src/manual-eval/report.ts. Nothing
// here trades, re-prices or closes anything: an open lot stays open and is valued by its last canonical mark.
//
// Definitions (all in US dollars; one exclusive $100,000 funded slot, no compounding):
//   gross P&L            the price move on the traded shares at raw (pre-cost) prices: Σ exit shares × exit raw −
//                        shares × entry raw (for an open lot's remaining shares: × the mark price instead)
//   costs                the modelled per-side transaction costs (5 bps of each executed side, entry and exits;
//                        commission $0; no other slippage modelled)
//   financing            interest at 11 % simple per year on the outstanding funded principal by calendar day ÷ 365,
//                        paid with each exit fill (realized) or accrued to the mark (open)
//   net P&L              gross − costs − financing (= the canonical lot net: Σ fill (proceeds − principal − interest))
//   realized net         Σ of every exit fill's net (partial exits of a still-open lot included)
//   net unrealized       an open lot's canonical marked value of its remaining shares: shares × mark − outstanding
//                        principal − accrued interest. No hypothetical exit cost is charged (the canonical marked-net
//                        convention); the liquidation-equivalent value (after a 5 bps sale cost) is reported apart.
//   combined net         realized net + net unrealized (= the engine's marked net at the last close)
//   MAE                  the canonical lot MAE: the lowest marked P&L of the lot over its life (every minute and close
//                        while open), or its final net if lower — negative values are adverse
import { formatNewYorkTime } from '../../src/lib/session.ts';
import type { Ledger, LotLedger, LotMark } from '../../src/vg-l0-risk-metrics/ledger.ts';

export class AccountingError extends Error {}

export const TOL = 1e-6;
const near = (a: number, b: number, what: string, tol = TOL) => {
  if (!(Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))))
    throw new AccountingError(`${what}: ${a} ≠ ${b}`);
};
const nearCents = (a: number, b: number, what: string, cents = 1) => {
  if (!(Math.abs(a - b) <= cents * 0.01 + 1e-9)) throw new AccountingError(`${what}: ${a} ≠ ${b}`);
};
export const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 10_000) / 10_000;
const utc = (t: number) => new Date(t * 1000).toISOString().replace('.000Z', 'Z');
const et = (t: number) => formatNewYorkTime(t);

export const BOOKS: Record<string, { book: 'D1' | 'Growth'; symbol: string }> = {
  'D1:GDX': { book: 'D1', symbol: 'GDX' },
  'D1:VGT': { book: 'D1', symbol: 'VGT' },
  'G:VGT': { book: 'Growth', symbol: 'VGT' },
  'G:GDX': { book: 'Growth', symbol: 'GDX' }
};
const bookOf = (key: string) => {
  const b = BOOKS[key];

  if (!b) throw new AccountingError(`unknown book '${key}'`);
  return b;
};

export const isEmergencyReason = (reason: string) => reason.startsWith('emergency stop');

export interface ClosedTrade {
  trade: number; // the funded lot id (1-based funding order)
  book: 'D1' | 'Growth';
  bookKey: string;
  symbol: string;
  setup: string;
  entryEt: string;
  entryUtc: string;
  entryRaw: number;
  entryPrice: number; // after the 5 bps entry cost
  exitEt: string; // the final exit fill
  exitUtc: string;
  exitRaw: number; // shares-weighted raw exit price over every exit fill
  exitFills: number;
  shares: number;
  notional: number;
  holdingDays: number; // calendar days, entry fill → final exit fill
  holdingSessions: number; // sessions from the entry session to the exit session, both included
  exitReason: string; // the final fill's reason (partial exits listed in exitDetail)
  exitDetail: string;
  emergencyExit: boolean;
  grossPnl: number;
  costs: number;
  financing: number;
  netPnl: number;
  returnPct: number; // net ÷ notional
  mae: number | null;
  cumulativeRealizedNet: number;
}

export interface OpenPosition {
  trade: number;
  book: 'D1' | 'Growth';
  bookKey: string;
  symbol: string;
  setup: string;
  entryEt: string;
  entryUtc: string;
  entryRaw: number;
  entryPrice: number;
  shares: number; // outstanding
  notional: number; // outstanding funded principal
  originalNotional: number;
  markEt: string;
  markUtc: string;
  markPrice: number;
  markBasis: string;
  lastBarEt: string | null; // the symbol's last regular-session bar of the mark session
  staleMark: boolean;
  staleNote: string | null;
  holdingDays: number;
  holdingSessions: number;
  grossUnrealized: number; // shares × (mark − entry raw)
  entryCostOpenShares: number; // the entry cost already paid on the remaining shares
  accruedFinancing: number;
  netUnrealized: number; // gross − entry cost − accrued financing (no exit cost)
  realizedFromPartialExits: number; // already in realized net
  liquidationNetUnrealized: number; // informational: net unrealized − a hypothetical 5 bps sale cost
  hypotheticalExitCost: number; // informational, never charged
  maeToDate: number | null;
}

export interface Totals {
  closedTrades: number;
  openPositions: number;
  realizedGross: number;
  realizedCosts: number;
  realizedFinancing: number;
  realizedNet: number;
  unrealizedGross: number;
  unrealizedEntryCosts: number;
  unrealizedFinancing: number;
  netUnrealized: number;
  combinedNet: number;
}

export interface Breakdown extends Totals {
  key: string;
}

export interface EngineFigures {
  net: number; // Rec.net (the marked net at the last close)
  realized: number;
  unrealized: number;
  dd: number;
}

export interface PeriodFigures {
  net: number;
  realizedPnl: number;
  unrealizedAtEnd: number;
  interest: number;
  costs: number;
  grossTradingPnl: number;
}

const zero = (): Totals => ({
  closedTrades: 0,
  openPositions: 0,
  realizedGross: 0,
  realizedCosts: 0,
  realizedFinancing: 0,
  realizedNet: 0,
  unrealizedGross: 0,
  unrealizedEntryCosts: 0,
  unrealizedFinancing: 0,
  netUnrealized: 0,
  combinedNet: 0
});
const add = (a: Totals, b: Partial<Totals>) => {
  for (const k of Object.keys(b) as (keyof Totals)[]) a[k] += b[k] ?? 0;
};

// The realized part of a lot: its exit fills (all of them when closed, the partial exits when open).
const realizedOf = (l: LotLedger) => {
  const entryCostPerShare = l.entryPrice - l.entryRaw;
  let gross = 0;
  let costs = 0;
  let financing = 0;
  let net = 0;
  let shares = 0;
  let rawValue = 0;

  for (const f of l.fills) {
    gross += f.shares * (f.raw - l.entryRaw);
    costs += f.shares * entryCostPerShare + f.shares * (f.raw - f.price);
    financing += f.interest;
    net += f.net;
    shares += f.shares;
    rawValue += f.shares * f.raw;
    near(f.proceeds, f.shares * f.price, `lot ${l.id} fill ${f.reason}: proceeds`);
    near(f.principal, f.shares * l.entryPrice, `lot ${l.id} fill ${f.reason}: principal repaid`);
    near(f.net, f.proceeds - f.principal - f.interest, `lot ${l.id} fill ${f.reason}: net`);
  }
  near(gross - costs - financing, net, `lot ${l.id}: realized gross − costs − financing = net`);
  return { gross, costs, financing, net, shares, exitRaw: shares > 0 ? rawValue / shares : NaN };
};

export interface AccountingInput {
  ledger: Ledger;
  dates: readonly string[]; // the door's session calendar
  engine: EngineFigures;
  period: PeriodFigures; // the whole run's period (C) of src/manual-eval/report.ts
  lastBarOf: (symbol: string, date: string) => number | null; // the symbol's last regular-session bar time
  emergencyFundedExits?: { lot: number | null; session: string; reason: string }[]; // N/emergency only
}

export const account = (x: AccountingInput) => {
  const { ledger: L, dates } = x;
  const sessionIndex = (d: string) => {
    const i = dates.indexOf(d);

    if (i < 0) throw new AccountingError(`${d} is not a session of the run`);
    return i;
  };
  const dateOf = (t: number) => {
    // the session of an instant: its New York date (fills and marks happen inside sessions)
    const s = formatNewYorkTime(t).slice(0, 10);

    sessionIndex(s);
    return s;
  };
  const closed: ClosedTrade[] = [];
  const open: OpenPosition[] = [];
  const totals = zero();
  const by = { symbol: new Map<string, Totals>(), book: new Map<string, Totals>(), bookKey: new Map<string, Totals>() };
  const into = (l: LotLedger, part: Partial<Totals>) => {
    const b = bookOf(l.book);

    for (const [m, k] of [
      [by.symbol, b.symbol],
      [by.book, b.book],
      [by.bookKey, l.book]
    ] as const) {
      if (!m.has(k)) m.set(k, zero());
      add(m.get(k)!, part);
    }
    add(totals, part);
  };
  let cumulative = 0;
  let previousExit = -Infinity;

  for (const l of [...L.lots].sort((a, b) => a.entryT - b.entryT || a.id - b.id)) {
    const b = bookOf(l.book);

    if (b.symbol !== l.symbol) throw new AccountingError(`lot ${l.id}: book ${l.book} trades ${l.symbol}`);
    near(l.shares0 * l.entryPrice, l.principal0, `lot ${l.id}: shares × entry price = notional`);
    near(l.entryPrice, l.entryRaw * (1 + L.costBps / 10_000), `lot ${l.id}: entry price = raw + ${L.costBps} bps`);
    if (l.entryT < previousExit) throw new AccountingError(`lot ${l.id} enters before the previous lot exits (one slot)`);

    const rz = realizedOf(l);
    const entryCostPerShare = l.entryPrice - l.entryRaw;
    const mae = l.canonicalMae;

    if (!l.open) {
      const last = l.fills.at(-1);

      if (!last || last.partial) throw new AccountingError(`closed lot ${l.id} has no final exit fill`);
      near(rz.shares, l.shares0, `lot ${l.id}: shares sold = shares bought`);
      near(rz.net, l.net, `lot ${l.id}: Σ fill net = lot net`);
      near(rz.financing, l.interest, `lot ${l.id}: Σ fill interest = lot interest`);
      near(rz.costs, l.costs, `lot ${l.id}: entry + exit costs = lot costs`);
      cumulative += rz.net;
      previousExit = last.t;
      closed.push({
        trade: l.id,
        book: b.book,
        bookKey: l.book,
        symbol: l.symbol,
        setup: l.kind,
        entryEt: et(l.entryT),
        entryUtc: utc(l.entryT),
        entryRaw: l.entryRaw,
        entryPrice: r4(l.entryPrice),
        exitEt: et(last.t),
        exitUtc: utc(last.t),
        exitRaw: r4(rz.exitRaw),
        exitFills: l.fills.length,
        shares: l.shares0,
        notional: l.principal0,
        holdingDays: Math.round(((last.t - l.entryT) / 86_400) * 100) / 100,
        holdingSessions: sessionIndex(dateOf(last.t)) - sessionIndex(l.entryDate) + 1,
        exitReason: last.reason,
        exitDetail: l.fills.map((f) => `${et(f.t)} ${f.reason}${f.partial ? ' (partial)' : ''} @ ${f.raw}`).join('; '),
        emergencyExit: isEmergencyReason(last.reason),
        grossPnl: rz.gross,
        costs: rz.costs,
        financing: rz.financing,
        netPnl: rz.net,
        returnPct: (rz.net / l.principal0) * 100,
        mae,
        cumulativeRealizedNet: cumulative
      });
      into(l, {
        closedTrades: 1,
        realizedGross: rz.gross,
        realizedCosts: rz.costs,
        realizedFinancing: rz.financing,
        realizedNet: rz.net,
        combinedNet: rz.net
      });
      continue;
    }

    // an open lot: valued by its LAST canonical mark at or before the run's end — never a later bar
    const m: LotMark | undefined = l.marks.at(-1);

    if (!m) throw new AccountingError(`open lot ${l.id} has no mark`);
    if (m.t > L.endT) throw new AccountingError(`open lot ${l.id}: its last mark ${utc(m.t)} is after the run's end`);
    near(m.pnl, l.net, `open lot ${l.id}: end mark = engine lot net`);
    near(m.realized, rz.net, `open lot ${l.id}: realized partial exits`);
    near(m.shares, l.shares0 - rz.shares, `open lot ${l.id}: outstanding shares`);
    near(m.principal, m.shares * l.entryPrice, `open lot ${l.id}: outstanding principal`);

    const netUnrealized = m.pnl - m.realized;
    const grossUnrealized = m.shares * (m.price - l.entryRaw);
    const entryCostOpenShares = m.shares * entryCostPerShare;

    near(grossUnrealized - entryCostOpenShares - m.interest, netUnrealized, `open lot ${l.id}: gross − entry cost − accrued = net unrealized`);
    near(m.liq, m.pnl - (m.shares * m.price * L.costBps) / 10_000, `open lot ${l.id}: liquidation-equivalent mark`);

    const markDate = m.date;
    const stale = m.t !== L.endT || markDate !== L.endDate;
    const lastBar = x.lastBarOf(l.symbol, markDate);
    const closeMarked = m.t === L.endT;

    open.push({
      trade: l.id,
      book: b.book,
      bookKey: l.book,
      symbol: l.symbol,
      setup: l.kind,
      entryEt: et(l.entryT),
      entryUtc: utc(l.entryT),
      entryRaw: l.entryRaw,
      entryPrice: r4(l.entryPrice),
      shares: m.shares,
      notional: m.principal,
      originalNotional: l.principal0,
      markEt: et(m.t),
      markUtc: utc(m.t),
      markPrice: m.price,
      markBasis: closeMarked
        ? `the canonical session-close mark of ${markDate} (the regular session's closing price; extended hours never used)`
        : `the last canonical minute mark at ${et(m.t)}`,
      lastBarEt: lastBar === null ? null : et(lastBar),
      staleMark: stale,
      staleNote: stale ? `the last mark (${et(m.t)}) is before the run's last close (${et(L.endT)})` : null,
      holdingDays: Math.round(((m.t - l.entryT) / 86_400) * 100) / 100,
      holdingSessions: sessionIndex(markDate) - sessionIndex(l.entryDate) + 1,
      grossUnrealized,
      entryCostOpenShares,
      accruedFinancing: m.interest,
      netUnrealized,
      realizedFromPartialExits: m.realized,
      liquidationNetUnrealized: m.liq - m.realized,
      hypotheticalExitCost: (m.shares * m.price * L.costBps) / 10_000,
      maeToDate: mae
    });
    into(l, {
      openPositions: 1,
      // the partial exits of an open lot are realized
      realizedGross: rz.gross,
      realizedCosts: rz.costs,
      realizedFinancing: rz.financing,
      realizedNet: rz.net,
      unrealizedGross: grossUnrealized,
      unrealizedEntryCosts: entryCostOpenShares,
      unrealizedFinancing: m.interest,
      netUnrealized,
      combinedNet: rz.net + netUnrealized
    });
  }

  // ----- reconciliation (fail closed) -----
  near(totals.realizedNet + totals.netUnrealized, totals.combinedNet, 'realized net + net unrealized = combined net');
  near(
    L.lots.reduce((s, l) => s + l.net, 0),
    totals.combinedNet,
    'Σ lot net = combined net'
  );
  nearCents(r2(x.engine.net), r2(totals.combinedNet), 'engine marked net = combined net');
  nearCents(r2(x.engine.realized), r2(totals.realizedNet), 'engine realized = realized net');
  nearCents(r2(x.engine.unrealized), r2(totals.netUnrealized), 'engine unrealized = net unrealized');
  nearCents(x.period.net, r2(totals.combinedNet), 'period net = combined net');
  nearCents(x.period.realizedPnl, r2(totals.realizedNet), 'period realized = realized net');
  nearCents(x.period.unrealizedAtEnd, r2(totals.netUnrealized), 'period unrealized at the end = net unrealized');
  nearCents(x.period.interest, r2(totals.realizedFinancing + totals.unrealizedFinancing), 'period interest = financing');
  nearCents(x.period.costs, r2(totals.realizedCosts + totals.unrealizedEntryCosts), 'period costs = costs');
  for (const [name, m] of Object.entries(by)) {
    const s = zero();

    for (const v of m.values()) add(s, v);
    for (const k of Object.keys(s) as (keyof Totals)[]) near(s[k], totals[k], `Σ by ${name} ${k}`);
  }
  if (x.emergencyFundedExits) {
    const fromLedger = closed.filter((t) => t.emergencyExit).map((t) => t.trade);
    const funded = x.emergencyFundedExits.map((e) => e.lot);

    if (JSON.stringify(fromLedger) !== JSON.stringify(funded))
      throw new AccountingError(`funded emergency exits ${JSON.stringify(funded)} ≠ trades closed by an emergency stop ${JSON.stringify(fromLedger)}`);
  } else if (closed.some((t) => t.emergencyExit)) throw new AccountingError('an emergency exit in a run without the overlay');
  if (closed.length + open.length !== L.lots.length) throw new AccountingError('lots lost in the accounting');

  const breakdown = (m: Map<string, Totals>): Breakdown[] => [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => ({ key, ...v }));

  return {
    closed,
    open,
    totals,
    breakdowns: { bySymbol: breakdown(by.symbol), byBook: breakdown(by.book), byBookAndSymbol: breakdown(by.bookKey) }
  };
};

export type Accounting = ReturnType<typeof account>;
