// The CPU REFERENCE of the generic per-D1-book emergency protection — the authoritative TypeScript evaluation that the
// CUDA port (src/gpu-backend/cuda/gb_d1.cuh, capability F_D1_EMERGENCY) mirrors and the parity suites compare with.
//
// It is RC 2's pooled runner (src/d1-risk-controls-rc2/run.ts booksWithControls2 / runWithControls2), statement for
// statement, with ONE substitution: a D1 book whose configuration carries a policy is run by the sealed study's
// runD1BookEmergency (src/d1-gdx-emergency-protection/book.ts, unchanged: RC 2's runD1BookRc2 line for line with the
// EmergencyShadowBook) instead of runD1BookRc2. Every other book (a D1 book without a policy, the Growth books), the
// L0 pool (runPool), the compact record (recordOf) and the detailed inputs (riskInputsOf) are the existing, unchanged
// functions. Hence:
//   - OFF (no book ON): the existing functions are CALLED (booksWithControls2, runWithControls2, evaluate,
//     evaluateDetail) — the very same objects and records, legacy identities and keys;
//   - ON: each ON book has its own policy and its own EmergencyShadowBook state (restriction, episode low, counters);
//     books never see funding (the L0 pool's refusals never feed back), so a virtual-only emergency exit arms the
//     restriction exactly like a funded one, and a restriction of one book never blocks another D1 book or Growth.
//
// The search record of an ON evaluation is the existing record (Priority 3's compact record + RC 2's per-book counters,
// built exactly as src/vg-l0-risk-families/evaluate.ts builds it) with
//   - `id` = emergencyId(RC 2's riskId2, config) ("em1-…"), and
//   - `em` = each ON book's emergency counters (EmLite), after `rc`.
//
// Unsupported combinations are REFUSED before any data are read (emergencySupportErrors): whole shares (the funded lot
// would differ from the virtual position whose principal loss the policy measures), and a policy on a D1 book the
// evaluation disables. Everything else of the accepted option sets (frictions — costs, interest, stop fill, stop
// slippage — native arming, funding start, blackouts, period boundaries, tie order, enabled books, Growth first) is
// supported: the sealed engine defines the policy under every friction (the stop-slippage stress applies to emergency
// fills as RC 1 applies it to protective fills; fills can exceed the nominal threshold: there is no loss cap).
import { type Friction, type VBook, baseFriction, bookIds, symbolOf } from '../vg-d1-growth-joint/books.ts';
import type { BookId } from '../vg-d1-growth-joint/books.ts';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { indexOnOrAfter } from '../vg-d1-growth-joint/data.ts';
import {
  type EvalOptions,
  booksOf as p3BooksOf,
  datasetsOf,
  isEnabled,
  poolOptionsOf,
  recordOf
} from '../vg-d1-growth-joint/evaluate.ts';
import { type PoolResult, runPool } from '../vg-d1-growth-joint/pool.ts';
import type { Quad } from '../vg-d1-growth-joint/space.ts';
import {
  type RiskConfig2,
  canonicalConfig2,
  d1Books,
  riskId2,
  validateAgainstGrids2
} from '../d1-risk-controls-rc2/config.ts';
import { type RcLog2, type RiskVBook2, runD1BookRc2 } from '../d1-risk-controls-rc2/book.ts';
import { type RunOptions, booksWithControls2, d1Cache2, runWithControls2 } from '../d1-risk-controls-rc2/run.ts';
import { type EmergencyLog, type EmergencyVBook, runD1BookEmergency } from '../d1-gdx-emergency-protection/book.ts';
import {
  type D1BookId,
  type DRec,
  type RcLite,
  type SRec,
  evaluate,
  evaluateDetail,
  riskInputsOf
} from '../vg-l0-risk-families/evaluate.ts';
import { type D1Book, type EmergencyConfig, EmergencyConfigError, canonicalEmergency, emergencyId } from './config.ts';

const frictionOf = (o: EvalOptions): Friction => ({ ...baseFriction, ...(o.friction ?? {}) });

// ----- the emergency counters of a search record (one per ON book) -----

export interface EmLite {
  exits: number; // executed emergency exits (virtual or funded alike: the book is virtual)
  gapExits: number; // of which at the session's opening print ('emergency stop gap')
  entrySession: number; // of which on the position's entry session (after the fill)
  ties: number; // protective-type exits kept by the incumbent label (the incumbent stop alone fills identically)
  competing: number; // sessions in which both the incumbent and the emergency level were reached
  activations: number; // restrictions armed (0 under family NONE)
  refusedSessions: number; // sessions with at least one arming refused by the restriction
  refusedMinutes: number; // minutes whose arming the restriction refused
  releases: number; // restrictions released (stability / recovery / AND / OR)
  openAtEnd: boolean; // a restriction still active at the door's end
}

// The one constructor of an EmLite (the CPU reference and the GPU decoder build it here: the same key order).
export const emLiteOf = (x: EmLite): EmLite => ({
  exits: x.exits,
  gapExits: x.gapExits,
  entrySession: x.entrySession,
  ties: x.ties,
  competing: x.competing,
  activations: x.activations,
  refusedSessions: x.refusedSessions,
  refusedMinutes: x.refusedMinutes,
  releases: x.releases,
  openAtEnd: x.openAtEnd
});

export const emLite = (l: EmergencyLog): EmLite =>
  emLiteOf({
    exits: l.summary.emergencyExits,
    gapExits: l.summary.emergencyGapExits,
    entrySession: l.summary.entrySessionExits,
    ties: l.summary.incumbentLabelTies,
    competing: l.summary.competingSessions,
    activations: l.summary.restrictionActivations,
    refusedSessions: l.summary.refusedSessions,
    refusedMinutes: l.summary.refusedMinutes,
    releases: l.summary.releases,
    openAtEnd: l.summary.openAtEnd
  });

// RC 2's per-book counters exactly as src/vg-l0-risk-families/evaluate.ts `lite` builds them (that module keeps its
// function private; the identity is asserted by the tests on every OFF and ON book).
export const rcLite = (l: RcLog2): RcLite => ({
  virtualTrades: l.trades.length,
  protective: l.summary.protectiveExits,
  protectiveGap: l.summary.protectiveGapExits,
  entryDay: l.summary.entryDayExits ?? 0,
  maximumHold: l.summary.maximumHoldExits,
  adaptive: l.summary.adaptiveExtensions,
  episodes: l.summary.episodes,
  blocks: l.summary.blocks,
  blockedSessions: l.summary.blockedSessions
});

export type EmSRec = SRec & { em: Partial<Record<D1BookId, EmLite>> };
export type EmDRec = DRec & { em: Partial<Record<D1BookId, EmLite>> };

// ----- support -----

// Why an evaluation with this configuration cannot run (empty = supported). Checked before any data are read.
export const emergencySupportErrors = (c: EmergencyConfig | null, o: EvalOptions = {}): string[] => {
  if (c === null) return [];

  const e: string[] = [];

  for (const b of Object.keys(c.books) as D1Book[])
    if (!isEnabled(o, b as BookId))
      e.push(`${b} carries an emergency policy but is disabled in this evaluation (a policy needs its book)`);
  if (o.wholeShares)
    e.push(
      'whole shares are not supported with an emergency policy: the funded lot would differ from the virtual $100,000 position whose principal loss the policy measures'
    );
  return e;
};

export const requireEmergencySupport = (c: EmergencyConfig | null, o: EvalOptions = {}) => {
  const e = emergencySupportErrors(c, o);

  if (e.length) throw new EmergencyConfigError([`unsupported combination: ${e.join('; ')}`]);
};

// ----- the books and the pooled run -----

// A bounded per-process cache of emergency books (keyed like RC 2's cache, plus the policy).
const emCache = new Map<string, EmergencyVBook>();
const EM_CACHE_CAPACITY = 16;

export const clearEmergencyCache = () => emCache.clear();

// booksWithControls2's exact assembly, with runD1BookEmergency for each ON book.
export const booksWithEmergency = (
  door: Door,
  q: Quad,
  cfg: RiskConfig2 | null | undefined,
  emergency: unknown,
  o: EvalOptions = {},
  ro: RunOptions = {}
): VBook[] => {
  const em = canonicalEmergency(emergency);

  if (em === null) return booksWithControls2(door, q, cfg, o, ro);
  requireEmergencySupport(em, o);
  validateAgainstGrids2(cfg ?? null, q.d1);

  const c = canonicalConfig2(cfg);
  const fr = frictionOf(o);
  const growth = p3BooksOf(door, q, { ...o, enabled: { ...o.enabled, 'D1:GDX': false, 'D1:VGT': false } });
  const byBook = new Map<BookId, VBook>(growth.map((b) => [b.book, b]));

  for (const b of d1Books) {
    if (!isEnabled(o, b)) continue;

    const s = symbolOf(b) as 'GDX' | 'VGT';
    const sd = door.sym[s];
    const end = sd.ds.sessionCount - 1;
    const armStart = o.d1Arm === 'native' ? indexOnOrAfter(door, '2017-06-15') : 0;
    const controls = c?.books[b];
    const policy = em.books[b as D1Book] ?? null;
    const opts = { armStart, accountingStart: 0, endIndex: end, friction: fr };
    const key = `${door.name}|${fr.costBps}|${fr.rate}|${fr.stopFill}|${fr.stopSlippageBps}|${armStart}|${b}|${JSON.stringify(q.d1[s])}|${JSON.stringify(controls ?? null)}`;

    if (policy === null) {
      // an OFF book: RC 2's own runner (and RC 2's own cache, exactly as booksWithControls2)
      const make = () => runD1BookRc2(sd.ds, s, q.d1[s], controls, opts);

      byBook.set(b, (ro.cache === false ? make() : d1Cache2.get(key, make)) as unknown as VBook);
      continue;
    }

    const make = () => runD1BookEmergency(sd.ds, s, q.d1[s], controls, policy, opts);

    if (ro.cache === false) {
      byBook.set(b, make() as unknown as VBook);
      continue;
    }

    const k = `${key}|em:${JSON.stringify(policy)}`;
    let v = emCache.get(k);

    if (v) emCache.delete(k);
    else v = make();
    emCache.set(k, v);
    while (emCache.size > EM_CACHE_CAPACITY) emCache.delete(emCache.keys().next().value!);
    byBook.set(b, v as unknown as VBook);
  }

  return bookIds.filter((b) => byBook.has(b)).map((b) => byBook.get(b)!);
};

export const runWithEmergency = (
  door: Door,
  q: Quad,
  cfg: RiskConfig2 | null | undefined,
  emergency: unknown,
  o: EvalOptions = {},
  detail = false,
  recordMarks = false,
  ro: RunOptions = {}
): { books: VBook[]; result: PoolResult } => {
  if (canonicalEmergency(emergency) === null) return runWithControls2(door, q, cfg, o, detail, recordMarks, ro);

  const books = booksWithEmergency(door, q, cfg, emergency, o, ro);
  const result = runPool(datasetsOf(door), books, q.first, {
    ...poolOptionsOf(door, o, detail),
    recordMarks,
    endIndex: door.sessions - 1
  });

  return { books, result };
};

// The per-book emergency logs of a run (ON books only).
export const emergencyLogsOf = (x: { books: VBook[] }) => {
  const out: Partial<Record<D1Book, EmergencyLog>> = {};

  for (const b of x.books) {
    const em = (b as unknown as EmergencyVBook).em;

    if (em) out[b.book as D1Book] = em;
  }
  return out;
};

// ----- the records -----

const recordOfRun = (
  door: Door,
  q: Quad,
  cfg: RiskConfig2 | null | undefined,
  em: EmergencyConfig,
  x: { books: VBook[]; result: PoolResult },
  o: EvalOptions
): EmSRec => {
  const rec = recordOf(door, q, x, o);
  const rc: SRec['rc'] = {};
  const lites: EmSRec['em'] = {};

  for (const b of x.books) {
    const v = b as unknown as RiskVBook2 & { em?: EmergencyLog };

    if (v.rc) rc[b.book as D1BookId] = rcLite(v.rc);
  }
  for (const b of x.books) {
    const v = b as unknown as { em?: EmergencyLog };

    if (v.em) lites[b.book as D1BookId] = emLite(v.em);
  }
  return { ...rec, id: emergencyId(riskId2(q, cfg ?? null), em), rc, em: lites };
};

// The search record. OFF: src/vg-l0-risk-families/evaluate.ts evaluate (the identical record).
export const evaluateEm = (
  door: Door,
  q: Quad,
  cfg: RiskConfig2 | null,
  emergency: unknown,
  o: EvalOptions,
  ro: RunOptions = {}
): SRec | EmSRec => {
  const em = canonicalEmergency(emergency);

  if (em === null) return evaluate(door, q, cfg, o);

  const x = runWithEmergency(door, q, cfg, em, o, false, false, ro);

  return recordOfRun(door, q, cfg, em, x, o);
};

// The detailed record (exposure at the door's end, per-lot excursions). OFF: evaluateDetail (the identical record).
export const evaluateDetailEm = (
  door: Door,
  q: Quad,
  cfg: RiskConfig2 | null,
  emergency: unknown,
  o: EvalOptions,
  ro: RunOptions = {}
): DRec | EmDRec => {
  const em = canonicalEmergency(emergency);

  if (em === null) return evaluateDetail(door, q, cfg, o);

  // evaluateDetail's exact construction: the detailed replay, its compact record, the identical search record
  const x = runWithEmergency(door, q, cfg, em, o, true, false, ro);
  const rec = recordOf(door, q, x, o);
  const base = evaluateEm(door, q, cfg, em, o, ro) as EmSRec;

  if (base.net !== rec.net || base.dd !== rec.dd || base.signature !== rec.signature)
    throw new Error('the detailed replay differs from the search record');
  return { ...base, risk: riskInputsOf(door, x, rec) };
};
