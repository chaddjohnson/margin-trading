// MSD1 pool topology generation and admission (assignment 02 draft for assignment 03; brief §5). STUDY-SPECIFIC GUARDRAILS
// on top of GPU Phase 12's generic topology validation (src/d1-pools/topology.ts, which accepts 1–5 books of any ticker):
//   - the universe is exactly the seven eligible symbols; every one is eligible and none is preferred;
//   - a screened pool has 2–5 DISTINCT members (HARD STUDY CAP = 5, brief: "at most five distinct securities/books per pool,
//     for every current and future study topology"); the seven one-book standalone references are kept apart, never counted
//     among the 112;
//   - the canonical symbol order is lexical; the tie order is an explicit, separately declared permutation of the members
//     (baseline: lexical — neutral, no VGT/GDX treatment); a tie order is never another unordered combination;
//   - anything else (0, 6 or 7 members, a duplicate, an unknown ticker, a tie order that is not a permutation) is REFUSED
//     by admitPool BEFORE any data are opened or any candidate is evaluated. The global engine capacity is not changed here.
import { topologyErrors, topologyId, topologyOf, type PoolTopology } from '../d1-pools/topology.ts';

export const UNIVERSE = ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'] as const; // canonical (lexical) order
export type Ticker = (typeof UNIVERSE)[number];
export const STUDY_MAX_BOOKS = 5;
export const STUDY_MIN_SCREEN_BOOKS = 2;
export const ROLES = ['P', 'A1', 'A2'] as const;

export type Category = 'neither' | 'VGT only' | 'GDX only' | 'both';
export const categoryOf = (symbols: readonly string[]): Category => {
  const v = symbols.includes('VGT');
  const g = symbols.includes('GDX');

  return v && g ? 'both' : v ? 'VGT only' : g ? 'GDX only' : 'neither';
};

export class PoolAdmissionError extends Error {
  constructor(readonly errors: string[]) {
    super(`MSD1 pool refused before evaluation: ${errors.join('; ')}`);
  }
}

export const canonicalSymbols = (symbols: readonly string[]) =>
  [...symbols].sort((a, b) => UNIVERSE.indexOf(a as Ticker) - UNIVERSE.indexOf(b as Ticker));

// Study admission: errors (empty = admissible). `minBooks` 1 admits a standalone reference.
export const admissionErrors = (
  req: { symbols: readonly unknown[]; tieOrder?: readonly unknown[] },
  minBooks = STUDY_MIN_SCREEN_BOOKS
): string[] => {
  const e: string[] = [];
  const syms = req.symbols;

  if (!Array.isArray(syms)) return ['symbols must be a list'];
  if (syms.length < minBooks || syms.length > STUDY_MAX_BOOKS)
    e.push(
      `a pool of this study has ${minBooks}–${STUDY_MAX_BOOKS} distinct books, not ${syms.length} (hard study cap ${STUDY_MAX_BOOKS})`
    );
  for (const s of syms)
    if (typeof s !== 'string' || !(UNIVERSE as readonly string[]).includes(s))
      e.push(`unknown ticker ${JSON.stringify(s)} (universe ${UNIVERSE.join(', ')})`);
  if (new Set(syms).size !== syms.length) e.push(`duplicate symbol in [${syms.join(', ')}]`);
  if (req.tieOrder !== undefined) {
    const t = req.tieOrder;

    if (
      !Array.isArray(t) ||
      t.length !== syms.length ||
      new Set(t).size !== t.length ||
      !t.every((x) => syms.includes(x))
    )
      e.push(
        `tie order [${Array.isArray(t) ? t.join(', ') : String(t)}] is not a permutation of the members [${syms.join(', ')}]`
      );
  }
  return e;
};

// The admitted Phase 12 topology (book order = canonical lexical; tie order explicit, default lexical) or a refusal.
export const admitPool = (
  req: { symbols: readonly unknown[]; tieOrder?: readonly unknown[] },
  minBooks = STUDY_MIN_SCREEN_BOOKS
): PoolTopology => {
  const e = admissionErrors(req, minBooks);

  if (e.length) throw new PoolAdmissionError(e);

  const symbols = canonicalSymbols(req.symbols as string[]);
  const tie = (req.tieOrder as string[] | undefined) ?? symbols;
  const t = topologyOf(symbols, tie);
  const generic = topologyErrors(t);

  if (generic.length) throw new PoolAdmissionError(generic);
  return t;
};

// every subset of the universe of size k (lexical order)
export const subsets = (k: number, from: readonly string[] = UNIVERSE): string[][] => {
  if (k === 0) return [[]];
  if (from.length < k) return [];

  const [h, ...rest] = from;

  return [...subsets(k - 1, rest).map((s) => [h!, ...s]), ...subsets(k, rest)];
};

export interface PoolEntry {
  index: number; // 1…112 in canonical order (size, then lexical)
  key: string; // e.g. "COPX+DE"
  symbols: string[];
  size: number;
  category: Category;
  tieOrder: string[]; // baseline: lexical
  topologyId: string;
}

// The 112 screened pools (sizes 2–5). The seven six-symbol subsets and the one seven-symbol subset are EXCLUDED.
export const enumeratePools = (): PoolEntry[] => {
  const out: PoolEntry[] = [];

  for (let k = STUDY_MIN_SCREEN_BOOKS; k <= STUDY_MAX_BOOKS; k++)
    for (const s of subsets(k)) {
      const t = admitPool({ symbols: s });

      out.push({
        index: out.length + 1,
        key: s.join('+'),
        symbols: s,
        size: k,
        category: categoryOf(s),
        tieOrder: [...s],
        topologyId: topologyId(t)
      });
    }
  return out;
};

export const excludedSubsets = () => [...subsets(6), ...subsets(7)];
export const standaloneReferences = () =>
  UNIVERSE.map((s) => ({ key: s, symbols: [s], topologyId: topologyId(admitPool({ symbols: [s] }, 1)) }));

// candidate counts: primary-only = 112; primary + two alternates per member = Σ C(7,k)·3^k over k = 2…5
export const choose = (n: number, k: number): number =>
  k < 0 || k > n ? 0 : k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k;
export const candidateCounts = (roles = ROLES.length) => {
  const bySize = Object.fromEntries(
    [2, 3, 4, 5].map((k) => [
      k,
      { pools: choose(7, k), primaryOnly: choose(7, k), allRoles: choose(7, k) * roles ** k }
    ])
  );

  return {
    bySize,
    primaryOnly: Object.values(bySize).reduce((a, b) => a + b.primaryOnly, 0),
    allRoles: Object.values(bySize).reduce((a, b) => a + b.allRoles, 0)
  };
};

// every role assignment of a pool (P/A1/A2 per member), in canonical order
export const roleAssignments = (symbols: readonly string[]): Record<string, string>[] => {
  let acc: Record<string, string>[] = [{}];

  for (const s of symbols) acc = acc.flatMap((a) => ROLES.map((r) => ({ ...a, [s]: r })));
  return acc;
};

// a job/domain guard for later runners: no scheduled job may exceed the study cap
export const assertWithinCap = (job: { symbols: readonly string[] }) => {
  if (job.symbols.length > STUDY_MAX_BOOKS || job.symbols.length < 1)
    throw new PoolAdmissionError([`job with ${job.symbols.length} books exceeds the study cap ${STUDY_MAX_BOOKS}`]);
  return true;
};
