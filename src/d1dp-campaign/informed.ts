// The campaign's INFORMED seeds (PROTOCOL.md §7.3; DECISION_REGISTER.md §2, §4) — C24 informed lanes ONLY, never an
// earlier fold, never chronological evidence, labelled "informed" everywhere.
//
// The seed library: the DEDUPLICATED D1 pairs (D1 vectors + RC 1/RC 2 controls; Growth is the campaign's fixed N/original
// Growth·VGT) of
//   N/original                 endorsed (its own pair: the native seed)
//   New L0                     endorsed; MAPPED (its literal benchmark uses its own Growth; here N/original's)
//   VG #2 Balanced             endorsed; = C4 = C4-refined = Priority 3 A/B's pair (one seed, U5)
//   IJ1                        informed, NOT user-endorsed (named by the approved proposal)
//   P5-NS Track N C24 finalists informed, NOT user-endorsed (named by the approved proposal; P5-NS's sealed selection)
// in this order; a pair equal to an earlier one is dropped (no duplicate weighting).
//
// Mapping into a stratum (legal, deterministic, never chosen by outcome): the pair's genome (genomeOfPhenotype) → the
// stratum's pins, allowed sets and at-least-one repairs (pinStructure; a family outside T0's allowed set maps to an
// allowed one) → every mechanism the stratum switches ON (on each book where it is ON, both books for T7's present
// mechanisms) takes the PROJECTION POINT's values:
//   A1 (raw)  L {30, 50, 80} × Q {40, 50, 80} × k {1, 2, 3}                      (PROTOCOL.md Appendix A projection)
//   T1V       L {30, 50, 80} × z {10, 20, 30} × k {1, 2, 3}, n 20                 (MECHANISM_SPEC_T1V.md)
//   A3        e {30, 50} × N {2, 3}
//   B         S {10, 20, 50}; the method's middle values (D 30, U 30, upCloses 2, sma 10, cooldown 5); expiry OFF
//   T0        the pair itself (no mechanism)
//   T7        the product of its present mechanisms' points
//   T7V       (revision 2, conditional) the product of its present mechanisms' points, V taking T1V's points
// Lane seeds: replicate r (1-based) takes 16 seeds j = 0 … 15: pair pairs[(16 (r − 1) + j) mod P] at projection point
// points[(j + r − 1) mod |points|]; two FOCUS seeds: N/original at points[(r − 1) mod |points|] and points[r mod |points|].
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import { decode as storeDecode } from '../growth140-vgt-s8m/store.ts';
import { incumbents } from '../vg-l0-full-joint/nl0.ts';
import { benchmarks } from '../d1-downside-protection/subjects.ts';
import type { Seed } from './search.ts';
import {
  type Cfg,
  type Quad,
  type RcKey,
  catGene,
  decode,
  genomeOfPhenotype,
  pinStructure,
  rcBox,
  rcGene,
  rcKeys
} from './space.ts';
import { structureOf } from './tracks.ts';
import { type Sym, repoRoot, symbols } from './context.ts';

export const P5NS_SELECTION = {
  file: path.join(repoRoot, 'research/vg-l0-n-successor/results/selection/C24.json'),
  sha256: '015f8c8297ca2cd7f1da33d5bcad748d505b09e1c0b678752826a946b76e68e3'
} as const;

export interface SeedPair {
  label: string;
  provenance: 'endorsed' | 'endorsed, mapped (New L0 Growth replaced by N/original’s)' | 'informed, not user-endorsed';
  source: string;
  d1: Quad['d1'];
  controls: RiskConfig2 | null;
}

const pairKey = (d1: Quad['d1'], controls: RiskConfig2 | null) => JSON.stringify([d1.GDX, d1.VGT, controls]);

export const seedLibrary = (): { pairs: SeedPair[]; dropped: { label: string; duplicateOf: string }[] } => {
  const bm = benchmarks();
  const inc = incumbents();
  const raw: SeedPair[] = [
    {
      label: 'N/original',
      provenance: 'endorsed',
      source: 'rc1-f1a8b57cb02455c3 (pinned Assignment 3 frozen selection)',
      d1: bm['N/original'].subject.quad.d1,
      controls: bm['N/original'].subject.controls as RiskConfig2 | null
    },
    {
      label: 'New L0',
      provenance: 'endorsed, mapped (New L0 Growth replaced by N/original’s)',
      source: 'a2e385640ca61012',
      d1: bm['New L0'].subject.quad.d1,
      controls: (bm['New L0'].subject.controls ?? null) as RiskConfig2 | null
    },
    {
      label: 'VG #2 Balanced (= C4 = C4-refined)',
      provenance: 'endorsed',
      source: 'S8-VG-F24-3 / quad f324035d15f69610 (Assignment 3 incumbents C4)',
      d1: inc.C4.quad.d1,
      controls: null
    },
    {
      label: 'C4-refined (VG #2 pair)',
      provenance: 'endorsed',
      source: 'quad 07443ffaeef41e85 (Assignment 3 incumbents C4R)',
      d1: inc.C4R.quad.d1,
      controls: null
    },
    {
      label: 'IJ1',
      provenance: 'informed, not user-endorsed',
      source: '940fdaf770eedc9d (Assignment 3 incumbents IJ1)',
      d1: inc.IJ1.quad.d1,
      controls: null
    }
  ];
  const text = fs.readFileSync(P5NS_SELECTION.file, 'utf8');
  const got = createHash('sha256').update(text).digest('hex');

  if (got !== P5NS_SELECTION.sha256) throw new Error(`P5-NS C24 selection: sha256 ${got} ≠ ${P5NS_SELECTION.sha256}`);

  const sel = storeDecode<{
    finalists: { label: string; track: string }[];
    subjects: { label: string; cfg: { d1: Quad['d1']; controls: RiskConfig2 | null } }[];
  }>(text);

  for (const f of sel.finalists.filter((x) => x.track === 'N').sort((a, b) => (a.label < b.label ? -1 : 1))) {
    const s = sel.subjects.find((x) => x.label === f.label);

    if (!s) throw new Error(`P5-NS finalist ${f.label}: no subject row`);
    raw.push({
      label: `P5-NS ${f.label}`,
      provenance: 'informed, not user-endorsed',
      source: `P5-NS results/selection/C24.json (${P5NS_SELECTION.sha256.slice(0, 8)}…)`,
      d1: s.cfg.d1,
      controls: s.cfg.controls
    });
  }

  const pairs: SeedPair[] = [];
  const dropped: { label: string; duplicateOf: string }[] = [];
  const seen = new Map<string, string>();

  for (const p of raw) {
    const k = pairKey(p.d1, p.controls);
    const prev = seen.get(k);

    if (prev) dropped.push({ label: p.label, duplicateOf: prev });
    else {
      seen.set(k, p.label);
      pairs.push(p);
    }
  }
  return { pairs, dropped };
};

// ----- projection points -----

type Point = Partial<Record<RcKey, number>>;
const grid = <T>(...axes: T[][]): T[][] =>
  axes.reduce<T[][]>((acc, xs) => acc.flatMap((a) => xs.map((x) => [...a, x])), [[]]);
const A1_POINTS: Point[] = grid([30, 50, 80], [40, 50, 80], [1, 2, 3]).map(([L, Q, k]) => ({ L, Q, k }));
const V_POINTS: Point[] = grid([30, 50, 80], [10, 20, 30], [1, 2, 3]).map(([L, z, k]) => ({ L, z, k, n: 20 }));
const A3_POINTS: Point[] = grid([30, 50], [2, 3]).map(([e, N]) => ({ e, N }));
const B_POINTS: Point[] = [10, 20, 50].map((S) => ({ S, D: 30, U: 30, up: 2, sma: 10, cool: 5 }));

const pointsOf = (track: string, present: string[]): Point[] => {
  if (track === 'T0') return [{}];
  if (track === 'T1') return A1_POINTS;
  if (track === 'T1V') return V_POINTS;
  if (track === 'T3') return A3_POINTS;
  if (track === 'T4' || track === 'T5' || track === 'T6') return B_POINTS;

  const lists = present.map((m) => (m === 'A1' ? A1_POINTS : m === 'V' ? V_POINTS : m === 'A3' ? A3_POINTS : B_POINTS));

  return grid(...lists).map((xs) => Object.assign({}, ...xs) as Point);
};

const idx = (k: RcKey, v: number) => v - rcBox[k].min;

// one pair mapped into a stratum at a projection point (the genome, with its dormant values)
export const mapSeed = (
  pair: SeedPair,
  stratum: string,
  point: Point,
  growth: Cfg['g']
): { cfg: Cfg; genome: number[] } => {
  const st = structureOf(stratum);
  const g = genomeOfPhenotype({ d1: pair.d1, g: { GDX: growth, VGT: growth }, first: 'D1' } as Quad, pair.controls);

  pinStructure(g, st);
  if (st.track === 'T7' || st.track === 'T7V')
    for (const m of st.id.split('/')[1]!.split('+'))
      for (const s of symbols)
        g[catGene(s, m === 'A1' || m === 'V' ? 'a1' : m === 'A3' ? 'a3' : 'b')] = m === 'V' ? 2 : 1;

  for (const s of symbols as readonly Sym[]) {
    const on = { a1: g[catGene(s, 'a1')]! !== 0, a3: g[catGene(s, 'a3')] === 1, b: g[catGene(s, 'b')] === 1 };

    for (const k of rcKeys) {
      const v = point[k];

      if (v === undefined) continue;
      if ((['L', 'Q', 'k', 'n', 'z'] as RcKey[]).includes(k) && !on.a1) continue;
      if ((['e', 'N'] as RcKey[]).includes(k) && !on.a3) continue;
      if ((['S', 'D', 'U', 'up', 'sma', 'cool'] as RcKey[]).includes(k) && !on.b) continue;
      if (st.fixed.has(rcGene(s, k))) continue; // a pinned parameter keeps the stratum's value
      g[rcGene(s, k)] = idx(k, v);
    }
    if (on.b && !st.fixed.has(catGene(s, 'expiry'))) g[catGene(s, 'expiry')] = 0;
  }
  pinStructure(g, st);
  return { cfg: decode(g, 'fine', growth), genome: g };
};

export const informedSeeds = (stratum: string, replicate: number, growth: Cfg['g']): Seed[] => {
  const st = structureOf(stratum);
  const present = st.track === 'T7' || st.track === 'T7V' ? st.id.split('/')[1]!.split('+') : [];
  const points = pointsOf(st.track, present);
  const { pairs } = seedLibrary();
  const out: Seed[] = [];
  const P = pairs.length;

  for (let j = 0; j < 16; j++) {
    const pair = pairs[(16 * (replicate - 1) + j) % P]!;
    const point = points[(j + replicate - 1) % points.length]!;
    const m = mapSeed(pair, stratum, point, growth);

    out.push({
      label: `informed ${pair.label} @ ${JSON.stringify(point)} (${pair.provenance})`,
      cfg: m.cfg,
      genome: m.genome
    });
  }
  for (const k of [replicate - 1, replicate]) {
    const point = points[k % points.length]!;
    const m = mapSeed(pairs[0]!, stratum, point, growth);

    out.push({ label: `focus N/original @ ${JSON.stringify(point)}`, cfg: m.cfg, genome: m.genome, focus: true });
  }
  return out;
};
