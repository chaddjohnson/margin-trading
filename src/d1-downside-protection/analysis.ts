// Per-lot and portfolio diagnostics on a complete pooled replay (src/vg-l0-risk-metrics/engine.ts replay → toLedger →
// reconcile), with every loss convention kept apart (research/d1-downside-protection/BASELINE_AND_PRIOR_EVIDENCE.md §4):
//
//   price-only adverse excursion (fraction of the RAW entry fill):
//     priceMaeClose = min over the lot's marking instants (its symbol's minute closes from the fill minute, then each
//                     session close) of price ÷ entryRaw − 1 — the sampling the engine marks on;
//     priceMaeLow   = min over the lot's minutes from the fill minute up to (excluding) the exit minute of the minute LOW
//                     ÷ entryRaw − 1, and the exit fill's raw price — the conventional OHLC excursion (intraminute);
//   the engine's signed worst mark (canonicalMae, dollars): min(the lowest marked P&L, the final net) — marked P&L =
//     shares × price − principal − accrued interest (no exit cost); it can be POSITIVE when a lot never marked below its
//     cost basis net of interest;
//   adverse magnitude floored at zero (maeFloored = max(0, −canonicalMae));
//   principal loss (risk-metrics METRIC_SPECIFICATION §4): the deepest marked (principalLossMarked) or
//     liquidation-equivalent (principalLossLiq: marked − the open shares' sale cost) P&L below the funded principal,
//     intratrade and at the exit, floored at zero;
//   realized loss = max(0, −net) of a closed lot. MAE is never equated with a realized loss.
// Units: dollars of the lot's funded principal ($100,000 in the reference ledger), fractions of the raw entry price, New
// York session dates, Unix seconds. Interest: 11% simple on outstanding principal by calendar day from the entry session's
// midnight; costs: 5 bps per executed side.
import type { Door } from '../vg-d1-growth-joint/data.ts';
import type { Ledger, LotLedger } from '../vg-l0-risk-metrics/ledger.ts';
import {
  bankedDrawdown,
  floorShortfall,
  losingStreaks,
  markedDrawdown,
  portfolioPath,
  realizedDrawdown,
  tail,
  tradeRisk
} from '../vg-l0-risk-metrics/metrics.ts';
import type { Replay } from '../vg-l0-risk-metrics/engine.ts';
import { r2 } from './context.ts';

const iso = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString().replace('.000Z', 'Z') : null);

export interface LotRow {
  id: number;
  book: string;
  kind: string;
  entryDate: string;
  entryTime: string;
  entryRaw: number;
  entryPrice: number;
  principal: number;
  exitDate: string | null;
  exitTime: string | null;
  exitRaw: number | null;
  reason: string;
  open: boolean;
  net: number;
  returnPct: number; // net ÷ funded principal × 100
  interest: number;
  costs: number;
  holdDays: number; // calendar days, entry session → exit session (or the door's end while open)
  holdSessions: number; // exchange sessions after the entry session through the exit session
  canonicalMae: number; // signed $, the engine's
  maeFloored: number;
  maePct: number; // maeFloored ÷ principal × 100
  maeTime: string | null; // the instant of the lowest mark (null when the final net is the minimum)
  maeSessionsFromEntry: number | null;
  maeMinutesFromEntry: number | null;
  priceMaeClose: number; // fraction (negative = below the entry fill)
  priceMaeCloseTime: string | null;
  priceMaeLow: number;
  priceMaeLowTime: string | null;
  principalLossMarked: number;
  principalLossLiq: number;
  realizedLoss: number | null;
  peakProfit: number;
  givebackToExit: number | null;
  // early adversity of the price path (close-based entry loss 1 − close ÷ entryRaw, maximum over the window)
  early: { first30m: number; entrySession: number; through2: number; through5: number };
  // the market context at entry: 1 − entryRaw ÷ (the close k sessions before the entry session), k = 1…5
  preEntryDecline: number[];
}

export const lotRows = (door: Door, L: Ledger, r: Replay): LotRow[] =>
  L.lots.map((lot, i) => {
    const e = r.result.lots[i]!;
    const ds = door.sym[lot.symbol as 'GDX' | 'VGT'].ds;
    const eS = e.entryS;
    const eK = e.trade.eK;
    const exitS = lot.open ? r.result.endIndex : e.fills.at(-1)!.s;
    const exitK = lot.open ? ds.sBarCount[exitS]! : e.fills.at(-1)!.k;
    const raw = lot.entryRaw;
    const tr = tradeRisk(lot, L.endT);
    // the price path from the fill minute to (excluding) the exit minute
    let minClose = Infinity;
    let minCloseT = NaN;
    let minLow = Infinity;
    let minLowT = NaN;
    const early = { first30m: 0, entrySession: 0, through2: 0, through5: 0 };
    const fillT = ds.bTime[ds.sBarStart[eS]! + eK] ?? ds.sCloseTime[eS]!;

    for (let s = eS; s <= exitS; s++) {
      const start = ds.sBarStart[s]!;
      const count = ds.sBarCount[s]!;
      const k0 = s === eS ? eK : 0;
      const k1 = s === exitS ? Math.min(exitK, count) : count;

      for (let k = k0; k < k1; k++) {
        const c = ds.bClose[start + k]!;
        const lo = ds.bLow[start + k]!;
        const t = ds.bTime[start + k]!;

        if (c < minClose) {
          minClose = c;
          minCloseT = t;
        }
        if (lo < minLow) {
          minLow = lo;
          minLowT = t;
        }

        const loss = 1 - c / raw;
        const age = s - eS;

        if (t - fillT < 30 * 60 && loss > early.first30m) early.first30m = loss;
        if (age === 0 && loss > early.entrySession) early.entrySession = loss;
        if (age <= 2 && loss > early.through2) early.through2 = loss;
        if (age <= 5 && loss > early.through5) early.through5 = loss;
      }
      if (s < exitS || (s === exitS && exitK >= count && lot.open)) {
        const c = ds.sClose[s]!;

        if (c < minClose) {
          minClose = c;
          minCloseT = ds.sCloseTime[s]!;
        }
      }
    }

    const exitRaw = lot.open ? null : lot.fills.at(-1)!.raw;

    if (exitRaw !== null && exitRaw < minLow) {
      minLow = exitRaw;
      minLowT = lot.fills.at(-1)!.t;
    }

    const worstMark = lot.marks.reduce((a, k) => (k.pnl < a.pnl ? k : a), lot.marks[0] ?? { pnl: Infinity, t: NaN, date: '' });
    const maeAtMark = worstMark.pnl <= lot.net;
    const maeT = maeAtMark ? worstMark.t : NaN;
    const sessionOfT = (t: number) => {
      let s = eS;

      while (s + 1 <= exitS && ds.sTime[s + 1]! <= t) s++;
      return s;
    };

    return {
      id: lot.id,
      book: lot.book,
      kind: lot.kind,
      entryDate: lot.entryDate,
      entryTime: iso(lot.entryT)!,
      entryRaw: raw,
      entryPrice: lot.entryPrice,
      principal: lot.principal0,
      exitDate: lot.open ? null : lot.fills.at(-1)!.date,
      exitTime: lot.open ? null : iso(lot.fills.at(-1)!.t),
      exitRaw,
      reason: lot.open ? 'open' : lot.fills.at(-1)!.reason,
      open: lot.open,
      net: r2(lot.net),
      returnPct: (lot.net / lot.principal0) * 100,
      interest: r2(lot.interest),
      costs: r2(lot.costs),
      holdDays: tr.days,
      holdSessions: exitS - eS,
      canonicalMae: r2(lot.canonicalMae!),
      maeFloored: r2(Math.max(0, -lot.canonicalMae!)),
      maePct: (Math.max(0, -lot.canonicalMae!) / lot.principal0) * 100,
      maeTime: maeAtMark ? iso(maeT) : null,
      maeSessionsFromEntry: maeAtMark ? sessionOfT(maeT) - eS : null,
      maeMinutesFromEntry: maeAtMark ? Math.round((maeT - fillT) / 60) : null,
      priceMaeClose: minClose / raw - 1,
      priceMaeCloseTime: iso(minCloseT),
      priceMaeLow: minLow / raw - 1,
      priceMaeLowTime: iso(minLowT),
      principalLossMarked: r2(tr.principalLossMarked),
      principalLossLiq: r2(tr.principalLossLiq),
      realizedLoss: tr.realizedPrincipalLoss === null ? null : r2(tr.realizedPrincipalLoss),
      peakProfit: r2(tr.peakProfit),
      givebackToExit: tr.givebackToExit === null ? null : r2(tr.givebackToExit),
      early,
      preEntryDecline: [1, 2, 3, 4, 5].map((k) => (eS - k >= 0 ? 1 - raw / ds.sClose[eS - k]! : NaN))
    };
  });

// Named development episodes (descriptive attribution windows; session dates inclusive, New York).
export const episodes = [
  { key: '2018Q4', from: '2018-10-01', to: '2018-12-31' },
  { key: '2020-crash', from: '2020-02-19', to: '2020-03-23' },
  { key: '2020-rebound', from: '2020-03-24', to: '2020-06-30' },
  { key: '2022-bear', from: '2022-01-03', to: '2022-10-14' },
  { key: '2022Q4-2023Q1', from: '2022-10-17', to: '2023-03-31' }
] as const;

export interface Summary {
  net: number;
  realized: number;
  unrealized: number;
  dd: number;
  ddPeak: string | null;
  ddTrough: string | null;
  ddLiq: number;
  bankedDdMarked: number;
  bankedDdLiq: number;
  realizedDd: number;
  floorShortfall: number;
  principalLossMarked: number; // the worst lot's
  principalLossLiq: number;
  principalLossBook: string | null;
  worstRealized: number | null;
  worstRealizedBook: string | null;
  meanLosing: number | null;
  profitToDd: number;
  lots: number;
  wins: number;
  losses: number;
  byBook: Record<string, { lots: number; wins: number; losses: number; net: number; worstRealized: number | null; worstMae: number }>;
  mae: { count: number; medianSigned: number; p10Signed: number; worstSigned: number; floored: ReturnType<typeof tail> };
  maeD1: ReturnType<typeof tail>;
  losingStreaks: ReturnType<typeof losingStreaks>;
  holdDaysMean: number;
  exposure: number; // sessions with a funded lot at the close ÷ sessions
  interest: number;
  costs: number;
  perYear: Record<string, number>; // marked P&L between year-end closes
  bookedPerYear: Record<string, Record<string, number>>; // book → year (of the final exit; 'open') → booked net
  episodes: Record<string, number>; // marked P&L over each named window
  decisions: Record<string, { total: number; granted: number; refused: number }>;
}

export const summarize = (door: Door, r: Replay, L: Ledger): Summary => {
  const pts = portfolioPath(L);
  const dd = markedDrawdown(pts, 'marked');
  const ddL = markedDrawdown(pts, 'liquidation');
  const bM = bankedDrawdown(pts, 'marked');
  const bL = bankedDrawdown(pts, 'liquidation');
  const risks = L.lots.map((l) => tradeRisk(l, L.endT));
  const closed = L.lots.filter((l) => !l.open);
  const losing = closed.filter((l) => l.net < 0);
  const worstLot = risks.reduce<(typeof risks)[number] | null>((a, x) => (!a || x.principalLossLiq > a.principalLossLiq ? x : a), null);
  const worstReal = closed.reduce<LotLedger | null>((a, l) => (!a || l.net < a.net ? l : a), null);
  const maes = L.lots.map((l) => l.canonicalMae!).sort((a, b) => a - b);
  const q = (xs: number[], p: number) => {
    if (!xs.length) return 0;
    const h = (xs.length - 1) * p;
    const lo = Math.floor(h);
    const hi = Math.ceil(h);
    return xs[lo]! + (h - lo) * (xs[hi]! - xs[lo]!);
  };
  const byBook: Summary['byBook'] = {};

  for (const l of L.lots) {
    const b = (byBook[l.book] ??= { lots: 0, wins: 0, losses: 0, net: 0, worstRealized: null, worstMae: 0 });

    b.lots++;
    b.net += l.net;
    if (!l.open && l.net > 0) b.wins++;
    if (!l.open && l.net < 0) b.losses++;
    if (!l.open && (b.worstRealized === null || l.net < b.worstRealized)) b.worstRealized = l.net;
    b.worstMae = Math.min(b.worstMae, l.canonicalMae!);
  }
  for (const b of Object.values(byBook)) {
    b.net = r2(b.net);
    if (b.worstRealized !== null) b.worstRealized = r2(b.worstRealized);
    b.worstMae = r2(b.worstMae);
  }

  // per-year marked P&L from the path (the marked net at each year's last point)
  const perYear: Record<string, number> = {};
  let prevYearEnd = 0;
  const years = [...new Set(pts.map((p) => p.date.slice(0, 4)))].sort();

  for (const y of years) {
    const last = [...pts].reverse().find((p) => p.date.slice(0, 4) === y)!;

    perYear[y] = r2(last.m - prevYearEnd);
    prevYearEnd = last.m;
  }

  const bookedPerYear: Summary['bookedPerYear'] = {};

  for (const l of L.lots) {
    const y = l.open ? 'open' : l.fills.at(-1)!.date.slice(0, 4);
    const b = (bookedPerYear[l.book] ??= {});

    b[y] = r2((b[y] ?? 0) + l.net);
  }

  const valueAt = (date: string) => {
    let v = 0;

    for (const p of pts) if (p.date <= date) v = p.m;
    return v;
  };
  const prevDate = (date: string) => {
    const i = door.dates.findIndex((d) => d >= date);

    return i > 0 ? door.dates[i - 1]! : door.dates[0]!;
  };
  const eps: Record<string, number> = {};

  for (const e of episodes) eps[e.key] = r2(valueAt(e.to) - valueAt(prevDate(e.from)));

  const d1Maes = L.lots.filter((l) => l.book.startsWith('D1')).map((l) => Math.max(0, -l.canonicalMae!));
  const sessions = r.result.daily.length;

  return {
    net: r2(r.rec.net),
    realized: r2(r.rec.realized),
    unrealized: r2(r.rec.unrealized),
    dd: r2(r.rec.dd),
    ddPeak: dd.peakDate,
    ddTrough: dd.troughDate,
    ddLiq: r2(ddL.max),
    bankedDdMarked: r2(bM.max),
    bankedDdLiq: r2(bL.max),
    realizedDd: r2(realizedDrawdown(pts).max),
    floorShortfall: r2(floorShortfall(pts, 'marked').shortfall),
    principalLossMarked: r2(Math.max(0, ...risks.map((x) => x.principalLossMarked))),
    principalLossLiq: r2(worstLot?.principalLossLiq ?? 0),
    principalLossBook: worstLot && worstLot.principalLossLiq > 0 ? worstLot.book : null,
    worstRealized: worstReal ? r2(worstReal.net) : null,
    worstRealizedBook: worstReal?.book ?? null,
    meanLosing: losing.length ? r2(losing.reduce((a, l) => a + l.net, 0) / losing.length) : null,
    profitToDd: r.rec.dd > 0 ? r.rec.net / r.rec.dd : NaN,
    lots: L.lots.length,
    wins: closed.filter((l) => l.net > 0).length,
    losses: losing.length,
    byBook,
    mae: {
      count: maes.length,
      medianSigned: r2(q(maes, 0.5)),
      p10Signed: r2(q(maes, 0.1)),
      worstSigned: r2(maes[0] ?? 0),
      floored: tail(L.lots.map((l) => Math.max(0, -l.canonicalMae!)))
    },
    maeD1: tail(d1Maes),
    losingStreaks: losingStreaks(L),
    holdDaysMean: risks.length ? risks.reduce((a, x) => a + x.days, 0) / risks.length : 0,
    exposure: sessions ? r.result.sessionsHeld / sessions : 0,
    interest: r2(L.lots.reduce((a, l) => a + l.interest, 0)),
    costs: r2(L.lots.reduce((a, l) => a + l.costs, 0)),
    perYear,
    bookedPerYear,
    episodes: eps,
    decisions: Object.fromEntries(Object.entries(r.result.decisions).map(([b, d]) => [b, { ...d }]))
  };
};
