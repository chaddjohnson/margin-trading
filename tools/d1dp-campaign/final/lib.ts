// Assignment 4 FINAL EVALUATION — the pure analysis of one continuous run (research/d1-downside-protection-campaign/
// FINAL_EVALUATION_EXECUTION.md §2–§5). REPORT-ONLY, non-official CPU (purpose `diagnostic`; the canonical TypeScript
// engine replay3, the authoritative reference). Never a selection, ranking, gate or catalog input. Operational tool code
// outside the campaign's code closure (src/d1dp-campaign/main.ts import closure) and outside every GPU acceptance pin.
import { replay3 } from '../../../src/d1-risk-controls-rc3/run.ts';
import { toLedger } from '../../../src/vg-l0-risk-metrics/engine.ts';
import type { Replay } from '../../../src/vg-l0-risk-metrics/engine.ts';
import type { Ledger, LotLedger } from '../../../src/vg-l0-risk-metrics/ledger.ts';
import {
  bankedDrawdown,
  markedDrawdown,
  portfolioPath,
  realizedDrawdown
} from '../../../src/vg-l0-risk-metrics/metrics.ts';
import type { PathPoint } from '../../../src/vg-l0-risk-metrics/ledger.ts';
import { lotRows, summarize, type LotRow } from '../../../src/d1-downside-protection/analysis.ts';
import { ShadowBook } from '../../../src/multi-etf-allocator/shadow.ts';
import { vOptions } from '../../../src/vg-l0-full-joint/nl0.ts';
import { enabledOf, participationOf } from '../../../src/vg-l0-risk-families/qualify.ts';
import type { Door } from '../../../src/vg-d1-growth-joint/data.ts';
import { type Cfg, cfgId, quadOf } from '../../../src/d1dp-campaign/space.ts';

export const r2 = (x: number) => Math.round(x * 100) / 100;
export const BOOKS = ['D1:GDX', 'D1:VGT', 'G:VGT'] as const;
export const D1_BOOKS = ['D1:GDX', 'D1:VGT'] as const;

// ----- calendar (§2) -----

export interface Calendar {
  devEnd: string; // the development / validation boundary (2024-12-31)
  valEnd: string; // the validation / post-validation boundary (2026-10-30)
  end: string; // the pinned end
  episodeBefore: string; // the close before the episode window (2026-11-11)
  episodeTo: string; // the episode window's last session (2026-11-20)
}
export const A4_CALENDAR = (end: string): Calendar => ({
  devEnd: '2024-12-31',
  valEnd: '2026-10-30',
  end,
  episodeBefore: '2026-11-11',
  episodeTo: '2026-11-20'
});
export type WindowKey = 'development' | 'validation' | 'historical' | 'postValidation' | 'full' | 'episode';
export const windowsOf = (c: Calendar): { key: WindowKey; from: string | null; to: string }[] => {
  const w: { key: WindowKey; from: string | null; to: string }[] = [
    { key: 'development', from: null, to: c.devEnd },
    { key: 'validation', from: c.devEnd, to: c.valEnd },
    { key: 'historical', from: null, to: c.valEnd },
    { key: 'postValidation', from: c.valEnd, to: c.end },
    { key: 'full', from: null, to: c.end }
  ];

  // the episode only when the vintage reaches its last session (otherwise reported as incomplete, never invented)
  if (c.end >= c.episodeTo) w.push({ key: 'episode', from: c.episodeBefore, to: c.episodeTo });
  return w;
};
export const boundariesOf = (c: Calendar, dates: readonly string[]) =>
  [...new Set([c.devEnd, c.valEnd, c.episodeBefore, c.episodeTo])]
    .filter((d) => d < c.end && dates.includes(d))
    .sort();

// ----- time formatting -----

const etFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});
export const et = (t: number | null | undefined) => {
  if (t === null || t === undefined || !Number.isFinite(t)) return null;

  const p = Object.fromEntries(etFmt.formatToParts(new Date(t * 1000)).map((x) => [x.type, x.value]));

  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}${p.second !== '00' ? `:${p.second}` : ''} ET`;
};
export const utc = (t: number | null | undefined) =>
  t === null || t === undefined || !Number.isFinite(t) ? null : new Date(t * 1000).toISOString().replace('.000Z', 'Z');

// ----- the shadow-book capture (§3 instrumentation: pass-through, no behaviour change) -----

type Captured = { book: ShadowBook; symbol: string; phenotype: string };
let capturing: Captured[] | null = null;
let installed = false;

export const installCapture = () => {
  if (installed) return;

  const proto = ShadowBook.prototype as unknown as { beginSession: (...a: unknown[]) => unknown };
  const orig = proto.beginSession;
  const seen = new WeakSet<object>();

  proto.beginSession = function (this: ShadowBook, ...a: unknown[]) {
    if (capturing && !seen.has(this)) {
      seen.add(this);
      capturing.push({
        book: this,
        symbol: String((this as unknown as { symbol: string }).symbol),
        phenotype: String((this as unknown as { phenotype: string }).phenotype)
      });
    }
    return orig.apply(this, a);
  };
  installed = true;
};

export const withCapture = <T>(f: () => T): { out: T; books: Captured[] } => {
  installCapture();

  const books: Captured[] = [];

  capturing = books;
  try {
    return { out: f(), books };
  } finally {
    capturing = null;
  }
};

// ----- windows: equity, drawdowns (§2) -----

export interface WindowFig {
  key: WindowKey;
  from: string | null;
  to: string;
  sessions: number;
  startEquity: number;
  endEquity: number;
  change: number;
  realizedChange: number;
  unrealizedChange: number;
  openAtStart: { lot: number; book: string; mark: number } | null;
  openAtEnd: { lot: number; book: string; mark: number } | null;
  dd: {
    minuteReset: number;
    minuteContinuous: number;
    dailyReset: number;
    pathMarked: number;
    pathLiquidation: number;
    bankedMarked: number;
    bankedLiquidation: number;
    realized: number;
  };
  lots: {
    entries: number;
    exits: number;
    carriedIn: number;
    openAtEnd: number;
    closed: { n: number; wins: number; losses: number; winRate: number | null; profitFactor: number | null; lifetimeNet: number; gross: number; interest: number; costs: number; meanHoldDays: number | null };
  };
  byBook: Record<string, { contribution: number; entries: number; exits: number; wins: number; losses: number; lifetimeNetClosed: number }>;
  exposure: number | null;
  d1Risk: { lots: number; worstPrincipalLossMarked: number | null; worstPrincipalLossLiquidation: number | null; worstLot: string | null; crossesEdge: boolean | null; worstRealized: number | null; worstRealizedLot: string | null };
  overallRisk: { worstPrincipalLossLiquidation: number | null; worstLot: string | null; worstRealized: number | null; worstRealizedLot: string | null };
  funding: Record<string, { total: number; granted: number; refused: number; reasons: Record<string, number> }>;
}

// the minute strict drawdown over (fromT, toT] of a mark series, starting from `start` (reset) or the running peak
export const minuteDd = (mc: { t: number[]; v: number[] }, fromT: number, toT: number, start: number, continuousPeak: number | null) => {
  let peak = continuousPeak ?? start;
  let dd = 0;

  if (continuousPeak !== null) {
    // the running peak through fromT (the whole history before the window)
    peak = Math.max(0, start);
    for (let i = 0; i < mc.t.length && mc.t[i]! <= fromT; i++) if (mc.v[i]! > peak) peak = mc.v[i]!;
  }
  for (let i = 0; i < mc.t.length; i++) {
    const t = mc.t[i]!;

    if (t <= fromT) continue;
    if (t > toT) break;

    const v = mc.v[i]!;

    if (v > peak) peak = v;
    if (peak - v > dd) dd = peak - v;
  }
  return dd;
};

const valueAt = (pts: readonly PathPoint[], T: number, f: (p: PathPoint) => number) => {
  let v = 0;

  for (const p of pts) {
    if (p.t > T) break;
    v = f(p);
  }
  return v;
};

// a lot's marked P&L at instant T (0 before its entry; its final net after its exit)
export const lotMarkAt = (lot: LotLedger, T: number) => {
  if (T < lot.entryT) return 0;
  if (!lot.open && lot.fills.at(-1)!.t <= T) return lot.net;

  let v = 0;

  for (const k of lot.marks) {
    if (k.t > T) break;
    v = k.pnl;
  }
  return v;
};
const lotOpenAt = (lot: LotLedger, T: number) => lot.entryT <= T && (lot.open || lot.fills.at(-1)!.t > T);

// ----- one continuous run → its analysis (pure given the door) -----

export interface SetupRow {
  book: string;
  setup: number;
  kind: string;
  armedT: number;
  armedEt: string | null;
  armedPrice: number;
  referenceHigh: number;
  anchorHigh: number;
  status: string;
  endIndex: number;
}
export interface VirtualRow {
  book: string;
  trade: number;
  kind: string;
  setup: number | null;
  referenceHigh: number | null;
  armedT: number | null;
  decisionT: number;
  decisionEt: string | null;
  decisionPrice: number;
  entryT: number | null;
  entryEt: string | null;
  entryRaw: number | null;
  exitT: number | null;
  exitEt: string | null;
  exitReason: string | null;
  open: boolean;
  virtualNet: number;
  funding: { outcome: string; reason: string; occupantBook: string | null } | null;
  lot: number | null;
}

export const analyzeRun = (door: Door, cfg: Cfg, cal: Calendar) => {
  const boundaries = boundariesOf(cal, door.dates);
  const subject = { quad: quadOf(cfg), controls: cfg.controls };
  const { out: r, books: cap } = withCapture(() => replay3(door, subject as never, vOptions, boundaries));

  return analyzeReplay(door, cfg, cal, r, cap);
};

export const analyzeReplay = (door: Door, cfg: Cfg, cal: Calendar, r: Replay, cap: Captured[]) => {
  if (door.dates.at(-1) !== cal.end) throw new Error(`the door ends ${door.dates.at(-1)}, not the calendar's ${cal.end}`);

  const L: Ledger = toLedger(r);
  const rows: LotRow[] = lotRows(door, L, r);
  const s = summarize(door, r, L);
  const pts = portfolioPath(L);
  const mc = r.result.markChanges;

  if (!mc) throw new Error('the replay recorded no minute marks');

  const ref = door.sym.VGT.ds;
  const idx = (d: string) => {
    const i = door.dates.indexOf(d);

    if (i < 0) throw new Error(`${d} is not a session of ${door.name}`);
    return i;
  };
  const closeT = (d: string) => ref.sCloseTime[idx(d)]!;
  const E = (T: number) => valueAt(pts, T, (p) => p.m);
  const R = (T: number) => valueAt(pts, T, (p) => p.r);
  const lotKey = (i: number) => `${L.lots[i]!.book}#${L.lots[i]!.id}`;
  const funding = r.result.funding;
  const daily = r.result.daily;

  // ----- money identities and the engine's own figures (fail closed) -----
  const checks: Record<string, boolean> = {};
  const sumLots = r2(L.lots.reduce((a, l) => a + l.net, 0));

  checks.lotsSumToNet = Math.abs(sumLots - r2(r.rec.net)) <= 0.02;
  checks.pathEndEqualsNet = Math.abs(E(L.endT) - r.rec.net) <= 0.01;
  checks.wholeMinuteDdEqualsEngine = Math.abs(minuteDd(mc, -Infinity, Infinity, 0, null) - r.result.dd.max) <= 1e-6;
  for (const p of r.rec.periods) checks[`periodEquity ${p.boundary}`] = Math.abs(E(closeT(p.boundary)) - p.equity) <= 0.01;

  const windows: WindowFig[] = windowsOf(cal).map((w) => {
    const aT = w.from === null ? -Infinity : closeT(w.from);
    const bT = closeT(w.to);
    const aI = w.from === null ? -1 : idx(w.from);
    const bI = idx(w.to);
    const startEq = w.from === null ? 0 : E(aT);
    const endEq = E(bT);
    const contributions = L.lots.map((l) => lotMarkAt(l, bT) - (w.from === null ? 0 : lotMarkAt(l, aT)));
    const sumC = contributions.reduce((a, x) => a + x, 0);
    const inWin = (t: number) => t > aT && t <= bT;
    const entered = L.lots.filter((l) => inWin(l.entryT));
    const closed = L.lots.map((l, i) => ({ l, i })).filter(({ l }) => !l.open && inWin(l.fills.at(-1)!.t));
    const wins = closed.filter(({ l }) => l.net > 0);
    const losses = closed.filter(({ l }) => l.net < 0);
    const lossSum = losses.reduce((a, { l }) => a + l.net, 0);
    const winSum = wins.reduce((a, { l }) => a + l.net, 0);
    const openAt = (T: number) => {
      const i = L.lots.findIndex((l) => lotOpenAt(l, T));

      return i < 0 ? null : { lot: L.lots[i]!.id, book: L.lots[i]!.book, mark: r2(lotMarkAt(L.lots[i]!, T)) };
    };
    const active = L.lots.map((l, i) => ({ l, i, row: rows[i]! })).filter(({ l }) => l.entryT <= bT && (l.open || l.fills.at(-1)!.t > aT));
    const d1Active = active.filter(({ l }) => l.book.startsWith('D1'));
    const worstBy = (xs: typeof active, f: (x: (typeof active)[number]) => number) =>
      xs.reduce<(typeof active)[number] | null>((a, x) => (!a || f(x) > f(a) ? x : a), null);
    const wD1 = worstBy(d1Active, (x) => x.row.principalLossLiq);
    const wD1m = d1Active.length ? Math.max(...d1Active.map((x) => x.row.principalLossMarked)) : null;
    const d1Closed = closed.filter(({ l }) => l.book.startsWith('D1'));
    const worstReal = (xs: typeof closed) => xs.reduce<(typeof closed)[number] | null>((a, x) => (!a || x.l.net < a.l.net ? x : a), null);
    const wR = worstReal(d1Closed);
    const wAll = worstBy(active, (x) => x.row.principalLossLiq);
    const wRAll = worstReal(closed);
    const fund: WindowFig['funding'] = {};

    for (const f of funding) {
      if (!inWin(f.t)) continue;

      const b = (fund[f.book] ??= { total: 0, granted: 0, refused: 0, reasons: {} });

      b.total++;
      if (f.outcome === 'granted') b.granted++;
      else {
        b.refused++;
        b.reasons[f.reason] = (b.reasons[f.reason] ?? 0) + 1;
      }
    }

    let held = 0;

    for (let i = aI + 1; i <= bI; i++) if ((r.result.principalAtClose[i] ?? 0) > 0) held++;

    const sessions = bI - aI;
    const dailyStart = w.from === null ? 0 : daily[aI]!;
    let dPeak = dailyStart;
    let dDd = 0;

    for (let i = aI + 1; i <= bI; i++) {
      const v = daily[i]!;

      if (v > dPeak) dPeak = v;
      if (dPeak - v > dDd) dDd = dPeak - v;
    }

    checks[`contributions ${w.key}`] = Math.abs(sumC - (endEq - startEq)) <= 0.02;

    const byBook: WindowFig['byBook'] = {};

    for (const b of BOOKS) {
      const mine = (xs: { l: LotLedger }[]) => xs.filter(({ l }) => l.book === b);

      byBook[b] = {
        contribution: r2(L.lots.reduce((a, l, i) => a + (l.book === b ? contributions[i]! : 0), 0)),
        entries: entered.filter((l) => l.book === b).length,
        exits: mine(closed).length,
        wins: mine(wins).length,
        losses: mine(losses).length,
        lifetimeNetClosed: r2(mine(closed).reduce((a, { l }) => a + l.net, 0))
      };
    }

    return {
      key: w.key,
      from: w.from,
      to: w.to,
      sessions,
      startEquity: r2(startEq),
      endEquity: r2(endEq),
      change: r2(endEq - startEq),
      realizedChange: r2(R(bT) - (w.from === null ? 0 : R(aT))),
      unrealizedChange: r2(endEq - startEq - (R(bT) - (w.from === null ? 0 : R(aT)))),
      openAtStart: w.from === null ? null : openAt(aT),
      openAtEnd: openAt(bT),
      dd: {
        minuteReset: r2(minuteDd(mc, aT, bT, startEq, null)),
        minuteContinuous: r2(minuteDd(mc, aT, bT, startEq, 0)),
        dailyReset: r2(dDd),
        pathMarked: r2(markedDrawdown(pts, 'marked', aT, bT).max),
        pathLiquidation: r2(markedDrawdown(pts, 'liquidation', aT, bT).max),
        bankedMarked: r2(bankedDrawdown(pts, 'marked', aT, bT).max),
        bankedLiquidation: r2(bankedDrawdown(pts, 'liquidation', aT, bT).max),
        realized: r2(realizedDrawdown(pts, aT, bT).max)
      },
      lots: {
        entries: entered.length,
        exits: closed.length,
        carriedIn: w.from === null ? 0 : L.lots.filter((l) => lotOpenAt(l, aT)).length,
        openAtEnd: L.lots.filter((l) => lotOpenAt(l, bT)).length,
        closed: {
          n: closed.length,
          wins: wins.length,
          losses: losses.length,
          winRate: closed.length ? wins.length / closed.length : null,
          profitFactor: losses.length ? r2(winSum / -lossSum) : null,
          lifetimeNet: r2(closed.reduce((a, { l }) => a + l.net, 0)),
          gross: r2(closed.reduce((a, { l }) => a + l.net + l.costs + l.interest, 0)),
          interest: r2(closed.reduce((a, { l }) => a + l.interest, 0)),
          costs: r2(closed.reduce((a, { l }) => a + l.costs, 0)),
          meanHoldDays: closed.length ? r2(closed.reduce((a, { i }) => a + rows[i]!.holdDays, 0) / closed.length) : null
        }
      },
      byBook,
      exposure: sessions > 0 ? held / sessions : null,
      d1Risk: {
        lots: d1Active.length,
        worstPrincipalLossMarked: wD1m === null ? null : r2(wD1m),
        worstPrincipalLossLiquidation: wD1 ? wD1.row.principalLossLiq : null,
        worstLot: wD1 ? lotKey(wD1.i) : null,
        crossesEdge: wD1 ? !inWin(wD1.l.entryT) || wD1.l.open || !inWin(wD1.l.fills.at(-1)!.t) : null,
        worstRealized: wR ? r2(wR.l.net) : null,
        worstRealizedLot: wR ? lotKey(wR.i) : null
      },
      overallRisk: {
        worstPrincipalLossLiquidation: wAll ? wAll.row.principalLossLiq : null,
        worstLot: wAll ? lotKey(wAll.i) : null,
        worstRealized: wRAll ? r2(wRAll.l.net) : null,
        worstRealizedLot: wRAll ? lotKey(wRAll.i) : null
      },
      funding: fund
    } satisfies WindowFig;
  });

  // the engine's period DDs: the reset DD from a boundary to the END equals the window figure that ends at the end
  for (const p of r.rec.periods) {
    const aT = closeT(p.boundary);

    checks[`periodDd ${p.boundary}`] = Math.abs(minuteDd(mc, aT, Infinity, p.equity, null) - p.dd) <= 0.01;
  }

  // ----- the ledger of every funded position (§3) -----
  const bound = { devEnd: closeT(cal.devEnd), valEnd: closeT(cal.valEnd), end: closeT(cal.end) } as Record<string, number>;

  if (door.dates.includes(cal.episodeBefore) && cal.episodeBefore <= cal.end) bound.episodeBefore = closeT(cal.episodeBefore);
  if (door.dates.includes(cal.episodeTo) && cal.episodeTo <= cal.end) bound.episodeTo = closeT(cal.episodeTo);

  const lots = L.lots.map((l, i) => {
    const row = rows[i]!;
    const vt = r.result.lots[i]!.trade;

    return {
      lot: l.id,
      key: lotKey(i),
      book: l.book,
      kind: l.kind,
      trade: vt.id,
      decisionT: vt.dT,
      decisionEt: et(vt.dT),
      entryT: l.entryT,
      entryUtc: utc(l.entryT),
      entryEt: et(l.entryT),
      entryDate: l.entryDate,
      entryRaw: l.entryRaw,
      entryPrice: l.entryPrice,
      shares: l.shares0,
      principal: l.principal0,
      exitT: l.open ? null : l.fills.at(-1)!.t,
      exitUtc: l.open ? null : utc(l.fills.at(-1)!.t),
      exitEt: l.open ? null : et(l.fills.at(-1)!.t),
      exitDate: row.exitDate,
      exitRaw: row.exitRaw,
      exitPrice: l.open ? null : l.fills.at(-1)!.price,
      reason: row.reason,
      open: l.open,
      fills: l.fills.map((f) => ({ t: f.t, utc: utc(f.t), et: et(f.t), raw: f.raw, price: f.price, shares: f.shares, principal: r2(f.principal), interest: r2(f.interest), proceeds: r2(f.proceeds), net: r2(f.net), reason: f.reason, partial: f.partial })),
      costs: row.costs,
      interest: row.interest,
      net: row.net,
      returnPct: row.returnPct,
      holdDays: row.holdDays,
      holdSessions: row.holdSessions,
      mae: { canonical: row.canonicalMae, adverse: row.maeFloored, pct: row.maePct, t: row.maeTime, et: row.maeTime ? et(Date.parse(row.maeTime) / 1000) : null, sessionsFromEntry: row.maeSessionsFromEntry, minutesFromEntry: row.maeMinutesFromEntry },
      principalLossMarked: row.principalLossMarked,
      principalLossLiquidation: row.principalLossLiq,
      realizedLoss: row.realizedLoss,
      peakProfit: row.peakProfit,
      givebackToExit: row.givebackToExit,
      priceMae: { close: row.priceMaeClose, closeT: row.priceMaeCloseTime, low: row.priceMaeLow, lowT: row.priceMaeLowTime },
      openAt: Object.fromEntries(Object.entries(bound).map(([k, T]) => [k, lotOpenAt(l, T)])),
      markAt: Object.fromEntries(Object.entries(bound).map(([k, T]) => [k, r2(lotMarkAt(l, T))]))
    };
  });

  // ----- virtual D1 trades with their setup provenance and funding; D1 setups; control events (§3) -----
  const d1Cap = cap.filter((c) => c.phenotype === 'd1');
  const setups: SetupRow[] = [];
  const virtual: VirtualRow[] = [];
  const fundOf = new Map(funding.map((f) => [`${f.book}#${f.trade}`, f]));
  const lotOfTrade = new Map(r.result.lots.map((l) => [`${l.book}#${l.trade.id}`, l.id]));

  for (const b of r.books.filter((x) => x.book.startsWith('D1'))) {
    const sym = b.book.slice(3);
    const inst = d1Cap.filter((c) => c.symbol === sym);

    if (inst.length !== 1) throw new Error(`${b.book}: ${inst.length} captured shadow books (expected 1)`);

    const sb = inst[0]!.book as unknown as {
      trades: { id: number; setupId: number; referenceHigh: number; activationTime: number; decisionTime: number }[];
      machine: { setupLog: { id: number; kind: string; activationTime: number; activationPrice: number; referenceHigh: number; anchorHigh: number; status: string; endIndex: number }[] };
    };
    const byId = new Map(sb.trades.map((t) => [t.id, t]));

    for (const x of sb.machine.setupLog)
      setups.push({ book: b.book, setup: x.id, kind: x.kind, armedT: x.activationTime, armedEt: et(x.activationTime), armedPrice: x.activationPrice, referenceHigh: x.referenceHigh, anchorHigh: x.anchorHigh, status: x.status, endIndex: x.endIndex });
    for (const t of b.trades) {
      const v = byId.get(t.id);

      if (!v || v.decisionTime !== t.dT) throw new Error(`${b.book} trade ${t.id}: the captured shadow trade does not align`);

      const f = fundOf.get(`${b.book}#${t.id}`);
      const exit = t.fills.at(-1);

      virtual.push({
        book: b.book,
        trade: t.id,
        kind: t.kind,
        setup: v.setupId,
        referenceHigh: v.referenceHigh,
        armedT: v.activationTime,
        decisionT: t.dT,
        decisionEt: et(t.dT),
        decisionPrice: t.dPrice,
        entryT: t.eS >= 0 ? t.eT : null,
        entryEt: t.eS >= 0 ? et(t.eT) : null,
        entryRaw: t.eS >= 0 ? t.eRaw : null,
        exitT: exit ? exit.t : null,
        exitEt: exit ? et(exit.t) : null,
        exitReason: exit ? exit.reason : null,
        open: t.open,
        virtualNet: r2(t.vNet),
        funding: f ? { outcome: f.outcome, reason: f.reason, occupantBook: f.occupantBook } : null,
        lot: lotOfTrade.get(`${b.book}#${t.id}`) ?? null
      });
    }
  }

  const rc = Object.fromEntries(
    r.books
      .filter((b) => (b as unknown as { rc?: unknown }).rc)
      .map((b) => {
        const log = (b as unknown as { rc: { trades: Record<string, unknown>[]; events: Record<string, unknown>[]; events3?: Record<string, unknown>[]; summary: unknown } }).rc;

        return [b.book, { summary: log.summary, trades: log.trades, events: log.events, events3: log.events3 ?? [] }];
      })
  );

  // ----- descriptive post-loss re-entry record (recovery participation; §2) -----
  const recovery = Object.fromEntries(
    D1_BOOKS.map((b) => {
      const mine = lots.filter((l) => l.book === b);
      const losing = mine.filter((l) => !l.open && l.net < 0);

      return [
        b,
        losing.map((l) => {
          const next = mine.find((x) => x.entryT > l.exitT!);

          return { lot: l.key, exitEt: l.exitEt, net: l.net, nextEntryEt: next?.entryEt ?? null, daysToNext: next ? r2((next.entryT - l.exitT!) / 86400) : null, nextNet: next?.net ?? null };
        })
      ];
    })
  );

  return {
    id: cfgId(cfg),
    calendar: cal,
    door: { name: door.name, first: door.dates[0], last: door.dates.at(-1), sessions: door.sessions },
    net: r2(r.rec.net),
    realized: r2(r.rec.realized),
    unrealized: r2(r.rec.unrealized),
    dd: r2(r.rec.dd),
    signature: r.rec.signature,
    periods: r.rec.periods,
    windows,
    summary: {
      lots: s.lots,
      wins: s.wins,
      losses: s.losses,
      ddLiq: s.ddLiq,
      bankedDdMarked: s.bankedDdMarked,
      bankedDdLiq: s.bankedDdLiq,
      realizedDd: s.realizedDd,
      principalLossMarked: s.principalLossMarked,
      principalLossLiq: s.principalLossLiq,
      principalLossBook: s.principalLossBook,
      worstRealized: s.worstRealized,
      worstRealizedBook: s.worstRealizedBook,
      exposure: s.exposure,
      interest: s.interest,
      costs: s.costs,
      holdDaysMean: s.holdDaysMean,
      maeD1: s.maeD1,
      losingStreaks: s.losingStreaks,
      perYear: s.perYear,
      bookedPerYear: s.bookedPerYear,
      byBook: s.byBook,
      decisions: s.decisions,
      participation: participationOf(r.rec, enabledOf(vOptions))
    },
    lots,
    virtual,
    setups,
    rc,
    recovery,
    checks
  };
};
export type RunOut = ReturnType<typeof analyzeReplay>;
