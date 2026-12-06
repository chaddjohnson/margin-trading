// The unconditional maximum hold's counters in a D1-pool SEARCH RECORD (src/d1-pools/evaluate.ts recordOfPool): one entry
// per book with a cap ON, in the candidate's canonical book order, after `em`. They are a reduction of the pool's lots,
// whose exit reasons the CPU reference and the GPU decoder (gb.h RS_CAP → 'unconditional maximum hold') both deliver in
// every mode — so ONE function serves both sides (no device counter, no layout change). The VIRTUAL cap exits of a book
// are not in the compact record: the official search path decodes only each book's trade count (the virtual trades and
// their exits are returned in detail/parity runs), and a book's virtual trades do not depend on the pool, so they are
// recovered from detail exports or a replay of the book itself.
// An OFF candidate's record has no `cap` key at all (byte-identical to the existing record).
import { type CapConfigOf, isCapExit } from './config.ts';

export interface CapLite {
  days: number; // the book's cap (calendar days)
  funded: number; // the pool's funded lots of the book closed by the cap
}

// The one constructor (key order)
export const capLiteOf = (x: CapLite): CapLite => ({ days: x.days, funded: x.funded });

interface LotLike {
  book: string;
  open: boolean;
  fills: readonly { reason: string }[];
}

const closedByCap = (fills: readonly { reason: string }[]) => fills.length > 0 && isCapExit(fills.at(-1)!.reason);

export const capOfRun = (cap: CapConfigOf, lots: readonly LotLike[]): Record<string, CapLite> => {
  const out: Record<string, CapLite> = {};

  for (const [b, v] of Object.entries(cap.books)) {
    if (v.mode !== 'on') continue;
    out[b] = capLiteOf({
      days: v.days,
      funded: lots.filter((l) => l.book === b && !l.open && closedByCap(l.fills)).length
    });
  }
  return out;
};
