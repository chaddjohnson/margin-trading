// One pooled evaluation with RC 3 controls: RC 2's run.ts (src/d1-risk-controls-rc2/run.ts) with a per-book dispatch — a
// D1 book with an RC 3 control runs on runD1BookRc3; every other D1 book runs on RC 2's runD1BookRc2 itself (so an RC 2
// configuration's books are RC 2's, byte for byte); Growth books from Priority 3's booksOf (unchanged); Priority 3's pooled
// replay (runPool, unchanged) and compact record (recordOf, unchanged). replay3 is src/vg-l0-risk-metrics/engine.ts replay
// on this runner (detail and minute-mark recording on, no cache), for the risk-metrics ledger and reconciliation.
import {
  type BookId,
  type Friction,
  type VBook,
  baseFriction,
  bookIds,
  symbolOf
} from '../vg-d1-growth-joint/books.ts';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { indexOnOrAfter } from '../vg-d1-growth-joint/data.ts';
import {
  type EvalOptions,
  type Rec,
  booksOf as p3BooksOf,
  datasetsOf,
  isEnabled,
  poolOptionsOf,
  recordOf
} from '../vg-d1-growth-joint/evaluate.ts';
import { type PoolResult, runPool } from '../vg-d1-growth-joint/pool.ts';
import { type Quad, quadId } from '../vg-d1-growth-joint/space.ts';
import { runD1BookRc2 } from '../d1-risk-controls-rc2/book.ts';
import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import type { Replay, Subject } from '../vg-l0-risk-metrics/engine.ts';
import {
  type D1Book,
  type D1RiskControls3,
  type RiskConfig3,
  canonicalConfig3,
  canonicalRc3Part,
  d1Books,
  isLegacy3,
  riskEvalKey3,
  riskId3,
  validateAgainstGrids3
} from './config.ts';
import { type RcLog3, runD1BookRc3 } from './book.ts';

const frictionOf = (o: EvalOptions): Friction => ({ ...baseFriction, ...(o.friction ?? {}) });

class Cache {
  private readonly map = new Map<string, VBook>();

  constructor(public capacity: number) {}

  get(key: string, make: () => VBook) {
    const v = this.map.get(key);

    if (v) {
      this.map.delete(key);
      this.map.set(key, v);
      return v;
    }

    const made = make();

    this.map.set(key, made);
    while (this.map.size > this.capacity) this.map.delete(this.map.keys().next().value!);
    return made;
  }

  clear() {
    this.map.clear();
  }
}

export const d1Cache3 = new Cache(256);

export interface RunOptions {
  cache?: boolean; // default true; fixture doors pass false (fixture door names are not data identities)
}

export const booksWithControls3 = (
  door: Door,
  q: Quad,
  cfg: RiskConfig3 | RiskConfig2 | null | undefined,
  o: EvalOptions = {},
  ro: RunOptions = {}
): VBook[] => {
  validateAgainstGrids3(cfg ?? null, q.d1);

  const c = canonicalConfig3(cfg);
  const fr = frictionOf(o);
  const growth = p3BooksOf(door, q, { ...o, enabled: { ...o.enabled, 'D1:GDX': false, 'D1:VGT': false } });
  const byBook = new Map<BookId, VBook>(growth.map((b) => [b.book, b]));

  for (const b of d1Books) {
    if (!isEnabled(o, b)) continue;

    const s = symbolOf(b) as 'GDX' | 'VGT';
    const sd = door.sym[s];
    const end = sd.ds.sessionCount - 1;
    const armStart = o.d1Arm === 'native' ? indexOnOrAfter(door, '2017-06-15') : 0;
    const controls = c?.books[b as D1Book] as D1RiskControls3 | undefined;
    const rc3 = canonicalRc3Part(controls) !== null;
    const opts = { armStart, accountingStart: 0, endIndex: end, friction: fr };
    const make = () =>
      (rc3
        ? runD1BookRc3(sd.ds, s, q.d1[s], controls, opts)
        : runD1BookRc2(sd.ds, s, q.d1[s], controls, opts)) as unknown as VBook;
    const key = `${rc3 ? 'rc3' : 'rc2'}|${door.name}|${fr.costBps}|${fr.rate}|${fr.stopFill}|${fr.stopSlippageBps}|${armStart}|${b}|${JSON.stringify(q.d1[s])}|${JSON.stringify(controls ?? null)}`;

    byBook.set(b, ro.cache === false ? make() : d1Cache3.get(key, make));
  }

  return bookIds.filter((b) => byBook.has(b)).map((b) => byBook.get(b)!);
};

export const runWithControls3 = (
  door: Door,
  q: Quad,
  cfg: RiskConfig3 | RiskConfig2 | null | undefined,
  o: EvalOptions = {},
  detail = false,
  recordMarks = false,
  ro: RunOptions = {}
): { books: VBook[]; result: PoolResult } => {
  const books = booksWithControls3(door, q, cfg, o, ro);
  const result = runPool(datasetsOf(door), books, q.first, {
    ...poolOptionsOf(door, o, detail),
    recordMarks,
    endIndex: door.sessions - 1
  });

  return { books, result };
};

export interface RiskRecord3 {
  id: string;
  baseId: string;
  key: string;
  legacy: boolean;
  config: RiskConfig3 | null;
  books: Partial<Record<D1Book, RcLog3>>;
}

export const evaluateWithControls3 = (
  door: Door,
  q: Quad,
  cfg: RiskConfig3 | RiskConfig2 | null | undefined,
  o: EvalOptions = {},
  ro: RunOptions = {}
): { rec: Rec; risk: RiskRecord3 } => {
  const x = runWithControls3(door, q, cfg, o, false, false, ro);
  const legacy = isLegacy3(cfg);
  const rec = recordOf(door, q, x, o);
  const id = riskId3(q, cfg);
  const books: RiskRecord3['books'] = {};

  for (const b of x.books) {
    const rc = (b as unknown as { rc?: RcLog3 }).rc;

    if (rc) books[b.book as D1Book] = rc;
  }

  return {
    rec: legacy ? rec : { ...rec, id },
    risk: {
      id,
      baseId: quadId(q),
      key: riskEvalKey3(door.name, q, o, cfg),
      legacy,
      config: canonicalConfig3(cfg),
      books
    }
  };
};

export interface Subject3 {
  quad: Quad;
  controls: RiskConfig3 | RiskConfig2 | null;
}

// src/vg-l0-risk-metrics/engine.ts replay on the RC 3 runner (detail, every minute-mark change, no book cache).
export const replay3 = (door: Door, subject: Subject3, options: EvalOptions, boundaries: string[] = []): Replay => {
  const o = { ...options, ...(boundaries.length ? { boundaries } : {}) };
  const x = runWithControls3(door, subject.quad, subject.controls, o, true, true, { cache: false });

  return {
    door,
    subject: subject as Subject,
    options: o,
    books: x.books,
    result: x.result,
    rec: recordOf(door, subject.quad, x, o)
  };
};
