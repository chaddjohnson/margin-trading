// The OPTIONAL POST-CAP REENTRY COOLDOWN of a D1-pool book (MSD1 assignment 04D; contract frozen in
// research/multi-security-d1-pool/assignment04d/FEATURE_CONTRACT.md on the study branch) — the versioned per-book
// configuration, its fail-closed validation and canonical form. Nothing here implements the rule (the allocator does:
// src/d1-pools/pool.ts runPoolN's `cooldown` option; CUDA poolCore); this module only says which books carry a cooldown
// and for how many exchange trading sessions.
//
//   CooldownConfigOf = { version: 1, books: { 'D1:<SYM>': { mode: 'on', sessions: N } | { mode: 'off' }, … } }
//
// - Per book, independently: OFF (absent, or { mode: 'off' }) or ON with an integer number N of EXCHANGE TRADING SESSIONS
//   in the supported generic domain [COOLDOWN_MIN_SESSIONS, COOLDOWN_MAX_SESSIONS] (engineering validity, not a research
//   box; A04D's pilot uses 1, 2, 3, 5, 10). Non-integer, non-finite, zero, negative, out-of-domain values, unknown keys,
//   unknown books and unknown versions are REFUSED before any data are read.
// - The rule: a FUNDED exit of the book whose canonical reason is the unconditional maximum hold's
//   ('unconditional maximum hold', src/d1-hold-cap/config.ts CAP_REASON) on session index S refuses every later funding
//   decision of THAT book whose decision session is < S + N (S counts as session 1); eligibility resumes at the open of
//   S + N. Refused, never queued; the virtual book is unchanged; other books are unaffected.
// - A cooldown needs its book's cap: ON for a book whose cap is OFF is REFUSED (cooldownCapErrors).
// - Canonical form: only ON books, { mode: 'on', sessions } in the given book order; a configuration with no ON book is
//   null (OFF). OFF is never serialized: every existing identity, key and record of an OFF candidate is byte-identical.
import type { CapConfigOf } from '../d1-hold-cap/config.ts';

export const COOLDOWN_VERSION = 1 as const;
export const COOLDOWN_MIN_SESSIONS = 1;
export const COOLDOWN_MAX_SESSIONS = 252; // ≈ one trading year (gb.h GB_COOLDOWN_MAX_SESSIONS)
// the funding refusal reason of a decision blocked by the cooldown (the GPU's refusal code R_COOLDOWN = 5)
export const COOLDOWN_REASON = 'post-cap cooldown';

export type BookCooldown = { mode: 'off' } | { mode: 'on'; sessions: number };

export interface CooldownConfigOf {
  version: typeof COOLDOWN_VERSION;
  books: Record<string, BookCooldown>;
}

export class CooldownConfigError extends Error {
  constructor(readonly errors: string[]) {
    super(`post-cap reentry cooldown: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export const cooldownSessionsErrors = (where: string, sessions: unknown): string[] =>
  typeof sessions !== 'number' ||
  !Number.isInteger(sessions) ||
  sessions < COOLDOWN_MIN_SESSIONS ||
  sessions > COOLDOWN_MAX_SESSIONS
    ? [
        `${where}.sessions must be an integer number of exchange trading sessions in ${COOLDOWN_MIN_SESSIONS}…${COOLDOWN_MAX_SESSIONS} (got ${JSON.stringify(sessions)})`
      ]
    : [];

export const bookCooldownErrors = (book: string, c: unknown): string[] => {
  const at = `cooldown.books["${book}"]`;

  if (!isObject(c)) return [`${at} must be { mode: 'off' } or { mode: 'on', sessions }`];

  const e: string[] = [];

  if (c.mode === 'off') {
    for (const k of Object.keys(c)) if (k !== 'mode') e.push(`${at}: unknown key "${k}" (an OFF cooldown has no parameter)`);
  } else if (c.mode === 'on') {
    for (const k of Object.keys(c)) if (k !== 'mode' && k !== 'sessions') e.push(`${at}: unknown key "${k}"`);
    e.push(...cooldownSessionsErrors(at, c.sessions));
  } else e.push(`${at}.mode must be "off" or "on" (got ${JSON.stringify(c.mode)})`);
  return e;
};

// Errors of a whole configuration addressed to the books `ids` (a pool topology's book ids)
export const cooldownErrors = (x: unknown, ids: readonly string[]): string[] => {
  if (!isObject(x)) return ['cooldown must be an object { version, books }, or null'];

  const e: string[] = [];

  for (const k of Object.keys(x)) if (k !== 'version' && k !== 'books') e.push(`cooldown: unknown key "${k}"`);
  if (x.version !== COOLDOWN_VERSION)
    e.push(`cooldown.version must be ${COOLDOWN_VERSION} (got ${JSON.stringify(x.version)})`);
  if (!isObject(x.books)) e.push('cooldown.books must be an object keyed by book id');
  else
    for (const [b, c] of Object.entries(x.books)) {
      if (!ids.includes(b)) e.push(`cooldown.books: "${b}" is not a book of the topology [${ids.join(', ')}]`);
      else e.push(...bookCooldownErrors(b, c));
    }
  return e;
};

// The canonical configuration (ON books only, in `ids` order) or null when no book is ON. Throws CooldownConfigError.
export const canonicalCooldown = (x: unknown, ids: readonly string[]): CooldownConfigOf | null => {
  if (x === null || x === undefined) return null;

  const e = cooldownErrors(x, ids);

  if (e.length) throw new CooldownConfigError(e);

  const c = x as CooldownConfigOf;
  const books: Record<string, BookCooldown> = {};

  for (const b of ids) {
    const v = c.books[b];

    if (v?.mode === 'on') books[b] = { mode: 'on', sessions: v.sessions };
  }
  return Object.keys(books).length ? { version: COOLDOWN_VERSION, books } : null;
};

// A cooldown needs its book's unconditional maximum hold: every ON cooldown book must have its cap ON (both canonical)
export const cooldownCapErrors = (cd: CooldownConfigOf | null, cap: CapConfigOf | null | undefined): string[] =>
  Object.keys(cd?.books ?? {})
    .filter((b) => cap?.books[b]?.mode !== 'on')
    .map(
      (b) =>
        `cooldown.books["${b}"]: a post-cap cooldown needs the book's unconditional maximum hold (its cap is OFF)`
    );

// The book's cooldown in sessions, or null (OFF); `c` must be canonical
export const cooldownSessionsOf = (c: CooldownConfigOf | null | undefined, book: string): number | null => {
  const v = c?.books[book];

  return v?.mode === 'on' ? v.sessions : null;
};

// The allocator's option (runPoolN `cooldown`): book → sessions, ON books only; null when OFF
export const cooldownOptionOf = (c: CooldownConfigOf | null | undefined): Record<string, number> | null =>
  c
    ? Object.fromEntries(
        Object.entries(c.books)
          .filter(([, v]) => v.mode === 'on')
          .map(([b, v]) => [b, (v as { sessions: number }).sessions])
      )
    : null;

// A compact label (reports, job names): "OFF" or "D1:DE=2,D1:GDX=2"
export const cooldownLabel = (c: CooldownConfigOf | null) =>
  c
    ? Object.entries(c.books)
        .map(([b, v]) => `${b}=${(v as { sessions: number }).sessions}`)
        .join(',')
    : 'OFF';
