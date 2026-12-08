// The CPU REFERENCE of a D1-only shared-capital pool (GPU Phase 12, research/gpu-phase12/DESIGN.md §3.3) — the
// authoritative evaluation that the CUDA pool path (gb_d1.cuh d1Book through d1PoolKernel, gb_pool.cuh poolCore through
// poolKernelD1N) mirrors and the parity suites compare with. Nothing here implements a trading rule:
//   - each enabled book is RC 2's virtual D1 book on its own symbol (src/d1-risk-controls-rc2/book.ts runD1BookRc2) or,
//     with an emergency policy, the sealed study's runD1BookEmergency (src/d1-gdx-emergency-protection/book.ts,
//     byte-identical) — exactly the substitution src/d1-emergency/evaluate.ts makes for the two engine slots; a book
//     whose unconditional maximum hold is ON (MSD1 A04, GPU Phase 13) is run by src/d1-hold-cap/book.ts runD1BookCap
//     (those same books, extended by the cap's precedence at the open; an OFF book never reaches it); the
//     symbol is only a label inside the D1 engine; books never see funding (refusals never feed back), so each book's
//     state (setups, continuation, gate, restriction, episode low, counters) is its own;
//   - the pool is runPoolN (src/d1-pools/pool.ts: runPool's policy, generalized) on the door's common calendar;
//   - the records are Priority 3's compact record (src/vg-d1-growth-joint/evaluate.ts recordOf) and the detailed inputs
//     (src/vg-l0-risk-families/evaluate.ts riskInputsOf) generalized from the four fixed books to the topology's books,
//     plus RC 2's per-book counters (rc) and the emergency counters of each ON book (em) built by Phase 11's constructors,
//     and — only for a candidate with a cap — the cap counters of each capped book (cap, src/d1-hold-cap/evaluate.ts);
//     and — only for a candidate with a post-cap cooldown (MSD1 A04D, GPU Phase 14) — the cooldown counters of each cooled
//     book (cooldown, src/d1-cap-cooldown/evaluate.ts); the cooldown is an allocator rule (runPoolN's `cooldown` option):
//     the books, and their cache keys, are unchanged by it;
//   - the risk envelope is the unchanged src/vg-l0-risk-metrics functions (toLedger, portfolioPath, bankedDrawdown,
//     tradeRisk) on the pool's lots.
// Unsupported combinations are refused before any data are read (config.ts poolSupportErrors; a book whose symbol the
// door lacks).
import type { Dataset } from '../four-family/data.ts';
import { type Friction, baseFriction, d1KeyOf } from '../vg-d1-growth-joint/books.ts';
import { r2 } from '../vg-d1-growth-joint/context.ts';
import { type VStats, type CompStats, episodesOf, signatureOf } from '../vg-d1-growth-joint/evaluate.ts';
import type { PoolResult } from '../vg-d1-growth-joint/pool.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { indexOnOrAfter } from '../vg-d1-growth-joint/data.ts';
import { type RcLog2, runD1BookRc2 } from '../d1-risk-controls-rc2/book.ts';
import { type EmergencyLog, runD1BookEmergency } from '../d1-gdx-emergency-protection/book.ts';
import { type EmLite, emLite, rcLite } from '../d1-emergency/evaluate.ts';
import { capDaysOf } from '../d1-hold-cap/config.ts';
import { runD1BookCap } from '../d1-hold-cap/book.ts';
import { type CapLite, capOfRun } from '../d1-hold-cap/evaluate.ts';
import { cooldownOptionOf } from '../d1-cap-cooldown/config.ts';
import { type CooldownLite, cooldownOfRun } from '../d1-cap-cooldown/evaluate.ts';
import type { LotRow, OpenLot, RcLite, RiskInputs } from '../vg-l0-risk-families/evaluate.ts';
import { toLedger } from '../vg-l0-risk-metrics/engine.ts';
import { bankedDrawdown, portfolioPath, tradeRisk } from '../vg-l0-risk-metrics/metrics.ts';
import {
  type PoolCandidate,
  type PoolEvalOptions,
  PoolConfigError,
  canonicalCandidate,
  candidateId,
  isBookEnabled,
  requirePoolSupport
} from './config.ts';
import { type PoolDoor, isPoolDoor } from './door.ts';
import { type LotN, type PoolOptionsN, type PoolResultN, type VBookN, d1PoolSpec, runPoolN } from './pool.ts';
import { bookIdsOf, symbolOfBook, topologyId } from './topology.ts';

const frictionOf = (o: PoolEvalOptions): Friction => ({ ...baseFriction, ...(o.friction ?? {}) });

export interface PoolRunOptions {
  cache?: boolean; // default true (a bounded per-SymDoor cache of books; never shared between doors)
}

// ----- the books -----

// a bounded LRU of books per symbol door object (keyed by everything a book reads besides its data)
const CACHE_CAPACITY = 48;
const caches = new WeakMap<object, Map<string, VBookN>>();
let hits = 0;
let misses = 0;

export const bookCacheStats = () => ({ hits, misses });

const cached = (owner: object, key: string, make: () => VBookN): VBookN => {
  let m = caches.get(owner);

  if (!m) caches.set(owner, (m = new Map()));

  const v = m.get(key);

  if (v) {
    hits++;
    m.delete(key);
    m.set(key, v);
    return v;
  }
  misses++;

  const made = make();

  m.set(key, made);
  while (m.size > CACHE_CAPACITY) m.delete(m.keys().next().value!);
  return made;
};

export const requireDoorBooks = (door: PoolDoor, c: PoolCandidate, o: PoolEvalOptions) => {
  if (!isPoolDoor(door)) throw new PoolConfigError(['a pool candidate needs a pool door (src/d1-pools/door.ts)']);

  const missing = bookIdsOf(c.topology)
    .filter((b) => isBookEnabled(o, b))
    .filter((b) => !door.sym[symbolOfBook(c.topology, b)]);

  if (missing.length)
    throw new PoolConfigError([
      `the door ${door.name} [${door.symbols.join(', ')}] has no data for ${missing.join(', ')}`
    ]);
};

export const booksOfPool = (
  door: PoolDoor,
  cand: PoolCandidate,
  o: PoolEvalOptions = {},
  ro: PoolRunOptions = {}
): VBookN[] => {
  const c = canonicalCandidate(cand);

  requirePoolSupport(c, o);
  requireDoorBooks(door, c, o);

  const fr = frictionOf(o);
  const out: VBookN[] = [];

  for (const b of bookIdsOf(c.topology)) {
    if (!isBookEnabled(o, b)) continue; // a disabled book is never run (its decisions would all be refused)

    const s = symbolOfBook(c.topology, b);
    const sd = door.sym[s]!;
    const end = sd.ds.sessionCount - 1;
    const armStart = o.d1Arm === 'native' ? indexOnOrAfter(door, '2017-06-15') : 0;
    const controls = c.controls?.[b];
    const policy = c.emergency?.books[b] ?? null;
    const capDays = capDaysOf(c.cap, b);
    const grid = c.d1[b]!;
    const opts = { armStart, accountingStart: 0, endIndex: end, friction: fr };
    const make = (): VBookN =>
      (capDays !== null
        ? runD1BookCap(sd.ds, s as never, grid, controls, policy, capDays, opts)
        : policy === null
          ? runD1BookRc2(sd.ds, s as never, grid, controls, opts)
          : runD1BookEmergency(sd.ds, s as never, grid, controls, policy, opts)) as unknown as VBookN;
    const key = `${fr.costBps}|${fr.rate}|${fr.stopFill}|${fr.stopSlippageBps}|${armStart}|${JSON.stringify(grid)}|${JSON.stringify(controls ?? null)}|${JSON.stringify(policy)}${capDays !== null ? `|cap:${capDays}` : ''}`;

    out.push(ro.cache === false ? make() : cached(sd, key, make));
  }
  return out;
};

export const datasetsOfPool = (door: PoolDoor): Record<string, Dataset> =>
  Object.fromEntries(door.symbols.map((s) => [s, door.sym[s]!.ds]));

export const poolOptionsOfPool = (door: PoolDoor, o: PoolEvalOptions = {}, detail = false): PoolOptionsN => ({
  rate: frictionOf(o).rate,
  fundFrom: o.fundFrom ? indexOnOrAfter(door, o.fundFrom) : 0,
  enabled: o.enabled,
  wholeShares: o.wholeShares,
  blackouts: (o.blackouts ?? []).map((b) => ({
    first: indexOnOrAfter(door, b.first),
    last: indexOnOrAfter(door, b.last)
  })),
  periods: (o.boundaries ?? []).map((d) => {
    const i = door.dates.indexOf(d);

    if (i < 0) throw new Error(`boundary ${d} is not a session of ${door.name}`);
    return i;
  }),
  detail
});

export const runPoolCandidate = (
  door: PoolDoor,
  cand: PoolCandidate,
  o: PoolEvalOptions = {},
  detail = false,
  recordMarks = false,
  ro: PoolRunOptions = {}
): { books: VBookN[]; result: PoolResultN } => {
  const c = canonicalCandidate(cand);
  const books = booksOfPool(door, c, o, ro);
  const cooldown = cooldownOptionOf(c.cooldown);
  const result = runPoolN(datasetsOfPool(door), books, d1PoolSpec(c.topology), {
    ...poolOptionsOfPool(door, o, detail),
    recordMarks,
    endIndex: door.sessions - 1,
    ...(cooldown ? { cooldown } : {})
  });

  return { books, result };
};

// ----- the records -----

export interface PoolRec {
  id: string; // candidateId ("dp1-…")
  topology: string; // topologyId ("tp1-…")
  net: number;
  realized: number;
  unrealized: number;
  dd: number;
  ddPeakT: number;
  ddTroughT: number;
  ddRecoveryT: number;
  ddDaily: number;
  lots: number;
  wins: number;
  losses: number;
  partials: number;
  lossSum: number;
  worstLoss: number;
  largestWin: number;
  interest: number;
  costs: number;
  books: Record<string, CompStats>; // every topology book, in book order
  funded: string[]; // the books that received capital (book order)
  sessionsHeld: number;
  peakPrincipal: number;
  peakValue: number;
  years: Record<string, number>;
  periods: { boundary: string; equity: number; after: number; dd: number }[];
  topEpisode: number;
  topEpisodeShare: number;
  episodes: number;
  signature: string;
  virtual: Record<string, VStats>; // each enabled book's standalone figures
  sessions: number;
  rc: Record<string, RcLite>; // RC 2's counters of each enabled book
  em: Record<string, EmLite>; // the emergency counters of each book with a policy
  cap?: Record<string, CapLite>; // the cap counters of each book with a cap (present only when the candidate has one)
  cooldown?: Record<string, CooldownLite>; // the cooldown counters of each cooled book (only when the candidate has one)
}

export type PoolDRec = PoolRec & { risk: RiskInputs };

const days = (ds: Dataset, a: number, b: number) => (ds.sTime[b]! - ds.sTime[a]!) / 86400;

export const rcOfBooks = (books: readonly VBookN[]) => {
  const rc: Record<string, RcLite> = {};

  for (const b of books) {
    const l = (b as unknown as { rc?: RcLog2 }).rc;

    if (l) rc[b.book] = rcLite(l);
  }
  return rc;
};

export const emOfBooks = (books: readonly VBookN[]) => {
  const em: Record<string, EmLite> = {};

  for (const b of books) {
    const l = (b as unknown as { em?: EmergencyLog }).em;

    if (l) em[b.book] = emLite(l);
  }
  return em;
};

// Priority 3's recordOf, generalized to the topology's books (the same statements; the calendar of the door's first
// symbol, which every symbol shares). `rc` / `em` are given (the CPU: from the books' logs; the GPU decoder: from the
// device's counters).
export const recordOfPool = (
  door: PoolDoor,
  cand: PoolCandidate,
  x: { books: readonly VBookN[]; result: PoolResultN },
  o: PoolEvalOptions,
  rc: Record<string, RcLite>,
  em: Record<string, EmLite>
): PoolRec => {
  const c = canonicalCandidate(cand);
  const { result: r, books } = x;
  const ds = door.sym[door.symbols[0]!]!.ds;
  const ids = bookIdsOf(c.topology);
  const comp = (pred: (b: string) => boolean): CompStats => {
    const lots = r.lots.filter((l) => pred(l.book));
    const closed = lots.filter((l) => !l.open);
    let principalDays = 0;

    for (const l of lots) {
      let p = l.principal0;
      let from = l.entryS;

      for (const fill of l.fills) {
        principalDays += p * days(ds, from, fill.s);
        p -= fill.principal;
        from = fill.s;
      }
      if (l.open) principalDays += p * days(ds, from, r.endIndex);
    }

    const sel = ids.filter(pred);

    return {
      lots: lots.length,
      wins: closed.filter((l) => l.net > 0).length,
      losses: closed.filter((l) => l.net < 0).length,
      booked: r2(lots.reduce((a, l) => a + l.net, 0)),
      principalDays: Math.round(principalDays),
      partials: lots.reduce((a, l) => a + l.fills.filter((f) => f.partial).length, 0),
      open: lots.filter((l) => l.open).length,
      decisions: sel.reduce((a, b) => a + r.decisions[b]!.total, 0),
      granted: sel.reduce((a, b) => a + r.decisions[b]!.granted, 0),
      refused: sel.reduce((a, b) => a + r.decisions[b]!.refused, 0)
    };
  };
  const closed = r.lots.filter((l) => !l.open);
  const losing = closed.filter((l) => l.net < 0);
  const years: Record<string, number> = {};
  let prev = 0;

  for (let s = 0; s <= r.endIndex; s++) {
    const v = r.daily[s]!;

    if (Number.isNaN(v)) continue;

    const y = door.dates[s]!.slice(0, 4);

    years[y] = (years[y] ?? 0) + (v - prev);
    prev = v;
  }

  const asLegacy = r as unknown as PoolResult; // signatureOf / episodesOf read only the lots' common fields
  const eps = episodesOf(asLegacy);
  const winners = eps.filter((e) => e.net > 0).sort((a, b) => b.net - a.net);
  const net = r.net;
  const B = Object.fromEntries(ids.map((b) => [b, comp((x2) => x2 === b)])) as Record<string, CompStats>;
  const virtual: Record<string, VStats> = {};

  for (const b of books)
    virtual[b.book] = {
      trades: b.trades.length,
      net: r2(b.standalone.net),
      dd: r2(b.standalone.minuteDd),
      first: b.firstDecision
    };

  return {
    id: candidateId(c),
    topology: topologyId(c.topology),
    net: r2(net),
    realized: r2(r.realized),
    unrealized: r2(r.unrealized),
    dd: r2(r.dd.max),
    ddPeakT: r.dd.peakT,
    ddTroughT: r.dd.troughT,
    ddRecoveryT: r.dd.recoveryT,
    ddDaily: r2(r.ddDaily.max),
    lots: r.lots.length,
    wins: closed.filter((l) => l.net > 0).length,
    losses: losing.length,
    partials: r.lots.reduce((a, l) => a + l.fills.filter((f) => f.partial).length, 0),
    lossSum: r2(losing.reduce((a, l) => a + l.net, 0)),
    worstLoss: r2(Math.min(0, ...r.lots.map((l) => l.net))),
    largestWin: r2(Math.max(0, ...r.lots.map((l) => l.net))),
    interest: r2(r.lots.reduce((a, l) => a + l.interest, 0)),
    costs: r2(r.lots.reduce((a, l) => a + l.costs, 0)),
    books: B,
    funded: ids.filter((b) => B[b]!.lots > 0),
    sessionsHeld: r.sessionsHeld,
    peakPrincipal: r2(r.peakPrincipal),
    peakValue: r2(r.peakValue),
    years: Object.fromEntries(Object.entries(years).map(([k, v]) => [k, r2(v)])),
    periods: r.periods.map((p, i) => ({
      boundary: (o.boundaries ?? [])[i] ?? String(p.boundary),
      equity: r2(p.equity),
      after: r2(net - p.equity),
      dd: r2(p.dd.max)
    })),
    topEpisode: r2(winners[0]?.net ?? 0),
    topEpisodeShare: net > 0 && winners[0] ? Math.round((winners[0].net / net) * 1e4) / 1e4 : NaN,
    episodes: eps.length,
    signature: signatureOf(asLegacy),
    virtual,
    sessions: door.sessions,
    rc,
    em,
    ...(c.cap ? { cap: capOfRun(c.cap, r.lots) } : {}),
    ...(c.cooldown ? { cooldown: cooldownOfRun(c.cooldown, r) } : {})
  };
};

// src/vg-l0-risk-families/evaluate.ts riskInputsOf, generalized (the same statements; the door's calendar)
export const riskInputsOfPool = (door: PoolDoor, x: { result: PoolResultN }, rec: PoolRec): RiskInputs => {
  const r = x.result;
  const end = r.endIndex;
  const lots = r.lots;
  const cal = door.sym[door.symbols[0]!]!.ds;
  const dateOf = (s: number) => door.dates[s]!;
  const mae = (l: LotN) => Math.min(l.worst, l.net);
  const maeAtOf = (l: LotN) =>
    Number.isFinite(l.worstT) && l.worst <= l.net
      ? new Date(l.worstT * 1000).toISOString().slice(0, 10)
      : l.open
        ? null
        : dateOf(l.fills.at(-1)!.s);
  const rows: LotRow[] = lots.map((l) => ({
    book: l.book,
    entry: dateOf(l.entryS),
    entryRaw: l.entryRaw,
    exit: l.open ? null : dateOf(l.fills.at(-1)!.s),
    reason: l.open ? 'open' : l.fills.at(-1)!.reason,
    net: l.net,
    mae: mae(l),
    maeAt: maeAtOf(l),
    days: ((l.open ? cal.sTime[end]! : cal.sTime[l.fills.at(-1)!.s]!) - cal.sTime[l.entryS]!) / 86400
  }));
  const open = lots.find((l) => l.open) ?? null;
  let openLot: OpenLot | null = null;

  if (open) {
    const ds = door.sym[open.symbol]!.ds;
    const close = ds.sClose[end]!;

    openLot = {
      book: open.book,
      entry: dateOf(open.entryS),
      entryRaw: open.entryRaw,
      principal: open.principal,
      shares: open.shares,
      close,
      marketValue: open.shares * close,
      multiple: (open.shares * close) / open.principal0,
      mark: open.unrealized
    };
  }

  const maes = rows.map((y) => y.mae).sort((a, b) => a - b);
  const closed = lots.filter((l) => !l.open);
  const losing = closed.filter((l) => l.net < 0);
  const maeByBook: Record<string, number> = {};

  for (const y of rows) maeByBook[y.book] = Math.min(maeByBook[y.book] ?? Infinity, y.mae);

  const worstRow = rows.reduce<LotRow | null>((a, y) => (!a || y.mae < a.mae ? y : a), null);

  return {
    endDate: dateOf(end),
    net: rec.net,
    realized: rec.realized,
    unrealized: rec.unrealized,
    conservativeNet: rec.realized + Math.min(0, rec.unrealized),
    openLot,
    openShare: rec.net > 0 ? rec.unrealized / rec.net : null,
    occupancy: rec.sessions > 0 ? rec.sessionsHeld / rec.sessions : 0,
    lots: lots.length,
    mae: {
      count: maes.length,
      median: maes.length ? quantile(maes, 0.5) : 0,
      p90: maes.length ? quantile(maes, 0.1) : 0,
      worst: maes.length ? maes[0]! : 0,
      worstBook: worstRow?.book ?? null
    },
    maeByBook,
    worstRealized: closed.length ? Math.min(...closed.map((l) => l.net)) : null,
    meanLosing: losing.length ? losing.reduce((a, l) => a + l.net, 0) / losing.length : null,
    losing: losing.length,
    rows
  };
};

// The search record (CPU reference)
export const evaluatePool = (
  door: PoolDoor,
  cand: PoolCandidate,
  o: PoolEvalOptions = {},
  ro: PoolRunOptions = {}
): PoolRec => {
  const x = runPoolCandidate(door, cand, o, false, false, ro);

  return recordOfPool(door, cand, x, o, rcOfBooks(x.books), emOfBooks(x.books));
};

// The detailed record (exposure at the door's end, per-lot excursions): the detailed replay must equal the search record
export const evaluatePoolDetail = (
  door: PoolDoor,
  cand: PoolCandidate,
  o: PoolEvalOptions = {},
  ro: PoolRunOptions = {}
): PoolDRec => {
  const x = runPoolCandidate(door, cand, o, true, false, ro);
  const rec = recordOfPool(door, cand, x, o, rcOfBooks(x.books), emOfBooks(x.books));
  const base = evaluatePool(door, cand, o, ro);

  if (base.net !== rec.net || base.dd !== rec.dd || base.signature !== rec.signature)
    throw new Error('the detailed replay differs from the search record');
  return { ...base, risk: riskInputsOfPool(door, x, rec) };
};

// ----- the risk envelope (the unchanged vg-l0-risk-metrics definitions on the pool's lots) -----

// toLedger reads `door.sym.VGT` only for the path's start and end instants (a reference calendar); a pool without VGT
// lends it its first symbol's SymDoor for that (the start point's value is 0; every symbol shares the closes)
export const ledgerDoorOf = (door: PoolDoor) =>
  ({ ...door, sym: { ...door.sym, ...(door.sym.VGT ? {} : { VGT: door.sym[door.symbols[0]!]! }) } }) as never;

export const envelopeOfPool = (
  door: PoolDoor,
  x: { books: readonly VBookN[]; result: PoolResultN },
  o: PoolEvalOptions
) => {
  const L = toLedger({
    door: ledgerDoorOf(door),
    subject: null as never,
    options: o as never,
    books: x.books as never,
    result: x.result as never,
    rec: null as never
  });
  const pts = portfolioPath(L);
  const trades = L.lots.map((l) => tradeRisk(l, L.endT));
  const max = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b).at(-1)! : 0);

  return {
    bankedDdMarked: bankedDrawdown(pts, 'marked').max,
    bankedDdLiquidation: bankedDrawdown(pts, 'liquidation').max,
    principalLossMarked: max(trades.map((t) => t.principalLossMarked)),
    principalLossLiquidation: max(trades.map((t) => t.principalLossLiq))
  };
};

export { d1KeyOf };
