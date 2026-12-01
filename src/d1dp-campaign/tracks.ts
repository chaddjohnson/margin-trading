// The campaign's tracks and protected strata (PROTOCOL.md §5), each a Structure over the campaign genome (space.ts). Every
// stratum jointly searches the existing D1 genes and RC 1/RC 2 controls of BOTH books (families A–D, gates, activations
// free unless T0's stratum restricts them) plus its track's mechanisms; a mechanism a stratum does not use is pinned OFF
// on that book with all its parameters (never varied). Growth·VGT is fixed outside the genome.
//
//   T0   3 strata  existing genome only (all RC 3 OFF): (a) both books family A (gates free), (b) both books a protective-
//                  stop family B/C/D, (c) families free with the decline gate ON on at least one book
//   T1   9 strata  raw A1 ON on GDX / VGT / both × reference clamp / full / market (activation free, protected)
//   T1V  8 strata  T1V ON on GDX / VGT / both × method ret / atr, plus the two asymmetric pairs (activation protected)
//   T3   3 strata  A3 ON on GDX / VGT / both (activation protected)
//   T4   3 strata  restriction 'adaptive' ON on GDX / VGT / both (expiry free; the decline gate free: extension and
//                  replacement both reachable)
//   T5   9 strata  restriction upCloses / sma / rebound × ON on GDX / VGT / both (each method pinned)
//   T6   3 strata  restriction 'cooldown' ON on GDX / VGT / both
//   T7   7 strata  presence patterns A1, A3, B, A1+B, A3+B, A1+A3+B, A1+A3 (each present mechanism ON on at least one book,
//                  per-book switches free; raw A1 reference and the restriction method free per book, with protected
//                  asymmetric method exploration; absent mechanisms OFF); the all-OFF corner is T0
// T2 (the conventional protective stop 3–25%, both activations) is consolidated into T0: its genes are T0's.
//
// REVISION 2 (research/d1-downside-protection-campaign/AMENDMENTS.md AM1, the user's Assignment 3 brief §3–§4; before any
// campaign search). The campaign runs the REVISION-2 strata (campaignStructures()):
//   T0   4 strata, mutually exclusive and collectively exhaustive over the existing (no-RC 3) D1 architecture by
//        protective-stop presence: neither book a stop (A, A), VGT-only stop (A, B/C/D), GDX-only stop (B/C/D, A), both
//        stops (B/C/D, B/C/D); in every stratum both decline gates free and protected (all four gate combinations), every
//        stop book's family B/C/D and stop activation protected, all RC 3 / T1V OFF; ids T0/r2-*
//   T1, T1V, T3, T4, T5, T6, T7   unchanged (the same Structure objects as revision 1)
//   T7V  4 CONDITIONAL strata (run at a cutoff only when that cutoff's sealed T7V trigger fired, PROTOCOL_R2.md §5):
//        T7's raw-A1-containing presence patterns with the volatility-normalized A1 (T1V, reference clamp) in place of raw
//        A1: V, V+B, V+A3, V+A3+B (each present mechanism ON on at least one book; per-book switches free; T1V method free per
//        book with protected asymmetric method exploration on every 4th screen position; the restriction method free per
//        book with its own protected asymmetric quarter; activations free; raw A1 never reachable)
// structures() stays the FROZEN revision-1 list (45 strata, T0/a-legacy, T0/b-stops, T0/c-gated): it is what Assignment 2's
// pilot and GPU Phase 10's sealed subject sets (src/gpu-phase10/subjects.ts, pinned by that study's freeze) were built
// from, so its content never changes. structureOf resolves both revisions' ids (they are disjoint).
import { reentryMethods } from '../d1-risk-controls-rc3/config.ts';
import {
  type Factor,
  type RcKey,
  type Structure,
  actGene,
  catGene,
  famGene,
  gateGene,
  levelsOf,
  rcBox,
  rcGene,
  rcKeys,
  ctlGene
} from './space.ts';
import { type Sym, symbols } from './context.ts';

export const trackIds = ['T0', 'T1', 'T1V', 'T3', 'T4', 'T5', 'T6', 'T7', 'T7V'] as const;
export type TrackId = (typeof trackIds)[number];
// revision 1's tracks (structures()); revision 2 adds the conditional T7V
export const trackIdsRev1 = ['T0', 'T1', 'T1V', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
// the conditional tracks (revision 2): a cutoff runs them only after its sealed trigger record says so (t7v.ts)
export const conditionalTracks: readonly TrackId[] = ['T7V'];
export const unconditionalTracks: readonly TrackId[] = trackIds.filter((t) => !conditionalTracks.includes(t));
export const isConditional = (t: TrackId) => conditionalTracks.includes(t);

type Mech = 'A1' | 'V' | 'A3' | 'B';
type Pattern = 'GDX' | 'VGT' | 'both';
const patterns: readonly Pattern[] = ['GDX', 'VGT', 'both'];
const booksOf = (p: Pattern): Sym[] => (p === 'both' ? ['GDX', 'VGT'] : [p]);

const A1_NUM: RcKey[] = ['L', 'Q', 'k', 'n', 'z'];
const A3_NUM: RcKey[] = ['e', 'N'];
const B_NUM: RcKey[] = ['S', 'D', 'U', 'up', 'sma', 'cool', 'M'];
const defaultIdx = (k: RcKey) => rcBox[k].default - rcBox[k].min;
const method = (m: (typeof reentryMethods)[number]) => reentryMethods.indexOf(m);

class Builder {
  readonly fixed = new Map<number, number>();
  readonly allowed = new Map<number, readonly number[]>();
  readonly atLeastOne: Structure['atLeastOne'][number][] = [];
  readonly factors: Factor[] = [];
  asymmetric?: readonly [number, number];
  asymmetric2?: readonly [number, number];

  fix(gene: number, v: number) {
    this.fixed.set(gene, v);
    return this;
  }
  fixNum(s: Sym, keys: readonly RcKey[]) {
    for (const k of keys) this.fix(rcGene(s, k), defaultIdx(k));
    return this;
  }
  // a mechanism OFF on a book, its categorical sub-genes and parameters pinned
  off(s: Sym, m: Mech) {
    if (m === 'A1' || m === 'V')
      this.fix(catGene(s, 'a1'), 0)
        .fix(catGene(s, 'ref'), 0)
        .fix(catGene(s, 'a1act'), 0)
        .fix(catGene(s, 'vm'), 0)
        .fixNum(s, A1_NUM);
    if (m === 'A3') this.fix(catGene(s, 'a3'), 0).fix(catGene(s, 'a3act'), 0).fixNum(s, A3_NUM);
    if (m === 'B')
      this.fix(catGene(s, 'b'), 0).fix(catGene(s, 'method'), 0).fix(catGene(s, 'expiry'), 0).fixNum(s, B_NUM);
    return this;
  }
  allOff(s: Sym) {
    return this.off(s, 'A1').off(s, 'A3').off(s, 'B');
  }
  factor(name: string, gene: number, values: readonly number[]) {
    this.factors.push({ name, gene, values });
    return this;
  }
  families() {
    for (const s of symbols) this.factor(`fam ${s}`, famGene[s], [0, 1, 2, 3]);
    return this;
  }
  build(id: string, track: TrackId, description: string): Structure {
    return {
      id,
      track,
      description,
      fixed: this.fixed,
      allowed: this.allowed,
      atLeastOne: this.atLeastOne,
      factors: this.factors,
      ...(this.asymmetric ? { asymmetric: this.asymmetric } : {}),
      ...(this.asymmetric2 ? { asymmetric2: this.asymmetric2 } : {})
    };
  }
}

const t0 = (): Structure[] => {
  const a = new Builder();

  for (const s of symbols) {
    a.allOff(s).fix(famGene[s], 0).fix(actGene[s], 0);
    for (const k of ['d', 'hx', 'g'] as const)
      a.fix(ctlGene(s, k), levelsOf()[ctlGene(s, k)]! > 0 ? dormantCtlIdx(k) : 0);
    a.factor(`gate ${s}`, gateGene[s], [0, 1]);
  }

  const b = new Builder();

  for (const s of symbols) {
    b.allOff(s);
    b.allowed.set(famGene[s], [1, 2, 3]);
  }
  for (const s of symbols) b.factor(`fam ${s}`, famGene[s], [1, 2, 3]);
  for (const s of symbols) b.factor(`act ${s}`, actGene[s], [0, 1]);
  for (const s of symbols) b.factor(`gate ${s}`, gateGene[s], [0, 1]);

  const c = new Builder();

  for (const s of symbols) c.allOff(s);
  c.atLeastOne.push({ name: 'decline gate ON on at least one book', genes: [gateGene.GDX, gateGene.VGT], on: [1] });
  c.families();

  return [
    a.build('T0/a-legacy', 'T0', 'existing genome; both books family A (no protective stop, legacy hold); gates free'),
    b.build(
      'T0/b-stops',
      'T0',
      'existing genome; both books a protective-stop family (B, C or D); activation and gates free'
    ),
    c.build('T0/c-gated', 'T0', 'existing genome; families free; the decline gate ON on at least one book')
  ];
};

// the control defaults' grid indices (space.ts ctlDefaults; d 8.0%, hx 30, g 4.0%)
const dormantCtlIdx = (k: 'd' | 'hx' | 'g') => ({ d: 80 - 30, hx: 30 - 6, g: 40 - 10 })[k];

// one-mechanism tracks: the mechanism ON on the pattern's books (its categorical genes as given), OFF elsewhere; every
// other mechanism OFF on both books; families free (a protected factor); `act` the activation gene to protect per ON book
const single = (
  track: TrackId,
  id: string,
  description: string,
  p: Pattern,
  m: Mech,
  on: (b: Builder, s: Sym) => void,
  protect: (s: Sym) => number | null,
  extraFactors: (b: Builder) => void = () => undefined
): Structure => {
  const b = new Builder();

  for (const s of symbols) {
    for (const x of ['A1', 'A3', 'B'] as const)
      if (!(x === m || (m === 'V' && x === 'A1')) || !booksOf(p).includes(s)) b.off(s, x);
    if (booksOf(p).includes(s)) on(b, s);
  }
  for (const s of booksOf(p)) {
    const g = protect(s);

    if (g !== null) b.factor(`activation ${s}`, g, [0, 1]);
  }
  b.families();
  extraFactors(b);
  return b.build(id, track, description);
};

const t1 = (): Structure[] =>
  (['clamp', 'full', 'market'] as const).flatMap((ref, ri) =>
    patterns.map((p) =>
      single(
        'T1',
        `T1/${p}/${ref}`,
        `raw A1 ON on ${p === 'both' ? 'both books' : `${p} only`}, reference ${ref}`,
        p,
        'A1',
        (b, s) => {
          b.fix(catGene(s, 'a1'), 1).fix(catGene(s, 'ref'), ri).fix(catGene(s, 'vm'), 0).fixNum(s, ['n', 'z']);
          if (ref === 'full') b.fix(catGene(s, 'a1act'), 0); // inert: a full window never acts on the entry session
        },
        (s) => (ref === 'full' ? null : catGene(s, 'a1act'))
      )
    )
  );

const t1v = (): Structure[] => {
  const variants: { id: string; vm: Partial<Record<Sym, 0 | 1>> }[] = [
    { id: 'GDX/ret', vm: { GDX: 0 } },
    { id: 'GDX/atr', vm: { GDX: 1 } },
    { id: 'VGT/ret', vm: { VGT: 0 } },
    { id: 'VGT/atr', vm: { VGT: 1 } },
    { id: 'both/ret', vm: { GDX: 0, VGT: 0 } },
    { id: 'both/atr', vm: { GDX: 1, VGT: 1 } },
    { id: 'both/GDXret-VGTatr', vm: { GDX: 0, VGT: 1 } },
    { id: 'both/GDXatr-VGTret', vm: { GDX: 1, VGT: 0 } }
  ];

  return variants.map((v) => {
    const books = symbols.filter((s) => v.vm[s] !== undefined);
    const p: Pattern = books.length === 2 ? 'both' : books[0]!;

    return single(
      'T1V',
      `T1V/${v.id}`,
      `T1V (volatility-normalized A1, clamp) ON on ${books.join(' and ')}, method ${books.map((s) => `${s} ${v.vm[s] === 0 ? 'ret' : 'atr'}`).join(', ')}`,
      p,
      'V',
      (b, s) => b.fix(catGene(s, 'a1'), 2).fix(catGene(s, 'ref'), 0).fix(catGene(s, 'vm'), v.vm[s]!).fixNum(s, ['Q']),
      (s) => catGene(s, 'a1act')
    );
  });
};

const t3 = (): Structure[] =>
  patterns.map((p) =>
    single(
      'T3',
      `T3/${p}`,
      `A3 early stop ON on ${p === 'both' ? 'both books' : `${p} only`}`,
      p,
      'A3',
      (b, s) => b.fix(catGene(s, 'a3'), 1),
      (s) => catGene(s, 'a3act')
    )
  );

const restriction = (track: TrackId, m: (typeof reentryMethods)[number]) =>
  patterns.map((p) =>
    single(
      track,
      `${track}/${m}/${p}`,
      `re-entry restriction '${m}' ON on ${p === 'both' ? 'both books' : `${p} only`} (the decline gate free: extension and replacement)`,
      p,
      'B',
      (b, s) => {
        b.fix(catGene(s, 'b'), 1).fix(catGene(s, 'method'), method(m));
        if (m === 'cooldown') b.fix(catGene(s, 'expiry'), 0).fixNum(s, ['M']);
        // the parameters foreign to the method are pinned (never varied)
        const uses: RcKey[] =
          m === 'adaptive'
            ? ['D', 'U']
            : m === 'rebound'
              ? ['U']
              : m === 'upCloses'
                ? ['up']
                : m === 'sma'
                  ? ['sma']
                  : ['cool'];

        b.fixNum(
          s,
          (['D', 'U', 'up', 'sma', 'cool'] as RcKey[]).filter((k) => !uses.includes(k))
        );
      },
      () => null,
      (b) => {
        for (const s of symbols) b.factor(`gate ${s}`, gateGene[s], [0, 1]);
      }
    )
  );

const t7 = (): Structure[] => {
  const presence: { id: string; on: ('A1' | 'A3' | 'B')[] }[] = [
    { id: 'A1', on: ['A1'] },
    { id: 'A3', on: ['A3'] },
    { id: 'B', on: ['B'] },
    { id: 'A1+B', on: ['A1', 'B'] },
    { id: 'A3+B', on: ['A3', 'B'] },
    { id: 'A1+A3+B', on: ['A1', 'A3', 'B'] },
    { id: 'A1+A3', on: ['A1', 'A3'] }
  ];

  return presence.map((x) => {
    const b = new Builder();

    for (const s of symbols)
      for (const m of ['A1', 'A3', 'B'] as const)
        if (!x.on.includes(m)) b.off(s, m);
        else if (m === 'A1') b.allowed.set(catGene(s, 'a1'), [0, 1]); // raw A1 only (T1V's combination is a separate rule)

    for (const m of x.on) {
      const gene = (s: Sym) => catGene(s, m === 'A1' ? 'a1' : m === 'A3' ? 'a3' : 'b');

      b.atLeastOne.push({ name: `${m} ON on at least one book`, genes: [gene('GDX'), gene('VGT')], on: [1] });
      for (const s of symbols) b.factor(`${m} ${s}`, gene(s), [0, 1]);
      if (m === 'A1') for (const s of symbols) b.fix(catGene(s, 'vm'), 0).fixNum(s, ['n', 'z']);
    }
    b.families();
    if (x.on.includes('B')) b.asymmetric = [catGene('GDX', 'method'), catGene('VGT', 'method')];
    return b.build(
      `T7/${x.id}`,
      'T7',
      `combined mechanisms, presence pattern ${x.id} (each present mechanism ON on at least one book; per-book switches, references and methods free)`
    );
  });
};

// ----- revision 2: T0's four disjoint stop-presence strata -----

export const T0_R2 = [
  { id: 'T0/r2-neither', stop: { GDX: false, VGT: false }, label: 'neither book a protective stop (A, A)' },
  { id: 'T0/r2-VGT-stop', stop: { GDX: false, VGT: true }, label: 'VGT-only protective stop (GDX A, VGT B/C/D)' },
  { id: 'T0/r2-GDX-stop', stop: { GDX: true, VGT: false }, label: 'GDX-only protective stop (GDX B/C/D, VGT A)' },
  { id: 'T0/r2-both-stops', stop: { GDX: true, VGT: true }, label: 'both books a protective stop (B/C/D, B/C/D)' }
] as const;

const t0r2 = (): Structure[] =>
  T0_R2.map((x) => {
    const b = new Builder();

    for (const s of symbols) {
      b.allOff(s);
      if (x.stop[s]) b.allowed.set(famGene[s], [1, 2, 3]);
      else {
        // family A: the stop activation and the stop / adaptive-hold controls are inactive (dormant, masked from the
        // identity by the canonicalizer); the D1 genes and the decline gate (with K, r, c when ON) stay free
        b.fix(famGene[s], 0).fix(actGene[s], 0);
        for (const k of ['d', 'hx', 'g'] as const) b.fix(ctlGene(s, k), dormantCtlIdx(k));
      }
    }
    for (const s of symbols) if (x.stop[s]) b.factor(`fam ${s}`, famGene[s], [1, 2, 3]);
    for (const s of symbols) if (x.stop[s]) b.factor(`act ${s}`, actGene[s], [0, 1]);
    for (const s of symbols) b.factor(`gate ${s}`, gateGene[s], [0, 1]);
    return b.build(
      x.id,
      'T0',
      `existing genome only (revision 2): ${x.label}; both decline gates free (all four combinations protected); every stop book's family B/C/D and stop activation protected; all RC 3 / T1V OFF`
    );
  });

// ----- revision 2: T7V, the conditional volatility-normalized combination track -----

export const T7V_PATTERNS = [
  { id: 'V', on: ['V'] },
  { id: 'V+B', on: ['V', 'B'] },
  { id: 'V+A3', on: ['V', 'A3'] },
  { id: 'V+A3+B', on: ['V', 'A3', 'B'] }
] as const;

const t7v = (): Structure[] =>
  T7V_PATTERNS.map((x) => {
    const b = new Builder();
    const on = x.on as readonly string[];

    for (const s of symbols)
      for (const m of ['A1', 'A3', 'B'] as const) {
        const present = m === 'A1' ? on.includes('V') : on.includes(m);

        if (!present) b.off(s, m);
        else if (m === 'A1') {
          // the volatility-normalized mode only (never raw A1); T1V's reference semantics (clamp); Q is inert for it
          b.allowed.set(catGene(s, 'a1'), [0, 2]);
          b.fix(catGene(s, 'ref'), 0).fixNum(s, ['Q']);
        }
      }

    for (const m of on) {
      const key = m === 'V' ? 'a1' : m === 'A3' ? 'a3' : 'b';
      const v = m === 'V' ? 2 : 1;

      b.atLeastOne.push({
        name: `${m} ON on at least one book`,
        genes: [catGene('GDX', key), catGene('VGT', key)],
        on: [v]
      });
      for (const s of symbols) b.factor(`${m} ${s}`, catGene(s, key), [0, v]);
    }
    b.families();
    b.asymmetric = [catGene('GDX', 'vm'), catGene('VGT', 'vm')];
    if (on.includes('B')) b.asymmetric2 = [catGene('GDX', 'method'), catGene('VGT', 'method')];
    return b.build(
      `T7V/${x.id}`,
      'T7V',
      `conditional volatility-normalized combination, presence pattern ${x.id} (T7's ${x.id.replace('V', 'A1')} with T1V, reference clamp, in place of raw A1; each present mechanism ON on at least one book; per-book switches, T1V methods, restriction methods and activations free; protected asymmetric method quarters)`
    );
  });

// revision 1 (FROZEN; Assignment 2's pilot and GPU Phase 10's subject sets): 45 strata
export const structures = (): Structure[] => [
  ...t0(),
  ...t1(),
  ...t1v(),
  ...t3(),
  ...restriction('T4', 'adaptive'),
  ...['upCloses', 'sma', 'rebound'].flatMap((m) => restriction('T5', m as 'sma')),
  ...restriction('T6', 'cooldown'),
  ...t7()
];

// revision 2 (the campaign from Assignment 3): T0's four stop-presence strata, the unchanged T1–T7 strata, then the
// conditional T7V strata — 46 unconditional + 4 conditional = 50
export const campaignStructures = (): Structure[] => [
  ...t0r2(),
  ...structures().filter((s) => s.track !== 'T0'),
  ...t7v()
];

const byId = new Map<string, Structure>();

export const structureOf = (id: string): Structure => {
  if (!byId.size) for (const s of [...structures(), ...campaignStructures()]) if (!byId.has(s.id)) byId.set(s.id, s);

  const s = byId.get(id);

  if (!s) throw new Error(`unknown campaign stratum ${id}`);
  return s;
};

// the revision-2 strata of a track (the campaign's)
export const strataOfTrack = (t: TrackId) => campaignStructures().filter((s) => s.track === t);
export const unconditionalStructures = () => campaignStructures().filter((s) => !isConditional(s.track as TrackId));

// every pinned gene index is a real gene, every fixed value is on its grid (a structural self-check, both revisions)
export const checkStructures = () => {
  const lv = levelsOf();
  let n = 0;

  for (const list of [structures(), campaignStructures()]) {
    const ids = new Set<string>();

    for (const st of list) {
      if (ids.has(st.id)) throw new Error(`duplicate stratum ${st.id}`);
      ids.add(st.id);
      for (const [i, v] of st.fixed)
        if (!(i >= 0 && i < lv.length && v >= 0 && v < lv[i]!))
          throw new Error(`${st.id}: gene ${i} = ${v} off its grid`);
      for (const [i, xs] of st.allowed)
        for (const v of xs) if (!(v >= 0 && v < lv[i]!)) throw new Error(`${st.id}: allowed ${i} = ${v}`);
      for (const f of st.factors) {
        if (st.fixed.has(f.gene)) throw new Error(`${st.id}: factor ${f.name} on a fixed gene`);
        const allowed = st.allowed.get(f.gene);

        for (const v of f.values)
          if (allowed && !allowed.includes(v)) throw new Error(`${st.id}: factor ${f.name} value ${v} not allowed`);
      }
    }
    n = ids.size;
  }
  return n;
};

export { rcKeys };
