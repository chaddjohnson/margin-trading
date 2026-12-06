// The unconditional maximum hold's OPTIMIZATION interface (per book, independent): what a study's protocol declares for
// each book of its pool topology, and the genes a search uses (src/d1-pools/genome.ts appends them after the emergency
// genes). Nothing here evaluates.
//
//   CapDomainOf = { version: 1, books: { 'D1:<SYM>': BookCapMode, … } }      (an absent book: OFF, no gene)
//   BookCapMode = { mode: 'off' }
//               | { mode: 'fixed', days: N }                                a frozen cap (no gene; MSD1 A04's arms)
//               | { mode: 'search', allowOff: boolean, days: [N1 < … < Nk] } independent per book (A05): an `on` gene
//                                                                         (categorical OFF / ON, only with allowOff) and a
//                                                                         `days` gene (ordinal over the listed grid, only
//                                                                         with more than one value; inactive — level 0 —
//                                                                         when the book is OFF)
// Every listed day count must be in the configuration's supported domain (config.ts CAP_MIN_DAYS…CAP_MAX_DAYS). A finer
// grid (a predeclared refinement between grid points) is a new, wider `days` list in a NEW domain of a later protocol: the
// identities of the A04 pilot's candidates (fixed caps) and its domain hashes are unaffected by it.
import { createHash } from 'node:crypto';
import { type CapConfigOf, CAP_VERSION, canonicalCap, capDaysErrors } from './config.ts';

export const CAP_DOMAIN_VERSION = 1 as const;
// the A04 brief's authorized grid (calendar days); OFF is the matched baseline
export const A04_CAP_GRID = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180] as const;

export type BookCapMode =
  { mode: 'off' } | { mode: 'fixed'; days: number } | { mode: 'search'; allowOff: boolean; days: number[] };

export interface CapDomainOf {
  version: typeof CAP_DOMAIN_VERSION;
  books: Record<string, BookCapMode>;
}

export interface CapGene {
  book: string;
  name: 'on' | 'days';
  levels: number;
  kind: 'categorical' | 'ordinal';
}

export class CapDomainError extends Error {
  constructor(readonly errors: string[]) {
    super(`unconditional maximum hold domain: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export const capDomainErrors = (x: unknown, ids: readonly string[]): string[] => {
  if (!isObject(x)) return ['the cap domain must be an object { version, books }'];

  const e: string[] = [];

  for (const k of Object.keys(x)) if (k !== 'version' && k !== 'books') e.push(`unknown key "${k}"`);
  if (x.version !== CAP_DOMAIN_VERSION)
    e.push(`version must be ${CAP_DOMAIN_VERSION} (got ${JSON.stringify(x.version)})`);
  if (!isObject(x.books)) return [...e, 'books must be an object keyed by book id'];
  for (const [b, m] of Object.entries(x.books)) {
    if (!ids.includes(b)) {
      e.push(`books: "${b}" is not a book of the topology [${ids.join(', ')}]`);
      continue;
    }
    if (!isObject(m)) {
      e.push(`${b}: a mode object is required (off, fixed, search)`);
      continue;
    }
    if (m.mode === 'off') {
      for (const k of Object.keys(m)) if (k !== 'mode') e.push(`${b}: unknown key "${k}"`);
    } else if (m.mode === 'fixed') {
      for (const k of Object.keys(m)) if (k !== 'mode' && k !== 'days') e.push(`${b}: unknown key "${k}"`);
      e.push(...capDaysErrors(b, m.days));
    } else if (m.mode === 'search') {
      for (const k of Object.keys(m)) if (!['mode', 'allowOff', 'days'].includes(k)) e.push(`${b}: unknown key "${k}"`);
      if (typeof m.allowOff !== 'boolean') e.push(`${b}.allowOff must be a boolean`);
      if (!Array.isArray(m.days) || m.days.length === 0) e.push(`${b}.days must be a non-empty list`);
      else {
        m.days.forEach((d, i) => e.push(...capDaysErrors(`${b}.days[${i}]`, d)));
        if (new Set(m.days).size !== m.days.length) e.push(`${b}.days must be distinct`);
        if (m.days.length === 1 && m.allowOff === false)
          e.push(`${b}: a search over one day count without OFF is a fixed cap`);
      }
    } else e.push(`${b}: unknown mode ${JSON.stringify(m.mode)} (off, fixed, search)`);
  }
  return e;
};

// The canonical domain: non-OFF books in `ids` order; search grids sorted ascending. null when every book is OFF.
export const canonicalCapDomain = (x: unknown, ids: readonly string[]): CapDomainOf | null => {
  if (x === null || x === undefined) return null;

  const e = capDomainErrors(x, ids);

  if (e.length) throw new CapDomainError(e);

  const d = x as CapDomainOf;
  const books: Record<string, BookCapMode> = {};

  for (const b of ids) {
    const m = d.books[b];

    if (!m || m.mode === 'off') continue;
    books[b] =
      m.mode === 'fixed'
        ? { mode: 'fixed', days: m.days }
        : { mode: 'search', allowOff: m.allowOff, days: [...m.days].sort((u, v) => u - v) };
  }
  return Object.keys(books).length ? { version: CAP_DOMAIN_VERSION, books } : null;
};

export const capDomainHash = (d: CapDomainOf | null, ids: readonly string[]) =>
  createHash('sha256')
    .update(`cpd1#${JSON.stringify(canonicalCapDomain(d, ids))}`)
    .digest('hex');

// a fixed domain reproducing a canonical configuration (every ON book fixed at its days)
export const fixedCapDomain = (cap: CapConfigOf | null): CapDomainOf | null =>
  cap
    ? {
        version: CAP_DOMAIN_VERSION,
        books: Object.fromEntries(
          Object.entries(cap.books).map(([b, v]) => [b, { mode: 'fixed', days: (v as { days: number }).days }])
        )
      }
    : null;

// ----- genes -----

export const capGenes = (d: CapDomainOf | null, ids: readonly string[]): CapGene[] => {
  const c = canonicalCapDomain(d, ids);
  const out: CapGene[] = [];

  if (!c) return out;
  for (const [b, m] of Object.entries(c.books)) {
    if (m.mode !== 'search') continue;
    if (m.allowOff) out.push({ book: b, name: 'on', levels: 2, kind: 'categorical' });
    if (m.days.length > 1) out.push({ book: b, name: 'days', levels: m.days.length, kind: 'ordinal' });
  }
  return out;
};

const check = (genes: CapGene[], g: readonly number[]) => {
  if (g.length !== genes.length)
    throw new CapDomainError([`the cap genome has ${g.length} genes, the domain ${genes.length}`]);
  g.forEach((v, i) => {
    if (!Number.isInteger(v) || v < 0 || v >= genes[i]!.levels)
      throw new CapDomainError([`gene ${genes[i]!.book}.${genes[i]!.name} = ${v} outside [0, ${genes[i]!.levels})`]);
  });
};

// inactive genes (the days of an OFF book) at level 0
export const canonicalCapGenes = (d: CapDomainOf | null, g: readonly number[], ids: readonly string[]): number[] => {
  const genes = capGenes(d, ids);

  check(genes, g);

  const out = [...g];

  genes.forEach((x, i) => {
    if (x.name !== 'days') return;

    const on = genes.findIndex((y) => y.book === x.book && y.name === 'on');

    if (on >= 0 && out[on] === 0) out[i] = 0;
  });
  return out;
};

export const decodeCapGenes = (
  d: CapDomainOf | null,
  g: readonly number[],
  ids: readonly string[]
): CapConfigOf | null => {
  const c = canonicalCapDomain(d, ids);
  const genes = capGenes(c, ids);

  check(genes, g);
  if (!c) return null;

  const books: CapConfigOf['books'] = {};

  for (const [b, m] of Object.entries(c.books)) {
    if (m.mode === 'off') continue;
    if (m.mode === 'fixed') {
      books[b] = { mode: 'on', days: m.days };
      continue;
    }

    const on = genes.findIndex((x) => x.book === b && x.name === 'on');
    const at = genes.findIndex((x) => x.book === b && x.name === 'days');

    if (on >= 0 && g[on] === 0) continue;
    books[b] = { mode: 'on', days: m.days[at >= 0 ? g[at]! : 0]! };
  }
  return canonicalCap({ version: CAP_VERSION, books }, ids);
};

export const encodeCapGenes = (d: CapDomainOf | null, cap: CapConfigOf | null, ids: readonly string[]): number[] => {
  const c = canonicalCapDomain(d, ids);
  const k = canonicalCap(cap, ids);
  const genes = capGenes(c, ids);
  const g = new Array<number>(genes.length).fill(0);
  const fail = (m: string) => {
    throw new CapDomainError([`not in the cap domain: ${m}`]);
  };

  for (const b of ids) {
    const m = c?.books[b];
    const v = k?.books[b];
    const days = v?.mode === 'on' ? v.days : null;

    if (!m || m.mode === 'off') {
      if (days !== null) fail(`${b} is OFF in the domain`);
      continue;
    }
    if (m.mode === 'fixed') {
      if (days !== m.days) fail(`${b} must carry its fixed cap of ${m.days} days`);
      continue;
    }

    const on = genes.findIndex((x) => x.book === b && x.name === 'on');
    const at = genes.findIndex((x) => x.book === b && x.name === 'days');

    if (days === null) {
      if (on < 0) fail(`${b} cannot be OFF`);
      continue;
    }
    if (on >= 0) g[on] = 1;

    const idx = m.days.indexOf(days);

    if (idx < 0) fail(`${b}: ${days} days is not on the grid [${m.days.join(', ')}]`);
    if (at >= 0) g[at] = idx;
  }
  return canonicalCapGenes(c, g, ids);
};

// the number of distinct cap configurations of the domain
export const capDomainCount = (d: CapDomainOf | null, ids: readonly string[]) => {
  const c = canonicalCapDomain(d, ids);
  let n = 1;

  for (const m of Object.values(c?.books ?? {})) if (m.mode === 'search') n *= m.days.length + (m.allowOff ? 1 : 0);
  return n;
};
