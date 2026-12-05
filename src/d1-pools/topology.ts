// The TOPOLOGY of a D1-only shared-capital pool (GPU Phase 12, research/gpu-phase12/DESIGN.md §3.3): which D1 books
// share the one funded slot, on which symbols, in which same-instant order. Generic: no ticker, study or universe is
// hard-coded; a study declares its books explicitly.
//
//   PoolTopology = { version: 1, books: [{ id: 'D1:<SYMBOL>', symbol: '<SYMBOL>' }, …], tieOrder: ['D1:<SYMBOL>', …] }
//
// - 1 ≤ N ≤ POOL_MAX_BOOKS (5) books, each a D1 book on its own DISTINCT symbol; the id is always 'D1:' + symbol (the
//   sealed D1 runners name their book that way, so a book's id, its virtual trades and its funded lots agree).
// - `books` is the stable BOOK ORDER: the order of the per-book records, the GPU's book slots and the timeline's symbols
//   (the reference calendar is the first enabled book's symbol).
// - `tieOrder` is the explicit same-instant decision order (a permutation of the ids; default = the book order). It is
//   part of the identity: two topologies that differ in it are different pools (it changes which book a tie funds).
// - Anything else (an unknown key, a malformed or duplicate symbol, an id that is not 'D1:' + symbol, a tie order that is
//   not a permutation, N outside 1…5) is REFUSED with an explanation — never repaired.
// The maximum is a CODE limit (the CPU reference, the CUDA slot arrays); whether the official path may use a size is the
// acceptance record's explicit capability (src/gpu-backend/acceptance.ts poolCapability), never inferred from here.
import { createHash } from 'node:crypto';

export const TOPOLOGY_VERSION = 1;
export const POOL_MAX_BOOKS = 5;
export const SYMBOL_PATTERN = /^[A-Z][A-Z0-9.]{0,9}$/;

export interface PoolBookSpec {
  id: string; // 'D1:' + symbol
  symbol: string;
}

export interface PoolTopology {
  version: typeof TOPOLOGY_VERSION;
  books: PoolBookSpec[];
  tieOrder: string[];
}

export class PoolTopologyError extends Error {
  constructor(readonly errors: string[]) {
    super(`D1 pool topology: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export const bookIdOf = (symbol: string) => `D1:${symbol}`;

export const topologyErrors = (x: unknown): string[] => {
  if (!isObject(x)) return ['the topology must be an object { version, books, tieOrder? }'];

  const e: string[] = [];

  for (const k of Object.keys(x)) if (!['version', 'books', 'tieOrder'].includes(k)) e.push(`unknown key "${k}"`);
  if (x.version !== TOPOLOGY_VERSION)
    e.push(`version ${JSON.stringify(x.version)} is not supported (only ${TOPOLOGY_VERSION})`);
  if (!Array.isArray(x.books)) return [...e, 'books must be a list of { id, symbol }'];
  if (x.books.length < 1 || x.books.length > POOL_MAX_BOOKS)
    e.push(`a D1 pool has 1 to ${POOL_MAX_BOOKS} books, not ${x.books.length}`);

  const ids: string[] = [];
  const symbols = new Set<string>();

  x.books.forEach((b, i) => {
    if (!isObject(b)) {
      e.push(`books[${i}] must be an object { id, symbol }`);
      return;
    }
    for (const k of Object.keys(b)) if (k !== 'id' && k !== 'symbol') e.push(`books[${i}]: unknown key "${k}"`);
    if (typeof b.symbol !== 'string' || !SYMBOL_PATTERN.test(b.symbol)) {
      e.push(`books[${i}]: symbol ${JSON.stringify(b.symbol)} is not a valid ticker (${SYMBOL_PATTERN})`);
      return;
    }
    if (symbols.has(b.symbol))
      e.push(`books[${i}]: symbol ${b.symbol} appears twice (a pool's books are distinct securities)`);
    symbols.add(b.symbol);
    if (b.id !== bookIdOf(b.symbol)) e.push(`books[${i}]: id ${JSON.stringify(b.id)} must be "${bookIdOf(b.symbol)}"`);
    ids.push(bookIdOf(b.symbol));
  });

  if (x.tieOrder !== undefined) {
    const t = x.tieOrder;

    if (!Array.isArray(t) || !t.every((y) => typeof y === 'string')) e.push('tieOrder must be a list of book ids');
    else if (t.length !== ids.length || new Set(t).size !== t.length || !t.every((y) => ids.includes(y)))
      e.push(`tieOrder [${t.join(', ')}] must name every book [${ids.join(', ')}] exactly once`);
  }
  return e;
};

// The canonical topology (a new object; tieOrder always explicit). Throws PoolTopologyError on anything invalid.
export const canonicalTopology = (x: unknown): PoolTopology => {
  const e = topologyErrors(x);

  if (e.length) throw new PoolTopologyError(e);

  const t = x as { books: PoolBookSpec[]; tieOrder?: string[] };
  const books = t.books.map((b) => ({ id: bookIdOf(b.symbol), symbol: b.symbol }));

  return { version: TOPOLOGY_VERSION, books, tieOrder: [...(t.tieOrder ?? books.map((b) => b.id))] };
};

// A topology from symbols (book order = the given order; tie order default or explicit by symbol)
export const topologyOf = (symbols: readonly string[], tieSymbols?: readonly string[]): PoolTopology =>
  canonicalTopology({
    version: TOPOLOGY_VERSION,
    books: symbols.map((s) => ({ id: bookIdOf(s), symbol: s })),
    ...(tieSymbols ? { tieOrder: tieSymbols.map(bookIdOf) } : {})
  });

export const topologyJson = (t: PoolTopology) => JSON.stringify(canonicalTopology(t));

// "tp1-" + 16 hex of sha256("tp1#" + canonical JSON)
export const topologyId = (t: PoolTopology) =>
  `tp${TOPOLOGY_VERSION}-${createHash('sha256')
    .update(`tp${TOPOLOGY_VERSION}#${topologyJson(t)}`)
    .digest('hex')
    .slice(0, 16)}`;

export const bookIdsOf = (t: PoolTopology) => t.books.map((b) => b.id);
export const symbolsOf = (t: PoolTopology) => t.books.map((b) => b.symbol);
export const symbolOfBook = (t: PoolTopology, id: string) => {
  const b = t.books.find((x) => x.id === id);

  if (!b) throw new PoolTopologyError([`${id} is not a book of the topology [${bookIdsOf(t).join(', ')}]`]);
  return b.symbol;
};
export const sameTopology = (a: PoolTopology, b: PoolTopology) => topologyJson(a) === topologyJson(b);
