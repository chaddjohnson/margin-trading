// MSD1-SD03 evaluation adapter (PROTOCOL.md §5): A01's lane and qualification code request LEGACY items
// `{ cfg, options, detail?, risk? }` (the SYM phenotype in the engine's VGT-named slot, the other three slots disabled);
// SD03 evaluates every one as a ONE-BOOK D1-only pool candidate on the official GPU (EvalLab pool items, Phase 12–14):
//
//   candidate  topology [D1:<SYM>]; d1 = cfg.d1.VGT and controls = cfg.controls.books['D1:VGT'] (A02/A03's exact mapping,
//              mapToPoolBook); cap = { D1:<SYM>: { mode: 'on', days } } when cfg.sd3.cap is set (absent when OFF);
//              emergency = { D1:<SYM>: AND 975 / 1 / 100 } when cfg.sd3.em (null when OFF); cooldown never present;
//   options    the legacy options' friction, D1 arming, fundFrom, wholeShares, blackouts and boundaries; `enabled` must
//              disable exactly the three other legacy slots (A01's arm-D options; anything else is refused) and is
//              dropped (the topology has one book); tieOrder refused;
//   record     the pool record mapped back to the legacy shape A01's fitness / qualification read: books, fam, virtual,
//              rc keyed by the VGT-named slot (D1:VGT = D1:<SYM>; D1:GDX, G:GDX, G:VGT zero), mixed false, funded
//              ['D1:VGT'] when funded; every pool field kept (id = the dp1 candidate id, signature = the pool's, the
//              emergency and cap counters under `sd3`); risk inputs and the envelope unchanged.
//
// A02 established the identity of this mapping with A01's legacy evaluation (emergency and cap OFF: funded lots, virtual
// trades and records equal); SD03's engineering gate re-checks it (tests/adapter.test.ts, CPU) and the official GPU path is
// the attested pool path.
import type { EvalLab } from '../gpu-backend/lab.ts';
import type { PoolCandidate, PoolEvalOptions } from '../d1-pools/config.ts';
import { canonicalCandidate } from '../d1-pools/config.ts';
import { topologyOf } from '../d1-pools/topology.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';
import type { CompStats } from '../vg-d1-growth-joint/evaluate.ts';
import { mapToPoolBook } from '../multi-security-d1-pool-a03/candidates.ts';
import type { Cfg } from './space.ts';
import { EM_POLICY } from './context.ts';

export const bookOf = (sym: string) => `D1:${sym}`;

export const candidateOf = (sym: string, cfg: Cfg): PoolCandidate => {
  const b = mapToPoolBook(cfg);
  const book = bookOf(sym);

  return canonicalCandidate({
    topology: topologyOf([sym]),
    d1: { [book]: b.d1 },
    controls: b.controls ? { [book]: b.controls } : null,
    emergency: cfg.sd3.em ? { version: 1, books: { [book]: { ...EM_POLICY } } } : null,
    ...(cfg.sd3.cap !== null ? { cap: { version: 1, books: { [book]: { mode: 'on', days: cfg.sd3.cap } } } } : {})
  });
};

const OTHER_SLOTS = ['D1:GDX', 'G:GDX', 'G:VGT'] as const;
export const poolOptionsOf = (o: EvalOptions): PoolEvalOptions => {
  const en = o.enabled ?? {};

  for (const k of Object.keys(en))
    if (!(OTHER_SLOTS as readonly string[]).includes(k) && k !== 'D1:VGT')
      throw new Error(`options.enabled: unknown slot ${k}`);
  if (en['D1:VGT'] === false) throw new Error('the SYM book (D1:VGT slot) is disabled: no SD03 evaluation removes it');
  for (const k of OTHER_SLOTS)
    if (en[k] !== false) throw new Error(`options.enabled: the ${k} slot must be disabled (A01 arm D)`);
  if (o.tieOrder) throw new Error('a tie order has no meaning for one book');

  const out: PoolEvalOptions = {};

  if (o.friction) out.friction = { ...o.friction };
  if (o.d1Arm) out.d1Arm = o.d1Arm;
  if (o.fundFrom) out.fundFrom = o.fundFrom;
  if (o.wholeShares) out.wholeShares = true;
  if (o.blackouts) out.blackouts = o.blackouts.map((b) => ({ ...b }));
  if (o.boundaries) out.boundaries = [...o.boundaries];
  return out;
};

const zero: CompStats = {
  lots: 0,
  wins: 0,
  losses: 0,
  booked: 0,
  principalDays: 0,
  partials: 0,
  open: 0,
  decisions: 0,
  granted: 0,
  refused: 0
};

type PoolLikeRec = Record<string, unknown> & {
  books: Record<string, CompStats>;
  funded: string[];
  virtual: Record<string, unknown>;
  rc: Record<string, unknown>;
  em: Record<string, unknown>;
  cap?: Record<string, unknown>;
  error?: string;
};

export const legacyOf = (sym: string, r: PoolLikeRec) => {
  const book = bookOf(sym);

  if (r.error) return { ...r };

  const own = r.books[book];

  if (!own) throw new Error(`a pool record without the ${book} book`);
  if (Object.keys(r.books).length !== 1) throw new Error('an SD03 record has exactly one book');

  const { books, funded, virtual, rc, em, cap, ...rest } = r;

  return {
    ...rest,
    books: { 'D1:GDX': { ...zero }, 'D1:VGT': own, 'G:GDX': { ...zero }, 'G:VGT': { ...zero } },
    fam: { D1: own, G: { ...zero } },
    mixed: false,
    funded: funded.includes(book) ? ['D1:VGT'] : [],
    virtual: virtual[book] ? { 'D1:VGT': virtual[book] } : {},
    rc: rc[book] ? { 'D1:VGT': rc[book] } : {},
    sd3: { book, em: em[book] ?? null, cap: cap?.[book] ?? null }
  };
};

type LegacyItem = { cfg: Cfg; options: EvalOptions; detail?: boolean; risk?: boolean };

// The Lab seen by A01's code: evalMany maps legacy items to pool items and pool records back; every other member is the
// real Lab's (store, checkpoint, stage, fresh, hits, digest, compute, tallies, close …).
export const sd3Lab = (lab: EvalLab, sym: string): EvalLab => {
  const evalMany = async (items: readonly LegacyItem[], tag?: string) => {
    const pools = items.map((x) => {
      if (!('cfg' in x) || !x.cfg.sd3) throw new Error('an SD03 item carries an SD03 configuration');
      return {
        pool: candidateOf(sym, x.cfg),
        options: poolOptionsOf(x.options),
        ...(x.detail ? { detail: true } : {}),
        ...(x.risk ? { risk: true } : {})
      };
    });
    const recs = await lab.evalMany(pools as never, tag);

    return recs.map((r) => legacyOf(sym, r as unknown as PoolLikeRec));
  };

  return new Proxy(lab, {
    get(target, p) {
      if (p === 'evalMany') return evalMany;

      const v = Reflect.get(target, p, target);

      return typeof v === 'function' ? v.bind(target) : v;
    },
    set(target, p, v) {
      return Reflect.set(target, p, v, target);
    }
  });
};
