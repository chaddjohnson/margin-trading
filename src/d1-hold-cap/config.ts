// The OPTIONAL UNCONDITIONAL MAXIMUM HOLD of a D1 book (MSD1 assignment 04; design: research/multi-security-d1-pool/
// assignment02/HOLD_AND_EMERGENCY_DESIGN.md §3, frozen in research/multi-security-d1-pool/assignment04/PROTOCOL.md) — the
// versioned per-book configuration, its fail-closed validation and canonical form. Nothing here implements the rule
// (book.ts does); this module only says which books carry a cap and how many calendar days.
//
//   CapConfigOf = { version: 1, books: { 'D1:<SYM>': { mode: 'on', days: N } | { mode: 'off' }, … } }
//
// - Per book, independently: OFF (absent, or { mode: 'off' }) or ON with an integer number of CALENDAR days N in the
//   supported domain [CAP_MIN_DAYS, CAP_MAX_DAYS] (engineering validity, not a research box; a study narrows it, e.g. the
//   A04 grid). Non-integer, non-finite, zero, negative, out-of-domain, unknown keys, unknown books and unknown versions are
//   REFUSED before any data are read.
// - Canonical form: only ON books, { mode: 'on', days } in the given book order; a configuration with no ON book is null
//   (OFF). OFF is never serialized: every existing identity, key and record of an OFF book or candidate is byte-identical.
import type { ExitReason } from '../shared-margin-portfolio/strategy.ts';

export const CAP_VERSION = 1 as const;
export const CAP_MIN_DAYS = 1;
export const CAP_MAX_DAYS = 3650;
// the exit reason of a cap exit (a new canonical label; the GPU's reason code RS_CAP = 14)
export const CAP_REASON = 'unconditional maximum hold' as ExitReason;
export const isCapExit = (reason: string) => reason === CAP_REASON;

export type BookCap = { mode: 'off' } | { mode: 'on'; days: number };

export interface CapConfigOf {
  version: typeof CAP_VERSION;
  books: Record<string, BookCap>;
}

export class CapConfigError extends Error {
  constructor(readonly errors: string[]) {
    super(`unconditional maximum hold: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export const capDaysErrors = (where: string, days: unknown): string[] =>
  typeof days !== 'number' || !Number.isInteger(days) || days < CAP_MIN_DAYS || days > CAP_MAX_DAYS
    ? [
        `${where}.days must be an integer number of calendar days in ${CAP_MIN_DAYS}…${CAP_MAX_DAYS} (got ${JSON.stringify(days)})`
      ]
    : [];

export const bookCapErrors = (book: string, c: unknown): string[] => {
  const at = `cap.books["${book}"]`;

  if (!isObject(c)) return [`${at} must be { mode: 'off' } or { mode: 'on', days }`];

  const e: string[] = [];

  if (c.mode === 'off') {
    for (const k of Object.keys(c)) if (k !== 'mode') e.push(`${at}: unknown key "${k}" (an OFF cap has no parameter)`);
  } else if (c.mode === 'on') {
    for (const k of Object.keys(c)) if (k !== 'mode' && k !== 'days') e.push(`${at}: unknown key "${k}"`);
    e.push(...capDaysErrors(at, c.days));
  } else e.push(`${at}.mode must be "off" or "on" (got ${JSON.stringify(c.mode)})`);
  return e;
};

// Errors of a whole configuration addressed to the books `ids` (a pool topology's book ids)
export const capErrors = (x: unknown, ids: readonly string[]): string[] => {
  if (!isObject(x)) return ['cap must be an object { version, books }, or null'];

  const e: string[] = [];

  for (const k of Object.keys(x)) if (k !== 'version' && k !== 'books') e.push(`cap: unknown key "${k}"`);
  if (x.version !== CAP_VERSION) e.push(`cap.version must be ${CAP_VERSION} (got ${JSON.stringify(x.version)})`);
  if (!isObject(x.books)) e.push('cap.books must be an object keyed by book id');
  else
    for (const [b, c] of Object.entries(x.books)) {
      if (!ids.includes(b)) e.push(`cap.books: "${b}" is not a book of the topology [${ids.join(', ')}]`);
      else e.push(...bookCapErrors(b, c));
    }
  return e;
};

// The canonical configuration (ON books only, in `ids` order) or null when no book is ON. Throws CapConfigError.
export const canonicalCap = (x: unknown, ids: readonly string[]): CapConfigOf | null => {
  if (x === null || x === undefined) return null;

  const e = capErrors(x, ids);

  if (e.length) throw new CapConfigError(e);

  const c = x as CapConfigOf;
  const books: Record<string, BookCap> = {};

  for (const b of ids) {
    const v = c.books[b];

    if (v?.mode === 'on') books[b] = { mode: 'on', days: v.days };
  }
  return Object.keys(books).length ? { version: CAP_VERSION, books } : null;
};

// The book's cap in days, or null (OFF); `c` must be canonical
export const capDaysOf = (c: CapConfigOf | null | undefined, book: string): number | null => {
  const v = c?.books[book];

  return v?.mode === 'on' ? v.days : null;
};

// A compact label (reports, job names): "OFF" or "D1:COPX=30,D1:DE=30"
export const capLabel = (c: CapConfigOf | null) =>
  c
    ? Object.entries(c.books)
        .map(([b, v]) => `${b}=${(v as { days: number }).days}`)
        .join(',')
    : 'OFF';
