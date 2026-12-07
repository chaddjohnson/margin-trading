// MSD1-A04C canonical CPU replays (NON-OFFICIAL, purpose diagnostic): the authoritative TypeScript engine
// (src/d1-pools/evaluate.ts runPoolCandidate → recordOfPool / riskInputsOfPool / evaluatePoolDetail) and the unchanged
// canonical risk functions (src/vg-l0-risk-metrics: toLedger → portfolioPath, markedDrawdown, bankedDrawdown, tradeRisk).
// Canonical fills only (A04E cancelled; A04B's adapter is never imported). Two kinds of replay:
//   train(door, cand)          a configuration on a cutoff's TRAINING door (continuous from 2016-01-04 to the cutoff
//                              close = the door's end): every selection input of A04C (the pooled training gate and
//                              scores) comes from it; the door physically ends at the cutoff;
//   outer(door, cand, fold)    the same continuous run on the NEXT door with the cutoff close as the period boundary
//                              (A03's S5-CH convention): the chain row (A03 SliceRow), the slice's reset drawdowns
//                              (marked: the engine's period tracker; banked and principal loss: the canonical functions on
//                              the ledger windowed at the boundary) and the slice attribution. Optionally with
//                              fundFrom = the slice's first session (the flat-boundary diagnostic: an existing canonical
//                              option; the books' virtual state still runs from 2016-01-04, no lot is funded before).
import { type PoolCandidate, type PoolEvalOptions, candidateId } from '../d1-pools/config.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import {
  type PoolDRec,
  emOfBooks,
  evaluatePoolDetail,
  ledgerDoorOf,
  rcOfBooks,
  recordOfPool,
  riskInputsOfPool,
  runPoolCandidate
} from '../d1-pools/evaluate.ts';
import type { LotN, PoolResultN, VBookN } from '../d1-pools/pool.ts';
import { toLedger } from '../vg-l0-risk-metrics/engine.ts';
import { bankedDrawdown, markedDrawdown, portfolioPath, tradeRisk } from '../vg-l0-risk-metrics/metrics.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { canonHash } from '../gpu-backend/canon.ts';
import { CAP_REASON } from '../d1-hold-cap/config.ts';
import { type FoldSpec, LIMITS } from './context.ts';

const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const max0 = (xs: readonly number[]) => xs.reduce((a, x) => (x > a ? x : a), 0);
const iso = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString() : null);

// the canonical bit-exact hash of the CPU detail record (A04 metrics.ts detailHashOf: the record with risk inputs, the
// envelope stripped — the CPU record carries none)
export const detailHashA04C = (r: PoolDRec) => canonHash({ ...r });

type Run = { books: VBookN[]; result: PoolResultN };

const ledgerOf = (door: PoolDoor, x: Run, o: PoolEvalOptions) =>
  toLedger({
    door: ledgerDoorOf(door),
    subject: null as never,
    options: o as never,
    books: x.books as never,
    result: x.result as never,
    rec: null as never
  });

const mae = (l: LotN) => Math.min(l.worst, l.net);
const dist = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);

  return s.length
    ? { n: s.length, median: r2(quantile(s, 0.5)), p10: r2(quantile(s, 0.1)), worst: r2(s[0]!) }
    : { n: 0, median: null, p10: null, worst: null };
};

// per-lot rows of a run (A03's lot row + prices, interest, costs, the virtual decision)
const lotRowsOf = (door: PoolDoor, r: PoolResultN) => {
  const ds = door.sym[door.symbols[0]!]!.ds;

  return r.lots.map((l) => {
    const last = l.fills.at(-1);
    const exitS = l.open ? r.endIndex : last!.s;

    return {
      id: l.id,
      book: l.book,
      trade: l.trade.id,
      kind: l.trade.kind,
      decision: door.dates[l.trade.dS]!,
      decisionPrice: l.trade.dPrice,
      entry: door.dates[l.entryS]!,
      entryT: iso(l.entryT),
      entryRaw: l.entryRaw,
      exit: l.open ? null : door.dates[last!.s]!,
      exitT: l.open ? null : iso(last!.t),
      exitRaw: l.open ? null : last!.raw,
      reason: l.open ? 'open' : last!.reason,
      cap: !l.open && last!.reason === CAP_REASON,
      net: l.net,
      realized: l.realized,
      unrealized: l.unrealized,
      interest: l.interest,
      costs: l.costs,
      mae: mae(l),
      // riskInputsOfPool's rule exactly (the lot's worst minute when it is below its final net, else its exit date)
      maeAt:
        Number.isFinite(l.worstT) && l.worst <= l.net
          ? iso(l.worstT)!.slice(0, 10)
          : l.open
            ? null
            : door.dates[last!.s]!,
      best: l.best,
      bestAt: Number.isFinite(l.bestT) ? iso(l.bestT)!.slice(0, 10) : null,
      days: ((l.open ? ds.sTime[r.endIndex]! : ds.sTime[exitS]!) - ds.sTime[l.entryS]!) / 86400,
      principal0: l.principal0
    };
  });
};

const annualRealized = (rows: ReturnType<typeof lotRowsOf>) => {
  const y: Record<string, number> = {};

  for (const l of rows) if (l.exit) y[l.exit.slice(0, 4)] = r2((y[l.exit.slice(0, 4)] ?? 0) + l.net);
  return y;
};

// ----- the training replay (selection inputs) -----
export interface TrainMetrics {
  id: string;
  door: string;
  end: string;
  net: number;
  realized: number;
  unrealized: number;
  markedDd: number;
  markedDdPeak: string | null;
  markedDdTrough: string | null;
  principalLossLiq: number;
  principalLossMarked: number;
  bankedDdLiq: number;
  bankedDdMarked: number;
  lots: number;
  wins: number;
  losses: number;
  funded: string[];
  books: Record<
    string,
    { lots: number; booked: number; principalDays: number; decisions: number; granted: number; refused: number }
  >;
  allFunded: boolean;
  years: Record<string, number>; // annual marked net (the engine's record)
  yearsRealized: Record<string, number>;
  worstYear: number; // the minimum annual marked net over the complete training years
  topEpisodeShare: number;
  episodes: number;
  occupancy: number;
  openLot: { book: string; entry: string; multiple: number; mark: number } | null;
  openShare: number | null;
  mae: ReturnType<typeof dist>;
  worstRealized: number | null;
  interest: number;
  costs: number;
  signature: string;
  gate: { pass: boolean; reasons: string[] };
  secondary35: boolean;
}

// the pooled training gate G_T (PROTOCOL.md §8.1): the A03 Q1 + Q2 + Q6 analogues on the training replay (nominal: no
// neighbourhood)
export const gateOf = (
  m: Pick<TrainMetrics, 'net' | 'markedDd' | 'principalLossLiq' | 'bankedDdLiq' | 'allFunded'>
) => {
  const reasons: string[] = [];

  if (!(m.net > 0)) reasons.push('training net ≤ 0');
  if (m.markedDd > LIMITS.markedDd) reasons.push('training marked DD > $40,000');
  if (m.principalLossLiq > LIMITS.principalLoss) reasons.push('training principal loss (liq.) > $25,000');
  if (m.bankedDdLiq > LIMITS.bankedDd) reasons.push('training banked DD (liq.) > $25,000');
  if (!m.allFunded) reasons.push('a member book never funded');
  return { pass: reasons.length === 0, reasons };
};

export const train = (door: PoolDoor, cand: PoolCandidate, o: PoolEvalOptions = {}): TrainMetrics => {
  const x = runPoolCandidate(door, cand, o, true, false);
  const rec = recordOfPool(door, cand, x, o, rcOfBooks(x.books), emOfBooks(x.books));
  const risk = riskInputsOfPool(door, x, rec);
  const L = ledgerOf(door, x, o);
  const pts = portfolioPath(L);
  const trades = L.lots.map((l) => tradeRisk(l, L.endT));
  const rows = lotRowsOf(door, x.result);
  const ids = Object.keys(rec.books);
  const lastYear = door.dates.at(-1)!.slice(0, 4);
  const complete = Object.entries(rec.years).filter(([y]) => y <= lastYear);
  const m = {
    id: rec.id,
    door: door.name,
    end: door.dates.at(-1)!,
    net: rec.net,
    realized: rec.realized,
    unrealized: rec.unrealized,
    markedDd: rec.dd,
    markedDdPeak: iso(rec.ddPeakT),
    markedDdTrough: iso(rec.ddTroughT),
    principalLossLiq: r2(max0(trades.map((t) => t.principalLossLiq))),
    principalLossMarked: r2(max0(trades.map((t) => t.principalLossMarked))),
    bankedDdLiq: r2(bankedDrawdown(pts, 'liquidation').max),
    bankedDdMarked: r2(bankedDrawdown(pts, 'marked').max),
    lots: rec.lots,
    wins: rec.wins,
    losses: rec.losses,
    funded: rec.funded,
    books: Object.fromEntries(
      ids.map((b) => [
        b,
        {
          lots: rec.books[b]!.lots,
          booked: rec.books[b]!.booked,
          principalDays: rec.books[b]!.principalDays,
          decisions: rec.books[b]!.decisions,
          granted: rec.books[b]!.granted,
          refused: rec.books[b]!.refused
        }
      ])
    ),
    allFunded: ids.every((b) => rec.books[b]!.lots > 0),
    years: rec.years,
    yearsRealized: annualRealized(rows),
    worstYear: complete.length ? Math.min(...complete.map(([, v]) => v)) : 0,
    topEpisodeShare: rec.topEpisodeShare,
    episodes: rec.episodes,
    occupancy: r4(rec.sessionsHeld / rec.sessions),
    openLot: risk.openLot
      ? {
          book: risk.openLot.book,
          entry: risk.openLot.entry,
          multiple: r4(risk.openLot.multiple),
          mark: r2(risk.openLot.mark)
        }
      : null,
    openShare: risk.openShare === null ? null : r4(risk.openShare),
    mae: dist(rows.map((l) => l.mae)),
    worstRealized: risk.worstRealized === null ? null : r2(risk.worstRealized),
    interest: rec.interest,
    costs: rec.costs,
    signature: rec.signature,
    secondary35: rec.dd <= LIMITS.secondaryMarkedDd
  };

  return { ...m, gate: gateOf(m) };
};

// ----- the outer (next-slice) replay -----
export interface SliceLotRow {
  book: string;
  entry: string;
  exit: string | null;
  net: number;
  mae: number;
  maeAt: string | null;
  reason: string;
  days: number;
}

export const outer = (
  door: PoolDoor,
  cand: PoolCandidate,
  fold: FoldSpec,
  label: string,
  o: PoolEvalOptions = {},
  withHash = false
) => {
  const opts: PoolEvalOptions = { ...o, boundaries: [fold.boundary] };
  const x = runPoolCandidate(door, cand, opts, true, false);
  const rec = recordOfPool(door, cand, x, opts, rcOfBooks(x.books), emOfBooks(x.books));
  const risk = riskInputsOfPool(door, x, rec);
  const r = x.result;
  const ds = door.sym[door.symbols[0]!]!.ds;
  const b = door.dates.indexOf(fold.boundary);

  if (b < 0) throw new Error(`${door.name}: the boundary ${fold.boundary} is not a session`);
  if (door.dates[b + 1] !== fold.slice[0] || door.dates.at(-1) !== fold.slice[1])
    throw new Error(
      `${door.name}: the slice is ${door.dates[b + 1]} … ${door.dates.at(-1)}, not ${fold.slice.join(' … ')}`
    );

  const bT = ds.sCloseTime[b]!;
  const L = ledgerOf(door, x, opts);
  const pts = portfolioPath(L);
  const period = rec.periods[0]!;
  const rows = lotRowsOf(door, r);
  const closes: { date: string; equity: number }[] = [];

  for (let s = b + 1; s <= r.endIndex; s++) closes.push({ date: door.dates[s]!, equity: r2(r.daily[s]!) });

  const after = (d: string | null) => d !== null && d > fold.boundary;
  const alive = rows.filter((l) => after(l.entry) || l.exit === null || after(l.exit)); // lots living in the slice
  const carried = rows.filter((l) => l.entry <= fold.boundary && (l.exit === null || after(l.exit)));
  const tradesById = new Map(L.lots.map((l) => [l.id, tradeRisk(l, L.endT)]));
  const slicePl = (basis: 'principalLossLiq' | 'principalLossMarked') =>
    r2(max0(alive.map((l) => tradesById.get(l.id)![basis])));
  const sliceDdL = markedDrawdown(pts, 'marked', bT);
  const sliceBd = bankedDrawdown(pts, 'liquidation', bT);
  const sliceBdM = bankedDrawdown(pts, 'marked', bT);
  const trough = pts.find((p) => p.t === sliceDdL.troughT) ?? null;
  const troughLot = trough && trough.lot !== null ? rows[trough.lot] : null;
  const preDd = markedDrawdown(pts, 'marked', -Infinity, bT);
  const preBd = bankedDrawdown(pts, 'liquidation', -Infinity, bT);
  const occupiedSlice = (() => {
    let held = 0;

    for (let s = b + 1; s <= r.endIndex; s++) if (r.heldAtClose[s]) held++;
    return held;
  })();
  const sliceSessions = r.endIndex - b;
  const sliceNetLots = alive.map((l) => ({ ...l, carried: l.entry <= fold.boundary }));
  const byBook: Record<string, { lots: number; booked: number; carried: number }> = {};

  for (const l of sliceNetLots) {
    const k = (byBook[l.book] ??= { lots: 0, booked: 0, carried: 0 });

    k.lots++;
    k.booked = r2(k.booked + l.net);
    if (l.carried) k.carried++;
  }

  const refusals: Record<string, Record<string, number>> = {};

  for (const f of r.funding)
    if (f.s > b && f.outcome === 'refused') {
      const m = (refusals[f.book] ??= {});
      const k = f.reason === 'slot occupied' ? (f.occupantBook ?? 'order') : f.reason;

      m[k] = (m[k] ?? 0) + 1;
    }

  const slice = {
    net: period.after,
    markedDd: period.dd,
    markedDdLedger: r2(sliceDdL.max),
    markedDdPeak: iso(sliceDdL.peakT),
    markedDdTrough: iso(sliceDdL.troughT),
    markedDdRecovery: iso(sliceDdL.recoveryT),
    troughLot: troughLot
      ? {
          book: troughLot.book,
          entry: troughLot.entry,
          exit: troughLot.exit,
          reason: troughLot.reason,
          net: r2(troughLot.net)
        }
      : null,
    bankedDdLiq: r2(sliceBd.max),
    bankedDdMarked: r2(sliceBdM.max),
    principalLossLiq: slicePl('principalLossLiq'),
    principalLossMarked: slicePl('principalLossMarked'),
    threeCaps:
      period.dd <= LIMITS.markedDd &&
      slicePl('principalLossLiq') <= LIMITS.principalLoss &&
      r2(sliceBd.max) <= LIMITS.bankedDd,
    secondary35: period.dd <= LIMITS.secondaryMarkedDd,
    lots: alive.length,
    newLots: alive.filter((l) => after(l.entry)).length,
    carried: carried.map((l) => {
      const mark = pts.filter((p) => p.t <= bT).at(-1);

      return {
        book: l.book,
        entry: l.entry,
        exit: l.exit,
        reason: l.reason,
        net: r2(l.net),
        equityAtBoundary: mark ? r2(mark.m) : null
      };
    }),
    capExits: alive.filter((l) => l.cap && after(l.exit)).length,
    occupancy: r4(occupiedSlice / sliceSessions),
    sessions: sliceSessions,
    netPerOccupiedSession: occupiedSlice ? r2(period.after / occupiedSlice) : null,
    holds: alive.length
      ? {
          mean: r2(alive.reduce((a, l) => a + l.days, 0) / alive.length),
          max: r2(Math.max(...alive.map((l) => l.days)))
        }
      : { mean: null, max: null },
    largestLotShare: period.after > 0 && alive.length ? r4(Math.max(...alive.map((l) => l.net)) / period.after) : null,
    mae: dist(alive.map((l) => l.mae)),
    worstRealized: alive.some((l) => l.exit) ? r2(Math.min(...alive.filter((l) => l.exit).map((l) => l.net))) : null,
    interest: r2(alive.reduce((a, l) => a + l.interest, 0)),
    costs: r2(alive.reduce((a, l) => a + l.costs, 0)),
    byBook,
    refusals,
    yearsMarked: Object.fromEntries(Object.entries(rec.years).filter(([y]) => y >= fold.slice[0].slice(0, 4))),
    yearsRealized: Object.fromEntries(
      Object.entries(annualRealized(rows)).filter(([y]) => y >= fold.slice[0].slice(0, 4))
    )
  };

  return {
    id: candidateId(cand),
    door: door.name,
    label,
    // A03's SliceRow (src/vg-l0-n-successor/sequential.ts) for chain()
    row: {
      label,
      id: rec.id,
      boundary: fold.boundary,
      boundaryEquity: period.equity,
      sliceNet: period.after,
      sliceDd: period.dd,
      closes,
      lots: risk.rows.map((l) => ({
        book: l.book,
        entry: l.entry,
        exit: l.exit,
        net: l.net,
        mae: l.mae,
        maeAt: l.maeAt,
        reason: l.reason,
        days: l.days
      }))
    },
    wholeRun: {
      net: rec.net,
      dd: rec.dd,
      lots: rec.lots,
      envelope: {
        bankedDdLiquidation: bankedDrawdown(pts, 'liquidation').max,
        principalLossLiquidation: max0(L.lots.map((l) => tradeRisk(l, L.endT).principalLossLiq)),
        bankedDdMarked: bankedDrawdown(pts, 'marked').max,
        principalLossMarked: max0(L.lots.map((l) => tradeRisk(l, L.endT).principalLossMarked))
      },
      years: rec.years
    },
    preBoundary: { equity: period.equity, markedDd: r2(preDd.max), bankedDdLiq: r2(preBd.max) },
    slice,
    sliceLots: sliceNetLots,
    detailHash: withHash ? detailHashA04C({ ...rec, risk }) : null,
    lotsDigestRows: risk.rows
  };
};

// the official CPU detail record (two runs inside; A04's reconciliation hash) — the identity audit only
export const detailHashOfficial = (door: PoolDoor, cand: PoolCandidate, fold: FoldSpec) =>
  detailHashA04C(evaluatePoolDetail(door, cand, { boundaries: [fold.boundary] }));
