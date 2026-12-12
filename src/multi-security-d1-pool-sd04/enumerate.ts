// MSD1-SD04 enumeration (brief §5.1; PROTOCOL.md §5). Deterministic and frozen:
//   SUBSETS     every non-empty subset of the eleven symbols with 1–5 members (11 / 55 / 165 / 330 / 462 = 1,023), each
//               written in SD03's symbol order (DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB); canonical order =
//               size, then lexicographic over the symbols' indices. Name: symbols joined by '+'.
//   CONFIGS     of a subset at a cutoff: every product of its symbols' bank members; index = mixed radix over the member
//               indices, the FIRST symbol most significant (lexicographic over member tuples).
//   DOORS       the 462 five-symbol subsets are the superset doors; every subset of size ≤ 4 is assigned to exactly one
//               superset door containing it (greedy balance, below), the same for every cutoff.
// Every request is validated BEFORE any data access: empty, duplicate, unknown or more than five symbols are refused.
import { MAX_BOOKS, MIN_BOOKS, SUPERSET_SIZE, SYMBOLS, type Sym, symIndex } from './context.ts';
import type { Banks } from './banks.ts';

export class AdmissionError extends Error {
  constructor(readonly errors: string[]) {
    super(`SD04 refused before any data access: ${errors.join('; ')}`);
  }
}

export const admissionErrors = (symbols: unknown): string[] => {
  if (!Array.isArray(symbols)) return ['symbols must be a list'];

  const e: string[] = [];

  if (symbols.length < MIN_BOOKS) e.push('an empty configuration');
  if (symbols.length > MAX_BOOKS) e.push(`${symbols.length} securities (at most ${MAX_BOOKS})`);
  if (new Set(symbols).size !== symbols.length) e.push(`a duplicate security in [${symbols.join(', ')}]`);
  for (const s of symbols)
    if (typeof s !== 'string' || !(SYMBOLS as readonly string[]).includes(s))
      e.push(`unknown or excluded security ${JSON.stringify(s)}`);
  return e;
};

// the canonical (SD03-order) symbol list of an admitted request
export const admit = (symbols: readonly string[]): Sym[] => {
  const e = admissionErrors(symbols);

  if (e.length) throw new AdmissionError(e);
  return [...symbols].sort((a, b) => symIndex(a) - symIndex(b)) as Sym[];
};

export interface Subset {
  index: number; // 0 … 1,022 in canonical order
  name: string; // e.g. 'DE+GDX'
  symbols: Sym[];
  size: number;
}

const combos = (n: number, k: number): number[][] => {
  const out: number[][] = [];
  const rec = (start: number, acc: number[]) => {
    if (acc.length === k) {
      out.push([...acc]);
      return;
    }
    for (let i = start; i < n; i++) {
      acc.push(i);
      rec(i + 1, acc);
      acc.pop();
    }
  };

  rec(0, []);
  return out;
};

let subsetCache: Subset[] | null = null;
export const subsets = (): Subset[] => {
  if (!subsetCache) {
    const out: Subset[] = [];

    for (let k = MIN_BOOKS; k <= MAX_BOOKS; k++)
      for (const c of combos(SYMBOLS.length, k)) {
        const symbols = c.map((i) => SYMBOLS[i]!);

        out.push({ index: out.length, name: symbols.join('+'), symbols, size: k });
      }
    if (out.length !== 1023) throw new Error(`${out.length} subsets, not 1,023`);
    subsetCache = out;
  }
  return subsetCache;
};

export const subsetByName = (name: string): Subset => {
  const syms = admit(name.split('+'));
  const s = subsets().find((x) => x.name === syms.join('+'));

  if (!s) throw new Error(`no subset ${name}`);
  return s;
};

// ----- configurations -----

export const configCount = (s: Subset, banks: Banks) => s.symbols.reduce((a, x) => a * banks[x].length, 1);

// member indices (one per symbol, in subset order) of configuration `idx`
export const configAt = (s: Subset, banks: Banks, idx: number): number[] => {
  const n = configCount(s, banks);

  if (!Number.isInteger(idx) || idx < 0 || idx >= n) throw new Error(`${s.name}: configuration ${idx} of ${n}`);

  const out = new Array<number>(s.size);
  let r = idx;

  for (let i = s.size - 1; i >= 0; i--) {
    const b = banks[s.symbols[i]!].length;

    out[i] = r % b;
    r = Math.floor(r / b);
  }
  return out;
};

export const configIndexOf = (s: Subset, banks: Banks, tuple: readonly number[]) => {
  if (tuple.length !== s.size) throw new Error(`${s.name}: a tuple of ${tuple.length}`);

  let idx = 0;

  s.symbols.forEach((x, i) => {
    const b = banks[x].length;

    if (!Number.isInteger(tuple[i]) || tuple[i]! < 0 || tuple[i]! >= b)
      throw new Error(`${s.name}: member ${tuple[i]}`);
    idx = idx * b + tuple[i]!;
  });
  return idx;
};

// the study-local configuration key: <subset>#<member indices> (e.g. 'DE+GDX#0.3'), unique within a cutoff
export const configKey = (s: Subset, tuple: readonly number[]) => `${s.name}#${tuple.join('.')}`;
export const parseConfigKey = (key: string) => {
  const [name, t] = key.split('#');
  const s = subsetByName(name!);
  const tuple = t!.split('.').map(Number);

  if (tuple.length !== s.size) throw new Error(`bad configuration key ${key}`);
  return { subset: s, tuple };
};

export const censusSizes = (banks: Banks) => {
  const out = [0, 0, 0, 0, 0, 0];

  for (const s of subsets()) out[s.size]! += configCount(s, banks);
  return { bySize: out.slice(1), total: out.reduce((a, b) => a + b, 0) };
};

// ----- superset doors -----

export interface DoorAssignment {
  supersets: Subset[]; // the 462 doors in canonical order
  doorOf: Record<string, string>; // subset name → superset name
  load: Record<string, number>; // superset name → Σ configurations at the balancing cutoff
}

// Greedy balance on a reference bank (the C24 banks, PROTOCOL.md §5.3): sizes 5 own their door; then sizes 4, 3, 2, 1 in
// canonical order, each to the containing superset with the smallest current load (ties: canonical superset order).
export const assignDoors = (banks: Banks): DoorAssignment => {
  const all = subsets();
  const supersets = all.filter((s) => s.size === SUPERSET_SIZE);
  const load: Record<string, number> = {};
  const doorOf: Record<string, string> = {};

  for (const s of supersets) {
    load[s.name] = configCount(s, banks);
    doorOf[s.name] = s.name;
  }
  for (let k = SUPERSET_SIZE - 1; k >= MIN_BOOKS; k--)
    for (const s of all.filter((x) => x.size === k)) {
      let best: Subset | null = null;

      for (const d of supersets)
        if (s.symbols.every((x) => d.symbols.includes(x)) && (!best || load[d.name]! < load[best.name]!)) best = d;
      doorOf[s.name] = best!.name;
      load[best!.name]! += configCount(s, banks);
    }
  return { supersets, doorOf, load };
};

export const subsetsOfDoor = (a: DoorAssignment, door: string) => subsets().filter((s) => a.doorOf[s.name] === door);
