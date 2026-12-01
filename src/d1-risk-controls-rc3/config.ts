// RC 3 of the D1 risk controls (research/d1-downside-protection/MECHANISM_SPEC.md): RC 2 (src/d1-risk-controls-rc2/,
// unchanged and authoritative for every RC 1 / RC 2 configuration) plus three OPTIONAL, OPT-IN research controls per D1
// book, all default OFF:
//   declineExit (A1)  a rate-of-decline protective exit: at a completed minute whose close P satisfies
//                     1 − P/E ≥ L and 1 − P/R_k ≥ Q (E = the raw entry fill, R_k = a k-session reference close), sell at
//                     the next executable trade; reference 'clamp' | 'full' | 'market'; activation next-session |
//                     entry-day;
//   earlyStop   (A3)  an early-deterioration stop: a tighter immutable entry-relative stop level E × (1 − e), active only
//                     during the first N sessions after the entry session (and on the entry session itself under
//                     entry-day activation); the RC 1 protective stop (if any) keeps acting throughout;
//   reentry     (B2–B4) a post-severe-loss re-entry restriction: a virtual exit with net ≤ −S × notional blocks the
//                     book's new armings until a release — 'adaptive' (a deeper price OR a rebound from the post-exit
//                     running low), 'upCloses' (n consecutive higher closes), 'sma' (a close above the n-session simple
//                     moving average), 'rebound' (a rebound from the post-exit running low), 'cooldown' (n sessions) —
//                     or an optional expiry. Normal D1 entry conditions still apply after a release.
// Units follow RC 1: percentages in integer tenths of a percentage point (50 = 5.0%), sessions in exchange sessions.
//
// Identity and compatibility: a configuration with no RC 3 control in any book IS an RC 2 configuration — RC 2's
// canonical form, identity ("rc1-…", "rc2-…" or Priority 3's quadId) and evaluation key, byte for byte. Only a
// configuration with at least one RC 3 control has canonical version 3, an "rc3-…" identity and an evaluation key ending
// in "|rc3:<canonical JSON>". Settings that cannot change any outcome are canonicalized away (an early stop no tighter
// than an always-on protective stop of the same or broader activation; the activation of a 'full'-reference decline exit,
// which cannot act on the entry session) so that equivalent genomes share one identity.
import { createHash } from 'node:crypto';
import type { D1Grid } from '../vg-d1-growth-joint/books.ts';
import { type EvalOptions, evalKey } from '../vg-d1-growth-joint/evaluate.ts';
import { type Quad, quadCanonical } from '../vg-d1-growth-joint/space.ts';
import { type D1Book, RiskConfigError, d1Books, maskInactive, symOf } from '../d1-risk-controls/config.ts';
import {
  type Activation,
  type D1RiskControls2,
  type RiskConfig2,
  activations,
  canonicalConfig2,
  canonicalControls2,
  controlErrors2,
  riskEvalKey2,
  riskId2,
  toRc1,
  validateAgainstGrids2
} from '../d1-risk-controls-rc2/config.ts';

export { d1Books, symOf, RiskConfigError };
export type { D1Book, Activation };

export const RC3_VERSION = 3 as const;

export const declineReferences = ['clamp', 'full', 'market'] as const;
export type DeclineReference = (typeof declineReferences)[number];
// T1V (research/d1-downside-protection/MECHANISM_SPEC_T1V.md): the volatility-normalized decline exit replaces the raw
// window threshold Q by max(z × σ_d × √k / 10, VOL_FLOOR), σ_d a causal one-session volatility estimate over n completed
// sessions ('ret' close-return RMS | 'atr' average true range ÷ prior close); reference 'clamp' only.
export const volMethods = ['ret', 'atr'] as const;
export type VolMethod = (typeof volMethods)[number];
export const VOL_FLOOR = 0.01;
export interface DeclineScale {
  method: VolMethod;
  sessions: number; // n completed sessions
  zTenths: number; // z in tenths of σ units (20 = 2.0σ)
}
export const reentryMethods = ['adaptive', 'upCloses', 'sma', 'rebound', 'cooldown'] as const;
export type ReentryMethod = (typeof reentryMethods)[number];

export type DeclineExit =
  | { mode: 'off' }
  | {
      mode: 'on';
      lossTenths: number;
      declineTenths?: number; // raw A1 (required unless `scale` is present; absent with `scale`)
      lookbackSessions: number;
      reference: DeclineReference;
      scale?: DeclineScale; // T1V: the volatility-normalized threshold (reference 'clamp' only)
      activation?: Activation;
    };
export type EarlyStop = { mode: 'off' } | { mode: 'on'; stopTenths: number; sessions: number; activation?: Activation };
export type Reentry =
  | { mode: 'off' }
  | {
      mode: 'on';
      severityTenths: number; // arm on a virtual exit with net ≤ −severity/1000 × notional
      method: ReentryMethod;
      deeperTenths?: number; // adaptive: release at a completed minute close ≤ exitRaw × (1 − deeper/1000)
      reboundTenths?: number; // adaptive, rebound: release at a session close ≥ runningLow × (1 + rebound/1000)
      upCloses?: number; // upCloses: n consecutive sessions closing above the previous close (after the exit session)
      smaSessions?: number; // sma: a session close > the mean of the last n closes (including it)
      cooldownSessions?: number; // cooldown: armings refused through session exitS + n
      maxSessions?: number; // every method but cooldown: optional expiry at the close of session exitS + M
    };

export interface D1RiskControls3 extends D1RiskControls2 {
  declineExit?: DeclineExit;
  earlyStop?: EarlyStop;
  reentry?: Reentry;
}

export interface RiskConfig3 {
  version: 1 | 2 | 3;
  books: Partial<Record<D1Book, D1RiskControls3>>;
}

// Engineering validity (a value outside is meaningless or unbounded), not research boxes.
export const limits3 = {
  lossTenths: { min: 1, max: 999 },
  declineTenths: { min: 1, max: 999 },
  lookbackSessions: { min: 1, max: 20 },
  scaleSessions: { min: 2, max: 250 },
  zTenths: { min: 1, max: 999 },
  stopTenths: { min: 1, max: 999 },
  sessions: { min: 1, max: 60 },
  severityTenths: { min: 1, max: 999 },
  deeperTenths: { min: 1, max: 999 },
  reboundTenths: { min: 1, max: 999 },
  upCloses: { min: 1, max: 20 },
  smaSessions: { min: 2, max: 250 },
  cooldownSessions: { min: 1, max: 250 },
  maxSessions: { min: 1, max: 1000 }
} as const;

const methodParams: Record<ReentryMethod, readonly (keyof typeof limits3)[]> = {
  adaptive: ['deeperTenths', 'reboundTenths'],
  upCloses: ['upCloses'],
  sma: ['smaSessions'],
  rebound: ['reboundTenths'],
  cooldown: ['cooldownSessions']
};
export const reentryParamsOf = (m: ReentryMethod) => methodParams[m];
export const hasExpiry = (m: ReentryMethod) => m !== 'cooldown';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const keysOnly = (where: string, v: Record<string, unknown>, allowed: readonly string[], errors: string[]) => {
  for (const k of Object.keys(v)) if (!allowed.includes(k)) errors.push(`${where}: unknown key "${k}"`);
};
const integerIn = (where: string, v: unknown, key: keyof typeof limits3, errors: string[]) => {
  const { min, max } = limits3[key];

  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
    errors.push(`${where}.${key} must be an integer in ${min}…${max} (got ${JSON.stringify(v)})`);
};
const activationOk = (where: string, v: unknown, errors: string[]) => {
  if (v !== undefined && !(activations as readonly unknown[]).includes(v))
    errors.push(`${where}.activation must be "next-session" or "entry-day" (got ${JSON.stringify(v)})`);
};

// One book's RC 3 controls (shape and units), plus RC 2's checks on the rest.
export const controlErrors3 = (book: string, c: unknown): string[] => {
  const at = `books["${book}"]`;

  if (!isObject(c)) return [`${at} must be an object`];

  const errors: string[] = [];
  const { declineExit: de, earlyStop: es, reentry: re, ...rest } = c;

  if (de !== undefined) {
    if (!isObject(de)) errors.push(`${at}.declineExit must be an object`);
    else if (de.mode === 'off') keysOnly(`${at}.declineExit`, de, ['mode'], errors);
    else if (de.mode === 'on') {
      keysOnly(
        `${at}.declineExit`,
        de,
        ['mode', 'lossTenths', 'declineTenths', 'lookbackSessions', 'reference', 'scale', 'activation'],
        errors
      );
      integerIn(`${at}.declineExit`, de.lossTenths, 'lossTenths', errors);
      integerIn(`${at}.declineExit`, de.lookbackSessions, 'lookbackSessions', errors);
      if (!(declineReferences as readonly unknown[]).includes(de.reference))
        errors.push(
          `${at}.declineExit.reference must be one of ${declineReferences.join(', ')} (got ${JSON.stringify(de.reference)})`
        );
      activationOk(`${at}.declineExit`, de.activation, errors);
      if (de.scale === undefined) integerIn(`${at}.declineExit`, de.declineTenths, 'declineTenths', errors);
      else {
        // T1V: the volatility multiple replaces Q (never combined); the position-local 'clamp' reference only
        if (de.declineTenths !== undefined)
          errors.push(`${at}.declineExit.declineTenths must be absent with a volatility scale (T1V)`);
        if (de.reference !== 'clamp')
          errors.push(`${at}.declineExit.reference must be "clamp" with a volatility scale (T1V)`);
        if (!isObject(de.scale)) errors.push(`${at}.declineExit.scale must be an object`);
        else {
          const sc = de.scale;

          keysOnly(`${at}.declineExit.scale`, sc, ['method', 'sessions', 'zTenths'], errors);
          if (!(volMethods as readonly unknown[]).includes(sc.method))
            errors.push(
              `${at}.declineExit.scale.method must be one of ${volMethods.join(', ')} (got ${JSON.stringify(sc.method)})`
            );
          integerIn(`${at}.declineExit.scale`, sc.sessions, 'scaleSessions', errors);
          integerIn(`${at}.declineExit.scale`, sc.zTenths, 'zTenths', errors);
        }
      }
    } else errors.push(`${at}.declineExit.mode must be "off" or "on"`);
  }

  if (es !== undefined) {
    if (!isObject(es)) errors.push(`${at}.earlyStop must be an object`);
    else if (es.mode === 'off') keysOnly(`${at}.earlyStop`, es, ['mode'], errors);
    else if (es.mode === 'on') {
      keysOnly(`${at}.earlyStop`, es, ['mode', 'stopTenths', 'sessions', 'activation'], errors);
      integerIn(`${at}.earlyStop`, es.stopTenths, 'stopTenths', errors);
      integerIn(`${at}.earlyStop`, es.sessions, 'sessions', errors);
      activationOk(`${at}.earlyStop`, es.activation, errors);
    } else errors.push(`${at}.earlyStop.mode must be "off" or "on"`);
  }

  if (re !== undefined) {
    if (!isObject(re)) errors.push(`${at}.reentry must be an object`);
    else if (re.mode === 'off') keysOnly(`${at}.reentry`, re, ['mode'], errors);
    else if (re.mode === 'on') {
      const m = re.method as ReentryMethod;

      if (!(reentryMethods as readonly unknown[]).includes(m))
        errors.push(
          `${at}.reentry.method must be one of ${reentryMethods.join(', ')} (got ${JSON.stringify(re.method)})`
        );
      else {
        const allowed = [
          'mode',
          'severityTenths',
          'method',
          ...methodParams[m],
          ...(hasExpiry(m) ? ['maxSessions'] : [])
        ];

        keysOnly(`${at}.reentry`, re, allowed, errors);
        integerIn(`${at}.reentry`, re.severityTenths, 'severityTenths', errors);
        for (const p of methodParams[m]) integerIn(`${at}.reentry`, re[p], p, errors);
        if (re.maxSessions !== undefined) integerIn(`${at}.reentry`, re.maxSessions, 'maxSessions', errors);
      }
    } else errors.push(`${at}.reentry.mode must be "off" or "on"`);
  }

  return [...errors, ...controlErrors2(book, rest, 2)];
};

export const configErrors3 = (cfg: unknown): string[] => {
  if (!isObject(cfg)) return ['the configuration must be an object'];

  const errors: string[] = [];

  for (const k of Object.keys(cfg)) if (k !== 'version' && k !== 'books') errors.push(`config: unknown key "${k}"`);
  if (cfg.version !== 1 && cfg.version !== 2 && cfg.version !== RC3_VERSION)
    errors.push(`version must be 1, 2 or ${RC3_VERSION} (got ${JSON.stringify(cfg.version)})`);
  if (!isObject(cfg.books)) errors.push('books must be an object');
  else
    for (const [book, c] of Object.entries(cfg.books)) {
      if (!(d1Books as readonly string[]).includes(book))
        errors.push(`books["${book}"]: only D1:GDX and D1:VGT carry controls (Growth books are unchanged)`);
      else if (cfg.version !== RC3_VERSION && isObject(c) && ('declineExit' in c || 'earlyStop' in c || 'reentry' in c))
        errors.push(
          `books["${book}"]: declineExit / earlyStop / reentry are RC 3 controls (the configuration is version ${String(cfg.version)})`
        );
      else errors.push(...controlErrors3(book, c));
    }

  return errors;
};

export const validateRiskConfig3 = (cfg: unknown): RiskConfig3 => {
  const errors = configErrors3(cfg);

  if (errors.length) throw new RiskConfigError(errors);
  return cfg as RiskConfig3;
};

// ----- canonical form -----

const rc2Part = (c: D1RiskControls3 | undefined): D1RiskControls2 | undefined => {
  if (!c) return undefined;

  const { declineExit: _d, earlyStop: _e, reentry: _r, ...rest } = c;

  return rest;
};

// The book's RC 3 controls in canonical form (fixed key order; defaults and inert settings dropped), or null.
export const canonicalRc3Part = (
  c: D1RiskControls3 | undefined
): Pick<D1RiskControls3, 'declineExit' | 'earlyStop' | 'reentry'> | null => {
  if (!c) return null;

  const out: Pick<D1RiskControls3, 'declineExit' | 'earlyStop' | 'reentry'> = {};
  const de = c.declineExit;
  const es = c.earlyStop;
  const re = c.reentry;

  if (de?.mode === 'on') {
    // a 'full'-window reference never acts on the entry session: its activation is inert
    const entryDay = de.reference !== 'full' && de.activation === 'entry-day';

    out.declineExit = de.scale
      ? {
          // T1V: Q is replaced by the volatility multiple (canonical key order; a raw A1 has no `scale` key)
          mode: 'on',
          lossTenths: de.lossTenths,
          lookbackSessions: de.lookbackSessions,
          reference: de.reference,
          scale: { method: de.scale.method, sessions: de.scale.sessions, zTenths: de.scale.zTenths },
          ...(entryDay ? { activation: 'entry-day' as const } : {})
        }
      : {
          mode: 'on',
          lossTenths: de.lossTenths,
          declineTenths: de.declineTenths,
          lookbackSessions: de.lookbackSessions,
          reference: de.reference,
          ...(entryDay ? { activation: 'entry-day' as const } : {})
        };
  }

  if (es?.mode === 'on') {
    const ps = c.protectiveStop;
    const protectiveOn = ps?.mode === 'on';
    const protectiveEntryDay = protectiveOn && ps.activation === 'entry-day';
    const earlyEntryDay = es.activation === 'entry-day';
    // inert: an always-on protective stop at least as tight, active on every session the early stop is (§A3 canon)
    const inert = protectiveOn && ps.stopDistanceTenths <= es.stopTenths && (!earlyEntryDay || protectiveEntryDay);

    if (!inert)
      out.earlyStop = {
        mode: 'on',
        stopTenths: es.stopTenths,
        sessions: es.sessions,
        ...(earlyEntryDay ? { activation: 'entry-day' as const } : {})
      };
  }

  if (re?.mode === 'on') {
    const r: Record<string, unknown> = { mode: 'on', severityTenths: re.severityTenths, method: re.method };

    for (const p of methodParams[re.method]) r[p] = (re as Record<string, unknown>)[p];
    if (hasExpiry(re.method) && re.maxSessions !== undefined) r.maxSessions = re.maxSessions;
    out.reentry = r as Reentry;
  }

  return Object.keys(out).length ? out : null;
};

export const usesRc3 = (cfg: RiskConfig3 | RiskConfig2 | null | undefined) =>
  Boolean(cfg && d1Books.some((b) => canonicalRc3Part(cfg.books[b] as D1RiskControls3 | undefined) !== null));

// The RC 2 configuration (every RC 3 control dropped).
export const toRc2 = (cfg: RiskConfig3 | RiskConfig2 | null | undefined): RiskConfig2 | null => {
  if (!cfg) return null;

  const books: RiskConfig2['books'] = {};

  for (const b of d1Books) {
    const c = rc2Part(cfg.books[b] as D1RiskControls3 | undefined);

    if (c) books[b] = c;
  }
  return { version: 2, books };
};

// Canonical: RC 2's canonical form when no book uses RC 3; otherwise version 3 with RC 2's canonical controls per book
// plus the canonical RC 3 part.
export const canonicalConfig3 = (cfg: RiskConfig3 | RiskConfig2 | null | undefined): RiskConfig3 | null => {
  if (!cfg) return null;
  if (!usesRc3(cfg)) return canonicalConfig2(toRc2(cfg)) as RiskConfig3 | null;

  const books: RiskConfig3['books'] = {};

  for (const b of d1Books) {
    const c = cfg.books[b] as D1RiskControls3 | undefined;
    const k2 = canonicalControls2(rc2Part(c));
    const k3 = canonicalRc3Part(c);
    const merged = { ...(k2 ?? {}), ...(k3 ?? {}) } as D1RiskControls3;

    if (Object.keys(merged).length) books[b] = merged;
  }
  return { version: RC3_VERSION, books };
};

export const isLegacy3 = (cfg: RiskConfig3 | RiskConfig2 | null | undefined) => canonicalConfig3(cfg) === null;
export const canonicalJson3 = (cfg: RiskConfig3 | RiskConfig2 | null | undefined) =>
  JSON.stringify(canonicalConfig3(cfg));

// Identity: RC 2's unless RC 3 is used; then "rc3-" + 16 hex of sha256("rc3#" + canonical JSON + "#" + the canonical quad
// with RC 1's inactive genes masked).
export const riskId3 = (q: Quad, cfg: RiskConfig3 | RiskConfig2 | null | undefined) =>
  !usesRc3(cfg)
    ? riskId2(q, toRc2(cfg))
    : `rc${RC3_VERSION}-${createHash('sha256')
        .update(`rc${RC3_VERSION}#${canonicalJson3(cfg)}#${quadCanonical(maskInactive(q, toRc1(toRc2(cfg))))}`)
        .digest('hex')
        .slice(0, 16)}`;

export const riskEvalKey3 = (
  door: string,
  q: Quad,
  o: EvalOptions,
  cfg: RiskConfig3 | RiskConfig2 | null | undefined
) =>
  !usesRc3(cfg)
    ? riskEvalKey2(door, q, o, toRc2(cfg))
    : `${evalKey(door, maskInactive(q, toRc1(toRc2(cfg))), o)}|rc${RC3_VERSION}:${canonicalJson3(cfg)}`;

export const parseRiskConfig3 = (input: string | unknown): RiskConfig3 | null => {
  const value = typeof input === 'string' ? (JSON.parse(input) as unknown) : input;

  if (value === undefined || value === null) return null;
  return canonicalConfig3(validateRiskConfig3(value));
};

export const validateAgainstGrids3 = (
  cfg: RiskConfig3 | RiskConfig2 | null | undefined,
  d1: Record<'GDX' | 'VGT', D1Grid>
) => {
  if (!cfg) return;

  const errors = configErrors3(cfg);

  if (errors.length) throw new RiskConfigError(errors);
  validateAgainstGrids2(toRc2(cfg), d1);
};

// ----- the resolved form the engine reads -----

export interface Resolved3 {
  // L, Q in tenths; vol (T1V) replaces Q (then NaN): method, n sessions, z in tenths of σ
  decline: {
    L: number;
    Q: number;
    k: number;
    reference: DeclineReference;
    entryDay: boolean;
    vol?: { method: VolMethod; n: number; z: number };
  } | null;
  early: { e: number; n: number; entryDay: boolean } | null;
  reentry: {
    severity: number;
    method: ReentryMethod;
    deeper: number | null;
    rebound: number | null;
    upCloses: number | null;
    sma: number | null;
    cooldown: number | null;
    maxSessions: number | null;
  } | null;
}

export const resolve3 = (c: D1RiskControls3 | undefined): Resolved3 => {
  const k = canonicalRc3Part(c);
  const de = k?.declineExit;
  const es = k?.earlyStop;
  const re = k?.reentry;

  return {
    decline:
      de?.mode === 'on'
        ? {
            L: de.lossTenths,
            Q: de.scale ? NaN : de.declineTenths!,
            k: de.lookbackSessions,
            reference: de.reference,
            entryDay: de.activation === 'entry-day',
            ...(de.scale ? { vol: { method: de.scale.method, n: de.scale.sessions, z: de.scale.zTenths } } : {})
          }
        : null,
    early: es?.mode === 'on' ? { e: es.stopTenths, n: es.sessions, entryDay: es.activation === 'entry-day' } : null,
    reentry:
      re?.mode === 'on'
        ? {
            severity: re.severityTenths,
            method: re.method,
            deeper: re.deeperTenths ?? null,
            rebound: re.reboundTenths ?? null,
            upCloses: re.upCloses ?? null,
            sma: re.smaSessions ?? null,
            cooldown: re.cooldownSessions ?? null,
            maxSessions: hasExpiry(re.method) ? (re.maxSessions ?? null) : null
          }
        : null
  };
};

export const rc2ControlsOf = rc2Part;
