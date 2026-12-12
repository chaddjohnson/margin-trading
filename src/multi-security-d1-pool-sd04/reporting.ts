// MSD1-SD04 corrected reporting helpers (brief §3; REPORTING_ERRATA.md). Versioned, study-local, report-only: nothing here
// is read by an evaluation, a gate, a rank or a selection rule. They replace two defective expressions of frozen study
// tools for SD04's own reports; the frozen tools (A04C src/multi-security-d1-pool-a04c/replay.ts `outer`, SD03
// tools/multi-security-d1-pool/sd03/analyze.ts) are never edited.
//
// E1 — OCCUPANCY (`msd1-occupancy@1.0.0`). The D1-pool engine (src/d1-pools/pool.ts) writes heldAtClose[s] = −1 when the
// funded slot is FLAT at session s's close and the holding book's index (0 … books − 1) when a funded lot is open at that
// close. A truthiness test counts −1 as held and 0 as flat; the correct test is an explicit `>= 0` with range checks.
//   window       the sessions s with from ≤ s ≤ to (a slice: from = the first session AFTER the boundary close, to = the
//                slice's last evaluated session; an earlier `to` than the slice's last session is PARTIAL coverage and
//                is flagged, never extrapolated)
//   held         the window sessions whose close finds a funded lot open (heldAtClose ≥ 0) — a lot carried across the
//                boundary is held at every window close it is still open at, by its own book
//   perBook[i]   the window sessions held by book i (Σ perBook = held)
//   flat         sessions − held (heldAtClose = −1)
//   pool occupancy = held / sessions; flat share = flat / sessions; per-book occupancy = perBook[i] / sessions
//   net per occupied session = net / held; N/A (null) when held = 0 — never a division by zero, never 0 or ∞.
//   No sessions (an empty window) → every share is null.
//
// E2 — EXIT REASONS (`msd1-exits@1.0.0`). The hold cap's canonical exit reason is the exact string
// 'unconditional maximum hold' (src/d1-hold-cap/config.ts CAP_REASON). D1's own time exit 'maximum hold' is a DIFFERENT,
// conditional exit; a regex such as /cap|max.?hold|hold.?cap/i (SD03 analyze.ts) matches neither of them. Counts
// use exact equality. In a slice window (boundary B): a lot counts as EXITED in the window when its exit date is after B
// (a lot carried in from before B and closed after B counts in the window; a lot closed on or before B does not); a lot
// still open at the window's end is 'open', never an exit.
import { CAP_REASON } from '../d1-hold-cap/config.ts';

export const OCCUPANCY_VERSION = 'msd1-occupancy@1.0.0';
export const EXITS_VERSION = 'msd1-exits@1.0.0';
export const CAP_EXIT = CAP_REASON as string; // 'unconditional maximum hold'
export const D1_MAXIMUM_HOLD = 'maximum hold'; // D1's own (conditional) time exit — NOT the hold cap

if (CAP_EXIT !== 'unconditional maximum hold') throw new Error('the hold cap exit reason changed');

export interface Occupancy {
  version: typeof OCCUPANCY_VERSION;
  from: number;
  to: number;
  sessions: number;
  held: number;
  flat: number;
  perBook: number[];
  poolOccupancy: number | null;
  flatShare: number | null;
  perBookOccupancy: (number | null)[];
  partial: boolean; // the evaluated window ends before the declared window end
}

// heldAtClose over [from, to] (inclusive session indices) of a pool with `books` books; `declaredTo` = the window's
// declared last session (partial coverage when to < declaredTo). Throws on any value that is not −1 or a valid index.
export const occupancyOf = (
  heldAtClose: ArrayLike<number>,
  from: number,
  to: number,
  books: number,
  declaredTo: number = to
): Occupancy => {
  if (!Number.isInteger(books) || books < 1 || books > 5) throw new Error(`occupancy: ${books} books (1–5 allowed)`);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0)
    throw new Error(`occupancy: bad window ${from}…${to}`);
  if (to >= heldAtClose.length) throw new Error(`occupancy: window end ${to} beyond ${heldAtClose.length} sessions`);

  const perBook = new Array<number>(books).fill(0);
  let held = 0;
  const sessions = to >= from ? to - from + 1 : 0;

  for (let s = from; s <= to; s++) {
    const v = heldAtClose[s]!;

    if (!Number.isInteger(v) || v < -1 || v >= books)
      throw new Error(`occupancy: heldAtClose[${s}] = ${v} is neither −1 (flat) nor a book index 0…${books - 1}`);
    if (v >= 0) {
      held++;
      perBook[v]!++;
    }
  }

  const share = (k: number) => (sessions > 0 ? k / sessions : null);

  return {
    version: OCCUPANCY_VERSION,
    from,
    to,
    sessions,
    held,
    flat: sessions - held,
    perBook,
    poolOccupancy: share(held),
    flatShare: share(sessions - held),
    perBookOccupancy: perBook.map(share),
    partial: to < declaredTo
  };
};

// net per occupied session: null (N/A) when no session is occupied
export const netPerOccupiedSession = (net: number, held: number): number | null => {
  if (!Number.isInteger(held) || held < 0) throw new Error(`net per occupied session: held ${held}`);
  return held > 0 ? net / held : null;
};

// Held-at-close reconstruction from DATE-level lot rows (the sealed per-lot rows of A04C/SD03 records carry entry and
// exit DATES): a session date d is held by a lot when entry ≤ d < exit (or the lot is still open). A lot entered and
// exited on the same date is never held at a close. Returns −1 / the holder's book index per date (the engine's own
// encoding), throwing when two lots overlap at one close (one funded slot). Used by the read-only audit only; it is
// validated against the engine's heldAtClose on CPU replays before any reconstructed value is reported.
export const heldFromLots = (
  dates: readonly string[],
  lots: readonly { book: string; entry: string; exit: string | null }[],
  bookOrder: readonly string[]
): number[] =>
  dates.map((d) => {
    const at = lots.filter((l) => l.entry <= d && (l.exit === null || l.exit > d));

    if (at.length > 1) throw new Error(`held reconstruction: ${at.length} lots open at the close of ${d}`);
    if (!at.length) return -1;

    const i = bookOrder.indexOf(at[0]!.book);

    if (i < 0) throw new Error(`held reconstruction: book ${at[0]!.book} not in [${bookOrder.join(', ')}]`);
    return i;
  });

// the defective truthiness count (A04C replay.ts `occupiedSlice`), reproduced ONLY to reconcile sealed values
export const legacyTruthyCount = (heldAtClose: ArrayLike<number>, from: number, to: number) => {
  let n = 0;

  for (let s = from; s <= to; s++) if (heldAtClose[s]) n++;
  return n;
};

// ----- E2 -----

export const isCapExit = (reason: string | null | undefined) => reason === CAP_EXIT;

export interface ExitLot {
  entry: string;
  exit: string | null;
  reason: string | null;
}

export interface ExitCounts {
  version: typeof EXITS_VERSION;
  exits: number;
  open: number;
  capExits: number;
  d1MaximumHold: number;
  carriedIn: number; // lots entered on or before the boundary and still open after it
  carriedInExited: number; // of which exited inside the window
  byReason: Record<string, number>;
}

// exit reasons of the lots that EXIT inside (boundary, end] (boundary null: the whole run); open lots counted apart
export const exitCountsOf = (
  lots: readonly ExitLot[],
  boundary: string | null = null,
  end: string | null = null
): ExitCounts => {
  const after = (d: string) => boundary === null || d > boundary;
  const within = (d: string) => after(d) && (end === null || d <= end);
  const byReason: Record<string, number> = {};
  let exits = 0;
  let open = 0;
  let carriedIn = 0;
  let carriedInExited = 0;

  for (const l of lots) {
    if (end !== null && l.entry > end) continue; // entered after the window: not a window lot

    const carried = boundary !== null && l.entry <= boundary && (l.exit === null || l.exit > boundary);

    if (carried) carriedIn++;
    if (l.exit === null || (end !== null && l.exit > end)) {
      open++; // alive at the window's end (entered in the window, or carried in and never closed in it)
      continue;
    }
    if (!within(l.exit)) continue; // closed on or before the boundary: not a window exit
    if (l.reason === null || l.reason === undefined)
      throw new Error(`a closed lot (${l.entry} → ${l.exit}) without an exit reason`);
    exits++;
    if (carried) carriedInExited++;
    byReason[l.reason] = (byReason[l.reason] ?? 0) + 1;
  }

  return {
    version: EXITS_VERSION,
    exits,
    open,
    capExits: byReason[CAP_EXIT] ?? 0,
    d1MaximumHold: byReason[D1_MAXIMUM_HOLD] ?? 0,
    carriedIn,
    carriedInExited,
    byReason
  };
};

// the defective SD03 analyze.ts count (line 219), reproduced ONLY to reconcile sealed values
export const legacyRegexCapCount = (reasons: readonly string[]) =>
  reasons.filter((r) => /cap|max.?hold|hold.?cap/i.test(r)).length;
