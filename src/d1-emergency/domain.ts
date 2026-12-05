// The OPTIMIZATION interface of the per-D1-book emergency protection (brief §3 "Configuration and optimizer interface"):
// what a study's protocol may declare for each D1 book, and the common genome machinery a search uses for it.
//
//   per book    off                                   — exact existing behaviour; no gene, no parameter
//               fixed  { policy }                     — a frozen policy (validated, never mutated, never disabled)
//               search { allowOff?, families, tBps, n?, rBps? }
//                                                     — only the declared switches and ranges are searchable
//
// A study opts in EXPLICITLY (nothing is enabled by default anywhere): it declares an EmergencyDomain in its protocol,
// records emergencyDomainHash(domain) in its manifest, appends the genes of emergencyGenes(domain) to its genome, decodes
// them with decodeEmergencyGenes and passes the result as the `emergency` of each evaluation (EvalLab item / Task). The
// ranges must lie inside the supported domain (config.ts EMERGENCY_DOMAIN_V1: the sealed grid); a protocol may narrow
// them (e.g. only the approved AND policy) but never widen them.
//
// Conditional genes: [on] (if allowOff) [family] (if > 1 family) [t] [n] [r] per searchable book, each only when it has
// more than one level. A gene that is inactive in a genome (every gene of an OFF book; n when the family does not use
// it; r likewise) is CANONICALIZED to level 0 (canonicalEmergencyGenes), so two genomes that differ only in inactive
// genes are the same genome: no distinct effective genome, archive key or evaluation. Sampling, mutation and crossover
// return canonical genomes; decode → encode is the identity on canonical genomes (tests).
import { createHash } from 'node:crypto';
import {
  D1_BOOKS,
  type D1Book,
  EMERGENCY_DOMAIN_V1,
  EMERGENCY_VERSION,
  type EmergencyConfigOf,
  EmergencyConfigError,
  type EmergencyPolicy,
  type Family,
  canonicalEmergency,
  families,
  policyDomainErrors,
  usesN,
  usesR
} from './config.ts';

export interface Range {
  min: number;
  max: number;
  step: number;
}

export type BookMode =
  | { mode: 'off' }
  | { mode: 'fixed'; policy: EmergencyPolicy }
  | { mode: 'search'; allowOff?: boolean; families: Family[]; tBps: Range; n?: Range; rBps?: Range };

export interface EmergencyDomain {
  version: typeof EMERGENCY_VERSION;
  books: Partial<Record<D1Book, BookMode>>; // an absent book is off
}

// GPU Phase 12 (research/gpu-phase12/DESIGN.md §3.3): the same domain addressed to an EXPLICIT list of D1 books (a D1-only
// pool's topology books). Every function below takes the list as an optional last argument whose default is the two
// engine slots D1_BOOKS, so every existing call, canonical JSON, hash, genome and draw is the Phase 11 one byte for byte;
// with a list, the books are taken (and their genes laid out, and crossover draws made) in the list's order.
export interface EmergencyDomainOf<B extends string = string> {
  version: typeof EMERGENCY_VERSION;
  books: Partial<Record<B, BookMode>>;
}
const LEGACY = D1_BOOKS as readonly string[];

export interface RngLike {
  int(n: number): number;
  next(): number;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const GRID = {
  tBps: { lo: 700, hi: 1000, unit: 25 },
  n: { lo: 1, hi: 10, unit: 1 },
  rBps: { lo: 100, hi: 800, unit: 50 }
};

const rangeErrors = (name: 'tBps' | 'n' | 'rBps', r: unknown): string[] => {
  const g = GRID[name];

  if (!isObject(r)) return [`${name} must be { min, max, step }`];

  const e: string[] = [];

  for (const k of Object.keys(r)) if (!['min', 'max', 'step'].includes(k)) e.push(`${name}: unknown key "${k}"`);

  const { min, max, step } = r as unknown as Range;

  if (![min, max, step].every((x) => Number.isInteger(x))) return [...e, `${name}: min, max and step must be integers`];
  if (step < 1 || step % g.unit !== 0) e.push(`${name}: step must be a positive multiple of ${g.unit}`);
  if (min < g.lo || max > g.hi || min > max)
    e.push(`${name}: [${min}, ${max}] must lie inside the supported domain [${g.lo}, ${g.hi}]`);
  if ((min - g.lo) % g.unit !== 0) e.push(`${name}: min ${min} is not on the supported grid (step ${g.unit})`);
  if (step >= 1 && (max - min) % step !== 0) e.push(`${name}: max − min must be a multiple of step`);
  return e;
};

export const valuesOf = (r: Range) => {
  const out: number[] = [];

  for (let v = r.min; v <= r.max; v += r.step) out.push(v);
  return out;
};

export const emergencyDomainErrors = (d: unknown, bookList: readonly string[] = LEGACY): string[] => {
  if (!isObject(d)) return ['the emergency domain must be an object { version, books }'];

  const e: string[] = [];

  for (const k of Object.keys(d)) if (k !== 'version' && k !== 'books') e.push(`unknown key "${k}"`);
  if (d.version !== EMERGENCY_VERSION) e.push(`version ${JSON.stringify(d.version)} is not supported`);
  if (!isObject(d.books)) return [...e, 'books must be an object keyed by D1 book'];
  for (const [b, m] of Object.entries(d.books)) {
    if (!bookList.includes(b)) {
      e.push(`"${b}" is not a D1 book (${bookList.join(', ')})`);
      continue;
    }
    if (!isObject(m)) {
      e.push(`${b}: the mode must be an object`);
      continue;
    }

    const allowed =
      m.mode === 'off'
        ? ['mode']
        : m.mode === 'fixed'
          ? ['mode', 'policy']
          : ['mode', 'allowOff', 'families', 'tBps', 'n', 'rBps'];

    for (const k of Object.keys(m))
      if (!allowed.includes(k)) e.push(`${b}: unknown key "${k}" for mode ${String(m.mode)}`);
    if (m.mode === 'off') continue;
    if (m.mode === 'fixed') {
      e.push(...policyDomainErrors(m.policy).map((x) => `${b}: fixed policy: ${x}`));
      continue;
    }
    if (m.mode !== 'search') {
      e.push(`${b}: unknown mode ${JSON.stringify(m.mode)} (off, fixed, search)`);
      continue;
    }
    if (m.allowOff !== undefined && typeof m.allowOff !== 'boolean') e.push(`${b}: allowOff must be a boolean`);

    const fams = m.families;

    if (!Array.isArray(fams) || fams.length === 0) {
      e.push(`${b}: families must be a non-empty list of ${families.join(', ')}`);
      continue;
    }
    if (new Set(fams).size !== fams.length) e.push(`${b}: families are not unique`);
    for (const f of fams)
      if (!(families as readonly string[]).includes(f as string)) e.push(`${b}: unknown family ${String(f)}`);

    const needN = fams.some((f) => usesN(f as Family));
    const needR = fams.some((f) => usesR(f as Family));

    e.push(...rangeErrors('tBps', m.tBps).map((x) => `${b}: ${x}`));
    if (needN) e.push(...rangeErrors('n', m.n).map((x) => `${b}: ${x}`));
    else if (m.n !== undefined) e.push(`${b}: n is given but no family of the domain uses it`);
    if (needR) e.push(...rangeErrors('rBps', m.rBps).map((x) => `${b}: ${x}`));
    else if (m.rBps !== undefined) e.push(`${b}: rBps is given but no family of the domain uses it`);
  }
  return e;
};

export const validateEmergencyDomain = <B extends string = D1Book>(
  d: unknown,
  bookList: readonly B[] = LEGACY as readonly B[]
): EmergencyDomainOf<B> => {
  const e = emergencyDomainErrors(d, bookList);

  if (e.length) throw new EmergencyConfigError(e);
  return d as EmergencyDomainOf<B>;
};

// Canonical JSON of a domain (books in the fixed order; off books omitted; families in the canonical order).
export const canonicalDomain = <B extends string = D1Book>(
  d: EmergencyDomainOf<B>,
  bookList: readonly B[] = LEGACY as readonly B[]
): EmergencyDomainOf<B> => {
  validateEmergencyDomain(d, bookList);

  const books: EmergencyDomainOf<B>['books'] = {};

  for (const b of bookList) {
    const m = d.books[b];

    if (!m || m.mode === 'off') continue;
    if (m.mode === 'fixed')
      books[b] = {
        mode: 'fixed',
        policy: canonicalEmergency({ version: 1, books: { [b]: m.policy } }, bookList)!.books[b]!
      };
    else {
      const fams = families.filter((f) => m.families.includes(f));

      books[b] = {
        mode: 'search',
        allowOff: Boolean(m.allowOff),
        families: fams,
        tBps: { min: m.tBps.min, max: m.tBps.max, step: m.tBps.step },
        ...(fams.some(usesN) ? { n: { min: m.n!.min, max: m.n!.max, step: m.n!.step } } : {}),
        ...(fams.some(usesR) ? { rBps: { min: m.rBps!.min, max: m.rBps!.max, step: m.rBps!.step } } : {})
      };
    }
  }
  return { version: EMERGENCY_VERSION, books };
};

export const emergencyDomainJson = <B extends string = D1Book>(d: EmergencyDomainOf<B>, bookList?: readonly B[]) =>
  JSON.stringify(canonicalDomain(d, bookList));
export const emergencyDomainHash = <B extends string = D1Book>(d: EmergencyDomainOf<B>, bookList?: readonly B[]) =>
  createHash('sha256')
    .update(`emd1#${emergencyDomainJson(d, bookList)}`)
    .digest('hex');

// Whether a policy can be ON in some evaluation of the domain (the GPU preflight's reachable capability).
export const canReachEmergency = <B extends string = D1Book>(d: EmergencyDomainOf<B>, bookList?: readonly B[]) =>
  Object.values(canonicalDomain(d, bookList).books).some((m) => m && (m as BookMode).mode !== 'off');

// The whole supported domain on the given books (every family, every grid value, OFF allowed).
export const fullSearchDomain = <B extends string = D1Book>(
  books: readonly B[] = D1_BOOKS as unknown as readonly B[],
  allowOff = true
): EmergencyDomainOf<B> => ({
  version: EMERGENCY_VERSION,
  books: Object.fromEntries(
    books.map((b) => [
      b,
      {
        mode: 'search',
        allowOff,
        families: [...EMERGENCY_DOMAIN_V1.families],
        tBps: { min: 700, max: 1000, step: 25 },
        n: { min: 1, max: 10, step: 1 },
        rBps: { min: 100, max: 800, step: 50 }
      }
    ])
  ) as EmergencyDomainOf<B>['books']
});

// A domain whose books carry the given policies, frozen.
export const fixedDomain = <B extends string = D1Book>(
  c: EmergencyConfigOf<B> | null,
  bookList: readonly B[] = LEGACY as readonly B[]
): EmergencyDomainOf<B> => {
  const x = canonicalEmergency(c, bookList);

  return {
    version: EMERGENCY_VERSION,
    books: Object.fromEntries(
      bookList.filter((b) => x?.books[b]).map((b) => [b, { mode: 'fixed', policy: x!.books[b]! }])
    ) as EmergencyDomainOf<B>['books']
  };
};

// ----- genes -----

export type GeneName = 'on' | 'family' | 't' | 'n' | 'r';

export interface Gene {
  book: string;
  name: GeneName;
  levels: number;
  kind: 'categorical' | 'ordinal';
}

interface BookPlan {
  book: string;
  allowOff: boolean;
  families: Family[];
  t: number[];
  n: number[];
  r: number[];
  at: Partial<Record<GeneName, number>>; // gene index in the emergency genome
}

const plansOf = (d: EmergencyDomainOf, bookList: readonly string[]) => {
  const c = canonicalDomain(d, bookList);
  const genes: Gene[] = [];
  const plans: BookPlan[] = [];

  for (const b of bookList) {
    const m = c.books[b];

    if (!m || m.mode !== 'search') continue;

    const p: BookPlan = {
      book: b,
      allowOff: Boolean(m.allowOff),
      families: m.families,
      t: valuesOf(m.tBps),
      n: m.n ? valuesOf(m.n) : [],
      r: m.rBps ? valuesOf(m.rBps) : [],
      at: {}
    };
    const add = (name: GeneName, levels: number, kind: Gene['kind']) => {
      if (levels < 2) return;
      p.at[name] = genes.length;
      genes.push({ book: b, name, levels, kind });
    };

    if (p.allowOff) add('on', 2, 'categorical');
    add('family', p.families.length, 'categorical');
    add('t', p.t.length, 'ordinal');
    add('n', p.n.length, 'ordinal');
    add('r', p.r.length, 'ordinal');
    plans.push(p);
  }
  return { c, genes, plans };
};

export const emergencyGenes = (d: EmergencyDomainOf, bookList: readonly string[] = LEGACY): Gene[] =>
  plansOf(d, bookList).genes;

const checkGenome = (genes: Gene[], g: readonly number[]) => {
  if (g.length !== genes.length) throw new Error(`emergency genome has ${g.length} genes, the domain ${genes.length}`);
  g.forEach((v, i) => {
    if (!Number.isInteger(v) || v < 0 || v >= genes[i]!.levels)
      throw new Error(`emergency gene ${genes[i]!.book}.${genes[i]!.name} = ${v} outside [0, ${genes[i]!.levels})`);
  });
};

const levelOf = (p: BookPlan, name: GeneName, g: readonly number[]) => (p.at[name] === undefined ? 0 : g[p.at[name]!]!);

// Inactive genes at level 0 (the canonical genome).
export const canonicalEmergencyGenes = (
  d: EmergencyDomainOf,
  g: readonly number[],
  bookList: readonly string[] = LEGACY
): number[] => {
  const { genes, plans } = plansOf(d, bookList);

  checkGenome(genes, g);

  const out = [...g];
  const zero = (p: BookPlan, name: GeneName) => {
    if (p.at[name] !== undefined) out[p.at[name]!] = 0;
  };

  for (const p of plans) {
    const on = !p.allowOff || levelOf(p, 'on', g) === 1;

    if (!on) {
      for (const k of ['family', 't', 'n', 'r'] as GeneName[]) zero(p, k);
      continue;
    }

    const f = p.families[levelOf(p, 'family', g)]!;

    if (!usesN(f)) zero(p, 'n');
    if (!usesR(f)) zero(p, 'r');
  }
  return out;
};

// genome → canonical configuration (null = every book off)
export const decodeEmergencyGenes = <B extends string = D1Book>(
  d: EmergencyDomainOf<B>,
  g: readonly number[],
  bookList: readonly B[] = LEGACY as readonly B[]
): EmergencyConfigOf<B> | null => {
  const { c, genes, plans } = plansOf(d, bookList);

  checkGenome(genes, g);

  const books: EmergencyConfigOf['books'] = {};

  for (const b of bookList) {
    const m = c.books[b] as BookMode | undefined;

    if (m?.mode === 'fixed') books[b] = m.policy;
  }
  for (const p of plans) {
    if (p.allowOff && levelOf(p, 'on', g) === 0) continue;

    const family = p.families[levelOf(p, 'family', g)]!;

    books[p.book] = {
      family,
      tBps: p.t[levelOf(p, 't', g)]!,
      ...(usesN(family) ? { n: p.n[levelOf(p, 'n', g)]! } : {}),
      ...(usesR(family) ? { rBps: p.r[levelOf(p, 'r', g)]! } : {})
    };
  }
  return canonicalEmergency({ version: EMERGENCY_VERSION, books }, bookList);
};

// configuration → canonical genome; throws if the configuration is not in the domain
export const encodeEmergencyGenes = (
  d: EmergencyDomainOf,
  x: unknown,
  bookList: readonly string[] = LEGACY
): number[] => {
  const { c, genes, plans } = plansOf(d, bookList);
  const cfg = canonicalEmergency(x, bookList);
  const g = new Array<number>(genes.length).fill(0);
  const fail = (m: string) => {
    throw new EmergencyConfigError([`not in the domain: ${m}`]);
  };

  for (const b of bookList) {
    const m = c.books[b];
    const p = cfg?.books[b];

    if (!m) {
      if (p) fail(`${b} is off in the domain`);
      continue;
    }
    if (m.mode === 'fixed') {
      if (!p || JSON.stringify(p) !== JSON.stringify(m.policy)) fail(`${b} must carry its fixed policy`);
      continue;
    }

    const plan = plans.find((q) => q.book === b)!;
    const set = (name: GeneName, level: number) => {
      if (level < 0) fail(`${b}.${name}`);
      if (plan.at[name] !== undefined) g[plan.at[name]!] = level;
    };

    if (!p) {
      if (!plan.allowOff) fail(`${b} cannot be off`);
      continue;
    }
    set('on', 1);
    set('family', plan.families.indexOf(p.family));
    set('t', plan.t.indexOf(p.tBps));
    if (usesN(p.family)) set('n', plan.n.indexOf(p.n!));
    if (usesR(p.family)) set('r', plan.r.indexOf(p.rBps!));
  }

  const out = canonicalEmergencyGenes(d, g, bookList);

  if (JSON.stringify(decodeEmergencyGenes(d, out, bookList)) !== JSON.stringify(cfg))
    fail('the genome does not reproduce the configuration');
  return out;
};

export const inEmergencyDomain = (d: EmergencyDomainOf, x: unknown, bookList: readonly string[] = LEGACY) => {
  try {
    encodeEmergencyGenes(d, x, bookList);
    return true;
  } catch {
    return false;
  }
};

export const sampleEmergencyGenes = (
  d: EmergencyDomainOf,
  rng: RngLike,
  bookList: readonly string[] = LEGACY
): number[] =>
  canonicalEmergencyGenes(
    d,
    emergencyGenes(d, bookList).map((x) => rng.int(x.levels)),
    bookList
  );

// Each gene mutates with probability `rate`: a categorical gene to another level, an ordinal gene one step (reflected
// at the ends). The result is canonical (a mutation of an inactive gene vanishes).
export const mutateEmergencyGenes = (
  d: EmergencyDomainOf,
  g: readonly number[],
  rng: RngLike,
  rate: number,
  bookList: readonly string[] = LEGACY
): number[] => {
  const genes = emergencyGenes(d, bookList);

  checkGenome(genes, g);
  return canonicalEmergencyGenes(
    d,
    g.map((v, i) => {
      const x = genes[i]!;

      if (rng.next() >= rate) return v;
      if (x.kind === 'categorical') return (v + 1 + rng.int(x.levels - 1)) % x.levels;

      const up = rng.int(2) === 1;
      const w = up ? v + 1 : v - 1;

      return w < 0 ? 1 : w >= x.levels ? x.levels - 2 : w;
    }),
    bookList
  );
};

// Uniform crossover by BOOK: each book's whole gene block comes from one parent (its conditional structure stays
// coherent); the result is canonical.
export const crossoverEmergencyGenes = (
  d: EmergencyDomainOf,
  a: readonly number[],
  b: readonly number[],
  rng: RngLike,
  bookList: readonly string[] = LEGACY
): number[] => {
  const genes = emergencyGenes(d, bookList);

  checkGenome(genes, a);
  checkGenome(genes, b);

  const pick = new Map<string, boolean>(bookList.map((x) => [x, rng.int(2) === 1]));

  return canonicalEmergencyGenes(
    d,
    genes.map((x, i) => (pick.get(x.book) ? b[i]! : a[i]!)),
    bookList
  );
};

// The neighbourhood of a configuration in the domain: ±1 step of each active ordinal parameter (t; n and r when the
// family uses them) of each searchable ON book, alone (single) and jointly (joint); family and on/off stay fixed.
export const emergencyNeighbours = <B extends string = D1Book>(
  d: EmergencyDomainOf<B>,
  x: unknown,
  bookList: readonly B[] = LEGACY as readonly B[]
): { single: EmergencyConfigOf<B>[]; joint: EmergencyConfigOf<B>[] } => {
  const { genes, plans } = plansOf(d, bookList);
  const g = encodeEmergencyGenes(d, x, bookList);
  const dims: number[] = [];

  for (const p of plans) {
    if (p.allowOff && levelOf(p, 'on', g) === 0) continue;

    const f = p.families[levelOf(p, 'family', g)]!;

    for (const name of ['t', ...(usesN(f) ? ['n'] : []), ...(usesR(f) ? ['r'] : [])] as GeneName[])
      if (p.at[name] !== undefined) dims.push(p.at[name]!);
  }

  const single: EmergencyConfigOf<B>[] = [];
  const joint: EmergencyConfigOf<B>[] = [];
  const rec = (i: number, cur: number[], moved: number) => {
    if (i === dims.length) {
      if (moved === 0) return;

      const c = decodeEmergencyGenes(d, cur, bookList)!;

      (moved === 1 ? single : joint).push(c);
      return;
    }

    const at = dims[i]!;

    for (const k of [-1, 0, 1]) {
      const v = g[at]! + k;

      if (v < 0 || v >= genes[at]!.levels) continue;

      const next = [...cur];

      next[at] = v;
      rec(i + 1, next, moved + (k === 0 ? 0 : 1));
    }
  };

  rec(0, [...g], 0);
  return { single, joint };
};

// The number of distinct effective configurations of the domain.
export const emergencyDomainCount = (d: EmergencyDomainOf, bookList: readonly string[] = LEGACY) => {
  const { c, plans } = plansOf(d, bookList);
  let total = 1;

  for (const b of bookList) {
    const m = c.books[b];

    if (!m || m.mode === 'fixed') continue;

    const p = plans.find((q) => q.book === b)!;
    const perBook = p.families.reduce(
      (a, f) => a + p.t.length * (usesN(f) ? p.n.length : 1) * (usesR(f) ? p.r.length : 1),
      p.allowOff ? 1 : 0
    );

    total *= perBook;
  }
  return total;
};

// Every distinct effective configuration of the domain (canonical, in genome order); refuses more than `limit`.
export const enumerateEmergency = <B extends string = D1Book>(
  d: EmergencyDomainOf<B>,
  limit = 100000,
  bookList: readonly B[] = LEGACY as readonly B[]
): (EmergencyConfigOf<B> | null)[] => {
  const n = emergencyDomainCount(d, bookList);

  if (n > limit) throw new Error(`the domain has ${n} configurations (> ${limit})`);

  const genes = emergencyGenes(d, bookList);
  const seen = new Set<string>();
  const out: (EmergencyConfigOf<B> | null)[] = [];
  const rec = (i: number, g: number[]) => {
    if (i === genes.length) {
      const c = canonicalEmergencyGenes(d, g, bookList);
      const k = c.join(',');

      if (seen.has(k)) return;
      seen.add(k);
      out.push(decodeEmergencyGenes(d, c, bookList));
      return;
    }
    for (let v = 0; v < genes[i]!.levels; v++) rec(i + 1, [...g, v]);
  };

  rec(0, []);
  if (out.length !== n) throw new Error(`enumeration found ${out.length} configurations, expected ${n}`);
  return out;
};
