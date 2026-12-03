// Per-row analysis (PROTOCOL.md §6–§8, §12): windows, the funded ledger with per-trade risk, the D1·GDX virtual book
// with provenance and emergency facts, the trade matching against N/original (setup provenance, never lot ordinals),
// harm to prior winners, emergency episodes and the behaviour signature. Pure functions of a RowRun and the baseline's.
import { createHash } from 'node:crypto';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import type { FundingRecord, Lot } from '../vg-d1-growth-joint/pool.ts';
import type { LotLedger, PathPoint } from '../vg-l0-risk-metrics/ledger.ts';
import {
  bankedDrawdown,
  lotValueAt,
  markedDrawdown,
  portfolioPath,
  realizedDrawdown,
  tradeRisk
} from '../vg-l0-risk-metrics/metrics.ts';
import type { RowRun } from './run.ts';
import type { EmergencyTradeLog, Provenance, RestrictionEvent } from './book.ts';
import { isEmergency } from './book.ts';
import type { GridRow } from './policy.ts';
import { chronology } from './context.ts';

// ----- time and price formatting -----

const etFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

export const et = (t: number) => {
  if (!Number.isFinite(t)) return null;

  const p = Object.fromEntries(etFmt.formatToParts(new Date(t * 1000)).map((x) => [x.type, x.value]));

  return `${p.year}-${p.month}-${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute}:${p.second}`;
};
export const utc = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString().replace('.000Z', 'Z') : null);

// VGT's 8:1 split (2026-04-21) is forward-adjusted on the doors: later door prices are traded prices × 8.
export const tradedPrice = (symbol: string, date: string, doorPrice: number) =>
  symbol === 'VGT' && date >= '2026-04-21' ? doorPrice / 8 : doorPrice;

// ----- windows -----

export interface WindowDef {
  name: string;
  from: string | null; // a session date (its close), or null = the run's start
  to: string;
}

export const windowsFor = (kind: 'DEV' | 'VAL' | 'FINAL', end: string): WindowDef[] => {
  const dev: WindowDef = { name: 'development', from: null, to: chronology.developmentEnd };

  if (kind === 'DEV') return [dev];

  const val: WindowDef = { name: 'validation', from: chronology.developmentEnd, to: chronology.validationEnd };
  const hist: WindowDef = { name: 'historical', from: null, to: chronology.validationEnd };

  if (kind === 'VAL') return [dev, val, hist];
  return [
    dev,
    val,
    hist,
    { name: 'postValidation', from: chronology.validationEnd, to: end },
    { name: 'preEpisode', from: chronology.validationEnd, to: chronology.preEpisode },
    { name: 'episode', from: chronology.preEpisode, to: chronology.episodeEnd },
    { name: 'throughPreEpisode', from: null, to: chronology.preEpisode },
    { name: 'full', from: null, to: end }
  ];
};

const sessionIndex = (door: Door, date: string) => {
  const i = door.dates.indexOf(date);

  if (i < 0) throw new Error(`${date} is not a session of ${door.name}`);
  return i;
};

const closeT = (door: Door, date: string) => door.sym.VGT.ds.sCloseTime[sessionIndex(door, date)]!;

// ----- the baseline's context -----

export interface BaseContext {
  run: RowRun;
  lots: LotLedger[];
  poolLots: Lot[];
  gdxProv: Map<number, Provenance>; // virtual id → provenance
  gdxBySetup: Map<string, Provenance>;
  fundedVirtual: Map<string, number>; // `${book}#${vid}` → lot index
  funding: Map<string, FundingRecord>;
}

export const setupKey = (p: Pick<Provenance, 'setupKind' | 'activationTime' | 'referenceHigh' | 'anchorHigh'>) =>
  `${p.setupKind}|${p.activationTime}|${p.referenceHigh}|${p.anchorHigh}`;

const vkey = (book: string, id: number) => `${book}#${id}`;

export const baseContextOf = (run: RowRun): BaseContext => {
  const prov = run.gdx.em.provenance;

  return {
    run,
    lots: run.ledger.lots,
    poolLots: run.result.lots,
    gdxProv: new Map(prov.map((p) => [p.id, p])),
    gdxBySetup: new Map(prov.map((p) => [setupKey(p), p])),
    fundedVirtual: new Map(run.result.lots.map((l, i) => [vkey(l.book, l.trade.id), i])),
    funding: new Map(run.result.funding.map((f) => [vkey(f.book, f.trade), f]))
  };
};

// ----- matching (PROTOCOL.md §7) -----

export type VirtualClass =
  | 'identical'
  | 'changed exit'
  | 'altered entry'
  | 'prevented by new restriction'
  | 'prevented by decline gate'
  | 'no qualifying setup'
  | 'ambiguous';

export type FundedClass = VirtualClass | 'displaced by allocator occupancy';

export interface VirtualMatch {
  baseId: number;
  rowId: number | null;
  cls: VirtualClass;
  detail: string;
}

const refusedAt = (events: { date: string; t: number; lastT: number }[], date: string, t: number) =>
  events.some((e) => e.date === date && e.t <= t && t <= e.lastT);

export const matchGdxVirtual = (base: BaseContext, run: RowRun): VirtualMatch[] => {
  const door = run.door;
  const ds = door.sym.GDX.ds;
  const rowProv = run.gdx.em.provenance;
  const rowBySetup = new Map(rowProv.map((p) => [setupKey(p), p]));
  const restrictionRefusals = run.gdx.em.restriction.filter((e) => e.type === 'arming refused (restriction)') as {
    date: string;
    t: number;
    lastT: number;
  }[];
  const gateRefusals = run.gdx.em.gateRefusals;
  const dateOfT = (t: number) => door.dates[ds.sTime.findLastIndex((x) => x <= t)]!;
  const out: VirtualMatch[] = [];

  for (const b of base.gdxProv.values()) {
    const r = rowBySetup.get(setupKey(b));

    if (r) {
      // Object.is: an open or unfilled trade's NaN times and prices compare equal to themselves
      const sameEntry = Object.is(r.decisionTime, b.decisionTime) && Object.is(r.entryTime, b.entryTime) && Object.is(r.entryRaw, b.entryRaw);
      const sameExit = Object.is(r.exitTime, b.exitTime) && Object.is(r.exitRaw, b.exitRaw) && r.exitReason === b.exitReason && Object.is(r.net, b.net);

      out.push({
        baseId: b.id,
        rowId: r.id,
        cls: sameEntry && sameExit ? 'identical' : sameEntry ? 'changed exit' : 'altered entry',
        detail: sameEntry && sameExit ? '' : sameEntry ? `exit ${r.exitReason} ${utc(r.exitTime)}` : `decision ${utc(r.decisionTime)}`
      });
      continue;
    }

    const date = dateOfT(b.activationTime);
    // the arming instant: the setup's activation time is the arming minute's end (bTime + 60 s)
    const t = b.activationTime;

    if (refusedAt(restrictionRefusals, date, t)) {
      out.push({ baseId: b.id, rowId: null, cls: 'prevented by new restriction', detail: `arming refused ${date}` });
      continue;
    }
    if (refusedAt(gateRefusals, date, t)) {
      out.push({ baseId: b.id, rowId: null, cls: 'prevented by decline gate', detail: `arming refused by the decline gate ${date}` });
      continue;
    }

    // the row's book at that instant: armed, ordering or holding another trade, or exited in that session
    const busy = rowProv.find((p) => p.activationTime <= t && t <= (Number.isFinite(p.exitTime) ? p.exitTime : Infinity));
    const exitedSame = rowProv.find((p) => Number.isFinite(p.exitTime) && p.exitTime <= t && dateOfT(p.exitTime) === date);

    if (busy) out.push({ baseId: b.id, rowId: null, cls: 'no qualifying setup', detail: `book busy with trade ${busy.id}` });
    else if (exitedSame) out.push({ baseId: b.id, rowId: null, cls: 'no qualifying setup', detail: `exit session of trade ${exitedSame.id}` });
    else if (b.setupKind === 'continuation')
      out.push({ baseId: b.id, rowId: null, cls: 'no qualifying setup', detail: 'no continuation window in the row' });
    else out.push({ baseId: b.id, rowId: null, cls: 'ambiguous', detail: 'idle, unrefused, no arming' });
  }
  return out;
};

export interface FundedMatch {
  baseLot: number; // baseline lot id
  book: string;
  baseVid: number;
  baseNet: number;
  rowLot: number | null;
  rowVid: number | null;
  rowNet: number | null;
  cls: FundedClass;
  detail: string;
  harm: number | null; // baseline winners only
  delta: number | null; // row − baseline net (paired)
}

export interface MatchResult {
  virtual: VirtualMatch[];
  funded: FundedMatch[];
  rowOnly: { rowLot: number; book: string; vid: number; net: number; cls: 'newly funded' | 'new trade' }[];
  counts: Record<string, number>;
  harm: {
    winners: number;
    harmed: number; // negatively affected (paired, harm > $0.01)
    eliminated: number;
    harmedOrEliminated: number;
    harmDollars: number; // paired harm + eliminated foregone net
    harmedDollarsPaired: number;
    eliminatedDollars: number;
    helped: number;
    helpedDollars: number;
    ambiguousWinners: number;
    ambiguousUpper: number;
    over100: number;
    over500: number;
    over1000: number;
    losersImproved: number;
    losersWorsened: number;
    losersUnchanged: number;
    losersEliminated: number;
    changedTrades: number; // every baseline funded trade not identical
    identicalTrades: number;
    newLots: number;
    newlyFunded: number;
    byBook: Record<string, { changed: number; harmed: number; eliminated: number; harmDollars: number }>;
  };
}

const TOL = 0.01;

export const matchRow = (base: BaseContext, run: RowRun, upToT = Infinity): MatchResult => {
  const virtual = matchGdxVirtual(base, run);
  const vByBase = new Map(virtual.map((v) => [v.baseId, v]));
  const rowLotByV = new Map(run.result.lots.map((l, i) => [vkey(l.book, l.trade.id), i]));
  const rowFunding = new Map(run.result.funding.map((f) => [vkey(f.book, f.trade), f]));
  const rowLots = run.ledger.lots;
  const used = new Set<number>();
  const funded: FundedMatch[] = [];
  // a lot's value through the window end: its net when closed by then, else its boundary mark
  const val = (L: LotLedger) => (upToT === Infinity ? L.net : lotValueAt(L, upToT));

  base.poolLots.forEach((bl, i) => {
    const L = base.lots[i]!;

    if (L.entryT > upToT) return;

    const book = bl.book;
    let cls: FundedClass;
    let rowVid: number | null;
    let detail = '';

    if (book === 'D1:GDX') {
      const v = vByBase.get(bl.trade.id)!;

      cls = v.cls;
      rowVid = v.rowId;
      detail = v.detail;
    } else {
      cls = 'identical';
      rowVid = bl.trade.id;
    }

    let rowLot: number | null = null;

    if (rowVid !== null) {
      const ri = rowLotByV.get(vkey(book, rowVid));

      if (ri !== undefined && rowLots[ri]!.entryT <= upToT) {
        rowLot = ri;
        used.add(ri);
        if (cls === 'identical') {
          const R = rowLots[ri]!;
          const same = R.entryT === L.entryT && val(R) === val(L) && R.open === L.open && R.fills.at(-1)?.t === L.fills.at(-1)?.t;

          if (!same) cls = 'changed exit';
        }
      } else {
        const f = rowFunding.get(vkey(book, rowVid));

        cls = 'displaced by allocator occupancy';
        detail = f ? `refused: ${f.reason}; occupant ${f.occupant}` : 'the corresponding decision was not funded by the window end';
      }
    }

    const baseNet = val(L);
    const rowNet = rowLot === null ? null : val(rowLots[rowLot]!);

    funded.push({
      baseLot: L.id,
      book,
      baseVid: bl.trade.id,
      baseNet,
      rowLot: rowLot === null ? null : rowLots[rowLot]!.id,
      rowVid,
      rowNet,
      cls,
      detail,
      harm: baseNet > TOL ? (rowNet === null ? (cls === 'ambiguous' ? null : baseNet) : Math.max(0, baseNet - rowNet)) : null,
      delta: rowNet === null ? null : rowNet - baseNet
    });
  });

  const baseVirtualFunded = new Set(base.poolLots.map((l) => vkey(l.book, l.trade.id)));
  const rowOnly: MatchResult['rowOnly'] = [];

  run.result.lots.forEach((l, i) => {
    if (used.has(i) || rowLots[i]!.entryT > upToT) return;

    // the incumbent's corresponding virtual trade (D1·GDX by setup provenance; other books by identity)
    let baseVid: number | null = l.trade.id;

    if (l.book === 'D1:GDX') {
      const p = run.gdx.em.provenance.find((x) => x.id === l.trade.id)!;

      baseVid = base.gdxBySetup.get(setupKey(p))?.id ?? null;
    }
    rowOnly.push({
      rowLot: rowLots[i]!.id,
      book: l.book,
      vid: l.trade.id,
      net: upToT === Infinity ? rowLots[i]!.net : lotValueAt(rowLots[i]!, upToT),
      cls: baseVid !== null && !baseVirtualFunded.has(vkey(l.book, baseVid)) ? 'newly funded' : 'new trade'
    });
  });

  const counts: Record<string, number> = {};

  for (const f of funded) counts[f.cls] = (counts[f.cls] ?? 0) + 1;

  const winners = funded.filter((f) => f.baseNet > TOL);
  const losers = funded.filter((f) => !(f.baseNet > TOL));
  const harmedPaired = winners.filter((f) => f.rowNet !== null && f.harm! > TOL);
  const eliminated = winners.filter((f) => f.rowNet === null && f.cls !== 'ambiguous');
  const ambiguousW = winners.filter((f) => f.cls === 'ambiguous');
  const harmOf = (f: FundedMatch) => f.harm ?? 0;
  const byBook: MatchResult['harm']['byBook'] = {};

  for (const f of funded) {
    const b = (byBook[f.book] ??= { changed: 0, harmed: 0, eliminated: 0, harmDollars: 0 });

    if (f.cls !== 'identical') b.changed++;
    if (f.baseNet > TOL && f.rowNet !== null && f.harm! > TOL) b.harmed++;
    if (f.baseNet > TOL && f.rowNet === null && f.cls !== 'ambiguous') b.eliminated++;
    if (f.baseNet > TOL && (f.rowNet === null ? f.cls !== 'ambiguous' : f.harm! > TOL)) b.harmDollars += harmOf(f);
  }

  return {
    virtual,
    funded,
    rowOnly,
    counts,
    harm: {
      winners: winners.length,
      harmed: harmedPaired.length,
      eliminated: eliminated.length,
      harmedOrEliminated: harmedPaired.length + eliminated.length,
      harmDollars: harmedPaired.reduce((a, f) => a + harmOf(f), 0) + eliminated.reduce((a, f) => a + f.baseNet, 0),
      harmedDollarsPaired: harmedPaired.reduce((a, f) => a + harmOf(f), 0),
      eliminatedDollars: eliminated.reduce((a, f) => a + f.baseNet, 0),
      helped: winners.filter((f) => f.delta !== null && f.delta > TOL).length,
      helpedDollars: winners.filter((f) => f.delta !== null && f.delta > TOL).reduce((a, f) => a + f.delta!, 0),
      ambiguousWinners: ambiguousW.length,
      ambiguousUpper: ambiguousW.reduce((a, f) => a + f.baseNet, 0),
      over100: [...harmedPaired, ...eliminated].filter((f) => harmOf(f) > 100).length,
      over500: [...harmedPaired, ...eliminated].filter((f) => harmOf(f) > 500).length,
      over1000: [...harmedPaired, ...eliminated].filter((f) => harmOf(f) > 1000).length,
      losersImproved: losers.filter((f) => f.delta !== null && f.delta > TOL).length,
      losersWorsened: losers.filter((f) => f.delta !== null && f.delta < -TOL).length,
      losersUnchanged: losers.filter((f) => f.delta !== null && Math.abs(f.delta) <= TOL).length,
      losersEliminated: losers.filter((f) => f.rowNet === null).length,
      changedTrades: funded.filter((f) => f.cls !== 'identical').length,
      identicalTrades: funded.filter((f) => f.cls === 'identical').length,
      newLots: rowOnly.length,
      newlyFunded: rowOnly.filter((x) => x.cls === 'newly funded').length,
      byBook
    }
  };
};

// ----- the funded ledger export -----

export interface LotRow {
  lot: number;
  book: string;
  vid: number;
  kind: string;
  setup: { kind: string; armedUtc: string | null; referenceHigh: number; anchorHigh: number } | null;
  entryEt: string | null;
  entryUtc: string | null;
  entryDate: string;
  entryRaw: number;
  entryTraded: number;
  entryPrice: number;
  principal: number;
  shares: number;
  exitEt: string | null;
  exitUtc: string | null;
  exitDate: string | null;
  exitRaw: number | null;
  exitTraded: number | null;
  exitPrice: number | null;
  exitReason: string;
  open: boolean;
  holdDays: number;
  holdSessions: number;
  gross: number;
  interest: number;
  entryCost: number;
  exitCost: number;
  net: number;
  endMark: number | null;
  maeSigned: number | null;
  maeEt: string | null;
  principalLossMarked: number;
  principalLossLiq: number;
  principalLossLiqPct: number;
  principalLossDate: string | null;
  realizedLoss: number | null;
  windows: Record<string, number>;
  emergency: EmergencyTradeLog['trigger'] | null;
}

// ----- the row record -----

export interface RowRecord {
  id: string;
  index: number;
  family: string;
  tBps: number | null;
  n: number | null;
  rBps: number | null;
  effective: string;
  door: { name: string; from: string; to: string; sessions: number };
  summary: Record<string, unknown>;
  windows: Record<string, unknown>[];
  lots: LotRow[];
  gdxVirtual: Record<string, unknown>[];
  emergency: { trades: EmergencyTradeLog[]; summary: Record<string, unknown> };
  restriction: { episodes: Record<string, unknown>[]; gateRefusals: unknown[]; gate: Record<string, unknown> };
  matching: Record<string, MatchResult | null>;
  episodes: Record<string, unknown>[];
  signature: string;
}

const pathValueAt = (pts: readonly PathPoint[], t: number) => {
  let lo = 0;
  let hi = pts.length - 1;

  if (t < pts[0]!.t) return 0;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;

    if (pts[mid]!.t <= t) lo = mid;
    else hi = mid - 1;
  }
  return pts[lo]!.m;
};

// Restriction episodes in columnar form (one per arming).
const restrictionEpisodes = (events: RestrictionEvent[]) => {
  const out: Record<string, unknown>[] = [];
  let cur: Record<string, unknown> & { closes: (string | number)[][]; newLows: unknown[]; refusals: unknown[] } | null = null;

  for (const e of events) {
    if (e.type === 'restriction armed') {
      cur = { armed: e, closes: [], newLows: [], refusals: [], released: null, openAtEnd: null };
      out.push(cur);
      continue;
    }
    if (!cur) throw new Error(`restriction event ${e.type} before any arming`);
    if (e.type === 'close') cur.closes.push([e.date, e.close, e.low, e.S, e.stable === null ? -1 : e.stable ? 1 : 0, e.recovered === null ? -1 : e.recovered ? 1 : 0, e.release ? 1 : 0, e.complete ? 1 : 0]);
    else if (e.type === 'new low') cur.newLows.push([e.date, utc(e.t), e.previous, e.low]);
    else if (e.type === 'arming refused (restriction)') cur.refusals.push({ ...e, firstUtc: utc(e.t), lastUtc: utc(e.lastT) });
    else if (e.type === 'restriction released') cur.released = { ...e, utc: utc(e.t) };
    else if (e.type === 'restriction open at end') cur.openAtEnd = e;
  }
  return out;
};

export const signatureOf = (run: RowRun) =>
  createHash('sha256')
    .update(
      JSON.stringify({
        lots: run.result.lots.map((l) => [l.book, l.trade.id, l.entryT, l.entryRaw, l.fills.map((f) => [f.t, f.raw, f.reason, f.net]), l.net]),
        gdx: run.gdx.em.provenance.map((p) => [p.activationTime, p.decisionTime, p.entryTime, p.entryRaw, p.exitTime, p.exitRaw, p.exitReason, p.net]),
        restriction: run.gdx.em.restriction.filter((e) => e.type !== 'close')
      })
    )
    .digest('hex')
    .slice(0, 16);

export const analyzeRow = (row: GridRow, run: RowRun, base: BaseContext | null, windows: WindowDef[]): RowRecord => {
  const { door, result, ledger } = run;
  const pts = portfolioPath(ledger);
  const endT = ledger.endT;
  const risks = ledger.lots.map((l) => tradeRisk(l, endT));
  const provById = new Map(run.gdx.em.provenance.map((p) => [p.id, p]));
  const emById = new Map(run.gdx.em.trades.map((t) => [t.trade, t]));
  const wT = windows.map((w) => ({ ...w, fromT: w.from === null ? -Infinity : closeT(door, w.from), toT: closeT(door, w.to) }));

  const lots: LotRow[] = ledger.lots.map((L, i) => {
    const P = result.lots[i]!;
    const r = risks[i]!;
    const last = L.fills.at(-1);
    const exitS = L.open ? door.sessions - 1 : P.fills.at(-1)!.s;
    const prov = P.book === 'D1:GDX' ? provById.get(P.trade.id) : undefined;
    const entryCost = L.shares0 * (L.entryPrice - L.entryRaw);
    const exitCost = L.fills.reduce((a, f) => a + f.shares * (f.raw - f.price), 0);

    return {
      lot: L.id,
      book: L.book,
      vid: P.trade.id,
      kind: L.kind,
      setup: prov ? { kind: prov.setupKind, armedUtc: utc(prov.activationTime), referenceHigh: prov.referenceHigh, anchorHigh: prov.anchorHigh } : null,
      entryEt: et(L.entryT),
      entryUtc: utc(L.entryT),
      entryDate: L.entryDate,
      entryRaw: L.entryRaw,
      entryTraded: tradedPrice(L.symbol, L.entryDate, L.entryRaw),
      entryPrice: L.entryPrice,
      principal: L.principal0,
      shares: L.shares0,
      exitEt: last && !L.open ? et(last.t) : null,
      exitUtc: last && !L.open ? utc(last.t) : null,
      exitDate: last && !L.open ? last.date : null,
      exitRaw: last && !L.open ? last.raw : null,
      exitTraded: last && !L.open ? tradedPrice(L.symbol, last.date, last.raw) : null,
      exitPrice: last && !L.open ? last.price : null,
      exitReason: L.open ? 'open' : last!.reason,
      open: L.open,
      holdDays: r.days,
      holdSessions: exitS - P.entryS,
      gross: L.net + L.interest,
      interest: L.interest,
      entryCost,
      exitCost,
      net: L.net,
      endMark: L.open ? L.net : null,
      maeSigned: L.canonicalMae,
      maeEt: Number.isFinite(P.worstT) ? et(P.worstT) : null,
      principalLossMarked: r.principalLossMarked,
      principalLossLiq: r.principalLossLiq,
      principalLossLiqPct: r.principalLossPct,
      principalLossDate: r.principalLossDate,
      realizedLoss: r.realizedPrincipalLoss,
      windows: Object.fromEntries(wT.map((w) => [w.name, lotValueAt(L, w.toT) - (w.fromT === -Infinity ? 0 : lotValueAt(L, w.fromT))])),
      emergency: P.book === 'D1:GDX' ? (emById.get(P.trade.id)?.trigger ?? null) : null
    };
  });

  const fundedGdx = new Set(result.lots.filter((l) => l.book === 'D1:GDX').map((l) => l.trade.id));
  const fundingOf = new Map(result.funding.filter((f) => f.book === 'D1:GDX').map((f) => [f.trade, f]));
  const gdxVirtual = run.gdx.em.provenance.map((p) => {
    const em = emById.get(p.id);
    const f = fundingOf.get(p.id);

    return {
      id: p.id,
      setupKind: p.setupKind,
      armedUtc: utc(p.activationTime),
      referenceHigh: p.referenceHigh,
      anchorHigh: p.anchorHigh,
      decisionEt: et(p.decisionTime),
      decisionPrice: p.decisionPrice,
      entryEt: et(p.entryTime),
      entryRaw: Number.isFinite(p.entryRaw) ? p.entryRaw : null,
      exitEt: et(p.exitTime),
      exitRaw: Number.isFinite(p.exitRaw) ? p.exitRaw : null,
      exitReason: p.exitReason,
      net: p.net,
      funded: fundedGdx.has(p.id),
      allocator: f ? f.outcome : null,
      refusedBecause: f && f.outcome === 'refused' ? `${f.reason}; ${f.occupant}` : null,
      emergencyExit: em?.trigger ?? null,
      emergencyActiveSessions: em?.activeSessions ?? null,
      emergencyEntryLevel: em?.entryLevel ?? null,
      competing: em?.competing.length ? em.competing : null
    };
  });

  // windows
  const winRows = wT.map((w) => {
    const startEq = w.fromT === -Infinity ? 0 : pathValueAt(pts, w.fromT);
    const endEq = pathValueAt(pts, w.toT);
    const byBook: Record<string, number> = {};

    lots.forEach((l) => (byBook[l.book] = (byBook[l.book] ?? 0) + l.windows[w.name]!));

    const sumLots = lots.reduce((a, l) => a + l.windows[w.name]!, 0);
    const dd = markedDrawdown(pts, 'marked', w.fromT, w.toT);
    const ddCont = markedDrawdown(pts, 'marked', -Infinity, w.toT);

    return {
      name: w.name,
      from: w.from,
      to: w.to,
      startEquity: startEq,
      endEquity: endEq,
      change: endEq - startEq,
      sumLotContributions: sumLots,
      identityError: Math.abs(sumLots - (endEq - startEq)),
      resetDd: dd.max,
      resetDdPeak: dd.peakDate,
      resetDdTrough: dd.troughDate,
      continuousDd: ddCont.max,
      resetDdLiq: markedDrawdown(pts, 'liquidation', w.fromT, w.toT).max,
      bankedDd: bankedDrawdown(pts, 'marked', w.fromT, w.toT).max,
      bankedDdLiq: bankedDrawdown(pts, 'liquidation', w.fromT, w.toT).max,
      realizedDd: realizedDrawdown(pts, w.fromT, w.toT).max,
      byBook,
      lotsEntered: lots.filter((l) => (w.from === null || l.entryDate > w.from) && l.entryDate <= w.to).length
    };
  });

  for (const w of winRows) if (w.identityError > 1e-6) throw new Error(`${row.id} ${w.name}: Σ lot contributions ≠ window change (${w.identityError})`);
  if (Math.abs(lots.reduce((a, l) => a + l.net, 0) - result.net) > 1e-6) throw new Error(`${row.id}: Σ lots ≠ net`);

  const d1 = risks.filter((r) => r.book.startsWith('D1'));
  const gdxR = risks.filter((r) => r.book === 'D1:GDX');
  const worst = (xs: typeof risks, f: (r: (typeof risks)[number]) => number) => (xs.length ? Math.max(...xs.map(f)) : 0);
  const worstGdx = gdxR.reduce<(typeof risks)[number] | null>((a, r) => (!a || r.principalLossLiq > a.principalLossLiq ? r : a), null);
  const em = run.gdx.em;
  const emergencyFunded = lots.filter((l) => l.book === 'D1:GDX' && isEmergency(l.exitReason)).length;
  const restrictionSources = (em.restriction.filter((e) => e.type === 'restriction armed') as { trade: number }[]).map((e) => (fundedGdx.has(e.trade) ? 'funded' : 'unfunded'));

  const summary = {
    net: result.net,
    realized: result.realized,
    unrealized: result.unrealized,
    dd: result.dd.max,
    ddPeak: utc(result.dd.peakT),
    ddTrough: utc(result.dd.troughT),
    ddLiq: markedDrawdown(pts, 'liquidation').max,
    bankedDd: bankedDrawdown(pts, 'marked').max,
    bankedDdLiq: bankedDrawdown(pts, 'liquidation').max,
    realizedDd: realizedDrawdown(pts).max,
    lots: lots.length,
    lotsByBook: Object.fromEntries(['D1:GDX', 'D1:VGT', 'G:VGT'].map((b) => [b, lots.filter((l) => l.book === b).length])),
    netByBook: Object.fromEntries(['D1:GDX', 'D1:VGT', 'G:VGT'].map((b) => [b, lots.filter((l) => l.book === b).reduce((a, l) => a + l.net, 0)])),
    wins: lots.filter((l) => l.net > 0).length,
    losses: lots.filter((l) => l.net <= 0).length,
    worstRealized: Math.min(0, ...lots.filter((l) => !l.open).map((l) => l.net)),
    worstRealizedGdx: Math.min(0, ...lots.filter((l) => !l.open && l.book === 'D1:GDX').map((l) => l.net)),
    worstD1LiqLoss: worst(d1, (r) => r.principalLossLiq),
    worstGdxLiqLoss: worstGdx?.principalLossLiq ?? 0,
    worstGdxLiqLossLot: worstGdx && worstGdx.principalLossLiq > 0 ? worstGdx.id : null,
    worstGdxLiqLossDate: worstGdx?.principalLossDate ?? null,
    worstGdxMarkedLoss: worst(gdxR, (r) => r.principalLossMarked),
    worstLiqLossAll: worst(risks, (r) => r.principalLossLiq),
    interest: result.lots.reduce((a, l) => a + l.interest, 0),
    costs: result.lots.reduce((a, l) => a + l.costs, 0),
    exposure: run.rec.sessionsHeld / door.sessions,
    decisions: result.decisions,
    openAtEnd: lots.find((l) => l.open) ? { book: lots.find((l) => l.open)!.book, lot: lots.find((l) => l.open)!.lot, mark: lots.find((l) => l.open)!.net } : null,
    emergency: {
      virtualExits: em.summary.emergencyExits,
      fundedExits: emergencyFunded,
      unfundedExits: em.summary.emergencyExits - emergencyFunded,
      gapExits: em.summary.emergencyGapExits,
      entrySessionExits: em.summary.entrySessionExits,
      competingSessions: em.summary.competingSessions,
      incumbentLabelTies: em.summary.incumbentLabelTies
    },
    restriction: {
      activations: em.summary.restrictionActivations,
      fromFunded: restrictionSources.filter((x) => x === 'funded').length,
      fromUnfunded: restrictionSources.filter((x) => x === 'unfunded').length,
      refusedSessions: em.summary.refusedSessions,
      refusedMinutes: em.summary.refusedMinutes,
      releases: em.summary.releases,
      releasesBy: em.summary.releasesBy,
      openAtEnd: em.summary.openAtEnd ? (em.restriction.at(-1) as Record<string, unknown>) : null
    },
    gate: run.gdx.rc.summary,
    label: em.summary.emergencyExits === 0 ? 'inert' : em.summary.refusedSessions === 0 ? 'exit-only' : 'restriction-active'
  };

  // matching per window end (through each window's last close)
  const matching: Record<string, MatchResult | null> = {};

  if (base) for (const w of wT) if (w.from === null) matching[w.name] = matchRow(base, run, w.toT);

  // emergency episodes (PROTOCOL.md §8): clusters of virtual emergency exits, > 20 sessions apart
  const ds = door.sym.GDX.ds;
  const emExits = em.trades
    .filter((t) => t.trigger)
    .map((t) => ({ t, s: door.dates.indexOf(t.trigger!.session), prov: provById.get(t.trade)! }))
    .sort((a, b) => a.t.trigger!.fillT - b.t.trigger!.fillT);
  const clusters: (typeof emExits)[] = [];

  for (const x of emExits) {
    const c = clusters.at(-1);

    if (c && x.s - c.at(-1)!.s <= 20) c.push(x);
    else clusters.push([x]);
  }

  const baseLots = base ? base.lots : [];
  const episodes = clusters.map((c) => {
    const fromT = c[0]!.prov.entryTime - 1; // just before the stopped trade's entry fill
    const endS = Math.min(door.sessions - 1, c.at(-1)!.s + 20);
    const toT = ds.sCloseTime[endS]!;
    const contrib = (ls: LotLedger[], book: string | null) =>
      ls.filter((l) => book === null || l.book === book).reduce((a, l) => a + lotValueAt(l, toT) - lotValueAt(l, fromT), 0);
    const first = c[0]!;
    const firstLot = lots.find((l) => l.book === 'D1:GDX' && l.vid === first.t.trade) ?? null;
    const baseSame = base?.gdxBySetup.get(setupKey(first.prov));
    const baseLotSame = baseSame ? base!.poolLots.findIndex((l) => l.book === 'D1:GDX' && l.trade.id === baseSame.id) : -1;
    const reentries = run.gdx.em.provenance.filter((p) => p.decisionTime > first.t.trigger!.fillT && p.decisionTime <= toT);

    return {
      from: utc(fromT),
      to: door.dates[endS],
      emergencyExits: c.length,
      fundedEmergencyExits: c.filter((x) => fundedGdx.has(x.t.trade)).length,
      firstStopped: {
        trade: first.t.trade,
        funded: firstLot !== null,
        net: firstLot ? firstLot.net : null,
        virtualNet: first.prov.net,
        baseFunded: baseLotSame >= 0,
        baseNet: baseLotSame >= 0 ? base!.lots[baseLotSame]!.net : null,
        initialLossAvoided: firstLot && baseLotSame >= 0 ? firstLot.net - base!.lots[baseLotSame]!.net : null
      },
      rowGdx: contrib(ledger.lots, 'D1:GDX'),
      baseGdx: base ? contrib(baseLots, 'D1:GDX') : null,
      cumulativeLossAvoided: base ? contrib(ledger.lots, 'D1:GDX') - contrib(baseLots, 'D1:GDX') : null,
      rowPortfolio: pathValueAt(pts, toT) - pathValueAt(pts, fromT),
      basePortfolio: base ? pathValueAt(portfolioPathCached(base), toT) - pathValueAt(portfolioPathCached(base), fromT) : null,
      reentries: reentries.map((p) => ({ id: p.id, decisionUtc: utc(p.decisionTime), funded: fundedGdx.has(p.id), net: p.net, exitReason: p.exitReason }))
    };
  });

  return {
    id: row.id,
    index: row.index,
    family: row.family,
    tBps: row.tBps,
    n: row.n,
    rBps: row.rBps,
    effective: row.effective,
    door: { name: door.name, from: door.from, to: door.to, sessions: door.sessions },
    summary,
    windows: winRows,
    lots,
    gdxVirtual,
    emergency: { trades: em.trades.filter((t) => t.trigger || t.competing.length), summary: em.summary },
    restriction: { episodes: restrictionEpisodes(em.restriction), gateRefusals: em.gateRefusals, gate: { summary: run.gdx.rc.summary, events: run.gdx.rc.events } },
    matching,
    episodes,
    signature: signatureOf(run)
  };
};

const pathCache = new WeakMap<BaseContext, PathPoint[]>();
const portfolioPathCached = (b: BaseContext) => {
  let p = pathCache.get(b);

  if (!p) {
    p = portfolioPath(b.run.ledger);
    pathCache.set(b, p);
  }
  return p;
};
