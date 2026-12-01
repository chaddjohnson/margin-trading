// The campaign's configuration space (research/d1-downside-protection-campaign/PROTOCOL.md §4–§5): both D1 books with
// their existing genes, RC 1/RC 2 controls and the opt-in RC 3 mechanisms (A1 raw, T1V, A3, the re-entry restriction),
// independent values per book; Growth·VGT FIXED at N/original's phenotype (no Growth gene). It provides the API the
// NL0/P5-NS lane (src/d1dp-campaign/search.ts, derived from src/vg-l0-risk-envelope-pilot/search.ts) consumes —
// decode/encode, structures (the lane's protected strata), balanced protected screens, Latin-hypercube neighbourhoods,
// refinement moves, distance and patterns — over this genome.
//
// GENOME (one layout for every lane; inactive genes are dormant: never in the identity, never perturbed by mutation):
//   categorical (24): [fam GDX, fam VGT (A–D)] [gate GDX, gate VGT] [protective-stop activation GDX, VGT]
//                     per book (GDX, then VGT), 9 genes: A1 mode (off | raw | vol = T1V), A1 reference (clamp | full |
//                     market; raw only), A1 activation (next-session | entry-day), T1V method (ret | atr), A3 on, A3
//                     activation, restriction on, restriction method (adaptive | upCloses | sma | rebound | cooldown),
//                     restriction expiry on
//   ordinal (56):     [D1·GDX 8][D1·VGT 8][controls GDX 6][controls VGT 6] then per book 14 RC 3 genes: L, Q, k, n, z,
//                     e, N, S, D, U, upCloses, sma, cooldown, M
// Existing genes keep Assignment 3's boxes (Study 8's D1 box; d 30–250, hx 6–60 repaired ≥ hold + 3, g 10–150, K 1–4,
// r 100–1000 step 10, c 5–250); RC 3 genes take PROTOCOL.md Appendix A's frozen domains (Assignment 1, unchanged) and
// T1V's (MECHANISM_SPEC_T1V.md §5): n 10–60, z 5–50.
//
// IDENTITY. cfgId = RC 3's riskId3 (src/d1-risk-controls-rc3/config.ts), which equals RC 2's riskId2 / Priority 3's quadId
// for every configuration without an effective RC 3 control, so identical effective strategies share one identity across
// tracks (N/original = rc1-f1a8b57cb02455c3). Cfg.controls holds the NORMALIZED controls (inactive parameters dropped,
// relationship-inert settings — an early stop no tighter than an always-on protective stop — kept so the genome
// round-trips); the identity and the archive key canonicalize them.
import { Rng } from '../optimizer/rng.ts';
import { Sobol } from '../optimizer/sobol.ts';
import { latinOffsets } from '../study5-gdx-b5-three-etf/grid.ts';
import type { D1Grid } from '../vg-d1-growth-joint/books.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';
import { type Quad, d1Box, d1Radius } from '../vg-d1-growth-joint/space.ts';
import type { Config as GConfig } from '../growth140-vgt-stable/space.ts';
import {
  type BookStructure,
  type Cell,
  type CellId,
  type ControlKey,
  type CtlValues,
  type Family,
  adaptiveMargin,
  cellIdOf,
  cellOf,
  controlBox,
  controlKeys,
  families,
  protectedFamily
} from '../vg-l0-full-joint/space.ts';
import { gdxPlaceholder } from '../vg-l0-full-joint/nl0.ts';
import { canonicalConfig2, type RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import {
  type D1RiskControls3,
  type DeclineReference,
  type ReentryMethod,
  type RiskConfig3,
  type VolMethod,
  configErrors3,
  declineReferences,
  reentryMethods,
  riskEvalKey3,
  riskId3,
  volMethods
} from '../d1-risk-controls-rc3/config.ts';
import { type Sym, seedOf, symbols } from './context.ts';

export type { Cell, CellId, D1Grid, Family, GConfig, Quad, RiskConfig3 };
export { cellOf, families, symbols };
export type Resolution = 'coarse' | 'fine'; // kept for the lane's API: Growth is fixed, both resolutions are one grid

// ----- RC 3 gene boxes (Appendix A; T1V) -----

export const rcKeys = ['L', 'Q', 'k', 'n', 'z', 'e', 'N', 'S', 'D', 'U', 'up', 'sma', 'cool', 'M'] as const;
export type RcKey = (typeof rcKeys)[number];
export interface RcBox {
  min: number;
  max: number;
  radius: number; // neighbourhood radius in grid units (0: fixed in neighbourhoods)
  default: number; // the value a refinement move switching the mechanism ON uses (Assignment 1's representative points)
}

export const rcBox: Record<RcKey, RcBox> = {
  L: { min: 20, max: 100, radius: 10, default: 50 },
  Q: { min: 20, max: 150, radius: 10, default: 50 },
  k: { min: 1, max: 5, radius: 0, default: 2 },
  n: { min: 10, max: 60, radius: 5, default: 20 },
  z: { min: 5, max: 50, radius: 5, default: 20 },
  e: { min: 20, max: 100, radius: 10, default: 50 },
  N: { min: 1, max: 10, radius: 1, default: 3 },
  S: { min: 5, max: 120, radius: 10, default: 20 },
  D: { min: 10, max: 100, radius: 10, default: 30 },
  U: { min: 10, max: 80, radius: 10, default: 30 },
  up: { min: 1, max: 5, radius: 1, default: 2 },
  sma: { min: 3, max: 30, radius: 2, default: 10 },
  cool: { min: 1, max: 15, radius: 1, default: 5 },
  M: { min: 5, max: 250, radius: 10, default: 60 }
};
// the control values a refinement move switching a gate or a stop ON uses (A3's gateOnDefaults; d 8.0%, hx 30, g 4.0%)
export const ctlDefaults: Required<CtlValues> = { d: 80, hx: 30, g: 40, k: 2, r: 500, c: 60 };

export const a1Modes = ['off', 'raw', 'vol'] as const;
export type A1Mode = (typeof a1Modes)[number];

// ----- layout -----

const nD = d1Box.length; // 8
const nC = controlKeys.length; // 6
const nRc = rcKeys.length; // 14
export const famGene: Record<Sym, number> = { GDX: 0, VGT: 1 };
export const gateGene: Record<Sym, number> = { GDX: 2, VGT: 3 };
export const actGene: Record<Sym, number> = { GDX: 4, VGT: 5 };
const rcCatKeys = ['a1', 'ref', 'a1act', 'vm', 'a3', 'a3act', 'b', 'method', 'expiry'] as const;
export type RcCatKey = (typeof rcCatKeys)[number];
const rcCatLevels: Record<RcCatKey, number> = {
  a1: 3,
  ref: 3,
  a1act: 2,
  vm: 2,
  a3: 2,
  a3act: 2,
  b: 2,
  method: 5,
  expiry: 2
};
const nRcCat = rcCatKeys.length; // 9
export const rcCatOffset: Record<Sym, number> = { GDX: 6, VGT: 6 + nRcCat };
export const nCat = 6 + 2 * nRcCat; // 24
export const d1Offset: Record<Sym, number> = { GDX: nCat, VGT: nCat + nD };
export const ctlOffset: Record<Sym, number> = { GDX: nCat + 2 * nD, VGT: nCat + 2 * nD + nC };
export const rcNumOffset: Record<Sym, number> = { GDX: nCat + 2 * nD + 2 * nC, VGT: nCat + 2 * nD + 2 * nC + nRc };
export const nGenes = nCat + 2 * nD + 2 * nC + 2 * nRc; // 80
export const nNum = nGenes - nCat; // 56

export const catGene = (s: Sym, k: RcCatKey) => rcCatOffset[s] + rcCatKeys.indexOf(k);
export const rcGene = (s: Sym, k: RcKey) => rcNumOffset[s] + rcKeys.indexOf(k);
export const ctlGene = (s: Sym, k: ControlKey) => ctlOffset[s] + controlKeys.indexOf(k);

const ctlLevels = controlKeys.map((k) => Math.round((controlBox[k].max - controlBox[k].min) / controlBox[k].step) + 1);
const d1Levels = d1Box.map((b) => b.max - b.min + 1);
const rcLevels = rcKeys.map((k) => rcBox[k].max - rcBox[k].min + 1);
const catLevels = [4, 4, 2, 2, 2, 2, ...rcCatKeys.map((k) => rcCatLevels[k]), ...rcCatKeys.map((k) => rcCatLevels[k])];

export const levelsOf = (_res?: Resolution): number[] => [
  ...catLevels,
  ...d1Levels,
  ...d1Levels,
  ...ctlLevels,
  ...ctlLevels,
  ...rcLevels,
  ...rcLevels
];
export const geneKeys: string[] = [
  'fam.GDX',
  'fam.VGT',
  'gate.GDX',
  'gate.VGT',
  'act.GDX',
  'act.VGT',
  ...rcCatKeys.map((k) => `GDX.${k}`),
  ...rcCatKeys.map((k) => `VGT.${k}`),
  ...d1Box.map((b) => `GDX.${b.key}`),
  ...d1Box.map((b) => `VGT.${b.key}`),
  ...controlKeys.map((k) => `GDX.${k}`),
  ...controlKeys.map((k) => `VGT.${k}`),
  ...rcKeys.map((k) => `GDX.${k}`),
  ...rcKeys.map((k) => `VGT.${k}`)
];

if (geneKeys.length !== nGenes || levelsOf().length !== nGenes || nCat !== 24 || nGenes !== 80)
  throw new Error('the campaign genome layout is inconsistent');

const holdIndex = d1Box.findIndex((b) => b.key === 'maximumHoldDays');
const bufferIndex = d1Box.findIndex((b) => b.key === 'intradayLossBuffer');
const ctlValue = (k: ControlKey, idx: number) => controlBox[k].min + idx * controlBox[k].step;
const ctlIdx = (k: ControlKey, value: number) => {
  const idx = (value - controlBox[k].min) / controlBox[k].step;

  if (!Number.isInteger(idx) || idx < 0 || idx >= ctlLevels[controlKeys.indexOf(k)]!)
    throw new Error(`${k} = ${value} is off its grid`);
  return idx;
};
const rcValue = (k: RcKey, idx: number) => rcBox[k].min + idx;
const rcIdx = (k: RcKey, v: number) => {
  const idx = v - rcBox[k].min;

  if (!Number.isInteger(idx) || idx < 0 || idx >= rcLevels[rcKeys.indexOf(k)]!)
    throw new Error(`${k} = ${v} is outside the campaign domain`);
  return idx;
};

// ----- the RC 3 state of one book (decoded values) -----

export interface Rc3Book {
  a1: A1Mode;
  ref: DeclineReference;
  a1EntryDay: boolean;
  vm: VolMethod;
  a3: boolean;
  a3EntryDay: boolean;
  b: boolean;
  method: ReentryMethod;
  expiry: boolean;
  v: Record<RcKey, number>; // values in their own units (tenths, sessions)
}

const methodUses = (m: ReentryMethod): RcKey[] =>
  m === 'adaptive'
    ? ['D', 'U']
    : m === 'rebound'
      ? ['U']
      : m === 'upCloses'
        ? ['up']
        : m === 'sma'
          ? ['sma']
          : ['cool'];

// The RC 3 genes a book's state uses (genome indices): categorical genes that matter and ordinal genes.
const rcActive = (s: Sym, r: Rc3Book): { cat: number[]; num: number[] } => {
  const cat: number[] = [catGene(s, 'a1'), catGene(s, 'a3'), catGene(s, 'b')];
  const num: RcKey[] = [];

  if (r.a1 !== 'off') {
    num.push('L', 'k');
    if (r.a1 === 'raw') {
      cat.push(catGene(s, 'ref'));
      num.push('Q');
      if (r.ref !== 'full') cat.push(catGene(s, 'a1act'));
    } else {
      cat.push(catGene(s, 'vm'), catGene(s, 'a1act'));
      num.push('n', 'z');
    }
  }
  if (r.a3) {
    cat.push(catGene(s, 'a3act'));
    num.push('e', 'N');
  }
  if (r.b) {
    cat.push(catGene(s, 'method'));
    num.push('S', ...methodUses(r.method));
    if (r.method !== 'cooldown') {
      cat.push(catGene(s, 'expiry'));
      if (r.expiry) num.push('M');
    }
  }
  return { cat, num: num.map((k) => rcGene(s, k)) };
};

const d1Active = (s: Sym, b: BookStructure) => {
  const out: number[] = [];

  for (let i = 0; i < nD; i++)
    if (!(b.family === 'C' && (i === holdIndex || i === bufferIndex))) out.push(d1Offset[s] + i);
  return out;
};
const ctlActive = (s: Sym, b: BookStructure) => {
  const out: number[] = [];

  if (b.family !== 'A') out.push(ctlGene(s, 'd'));
  if (b.family === 'D') out.push(ctlGene(s, 'hx'), ctlGene(s, 'g'));
  if (b.gate) out.push(ctlGene(s, 'k'), ctlGene(s, 'r'), ctlGene(s, 'c'));
  return out;
};

// ----- configurations -----

export interface Cfg {
  cell: CellId; // the D1 families and gates (Assignment 3's cell id)
  d1: Record<Sym, D1Grid>;
  controls: RiskConfig3 | RiskConfig2 | null; // normalized (see IDENTITY); null: legacy
  g: GConfig; // Growth·VGT (fixed: N/original's)
}

const rc3Controls = (r: Rc3Book): Pick<D1RiskControls3, 'declineExit' | 'earlyStop' | 'reentry'> => {
  const out: Pick<D1RiskControls3, 'declineExit' | 'earlyStop' | 'reentry'> = {};
  const v = r.v;

  if (r.a1 === 'raw')
    out.declineExit = {
      mode: 'on',
      lossTenths: v.L,
      declineTenths: v.Q,
      lookbackSessions: v.k,
      reference: r.ref,
      ...(r.a1EntryDay && r.ref !== 'full' ? { activation: 'entry-day' as const } : {})
    };
  if (r.a1 === 'vol')
    out.declineExit = {
      mode: 'on',
      lossTenths: v.L,
      lookbackSessions: v.k,
      reference: 'clamp',
      scale: { method: r.vm, sessions: v.n, zTenths: v.z },
      ...(r.a1EntryDay ? { activation: 'entry-day' as const } : {})
    };
  if (r.a3)
    out.earlyStop = {
      mode: 'on',
      stopTenths: v.e,
      sessions: v.N,
      ...(r.a3EntryDay ? { activation: 'entry-day' as const } : {})
    };
  if (r.b) {
    const x: Record<string, unknown> = { mode: 'on', severityTenths: v.S, method: r.method };

    if (r.method === 'adaptive') {
      x.deeperTenths = v.D;
      x.reboundTenths = v.U;
    }
    if (r.method === 'rebound') x.reboundTenths = v.U;
    if (r.method === 'upCloses') x.upCloses = v.up;
    if (r.method === 'sma') x.smaSessions = v.sma;
    if (r.method === 'cooldown') x.cooldownSessions = v.cool;
    if (r.method !== 'cooldown' && r.expiry) x.maxSessions = v.M;
    out.reentry = x as D1RiskControls3['reentry'];
  }
  return out;
};

const hasRc3 = (r: Rc3Book) => r.a1 !== 'off' || r.a3 || r.b;

// The one constructor: a C book's inert D1 hold and buffer take their box minimum; the adaptive bound is repaired to
// ≥ hold + 3; an A book's activation is ignored; Growth is the fixed phenotype (passed through unchanged).
export const cfgOf = (
  cell: Cell,
  d1: Record<Sym, D1Grid>,
  ctl: Record<Sym, CtlValues>,
  entryDay: Record<Sym, boolean>,
  rc3: Record<Sym, Rc3Book>,
  g: GConfig
): Cfg => {
  const outD1 = {} as Record<Sym, D1Grid>;
  const books: Record<string, D1RiskControls3> = {};
  const any3 = symbols.some((s) => hasRc3(rc3[s]));

  for (const s of symbols) {
    const b = cell[s];
    const v = { ...d1[s] };

    if (b.family === 'C') {
      v.maximumHoldDays = d1Box[holdIndex]!.min;
      v.intradayLossBuffer = d1Box[bufferIndex]!.min;
    }
    outD1[s] = v;

    const c: D1RiskControls3 = {};
    const need = (k: ControlKey) => {
      const x = ctl[s][k];

      if (x === undefined) throw new Error(`control ${k} is required by the structure`);
      return x;
    };

    if (b.family !== 'A')
      c.protectiveStop = {
        mode: 'on',
        stopDistanceTenths: need('d'),
        ...(entryDay[s] && protectedFamily(b.family) ? { activation: 'entry-day' as const } : {})
      };
    if (b.family === 'C') c.hold = { mode: 'disabled' };
    if (b.family === 'D')
      c.hold = {
        mode: 'adaptive',
        extendedHoldDays: Math.max(need('hx'), v.maximumHoldDays + adaptiveMargin),
        progressTenths: need('g')
      };
    if (b.gate)
      c.declineGate = { mode: 'on', losses: need('k'), recoveryTenths: need('r'), maxBlockSessions: need('c') };
    Object.assign(c, rc3Controls(rc3[s]));
    if (Object.keys(c).length) books[`D1:${s}`] = c;
  }

  const controls = any3
    ? ({ version: 3, books } as RiskConfig3)
    : (canonicalConfig2({ version: 2, books } as RiskConfig2) as RiskConfig2 | null);

  if (controls) {
    const errors = configErrors3(controls);

    if (errors.length) throw new Error(`an invalid campaign configuration: ${errors.join('; ')}`);
  }
  return { cell: cell.id, d1: outD1, controls, g };
};

// ----- reading a configuration back -----

type AnyControls = D1RiskControls3 | undefined;
const bookOf = (cfg: Cfg, s: Sym): AnyControls => cfg.controls?.books[`D1:${s}`] as AnyControls;

export const controlValuesOf = (cfg: Cfg, s: Sym): CtlValues => {
  const c = bookOf(cfg, s);
  const out: CtlValues = {};

  if (c?.protectiveStop?.mode === 'on') out.d = c.protectiveStop.stopDistanceTenths;
  if (c?.hold?.mode === 'adaptive') {
    out.hx = c.hold.extendedHoldDays;
    out.g = c.hold.progressTenths;
  }
  if (c?.declineGate?.mode === 'on') {
    out.k = c.declineGate.losses;
    out.r = c.declineGate.recoveryTenths;
    out.c = c.declineGate.maxBlockSessions;
  }
  return out;
};
export const entryDayOf = (cfg: Cfg, s: Sym) => {
  const ps = bookOf(cfg, s)?.protectiveStop;

  return ps?.mode === 'on' && ps.activation === 'entry-day';
};

export const rc3Of = (cfg: Cfg, s: Sym): Rc3Book => {
  const c = bookOf(cfg, s);
  const v = Object.fromEntries(rcKeys.map((k) => [k, rcBox[k].default])) as Record<RcKey, number>;
  const de = c?.declineExit?.mode === 'on' ? c.declineExit : null;
  const es = c?.earlyStop?.mode === 'on' ? c.earlyStop : null;
  const re = c?.reentry?.mode === 'on' ? c.reentry : null;

  if (de) {
    v.L = de.lossTenths;
    v.k = de.lookbackSessions;
    if (de.scale) {
      v.n = de.scale.sessions;
      v.z = de.scale.zTenths;
    } else v.Q = de.declineTenths!;
  }
  if (es) {
    v.e = es.stopTenths;
    v.N = es.sessions;
  }
  if (re) {
    v.S = re.severityTenths;
    if (re.deeperTenths !== undefined) v.D = re.deeperTenths;
    if (re.reboundTenths !== undefined) v.U = re.reboundTenths;
    if (re.upCloses !== undefined) v.up = re.upCloses;
    if (re.smaSessions !== undefined) v.sma = re.smaSessions;
    if (re.cooldownSessions !== undefined) v.cool = re.cooldownSessions;
    if (re.maxSessions !== undefined) v.M = re.maxSessions;
  }
  return {
    a1: !de ? 'off' : de.scale ? 'vol' : 'raw',
    ref: de && !de.scale ? de.reference : 'clamp',
    a1EntryDay: de?.activation === 'entry-day',
    vm: de?.scale?.method ?? 'ret',
    a3: Boolean(es),
    a3EntryDay: es?.activation === 'entry-day',
    b: Boolean(re),
    method: re?.method ?? 'adaptive',
    expiry: re?.maxSessions !== undefined,
    v
  };
};

export const cellOfControls = (controls: Cfg['controls']): CellId => {
  const of = (s: Sym): BookStructure => {
    const c = controls?.books[`D1:${s}`] as AnyControls;
    const stop = c?.protectiveStop?.mode === 'on';
    const family: Family = !stop ? 'A' : c?.hold?.mode === 'disabled' ? 'C' : c?.hold?.mode === 'adaptive' ? 'D' : 'B';

    if (!stop && c?.hold && c.hold.mode !== 'legacy')
      throw new Error('a hold policy without the stop is outside the A–D families');
    return { family, gate: c?.declineGate?.mode === 'on' };
  };

  return cellIdOf(of('GDX'), of('VGT'));
};

// ----- decode / encode -----

const rcOfGenome = (g: readonly number[], s: Sym): Rc3Book => {
  const c = (k: RcCatKey) => g[catGene(s, k)]!;

  return {
    a1: a1Modes[c('a1')]!,
    ref: declineReferences[c('ref')]!,
    a1EntryDay: c('a1act') === 1,
    vm: volMethods[c('vm')]!,
    a3: c('a3') === 1,
    a3EntryDay: c('a3act') === 1,
    b: c('b') === 1,
    method: reentryMethods[c('method')]!,
    expiry: c('expiry') === 1,
    v: Object.fromEntries(rcKeys.map((k) => [k, rcValue(k, g[rcGene(s, k)]!)])) as Record<RcKey, number>
  };
};

export const decode = (g: readonly number[], _res: Resolution = 'fine', growth: GConfig = fixedGrowth()): Cfg => {
  const fam = (s: Sym) => families[g[famGene[s]]!]!;
  const cell = cellOf(
    cellIdOf({ family: fam('GDX'), gate: g[gateGene.GDX] === 1 }, { family: fam('VGT'), gate: g[gateGene.VGT] === 1 })
  );
  const d1 = {} as Record<Sym, D1Grid>;
  const ctl = {} as Record<Sym, CtlValues>;
  const act = {} as Record<Sym, boolean>;
  const rc3 = {} as Record<Sym, Rc3Book>;

  for (const s of symbols) {
    d1[s] = Object.fromEntries(d1Box.map((b, i) => [b.key, b.min + g[d1Offset[s] + i]!])) as unknown as D1Grid;
    ctl[s] = Object.fromEntries(controlKeys.map((k) => [k, ctlValue(k, g[ctlGene(s, k)]!)])) as CtlValues;
    act[s] = g[actGene[s]] === 1;
    rc3[s] = rcOfGenome(g, s);
  }

  return cfgOf(cell, d1, ctl, act, rc3, growth);
};

const dormantCtl = (k: ControlKey) => ctlIdx(k, ctlDefaults[k]);
const dormantRc = (k: RcKey) => rcIdx(k, rcBox[k].default);

// The genome of a configuration. Inactive genes take `dormant`'s values when given (a parent's or a seed's genome), else
// the defaults (the representative mechanism points; index 0 for the D1 hold and buffer of a C book).
export const encode = (cfg: Cfg, _res: Resolution = 'fine', dormant?: readonly number[]): number[] => {
  const cell = cellOf(cfg.cell);
  const out = new Array<number>(nGenes).fill(0);

  for (const s of symbols) {
    const b = cell[s];
    const r = rc3Of(cfg, s);
    const active = rcActive(s, r);
    const catA = new Set(active.cat);
    const numA = new Set(active.num);

    out[famGene[s]] = families.indexOf(b.family);
    out[gateGene[s]] = b.gate ? 1 : 0;
    out[actGene[s]] = protectedFamily(b.family) ? (entryDayOf(cfg, s) ? 1 : 0) : (dormant?.[actGene[s]] ?? 0);

    const d1A = new Set(d1Active(s, b));

    d1Box.forEach((box, i) => {
      const at = d1Offset[s] + i;

      out[at] = d1A.has(at) ? cfg.d1[s][box.key] - box.min : (dormant?.[at] ?? 0);
    });

    const cA = new Set(ctlActive(s, b));
    const v = controlValuesOf(cfg, s);

    controlKeys.forEach((k) => {
      const at = ctlGene(s, k);

      out[at] = cA.has(at) ? ctlIdx(k, v[k]!) : (dormant?.[at] ?? dormantCtl(k));
    });

    const cat: Record<RcCatKey, number> = {
      a1: a1Modes.indexOf(r.a1),
      ref: declineReferences.indexOf(r.ref),
      a1act: r.a1EntryDay ? 1 : 0,
      vm: volMethods.indexOf(r.vm),
      a3: r.a3 ? 1 : 0,
      a3act: r.a3EntryDay ? 1 : 0,
      b: r.b ? 1 : 0,
      method: reentryMethods.indexOf(r.method),
      expiry: r.expiry ? 1 : 0
    };

    for (const k of rcCatKeys) {
      const at = catGene(s, k);

      out[at] = catA.has(at) ? cat[k] : (dormant?.[at] ?? cat[k]);
    }
    for (const k of rcKeys) {
      const at = rcGene(s, k);

      out[at] = numA.has(at) ? rcIdx(k, r.v[k]) : (dormant?.[at] ?? dormantRc(k));
    }
  }

  return out;
};

// The active ordinal genes of a decoded configuration (mutation, distance, coverage).
export const activeOrdinal = (cfg: Cfg): number[] => {
  const cell = cellOf(cfg.cell);
  const out: number[] = [];

  for (const s of symbols)
    out.push(...d1Active(s, cell[s]), ...ctlActive(s, cell[s]), ...rcActive(s, rc3Of(cfg, s)).num);
  return out.sort((a, b) => a - b);
};

// ----- identity -----

let growthFixed: GConfig | null = null;

// The campaign's Growth·VGT (N/original's phenotype 134e40dc8739b464); set once by the runner from the pinned subject.
export const setFixedGrowth = (g: GConfig) => {
  if (growthFixed && JSON.stringify(growthFixed) !== JSON.stringify(g))
    throw new Error('the fixed Growth·VGT cannot change');
  growthFixed = g;
};
export const fixedGrowth = (): GConfig => {
  if (!growthFixed) throw new Error('the campaign Growth·VGT is not set (setFixedGrowth)');
  return growthFixed;
};

export const quadOf = (cfg: Cfg): Quad => ({ d1: cfg.d1, g: { GDX: gdxPlaceholder(), VGT: cfg.g }, first: 'D1' });
export const cfgId = (cfg: Cfg) => riskId3(quadOf(cfg), cfg.controls);
export const evalKeyOf = (door: string, cfg: Cfg, o: EvalOptions) => riskEvalKey3(door, quadOf(cfg), o, cfg.controls);
export const sameCfg = (a: Cfg, b: Cfg) => cfgId(a) === cfgId(b);
export const canonicalCfg = (cfg: Cfg): Cfg => decode(encode(cfg), 'fine', cfg.g);

// ----- patterns (coverage, promotion shares, shortlist slots, triggers) -----

export const kPatternOf = (cfg: Cfg) =>
  symbols
    .map((s) => {
      const k = controlValuesOf(cfg, s).k;

      return k === undefined ? '' : `${s}K${k}`;
    })
    .filter(Boolean)
    .join('/');
export const actPatternOf = (cfg: Cfg) =>
  symbols
    .filter((s) => protectedFamily(cellOf(cfg.cell)[s].family))
    .map((s) => `${s}${entryDayOf(cfg, s) ? 'e' : 'n'}`)
    .join('/');
export const controlPatternOf = (cfg: Cfg) => [kPatternOf(cfg), actPatternOf(cfg)].filter(Boolean).join('|');
// the RC 3 mechanisms of each book, e.g. "GDX:A1c.n+Bsma|VGT:-"
export const mechPatternOf = (cfg: Cfg) =>
  symbols
    .map((s) => {
      const r = rc3Of(cfg, s);
      const parts: string[] = [];

      if (r.a1 === 'raw') parts.push(`A1${r.ref[0]}.${r.a1EntryDay && r.ref !== 'full' ? 'e' : 'n'}`);
      if (r.a1 === 'vol') parts.push(`V${r.vm}.${r.a1EntryDay ? 'e' : 'n'}`);
      if (r.a3) parts.push(`A3.${r.a3EntryDay ? 'e' : 'n'}`);
      if (r.b) parts.push(`B${r.method}${r.method !== 'cooldown' && r.expiry ? '+M' : ''}`);
      return `${s}:${parts.join('+') || '-'}`;
    })
    .join('|');
export const gatePatternOf = (cfg: Cfg) => `G${cellOf(cfg.cell).GDX.gate ? 1 : 0}V${cellOf(cfg.cell).VGT.gate ? 1 : 0}`;
export const classKeyOf = (cfg: Cfg) => `${cfg.cell}|${controlPatternOf(cfg) || '-'}|${mechPatternOf(cfg)}`;

// ----- distance: normalized L∞ over the active numeric coordinates; 1 across cells or categorical patterns -----

export const cfgDistance = (a: Cfg, b: Cfg) => {
  if (a.cell !== b.cell || actPatternOf(a) !== actPatternOf(b) || mechPatternOf(a) !== mechPatternOf(b)) return 1;

  const cell = cellOf(a.cell);
  let d = 0;

  for (const s of symbols) {
    for (const i of d1Active(s, cell[s])) {
      const box = d1Box[i - d1Offset[s]]!;

      d = Math.max(d, Math.abs(a.d1[s][box.key] - b.d1[s][box.key]) / (box.max - box.min));
    }

    const va = controlValuesOf(a, s);
    const vb = controlValuesOf(b, s);

    for (const k of controlKeys)
      if (va[k] !== undefined && vb[k] !== undefined)
        d = Math.max(d, Math.abs(va[k]! - vb[k]!) / (controlBox[k].max - controlBox[k].min));

    const ra = rc3Of(a, s);
    const rb = rc3Of(b, s);

    for (const i of rcActive(s, ra).num) {
      const k = rcKeys[i - rcNumOffset[s]]!;

      d = Math.max(d, Math.abs(ra.v[k] - rb.v[k]) / Math.max(1, rcBox[k].max - rcBox[k].min));
    }
  }

  return d;
};

// ----- structures: a lane's protected stratum -----
//
// fixed       gene → value (pinned; never varied)
// allowed     gene → the values the gene may take (a free gene restricted to a subset; repaired by allowed[v mod len])
// atLeastOne  groups of genes of which at least one must take a value in `on` (e.g. "A1 on at least one book"); a genome
//             violating a group is repaired deterministically: the gene genes[(Σ genome) mod |genes|] takes on[0]
// factors     the protected screen factors: each screen position takes one combination of their values, balanced
//             (Assignment 3's strata sequence: full cycles, then a greedy marginal/pairwise-balanced remainder)
// asymmetric  (T7) two genes that must DIFFER on every 4th screen position (protected asymmetric exploration)
// asymmetric2 (T7V, revision 2) a second such pair, applied on the positions i ≡ 2 (mod 4) (the first pair keeps i ≡ 0),
//             so the T1V method pair and the restriction-method pair each receive their own protected quarter; a
//             structure without it screens exactly as before

export interface Factor {
  name: string;
  gene: number;
  values: readonly number[];
}

export interface Structure {
  id: string;
  track: string;
  description: string;
  fixed: ReadonlyMap<number, number>;
  allowed: ReadonlyMap<number, readonly number[]>;
  atLeastOne: readonly { name: string; genes: readonly number[]; on: readonly number[] }[];
  factors: readonly Factor[];
  asymmetric?: readonly [number, number];
  asymmetric2?: readonly [number, number];
}

export const pinnedOfStructure = (st: Structure): Set<number> => new Set(st.fixed.keys());

const valueIn = (v: number, xs: readonly number[]) => xs.includes(v);

export const pinStructure = (g: number[], st: Structure): number[] => {
  for (const [i, v] of st.fixed) g[i] = v;
  for (const [i, xs] of st.allowed) if (!valueIn(g[i]!, xs)) g[i] = xs[g[i]! % xs.length]!;
  for (const grp of st.atLeastOne)
    if (!grp.genes.some((i) => valueIn(g[i]!, grp.on))) {
      const sum = g.reduce((a, x) => a + x, 0);

      g[grp.genes[sum % grp.genes.length]!] = grp.on[0]!;
    }
  return g;
};

export const inStructure = (g: readonly number[], st: Structure) =>
  [...st.fixed].every(([i, v]) => g[i] === v) &&
  [...st.allowed].every(([i, xs]) => valueIn(g[i]!, xs)) &&
  st.atLeastOne.every((grp) => grp.genes.some((i) => valueIn(g[i]!, grp.on)));

const strataCache = new Map<string, number[][]>();

// the factor levels of each of n screen positions (deterministic; independent of the seeds)
export const strataSequence = (st: Structure, n: number): number[][] => {
  const key = `${st.id}|${n}`;
  const hit = strataCache.get(key);

  if (hit) return hit;

  const fs = st.factors;
  const P = fs.reduce((a, f) => a * f.values.length, 1);
  const levelsOfStratum = (t: number) => {
    const out: number[] = [];
    let x = t;

    for (const f of fs) {
      out.push(x % f.values.length);
      x = Math.floor(x / f.values.length);
    }
    return out;
  };

  if (P > 4096) throw new Error(`${st.id}: ${P} protected strata exceed the bound 4,096`);

  const lv = Array.from({ length: P }, (_v, t) => levelsOfStratum(t));
  const seq: number[][] = [];

  for (let c = 0; c < Math.floor(n / P); c++) for (let t = 0; t < P; t++) seq.push(lv[t]!);

  const marg = fs.map((f) => new Array<number>(f.values.length).fill(0));
  const pair = new Map<string, number>();
  const pairKey = (a: number, la: number, b: number, lb: number) => `${a}:${la}|${b}:${lb}`;
  const used = new Set<number>();

  for (let k = 0; k < n % P; k++) {
    let best = -1;
    let bestM = Infinity;
    let bestP = Infinity;

    for (let t = 0; t < P; t++) {
      if (used.has(t)) continue;

      const l = lv[t]!;
      const m = l.reduce((a, x, f) => a + marg[f]![x]!, 0);
      let pp = 0;

      for (let a = 0; a < fs.length; a++)
        for (let b = a + 1; b < fs.length; b++) pp += pair.get(pairKey(a, l[a]!, b, l[b]!)) ?? 0;
      if (m < bestM || (m === bestM && pp < bestP)) {
        best = t;
        bestM = m;
        bestP = pp;
      }
    }

    used.add(best);
    seq.push(lv[best]!);

    const l = lv[best]!;

    l.forEach((x, f) => marg[f]![x]!++);
    for (let a = 0; a < fs.length; a++)
      for (let b = a + 1; b < fs.length; b++)
        pair.set(pairKey(a, l[a]!, b, l[b]!), (pair.get(pairKey(a, l[a]!, b, l[b]!)) ?? 0) + 1);
  }

  strataCache.set(key, seq);
  if (strataCache.size > 512) strataCache.delete(strataCache.keys().next().value!);
  return seq;
};

// Screen position i of an n-proposal screen: the structure, then the position's protected factor levels, the asymmetric
// share, then the structure again (its repairs never touch a factor gene: factors take allowed values only).
export const pinStratum = (g: number[], st: Structure, i: number, n: number): number[] => {
  pinStructure(g, st);

  const seq = strataSequence(st, n);
  const l = seq[i % seq.length]!;

  st.factors.forEach((f, j) => (g[f.gene] = f.values[l[j]!]!));

  const differ = ([a, b]: readonly [number, number]) => {
    if (g[a] === g[b]) {
      const xs = st.allowed.get(b) ?? Array.from({ length: levelsOf()[b]! }, (_v, x) => x);

      g[b] = xs[(xs.indexOf(g[b]!) + 1) % xs.length]!;
    }
  };

  if (st.asymmetric && i % 4 === 0) differ(st.asymmetric);
  if (st.asymmetric2 && i % 4 === 2) differ(st.asymmetric2);
  return pinStructure(g, st);
};

// ----- quasi-random screens (Latin supercube of scrambled Sobol blocks of ≤ 16 genes; NL0's construction) -----

export const screenGenomes = (n: number, _res: Resolution, ...labels: (string | number)[]): number[][] => {
  const levels = levelsOf();
  const blocks: number[] = [];

  for (let left = nGenes; left > 0; left -= 16) blocks.push(Math.min(16, left));

  const columns = blocks.map((dims, b) => {
    const sobol = new Sobol({ dimensions: dims, scramble: { seed: seedOf(...labels, 'block', b) } });
    const points = Array.from({ length: n }, () => sobol.next());

    if (b > 0) {
      const rng = Rng.from(...seedOf(...labels, 'permute', b));

      for (let i = n - 1; i > 0; i--) {
        const k = rng.int(i + 1);

        [points[i], points[k]] = [points[k]!, points[i]!];
      }
    }

    return points;
  });

  return Array.from({ length: n }, (_v, i) => {
    const u = columns.flatMap((c) => c[i]!);

    return u.map((x, gene) => Math.min(levels[gene]! - 1, Math.floor(x * levels[gene]!)));
  });
};

// ----- neighbourhoods (the P5-NS instrument extended to the RC 3 genes) -----
//
// A family = n Latin-hypercube rows of u ∈ [−1, 1] over the 56 numeric columns (common random numbers across a cutoff's
// centres). A neighbour moves every ACTIVE numeric input of the scope by round(u × scale × radius) grid units (D1: Study
// 8's N1; controls: Assignment 3's radii, K fixed; RC 3: L, Q ±10, k fixed, n ±5, z ±5, e ±10, N ±1, S, D, U ±10,
// upCloses ±1, sma ±2, cooldown ±1, M ±10), clipped to its box widened to include the centre; categorical inputs
// (families, gates, activations, mechanism switches, methods, references) stay fixed; the adaptive bound is repaired;
// duplicates of the centre or of earlier rows are dropped.

export type Scope = 'joint' | 'd1' | 'controls';

export interface NFamily {
  name: string;
  n: number;
  labels: (string | number)[];
  scope?: Scope;
  scale?: number;
}

const unitCol = {
  d1: { GDX: 0, VGT: nD },
  ctl: { GDX: 2 * nD, VGT: 2 * nD + nC },
  rc: { GDX: 2 * nD + 2 * nC, VGT: 2 * nD + 2 * nC + nRc }
};
export const unitColumns = nNum; // 56
const unitCache = new Map<string, number[][]>();

export const unitsOf = (n: number, labels: (string | number)[]) => {
  const key = `${n}|${labels.join('|')}`;
  let units = unitCache.get(key);

  if (!units) {
    units = latinOffsets(n, unitColumns, new Rng(seedOf('nbhd', ...labels)));
    unitCache.set(key, units);
    if (unitCache.size > 256) unitCache.delete(unitCache.keys().next().value!);
  }

  return units;
};

export interface NeighbourPoint {
  cfg: Cfg;
  id: string;
  clipped: number;
}

const clipInt = (lo0: number, hi0: number, centre: number, v: number) => {
  const lo = Math.min(lo0, centre);
  const hi = Math.max(hi0, centre);

  return v < lo ? { v: lo, clipped: true } : v > hi ? { v: hi, clipped: true } : { v, clipped: false };
};

export const neighbourhood = (
  centre: Cfg,
  family: NFamily,
  units = unitsOf(family.n, family.labels)
): NeighbourPoint[] => {
  const cell = cellOf(centre.cell);
  const scope = family.scope ?? 'joint';
  const scale = family.scale ?? 1;
  const moveD1 = scope === 'joint' || scope === 'd1';
  const moveCtl = scope === 'joint' || scope === 'controls';
  const v0 = { GDX: controlValuesOf(centre, 'GDX'), VGT: controlValuesOf(centre, 'VGT') };
  const act = { GDX: entryDayOf(centre, 'GDX'), VGT: entryDayOf(centre, 'VGT') };
  const r0 = { GDX: rc3Of(centre, 'GDX'), VGT: rc3Of(centre, 'VGT') };
  const seen = new Set<string>([cfgId(centre)]);
  const out: NeighbourPoint[] = [];

  for (const u of units) {
    let clipped = 0;
    const d1 = { GDX: { ...centre.d1.GDX }, VGT: { ...centre.d1.VGT } };
    const ctl = { GDX: { ...v0.GDX }, VGT: { ...v0.VGT } };
    const rc = { GDX: { ...r0.GDX, v: { ...r0.GDX.v } }, VGT: { ...r0.VGT, v: { ...r0.VGT.v } } };

    for (const s of symbols) {
      if (moveD1)
        for (const i of d1Active(s, cell[s])) {
          const k = i - d1Offset[s];
          const box = d1Box[k]!;
          const c = clipInt(
            box.min,
            box.max,
            centre.d1[s][box.key],
            centre.d1[s][box.key] + Math.round(u[unitCol.d1[s] + k]! * scale * d1Radius[box.key])
          );

          d1[s][box.key] = c.v;
          if (c.clipped) clipped++;
        }

      if (moveCtl) {
        for (const i of ctlActive(s, cell[s])) {
          const j = i - ctlOffset[s];
          const key = controlKeys[j]!;
          const box = controlBox[key];

          if (box.radius === 0) continue;

          const idx0 = ctlIdx(key, v0[s][key]!);
          const c = clipInt(0, ctlLevels[j]! - 1, idx0, idx0 + Math.round(u[unitCol.ctl[s] + j]! * scale * box.radius));

          ctl[s][key] = ctlValue(key, c.v);
          if (c.clipped) clipped++;
        }
        for (const i of rcActive(s, r0[s]).num) {
          const j = i - rcNumOffset[s];
          const key = rcKeys[j]!;
          const box = rcBox[key];

          if (box.radius === 0) continue;

          const c = clipInt(
            box.min,
            box.max,
            r0[s].v[key],
            r0[s].v[key] + Math.round(u[unitCol.rc[s] + j]! * scale * box.radius)
          );

          rc[s].v[key] = c.v;
          if (c.clipped) clipped++;
        }
      }
    }

    let cfg: Cfg;

    try {
      cfg = cfgOf(cell, d1, ctl, act, rc, centre.g);
    } catch {
      continue; // an invalid perturbation is not a neighbour (none expected: the boxes keep every constraint)
    }

    const id = cfgId(cfg);

    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ cfg, id, clipped });
  }

  return out;
};

// The number of active numeric inputs a scope moves (dimension disclosure).
export const activeInputs = (cfg: Cfg, scope: Scope = 'joint') => {
  const cell = cellOf(cfg.cell);
  let n = 0;

  for (const s of symbols) {
    if (scope === 'joint' || scope === 'd1') n += d1Active(s, cell[s]).length;
    if (scope === 'joint' || scope === 'controls') {
      n += ctlActive(s, cell[s]).filter((i) => controlBox[controlKeys[i - ctlOffset[s]]!].radius > 0).length;
      n += rcActive(s, rc3Of(cfg, s)).num.filter((i) => rcBox[rcKeys[i - rcNumOffset[s]]!].radius > 0).length;
    }
  }
  return n;
};

// ----- refinement moves: every active numeric gene with a radius by ±R/2 and ±R grid units (K and k ± 1), each protected
// book's stop activation, each active A1/A3 activation switched, and — when the lane's structure leaves them free — each
// gate (ON with the control defaults), each RC 3 switch (ON with the representative defaults), method, reference, T1V
// method and expiry changed to every other allowed value. Families never move (as Assignment 3's cells). Every move stays
// in the structure (checked on the genome), is de-duplicated and excludes the centre. -----

export const maxMoves = 230;

export const movesOf = (c: Cfg, o: { structure?: Structure } = {}): Cfg[] => {
  const out = new Map<string, Cfg>();
  const self = cfgId(c);
  const g0 = encode(c);
  const levels = levelsOf();
  const addGenome = (g: number[]) => {
    if (o.structure && !inStructure(g, o.structure)) return;
    try {
      const m = decode(g, 'fine', c.g);
      const id = cfgId(m);

      if (id !== self && !out.has(id)) out.set(id, m);
    } catch {
      // an invalid move is not a move
    }
  };
  const steps = (R: number) => (R === 0 ? [1] : [...new Set([0.5, 1].map((f) => Math.max(1, Math.round(f * R))))]);
  const radiusOf = (i: number): number => {
    for (const s of symbols) {
      if (i >= d1Offset[s] && i < d1Offset[s] + nD) return d1Radius[d1Box[i - d1Offset[s]]!.key];
      if (i >= ctlOffset[s] && i < ctlOffset[s] + nC) return controlBox[controlKeys[i - ctlOffset[s]]!].radius;
      if (i >= rcNumOffset[s] && i < rcNumOffset[s] + nRc) return rcBox[rcKeys[i - rcNumOffset[s]]!].radius;
    }
    throw new Error(`gene ${i} is not ordinal`);
  };

  for (const i of activeOrdinal(c))
    for (const step of steps(radiusOf(i)))
      for (const sign of [-1, 1]) {
        const v = g0[i]! + sign * step;

        if (v >= 0 && v < levels[i]!) {
          const g = [...g0];

          g[i] = v;
          addGenome(g);
        }
      }

  const cell = cellOf(c.cell);
  const fixed = o.structure?.fixed ?? new Map<number, number>();
  const categorical: number[] = [];

  for (const s of symbols) {
    const r = rc3Of(c, s);

    if (protectedFamily(cell[s].family)) categorical.push(actGene[s]);
    if (r.a1 !== 'off' && !(r.a1 === 'raw' && r.ref === 'full')) categorical.push(catGene(s, 'a1act'));
    if (r.a3) categorical.push(catGene(s, 'a3act'));
    categorical.push(gateGene[s], catGene(s, 'a1'), catGene(s, 'a3'), catGene(s, 'b'));
    if (r.a1 === 'raw') categorical.push(catGene(s, 'ref'));
    if (r.a1 === 'vol') categorical.push(catGene(s, 'vm'));
    if (r.b) categorical.push(catGene(s, 'method'), ...(r.method !== 'cooldown' ? [catGene(s, 'expiry')] : []));
  }

  for (const i of new Set(categorical)) {
    if (fixed.has(i)) continue;

    const xs = o.structure?.allowed.get(i) ?? Array.from({ length: levels[i]! }, (_v, x) => x);

    for (const x of xs) {
      if (x === g0[i]) continue;

      const g = [...g0];

      g[i] = x;
      addGenome(g);
    }
  }

  const moves = [...out.values()];

  if (moves.length > maxMoves) throw new Error(`${moves.length} refinement moves exceed the bound ${maxMoves}`);
  return moves;
};

// ----- seeds: a fixed phenotype's D1 pair and RC 1/RC 2 controls as a genome (RC 3 OFF) -----

export const genomeOfPhenotype = (quad: Quad, controls: RiskConfig2 | null): number[] => {
  const cfg: Cfg = { cell: cellOfControls(controls), d1: quad.d1 as Record<Sym, D1Grid>, controls, g: quad.g.VGT };

  return encode(cfg);
};
