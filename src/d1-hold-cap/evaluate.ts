// The unconditional maximum hold's counters in a D1-pool SEARCH RECORD (src/d1-pools/evaluate.ts recordOfPool): one entry
// per book with a cap ON, in the candidate's canonical book order, after `em`. They are a reduction of the run's own
// evidence — the books' virtual trades and the pool's lots, whose exit reasons the CPU reference and the GPU decoder
// (gb.h RS_CAP → 'unconditional maximum hold') both deliver — so ONE function serves both sides (no device counter).
// An OFF candidate's record has no `cap` key at all (byte-identical to the existing record).
import { type CapConfigOf, isCapExit } from './config.ts';

export interface CapLite {
  days: number; // the book's cap (calendar days)
  exits: number; // the book's virtual trades closed by the cap
  funded: number; // the pool's funded lots of the book closed by the cap
}

// The one constructor (key order)
export const capLiteOf = (x: CapLite): CapLite => ({ days: x.days, exits: x.exits, funded: x.funded });

interface TradeLike {
  fills: readonly { reason: string }[];
}
interface BookLike {
  book: string;
  trades: readonly TradeLike[];
}
interface LotLike {
  book: string;
  open: boolean;
  fills: readonly { reason: string }[];
}

const closedByCap = (fills: readonly { reason: string }[]) => fills.length > 0 && isCapExit(fills.at(-1)!.reason);

export const capOfRun = (
  cap: CapConfigOf,
  books: readonly BookLike[],
  lots: readonly LotLike[]
): Record<string, CapLite> => {
  const out: Record<string, CapLite> = {};

  for (const [b, v] of Object.entries(cap.books)) {
    if (v.mode !== 'on') continue;

    const book = books.find((x) => x.book === b);

    out[b] = capLiteOf({
      days: v.days,
      exits: book ? book.trades.filter((t) => closedByCap(t.fills)).length : 0,
      funded: lots.filter((l) => l.book === b && !l.open && closedByCap(l.fills)).length
    });
  }
  return out;
};
