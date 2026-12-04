// The generic, per-D1-book emergency principal-loss protection: its VERSIONED configuration, fail-closed validation,
// canonical form and identities (brief docs/integrations/2026-12-03-d1-emergency-gpu/BRIEF.md §3).
//
// Semantics: the sealed study research/d1-gdx-emergency-protection/ (src/d1-gdx-emergency-protection/, commit d6d4a7cc,
// evaluation-code digest f84d59f7…) defines ONE policy — a liquidation-equivalent principal-loss stop with an optional
// post-emergency restriction — and implements it for a D1 virtual book of either engine slot (runD1BookEmergency takes
// the slot's symbol). This module only says which policy each D1 book of an evaluation carries; it implements no rule
// and never redefines the policy: the policy object, its validation (policyErrors), its canonical form and its grid are
// the sealed module's own (imported, never copied, so the two can never drift).
//
//   EmergencyConfig = { version: 1, books: { 'D1:GDX'?: EmergencyPolicy, 'D1:VGT'?: EmergencyPolicy } }
//
// - A book absent from `books` is OFF: its exact existing behaviour. A configuration with no book ON is OFF as a whole
//   (canonical null): the evaluation, its task, its archive key and its identity are the legacy ones, byte for byte.
// - Each ON book has its own policy and its own independent state (one EmergencyShadowBook per book).
// - Units are exact integers (basis points, sessions). The supported domain (EMERGENCY_DOMAIN_V1) is the sealed study's
//   evaluated grid: T 700…1000 bps step 25; families NONE (exit only), STAB, REC, AND, OR; n 1…10 sessions; r 100…800 bps
//   step 50. Anything else — an unknown key or family, a non-integer, an off-grid value, a parameter the family does not
//   use (n on REC, r on STAB, n or r on NONE), an unknown version or book — is REFUSED with an explanation, never
//   rounded, extrapolated or silently dropped.
// - The canonical form keeps only active parameters (the sealed canonicalPolicy), the books in the fixed order D1:GDX,
//   D1:VGT, so an inactive value can never create a distinct identity, key or evaluation.
import { createHash } from 'node:crypto';
import {
  type EmergencyPolicy,
  type Family,
  N_SESSIONS,
  R_BPS,
  T_BPS,
  canonicalPolicy,
  families,
  logicalId,
  policyErrors,
  usesN,
  usesR
} from '../d1-gdx-emergency-protection/policy.ts';

export type { EmergencyPolicy, Family };
export { families, usesN, usesR };

export const EMERGENCY_VERSION = 1;
export const D1_BOOKS = ['D1:GDX', 'D1:VGT'] as const;
export type D1Book = (typeof D1_BOOKS)[number];

export interface EmergencyConfig {
  version: typeof EMERGENCY_VERSION;
  books: Partial<Record<D1Book, EmergencyPolicy>>;
}

// GPU Phase 12 (research/gpu-phase12/DESIGN.md §3.3): the same versioned per-book configuration addressed to an EXPLICIT
// list of D1 books (a D1-only pool's topology books, src/d1-pools/topology.ts). Every function below takes the list as
// an optional last argument whose default is the two engine slots D1_BOOKS: every existing call, canonical JSON,
// identity, key and label is byte for byte the Phase 11 one. The canonical form orders the books as the list does.
export interface EmergencyConfigOf<B extends string = string> {
  version: typeof EMERGENCY_VERSION;
  books: Partial<Record<B, EmergencyPolicy>>;
}

// The initial supported parameter domain (brief §3): the sealed study's grid, exact integers.
export const EMERGENCY_DOMAIN_V1 = {
  families: [...families] as Family[],
  tBps: [...T_BPS],
  n: [...N_SESSIONS],
  rBps: [...R_BPS]
} as const;

export class EmergencyConfigError extends Error {
  constructor(readonly errors: string[]) {
    super(`emergency configuration: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

// Errors of one book's policy: the sealed policy's own validation, then the supported domain.
export const policyDomainErrors = (p: unknown): string[] => {
  const e = policyErrors(p);

  if (e.length) return e;

  const c = canonicalPolicy(p as EmergencyPolicy);
  const out: string[] = [];

  if (!EMERGENCY_DOMAIN_V1.tBps.includes(c.tBps))
    out.push(`tBps ${c.tBps} is outside the supported domain (700…1000 bps, step 25)`);
  if (c.n !== undefined && !EMERGENCY_DOMAIN_V1.n.includes(c.n))
    out.push(`n ${c.n} is outside the supported domain (1…10 sessions)`);
  if (c.rBps !== undefined && !EMERGENCY_DOMAIN_V1.rBps.includes(c.rBps))
    out.push(`rBps ${c.rBps} is outside the supported domain (100…800 bps, step 50)`);
  return out;
};

export const emergencyErrors = (x: unknown, bookList: readonly string[] = D1_BOOKS): string[] => {
  if (!isObject(x)) return ['the emergency configuration must be an object { version, books }'];

  const errors: string[] = [];

  for (const k of Object.keys(x)) if (k !== 'version' && k !== 'books') errors.push(`unknown key "${k}"`);
  if (x.version !== EMERGENCY_VERSION)
    errors.push(`version ${JSON.stringify(x.version)} is not supported (only ${EMERGENCY_VERSION})`);
  if (!isObject(x.books)) errors.push(`books must be an object keyed by D1 book (${bookList.join(', ')})`);
  else
    for (const [b, p] of Object.entries(x.books)) {
      if (!bookList.includes(b)) {
        errors.push(
          `"${b}" is not a D1 book of the evaluation (${bookList.join(', ')}): the policy applies to D1 books only, never to Growth`
        );
        continue;
      }
      if (p === undefined) continue; // an absent book is OFF
      errors.push(...policyDomainErrors(p).map((e) => `${b}: ${e}`));
    }
  return errors;
};

// Canonical form; null = OFF (absent, null, or no book ON). Throws EmergencyConfigError on anything invalid.
export function canonicalEmergency(x: unknown): EmergencyConfig | null;
export function canonicalEmergency<B extends string>(x: unknown, bookList: readonly B[]): EmergencyConfigOf<B> | null;
export function canonicalEmergency(x: unknown, bookList: readonly string[] = D1_BOOKS): EmergencyConfigOf | null {
  if (x === undefined || x === null) return null;

  const e = emergencyErrors(x, bookList);

  if (e.length) throw new EmergencyConfigError(e);

  const books: EmergencyConfigOf['books'] = {};

  for (const b of bookList) {
    const p = (x as EmergencyConfigOf).books[b];

    if (p !== undefined) books[b] = canonicalPolicy(p);
  }
  return Object.keys(books).length ? { version: EMERGENCY_VERSION, books } : null;
}

export const isEmergencyOn = (x: unknown, bookList: readonly string[] = D1_BOOKS) =>
  canonicalEmergency(x, bookList) !== null;
export const policyOfBook = (c: EmergencyConfig | null, b: D1Book): EmergencyPolicy | null => c?.books[b] ?? null;

// The canonical JSON ('OFF' when off).
export const emergencyJson = (x: unknown, bookList: readonly string[] = D1_BOOKS) => {
  const c = canonicalEmergency(x, bookList);

  return c === null ? 'OFF' : JSON.stringify(c);
};

// Identity of a configuration with emergency policies: "em1-" + 16 hex of sha256("em1#" + base id + "#" + canonical
// JSON). The base id is the configuration's existing identity (Priority 3's quadId, RC 1's rc1-…, RC 2's rc2-…), which
// already masks inactive genes; OFF keeps the base identity unchanged.
export const emergencyId = (baseId: string, x: unknown, bookList: readonly string[] = D1_BOOKS) => {
  const c = canonicalEmergency(x, bookList);

  return c === null
    ? baseId
    : `em${EMERGENCY_VERSION}-${createHash('sha256')
        .update(`em${EMERGENCY_VERSION}#${baseId}#${JSON.stringify(c)}`)
        .digest('hex')
        .slice(0, 16)}`;
};

// The evaluation-key suffix (archive keys, in-flight dedupe, resume): empty when OFF, so every legacy key is unchanged.
export const emergencyKeySuffix = (x: unknown, bookList: readonly string[] = D1_BOOKS) => {
  const c = canonicalEmergency(x, bookList);

  return c === null ? '' : `|em${EMERGENCY_VERSION}:${JSON.stringify(c)}`;
};

// A readable label per book (the sealed study's logical ids, e.g. D1:GDX=E-T0975-AND-n01-r0100).
export const emergencyLabel = (x: unknown, bookList: readonly string[] = D1_BOOKS) => {
  const c = canonicalEmergency(x, bookList);

  return c === null
    ? 'OFF'
    : bookList
        .filter((b) => c.books[b])
        .map((b) => `${b}=${logicalId(c.books[b]!)}`)
        .join(' ');
};
