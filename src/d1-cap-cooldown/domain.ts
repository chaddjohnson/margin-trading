// The post-cap reentry cooldown's OPTIMIZATION interface (per book, independent of the other books, CONDITIONAL on the
// book's own cap): what a study's protocol declares for each book of its pool topology, and the genes a search uses
// (src/d1-pools/genome.ts appends them after the cap genes). Nothing here evaluates.
//
//   CooldownDomainOf = { version: 1, books: { 'D1:<SYM>': BookCooldownMode, … } }   (an absent book: OFF, no gene)
//   BookCooldownMode = { mode: 'off' }
//                    | { mode: 'fixed', sessions: N }                       a frozen cooldown (no gene; MSD1 A04D's arms)
//                    | { mode: 'search', allowOff: boolean, sessions: [N1 < … < Nk] }
//                                                                           an `on` gene (categorical OFF / ON, only with
//                                                                           allowOff) and a `sessions` gene (ordinal over
//                                                                           the listed grid, only with > 1 value)
// A non-OFF cooldown mode needs the book's CAP domain to be non-OFF (fixed or search); otherwise refused. Conditional
// activity: when the book's decoded cap is OFF, every cooldown gene of the book is inactive (canonical level 0) and the
// decoded cooldown is OFF; when its `on` gene is 0, the `sessions` gene is inactive. A fixed cooldown applies whenever the
// book's cap is ON. Every listed session count must be in config.ts's supported domain.
import { createHash } from 'node:crypto';
import type { CapConfigOf } from '../d1-hold-cap/config.ts';
import { type CapDomainOf, canonicalCapDomain } from '../d1-hold-cap/domain.ts';
import {
  type CooldownConfigOf,
  COOLDOWN_VERSION,
  canonicalCooldown,
  cooldownCapErrors,
  cooldownSessionsErrors
} from './config.ts';

export const COOLDOWN_DOMAIN_VERSION = 1 as const;
// the A04D brief's initial research domain (exchange trading sessions); OFF is the matched (cap-only) baseline
export const A04D_COOLDOWN_GRID = [1, 2, 3, 5, 10] as const;

export type BookCooldownMode =
  { mode: 'off' } | { mode: 'fixed'; sessions: number } | { mode: 'search'; allowOff: boolean; sessions: number[] };

export interface CooldownDomainOf {
  version: typeof COOLDOWN_DOMAIN_VERSION;
  books: Record<string, BookCooldownMode>;
}

export interface CooldownGene {
  book: string;
  name: 'on' | 'sessions';
  levels: number;
  kind: 'categorical' | 'ordinal';
}

export class CooldownDomainError extends Error {
  constructor(readonly errors: string[]) {
    super(`post-cap reentry cooldown domain: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

// Errors of the domain alone (books, modes, grids)
export const cooldownDomainErrors = (x: unknown, ids: readonly string[]): string[] => {
  if (!isObject(x)) return ['the cooldown domain must be an object { version, books }'];

  const e: string[] = [];

  for (const k of Object.keys(x)) if (k !== 'version' && k !== 'books') e.push(`unknown key "${k}"`);
  if (x.version !== COOLDOWN_DOMAIN_VERSION)
    e.push(`version must be ${COOLDOWN_DOMAIN_VERSION} (got ${JSON.stringify(x.version)})`);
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
      for (const k of Object.keys(m)) if (k !== 'mode' && k !== 'sessions') e.push(`${b}: unknown key "${k}"`);
      e.push(...cooldownSessionsErrors(b, m.sessions));
    } else if (m.mode === 'search') {
      for (const k of Object.keys(m))
        if (!['mode', 'allowOff', 'sessions'].includes(k)) e.push(`${b}: unknown key "${k}"`);
      if (typeof m.allowOff !== 'boolean') e.push(`${b}.allowOff must be a boolean`);
      if (!Array.isArray(m.sessions) || m.sessions.length === 0) e.push(`${b}.sessions must be a non-empty list`);
      else {
        m.sessions.forEach((d, i) => e.push(...cooldownSessionsErrors(`${b}.sessions[${i}]`, d)));
        if (new Set(m.sessions).size !== m.sessions.length) e.push(`${b}.sessions must be distinct`);
        if (m.sessions.length === 1 && m.allowOff === false)
          e.push(`${b}: a search over one session count without OFF is a fixed cooldown`);
      }
    } else e.push(`${b}: unknown mode ${JSON.stringify(m.mode)} (off, fixed, search)`);
  }
  return e;
};

// The canonical domain: non-OFF books in `ids` order; search grids sorted ascending. null when every book is OFF.
export const canonicalCooldownDomain = (x: unknown, ids: readonly string[]): CooldownDomainOf | null => {
  if (x === null || x === undefined) return null;

  const e = cooldownDomainErrors(x, ids);

  if (e.length) throw new CooldownDomainError(e);

  const d = x as CooldownDomainOf;
  const books: Record<string, BookCooldownMode> = {};

  for (const b of ids) {
    const m = d.books[b];

    if (!m || m.mode === 'off') continue;
    books[b] =
      m.mode === 'fixed'
        ? { mode: 'fixed', sessions: m.sessions }
        : { mode: 'search', allowOff: m.allowOff, sessions: [...m.sessions].sort((u, v) => u - v) };
  }
  return Object.keys(books).length ? { version: COOLDOWN_DOMAIN_VERSION, books } : null;
};

// The cross-check with the cap domain: every non-OFF cooldown book needs a non-OFF cap domain
export const cooldownCapDomainErrors = (cd: unknown, cap: unknown, ids: readonly string[]): string[] => {
  let c: CooldownDomainOf | null;
  let k: CapDomainOf | null;

  try {
    c = canonicalCooldownDomain(cd, ids);
    k = canonicalCapDomain(cap ?? null, ids);
  } catch {
    return []; // reported by the domains' own validation
  }
  return Object.keys(c?.books ?? {})
    .filter((b) => !k?.books[b])
    .map((b) => `${b}: a post-cap cooldown needs the book's unconditional maximum hold (its cap domain is OFF)`);
};

export const cooldownDomainHash = (d: CooldownDomainOf | null, ids: readonly string[]) =>
  createHash('sha256')
    .update(`cdd1#${JSON.stringify(canonicalCooldownDomain(d, ids))}`)
    .digest('hex');

// a fixed domain reproducing a canonical configuration (every ON book fixed at its sessions)
export const fixedCooldownDomain = (cd: CooldownConfigOf | null): CooldownDomainOf | null =>
  cd
    ? {
        version: COOLDOWN_DOMAIN_VERSION,
        books: Object.fromEntries(
          Object.entries(cd.books).map(([b, v]) => [
            b,
            { mode: 'fixed', sessions: (v as { sessions: number }).sessions }
          ])
        )
      }
    : null;

// ----- genes -----

export const cooldownGenes = (d: CooldownDomainOf | null, ids: readonly string[]): CooldownGene[] => {
  const c = canonicalCooldownDomain(d, ids);
  const out: CooldownGene[] = [];

  if (!c) return out;
  for (const [b, m] of Object.entries(c.books)) {
    if (m.mode !== 'search') continue;
    if (m.allowOff) out.push({ book: b, name: 'on', levels: 2, kind: 'categorical' });
    if (m.sessions.length > 1) out.push({ book: b, name: 'sessions', levels: m.sessions.length, kind: 'ordinal' });
  }
  return out;
};

const check = (genes: CooldownGene[], g: readonly number[]) => {
  if (g.length !== genes.length)
    throw new CooldownDomainError([`the cooldown genome has ${g.length} genes, the domain ${genes.length}`]);
  g.forEach((v, i) => {
    if (!Number.isInteger(v) || v < 0 || v >= genes[i]!.levels)
      throw new CooldownDomainError([
        `gene ${genes[i]!.book}.${genes[i]!.name} = ${v} outside [0, ${genes[i]!.levels})`
      ]);
  });
};

const capOn = (cap: CapConfigOf | null, b: string) => cap?.books[b]?.mode === 'on';

// Inactive genes at level 0: every gene of a book whose (decoded, canonical) cap is OFF; the sessions of an OFF cooldown
export const canonicalCooldownGenes = (
  d: CooldownDomainOf | null,
  cap: CapConfigOf | null,
  g: readonly number[],
  ids: readonly string[]
): number[] => {
  const genes = cooldownGenes(d, ids);

  check(genes, g);

  const out = [...g];

  genes.forEach((x, i) => {
    if (!capOn(cap, x.book)) {
      out[i] = 0;
      return;
    }
    if (x.name !== 'sessions') return;

    const on = genes.findIndex((y) => y.book === x.book && y.name === 'on');

    if (on >= 0 && out[on] === 0) out[i] = 0;
  });
  return out;
};

export const decodeCooldownGenes = (
  d: CooldownDomainOf | null,
  cap: CapConfigOf | null,
  g: readonly number[],
  ids: readonly string[]
): CooldownConfigOf | null => {
  const c = canonicalCooldownDomain(d, ids);
  const genes = cooldownGenes(c, ids);

  check(genes, g);
  if (!c) return null;

  const books: CooldownConfigOf['books'] = {};

  for (const [b, m] of Object.entries(c.books)) {
    if (m.mode === 'off' || !capOn(cap, b)) continue;
    if (m.mode === 'fixed') {
      books[b] = { mode: 'on', sessions: m.sessions };
      continue;
    }

    const on = genes.findIndex((x) => x.book === b && x.name === 'on');
    const at = genes.findIndex((x) => x.book === b && x.name === 'sessions');

    if (on >= 0 && g[on] === 0) continue;
    books[b] = { mode: 'on', sessions: m.sessions[at >= 0 ? g[at]! : 0]! };
  }
  return canonicalCooldown({ version: COOLDOWN_VERSION, books }, ids);
};

export const encodeCooldownGenes = (
  d: CooldownDomainOf | null,
  cap: CapConfigOf | null,
  cooldown: CooldownConfigOf | null,
  ids: readonly string[]
): number[] => {
  const c = canonicalCooldownDomain(d, ids);
  const k = canonicalCooldown(cooldown, ids);
  const genes = cooldownGenes(c, ids);
  const g = new Array<number>(genes.length).fill(0);
  const fail = (m: string) => {
    throw new CooldownDomainError([`not in the cooldown domain: ${m}`]);
  };
  const ce = cooldownCapErrors(k, cap);

  if (ce.length) fail(ce.join('; '));
  for (const b of ids) {
    const m = c?.books[b];
    const v = k?.books[b];
    const sessions = v?.mode === 'on' ? v.sessions : null;

    if (!m || m.mode === 'off') {
      if (sessions !== null) fail(`${b} is OFF in the domain`);
      continue;
    }
    if (!capOn(cap, b)) continue; // the cap is OFF: the cooldown is OFF and its genes inactive (checked above)
    if (m.mode === 'fixed') {
      if (sessions !== m.sessions) fail(`${b} must carry its fixed cooldown of ${m.sessions} sessions`);
      continue;
    }

    const on = genes.findIndex((x) => x.book === b && x.name === 'on');
    const at = genes.findIndex((x) => x.book === b && x.name === 'sessions');

    if (sessions === null) {
      if (on < 0) fail(`${b} cannot be OFF while its cap is ON`);
      continue;
    }
    if (on >= 0) g[on] = 1;

    const idx = m.sessions.indexOf(sessions);

    if (idx < 0) fail(`${b}: ${sessions} sessions is not on the grid [${m.sessions.join(', ')}]`);
    if (at >= 0) g[at] = idx;
  }
  return canonicalCooldownGenes(c, cap, g, ids);
};

// The number of distinct (cap, cooldown) configurations of the two domains together (per book: the cap's OFF choice
// carries no cooldown; each ON cap value carries every cooldown choice). Used only when a cooldown domain exists.
export const capCooldownDomainCount = (
  cap: CapDomainOf | null,
  cd: CooldownDomainOf | null,
  ids: readonly string[]
) => {
  const k = canonicalCapDomain(cap, ids);
  const c = canonicalCooldownDomain(cd, ids);
  let n = 1;

  for (const b of ids) {
    const m = k?.books[b];

    if (!m || m.mode === 'off') continue; // cap OFF: one configuration (cooldown OFF)

    const capOff = m.mode === 'search' && m.allowOff ? 1 : 0;
    const capOnValues = m.mode === 'fixed' ? 1 : m.days.length;
    const x = c?.books[b];
    const cdChoices = !x || x.mode === 'off' ? 1 : x.mode === 'fixed' ? 1 : x.sessions.length + (x.allowOff ? 1 : 0);

    n *= capOff + capOnValues * cdChoices;
  }
  return n;
};
