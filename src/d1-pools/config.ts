// One CANDIDATE of a D1-only shared-capital pool and its evaluation options (GPU Phase 12,
// research/gpu-phase12/DESIGN.md §3.3): per topology book, its D1 phenotype (the registry's integer grid), its RC 1 / RC 2
// risk controls and its emergency principal-loss policy — each book independently configured, every book's semantics the
// existing ones (nothing here implements a rule).
//
//   PoolCandidate = { topology, d1: { 'D1:<SYM>': D1Grid, … }, controls: { 'D1:<SYM>': D1RiskControls2, … } | null,
//                     emergency: { version: 1, books: { 'D1:<SYM>': EmergencyPolicy, … } } | null,
//                     cap?: { version: 1, books: { 'D1:<SYM>': { mode: 'on', days }, … } } | null,
//                     cooldown?: { version: 1, books: { 'D1:<SYM>': { mode: 'on', sessions }, … } } | null }
//
// - `d1` names every topology book (an enabled or a disabled one: a book's phenotype is part of the candidate).
// - `controls` uses RC 2's per-book schema and validation (controlErrors2, the adaptive-hold margin of
//   validateAgainstGrids); an absent book has RC 1's defaults (no protective stop, legacy hold, no gate).
// - `emergency` is Phase 11's versioned per-book configuration addressed to the topology's books
//   (src/d1-emergency/config.ts with an explicit book list): an absent book is OFF; the sealed policy validation and the
//   supported domain apply to each ON book.
// - `cap` (MSD1 A04, GPU Phase 13) is the optional per-book UNCONDITIONAL MAXIMUM HOLD (src/d1-hold-cap/config.ts): an
//   absent or { mode: 'off' } book is OFF; ON carries an integer number of calendar days. OFF is never serialized: the
//   canonical candidate has a `cap` key only when some book is ON, and a book's identity entry has a `cap` field only when
//   its cap is ON — every OFF candidate keeps its identity, evaluation key and record byte for byte.
// - `cooldown` (MSD1 A04D, GPU Phase 14) is the optional per-book POST-CAP REENTRY COOLDOWN (src/d1-cap-cooldown/config.ts):
//   an absent or { mode: 'off' } book is OFF; ON carries an integer number of exchange trading sessions and REQUIRES the
//   book's cap ON. OFF is never serialized: the canonical candidate has a `cooldown` key only when some book is ON, and a
//   book's identity entry has a `cooldown` field (after `cap`) only when its cooldown is ON.
// Canonical form (identity, keys): the topology canonical, D1 grids in d1Keys order, RC 2's canonical controls (defaults
// omitted, next-session activation omitted), the sealed canonical policies; INACTIVE fields are masked in the identity
// exactly as RC 1 masks them (a book whose hold is disabled has an inert maximum hold and loss buffer: they never enter
// its identity), so two candidates that differ only in inactive fields share one identity and one evaluation key.
// Identity "dp1-" + 16 hex of sha256("dp1#" + canonical JSON); never equal to a legacy identity (quadId, rc1-, rc2-, em1-).
import { createHash } from 'node:crypto';
import { type D1Grid, type Friction, baseFriction, d1Keys } from '../vg-d1-growth-joint/books.ts';
import { type D1RiskControls2, canonicalControls2, controlErrors2 } from '../d1-risk-controls-rc2/config.ts';
import {
  type EmergencyConfigOf,
  EmergencyConfigError,
  canonicalEmergency,
  emergencyErrors
} from '../d1-emergency/config.ts';
import { type CapConfigOf, CapConfigError, canonicalCap, capErrors } from '../d1-hold-cap/config.ts';
import {
  type CooldownConfigOf,
  CooldownConfigError,
  canonicalCooldown,
  cooldownCapErrors,
  cooldownErrors
} from '../d1-cap-cooldown/config.ts';
import { type PoolTopology, PoolTopologyError, bookIdsOf, canonicalTopology, topologyId } from './topology.ts';

export const POOL_CANDIDATE_VERSION = 1;
export const MAX_L = 300; // the evaluator's reference-high table (gb_server.cu --max-l default); RC 2's books accept more

export interface PoolCandidate {
  topology: PoolTopology;
  d1: Record<string, D1Grid>;
  controls: Record<string, D1RiskControls2> | null;
  emergency: EmergencyConfigOf | null;
  cap?: CapConfigOf | null; // absent / null = every book OFF (never serialized when OFF)
  cooldown?: CooldownConfigOf | null; // absent / null = every book OFF (never serialized when OFF); needs the book's cap
}

export interface PoolEvalOptions {
  friction?: Partial<Friction>; // costs, interest, stop fill, stop slippage (every book shares the run's friction)
  d1Arm?: 'harmonized' | 'native'; // D1 arming from the door's first session or from 2017-06-15 (Study 8's)
  fundFrom?: string; // the funding start date
  enabled?: Record<string, boolean>; // a disabled book is never run or funded (default: every topology book enabled)
  wholeShares?: boolean;
  blackouts?: { first: string; last: string }[];
  boundaries?: string[];
}

export class PoolConfigError extends Error {
  constructor(readonly errors: string[]) {
    super(`D1 pool candidate: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

// one book's D1 phenotype on the registry's integer grid (the GPU's reference-high table bounds L)
export const d1GridErrors = (book: string, g: unknown): string[] => {
  if (!isObject(g)) return [`${book}: the D1 phenotype must be an object of ${d1Keys.join(', ')}`];

  const e: string[] = [];

  for (const k of Object.keys(g))
    if (!(d1Keys as readonly string[]).includes(k)) e.push(`${book}.d1: unknown key "${k}"`);
  for (const k of d1Keys) {
    const v = g[k];

    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0)
      e.push(`${book}.d1.${k} must be an integer ≥ 0 (got ${JSON.stringify(v)})`);
  }
  if (e.length) return e;

  const x = g as unknown as D1Grid;

  if (x.tickWindowSize < 1 || x.tickWindowSize > MAX_L)
    e.push(`${book}.d1.tickWindowSize ${x.tickWindowSize} outside [1, ${MAX_L}]`);
  for (const k of [
    'targetPercentChange',
    'trailingBuyPercentage',
    'trailingStopPercentage',
    'maximumHoldDays'
  ] as const)
    if (x[k] < 1) e.push(`${book}.d1.${k} must be ≥ 1`);
  return e;
};

export const candidateErrors = (x: unknown): string[] => {
  if (!isObject(x)) return ['the candidate must be an object { topology, d1, controls, emergency, cap?, cooldown? }'];

  const e: string[] = [];

  for (const k of Object.keys(x))
    if (!['topology', 'd1', 'controls', 'emergency', 'cap', 'cooldown'].includes(k)) e.push(`unknown key "${k}"`);

  let t: PoolTopology;

  try {
    t = canonicalTopology(x.topology);
  } catch (err) {
    return [...e, ...(err instanceof PoolTopologyError ? err.errors : [(err as Error).message])];
  }

  const ids = bookIdsOf(t);

  if (!isObject(x.d1)) e.push('d1 must be an object keyed by book id');
  else {
    for (const b of Object.keys(x.d1))
      if (!ids.includes(b)) e.push(`d1: "${b}" is not a book of the topology [${ids.join(', ')}]`);
    for (const b of ids) {
      if (!(b in x.d1)) e.push(`d1: ${b} has no D1 phenotype`);
      else e.push(...d1GridErrors(b, x.d1[b]));
    }
  }

  if (x.controls !== null && x.controls !== undefined) {
    if (!isObject(x.controls)) e.push('controls must be an object keyed by book id, or null');
    else
      for (const [b, c] of Object.entries(x.controls)) {
        if (!ids.includes(b)) {
          e.push(`controls: "${b}" is not a book of the topology [${ids.join(', ')}]`);
          continue;
        }

        const ce = controlErrors2(b, c);

        e.push(...ce);
        if (!ce.length && isObject(x.d1) && isObject(x.d1[b])) {
          const h = (c as D1RiskControls2).hold;
          const hold = (x.d1[b] as unknown as D1Grid).maximumHoldDays;

          if (h?.mode === 'adaptive' && !(h.extendedHoldDays > hold))
            e.push(
              `controls["${b}"].hold.extendedHoldDays ${h.extendedHoldDays} must exceed the book's maximumHoldDays ${hold}`
            );
        }
      }
  }

  if (x.emergency !== null && x.emergency !== undefined) e.push(...emergencyErrors(x.emergency, ids));
  const capE = x.cap !== null && x.cap !== undefined ? capErrors(x.cap, ids) : [];

  e.push(...capE);
  if (x.cooldown !== null && x.cooldown !== undefined) {
    const ce = cooldownErrors(x.cooldown, ids);

    e.push(...ce);
    // a cooldown needs its book's cap (both canonical; checked only when both are valid)
    if (!ce.length && !capE.length)
      e.push(...cooldownCapErrors(canonicalCooldown(x.cooldown, ids), canonicalCap(x.cap ?? null, ids)));
  }
  return e;
};

const gridOf = (g: D1Grid): D1Grid => Object.fromEntries(d1Keys.map((k) => [k, g[k]])) as unknown as D1Grid;

// The canonical candidate (a new object). Throws PoolConfigError on anything invalid.
export const canonicalCandidate = (x: unknown): PoolCandidate => {
  const e = candidateErrors(x);

  if (e.length) throw new PoolConfigError(e);

  const c = x as PoolCandidate;
  const topology = canonicalTopology(c.topology);
  const ids = bookIdsOf(topology);
  const controls: Record<string, D1RiskControls2> = {};

  for (const b of ids) {
    const k = canonicalControls2(c.controls?.[b]);

    if (k) controls[b] = k;
  }

  let emergency: EmergencyConfigOf | null;
  let cap: CapConfigOf | null;
  let cooldown: CooldownConfigOf | null;

  try {
    emergency = canonicalEmergency(c.emergency ?? null, ids);
  } catch (err) {
    throw new PoolConfigError(err instanceof EmergencyConfigError ? err.errors : [(err as Error).message]);
  }
  try {
    cap = canonicalCap(c.cap ?? null, ids);
  } catch (err) {
    throw new PoolConfigError(err instanceof CapConfigError ? err.errors : [(err as Error).message]);
  }
  try {
    cooldown = canonicalCooldown(c.cooldown ?? null, ids);
  } catch (err) {
    throw new PoolConfigError(err instanceof CooldownConfigError ? err.errors : [(err as Error).message]);
  }

  return {
    topology,
    d1: Object.fromEntries(ids.map((b) => [b, gridOf(c.d1[b]!)])),
    controls: Object.keys(controls).length ? controls : null,
    emergency,
    ...(cap ? { cap } : {}),
    ...(cooldown ? { cooldown } : {})
  };
};

// The identity view: per book in topology order, the D1 grid with RC 1's inactive masking (null for an inert value),
// the canonical controls (null = defaults) and the canonical policy (null = OFF)
export const candidateCanonical = (x: unknown) => {
  const c = canonicalCandidate(x);

  return {
    v: POOL_CANDIDATE_VERSION,
    topology: c.topology,
    books: bookIdsOf(c.topology).map((b) => {
      const ctl = c.controls?.[b] ?? null;
      const inertHold = ctl?.hold?.mode === 'disabled';
      const g = c.d1[b]!;

      const cap = c.cap?.books[b];
      const cd = c.cooldown?.books[b];

      return {
        id: b,
        d1: d1Keys.map((k) => (inertHold && (k === 'maximumHoldDays' || k === 'intradayLossBuffer') ? null : g[k])),
        controls: ctl,
        emergency: c.emergency?.books[b] ?? null,
        ...(cap?.mode === 'on' ? { cap: cap.days } : {}), // OFF: no field (the existing identity)
        ...(cd?.mode === 'on' ? { cooldown: cd.sessions } : {}) // OFF: no field (the existing identity)
      };
    })
  };
};

export const candidateJson = (x: unknown) => JSON.stringify(candidateCanonical(x));

// "dp1-" + 16 hex of sha256("dp1#" + canonical JSON)
export const candidateId = (x: unknown) =>
  `dp${POOL_CANDIDATE_VERSION}-${createHash('sha256')
    .update(`dp${POOL_CANDIDATE_VERSION}#${candidateJson(x)}`)
    .digest('hex')
    .slice(0, 16)}`;

export const isPoolEmergencyOn = (c: PoolCandidate) => c.emergency !== null;
export const isPoolCapOn = (c: PoolCandidate) => Boolean(c.cap);
export const isPoolCooldownOn = (c: PoolCandidate) => Boolean(c.cooldown);

// ----- evaluation options -----

export const poolOptionsErrors = (o: unknown, t: PoolTopology): string[] => {
  if (!isObject(o)) return ['the pool evaluation options must be an object'];

  const e: string[] = [];
  const ids = bookIdsOf(t);
  const allowed = ['friction', 'd1Arm', 'fundFrom', 'enabled', 'wholeShares', 'blackouts', 'boundaries'];

  for (const k of Object.keys(o)) if (!allowed.includes(k)) e.push(`options: unknown or unsupported key "${k}"`);
  if (o.friction !== undefined) {
    if (!isObject(o.friction)) e.push('options.friction must be an object');
    else
      for (const k of Object.keys(o.friction))
        if (!['costBps', 'rate', 'stopFill', 'stopSlippageBps'].includes(k))
          e.push(`options.friction: unknown key "${k}"`);
  }
  if (o.d1Arm !== undefined && o.d1Arm !== 'harmonized' && o.d1Arm !== 'native')
    e.push('options.d1Arm must be harmonized or native');
  if (o.enabled !== undefined) {
    if (!isObject(o.enabled)) e.push('options.enabled must be an object keyed by book id');
    else {
      for (const [b, v] of Object.entries(o.enabled)) {
        if (!ids.includes(b)) e.push(`options.enabled: "${b}" is not a book of the topology`);
        if (typeof v !== 'boolean') e.push(`options.enabled["${b}"] must be a boolean`);
      }
      if (ids.every((b) => (o.enabled as Record<string, unknown>)[b] === false))
        e.push('options.enabled: at least one book must be enabled');
    }
  }
  return e;
};

export const isBookEnabled = (o: PoolEvalOptions, b: string) => o.enabled?.[b] !== false;
export const enabledBooks = (t: PoolTopology, o: PoolEvalOptions) => bookIdsOf(t).filter((b) => isBookEnabled(o, b));

// The options' key (in the topology's book order); mirrors Priority 3's optionsKey for the shared fields
export const poolOptionsKey = (t: PoolTopology, o: PoolEvalOptions = {}) => {
  const f = { ...baseFriction, ...(o.friction ?? {}) };

  return [
    `c${f.costBps}`,
    `r${f.rate}`,
    `s${f.stopFill}`,
    `sl${f.stopSlippageBps}`,
    `arm${o.d1Arm ?? 'harmonized'}`,
    `ff${o.fundFrom ?? '-'}`,
    `en${bookIdsOf(t)
      .map((b) => (isBookEnabled(o, b) ? 1 : 0))
      .join('')}`,
    `ws${o.wholeShares ? 1 : 0}`,
    `bo${(o.blackouts ?? []).map((b) => `${b.first}:${b.last}`).join(';')}`,
    `bd${(o.boundaries ?? []).join(';')}`
  ].join('|');
};

// The evaluation key (archive, in-flight dedupe, resume): a D1POOL prefix, the door, the options and the identity
export const poolEvalKey = (door: string, c: PoolCandidate, o: PoolEvalOptions = {}) =>
  `D1POOL|${door}|${topologyId(c.topology)}|${poolOptionsKey(c.topology, o)}|${candidateId(c)}`;

// Why this candidate cannot be evaluated with these options (empty = supported). Checked before any data are read.
export const poolSupportErrors = (c: PoolCandidate, o: PoolEvalOptions = {}): string[] => {
  const e = poolOptionsErrors(o, c.topology);

  for (const b of Object.keys(c.emergency?.books ?? {}))
    if (!isBookEnabled(o, b))
      e.push(`${b} carries an emergency policy but is disabled in this evaluation (a policy needs its book)`);
  for (const b of Object.keys(c.cap?.books ?? {}))
    if (!isBookEnabled(o, b))
      e.push(`${b} carries an unconditional maximum hold but is disabled in this evaluation (a cap needs its book)`);
  for (const b of Object.keys(c.cooldown?.books ?? {}))
    if (!isBookEnabled(o, b))
      e.push(`${b} carries a post-cap reentry cooldown but is disabled in this evaluation (a cooldown needs its book)`);
  if (o.wholeShares && c.emergency)
    e.push(
      'whole shares are not supported with an emergency policy: the funded lot would differ from the virtual $100,000 position whose principal loss the policy measures'
    );
  return e;
};

export const requirePoolSupport = (c: PoolCandidate, o: PoolEvalOptions = {}) => {
  const e = poolSupportErrors(c, o);

  if (e.length) throw new PoolConfigError([`unsupported combination: ${e.join('; ')}`]);
};
