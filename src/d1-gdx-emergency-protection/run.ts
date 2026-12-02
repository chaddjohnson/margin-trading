// One pooled evaluation of a row (PROTOCOL.md §1–§2): N/original's three books — D1·VGT on RC 2's own runner and
// Growth·VGT on Priority 3's (both unchanged; identical in every row, cached per door and friction), D1·GDX on the
// emergency runner (book.ts; with policy null it is RC 2's book) — Priority 3's pooled replay (runPool, unchanged) and
// compact record (recordOf), then the risk-metrics ledger (toLedger, re-marked from raw bars).
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { indexOnOrAfter } from '../vg-d1-growth-joint/data.ts';
import { type BookId, type Friction, type VBook, baseFriction, bookIds, symbolOf } from '../vg-d1-growth-joint/books.ts';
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
import { type D1Book, canonicalConfig2, d1Books, validateAgainstGrids2 } from '../d1-risk-controls-rc2/config.ts';
import { runD1BookRc2 } from '../d1-risk-controls-rc2/book.ts';
import { toLedger } from '../vg-l0-risk-metrics/engine.ts';
import type { Ledger } from '../vg-l0-risk-metrics/ledger.ts';
import { type EmergencyVBook, runD1BookEmergency } from './book.ts';
import type { EmergencyPolicy } from './policy.ts';
import { type Subject, vOptions } from './context.ts';

export const frictionOf = (o: EvalOptions): Friction => ({ ...baseFriction, ...(o.friction ?? {}) });

// the unchanged books (D1·VGT, Growth·VGT) per door and friction
const fixed = new Map<string, VBook[]>();

export const clearFixedBooks = () => fixed.clear();

const fixedBooks = (door: Door, subject: Subject, o: EvalOptions): VBook[] => {
  const fr = frictionOf(o);
  const key = `${door.name}|${JSON.stringify(fr)}|${o.d1Arm ?? 'harmonized'}|${JSON.stringify(o.enabled ?? {})}`;
  const hit = fixed.get(key);

  if (hit) return hit;

  const q = subject.quad;
  const c = canonicalConfig2(subject.controls);
  const growth = p3BooksOf(door, q, { ...o, enabled: { ...o.enabled, 'D1:GDX': false, 'D1:VGT': false } });
  const out: VBook[] = [...growth];

  if (isEnabled(o, 'D1:VGT')) {
    const sd = door.sym.VGT;
    const armStart = o.d1Arm === 'native' ? indexOnOrAfter(door, '2017-06-15') : 0;

    out.push(
      runD1BookRc2(sd.ds, 'VGT', q.d1.VGT, c?.books['D1:VGT' as D1Book], {
        armStart,
        accountingStart: 0,
        endIndex: sd.ds.sessionCount - 1,
        friction: fr
      }) as unknown as VBook
    );
  }
  fixed.set(key, out);
  return out;
};

export interface RowRun {
  door: Door;
  options: EvalOptions;
  books: VBook[];
  gdx: EmergencyVBook;
  result: PoolResult;
  rec: Rec;
  ledger: Ledger;
}

// booksWithControls2's exact assembly, with the D1·GDX book from the emergency runner.
export const booksOfRow = (door: Door, subject: Subject, policy: EmergencyPolicy | null, o: EvalOptions) => {
  const q = subject.quad;

  validateAgainstGrids2(subject.controls, q.d1);

  const c = canonicalConfig2(subject.controls);
  const fr = frictionOf(o);
  const byBook = new Map<BookId, VBook>(fixedBooks(door, subject, o).map((b) => [b.book, b]));
  let gdx: EmergencyVBook | null = null;

  for (const b of d1Books) {
    if (b !== 'D1:GDX' || !isEnabled(o, b)) continue;

    const sd = door.sym.GDX;
    const armStart = o.d1Arm === 'native' ? indexOnOrAfter(door, '2017-06-15') : 0;

    gdx = runD1BookEmergency(sd.ds, symbolOf(b) as 'GDX', q.d1.GDX, c?.books[b as D1Book], policy, {
      armStart,
      accountingStart: 0,
      endIndex: sd.ds.sessionCount - 1,
      friction: fr
    });
    byBook.set(b, gdx as unknown as VBook);
  }

  if (!gdx) throw new Error('the D1·GDX book is disabled');
  return { books: bookIds.filter((b) => byBook.has(b)).map((b) => byBook.get(b)!), gdx };
};

export const runRow = (
  door: Door,
  subject: Subject,
  policy: EmergencyPolicy | null,
  options: EvalOptions = vOptions,
  boundaries: string[] = []
): RowRun => {
  const o: EvalOptions = { ...options, ...(boundaries.length ? { boundaries } : {}) };
  const { books, gdx } = booksOfRow(door, subject, policy, o);
  const result = runPool(datasetsOf(door), books, subject.quad.first, {
    ...poolOptionsOf(door, o, true),
    recordMarks: true,
    endIndex: door.sessions - 1
  });
  const x = { books, result };
  const rec = recordOf(door, subject.quad, x, o);
  const ledger = toLedger({ door, subject: { quad: subject.quad, controls: subject.controls }, options: o, books, result, rec });

  return { door, options: o, books, gdx, result, rec, ledger };
};
