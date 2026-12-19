// MSD1-A05A neighbourhood instrument (§8.1; SD03/A03/SD04 AD4 unchanged, ER-7): a Latin hypercube u ∈ [−1, 1] over
// the fixed 154 columns (14 per symbol in the canonical order, so every centre of a cutoff and composition meets the
// same random numbers: common random numbers), drawn ONCE per (role, replicate) from its seed. One draw moves every
// active ordinal D1 gene by round(u × scale × radius) grid units and every active control gene with a non-zero radius
// likewise (Assignment 3's radii: X10 Y2 stop10 hold2 L10 buffer10 P10 W20; d10 hx2 g10 k0 r5 c10); the result is
// clipped to the box (which always contains the centre); categorical structure, emergency and hold cap stay at the
// centre's; inactive genes are untouched (canonicalized). Draws equal to the centre or to an earlier draw of the same
// family are dropped and counted (§8.1).
import { Rng } from '../optimizer/rng.ts';
import { COLUMNS } from './context.ts';
import type { Genome, Space } from './domain.ts';

export type Units = readonly (readonly number[])[];

// Study 5's Latin hypercube (src/study5-gdx-b5-three-etf/grid.ts latinOffsets), reproduced here so this core does not load a
// frozen study's context; tests/instrument.test.ts proves it identical to the original on fixed seeds. Column by column:
// a Fisher–Yates permutation of the n strata, u = −1 + 2 (stratum + U) / n.
export const latinOffsets = (n: number, dimensions: number, rng: Rng) => {
  const columns = Array.from({ length: dimensions }, () => {
    const order = Array.from({ length: n }, (_v, i) => i);

    for (let i = n - 1; i > 0; i--) {
      const j = rng.int(i + 1);

      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return order.map((stratum) => -1 + (2 * (stratum + rng.next())) / n);
  });

  return Array.from({ length: n }, (_v, row) => columns.map((c) => c[row]!));
};

export const unitsOf = (seed: readonly number[], n: number): Units => latinOffsets(n, COLUMNS, new Rng([...seed]));

export interface Family {
  centre: string;
  draws: Genome[];
  drawn: number;
  duplicates: number;
  clipped: number;
}

export const perturb = (
  s: Space,
  c: Genome,
  u: readonly number[],
  scale = 1,
  act: readonly boolean[] = s.active(c.genes)
): { g: Genome; clipped: number } => {
  const out = [...c.genes];
  let clipped = 0;

  s.genes.forEach((x, i) => {
    if (!act[i] || x.kind !== 'ordinal') return;

    const col = s.column(i);

    if (!col || col.radius === 0) return;

    const v = c.genes[i]! + Math.round(u[col.col]! * scale * col.radius);
    const w = Math.min(x.levels - 1, Math.max(0, v));

    if (w !== v) clipped++;
    out[i] = w;
  });
  return { g: s.of(out), clipped };
};

export const familyOf = (s: Space, c: Genome, units: Units, scale = 1): Family => {
  const seen = new Set<string>([c.id]);
  const draws: Genome[] = [];
  const act = s.active(c.genes);
  let duplicates = 0;
  let clipped = 0;

  for (const u of units) {
    const p = perturb(s, c, u, scale, act);

    clipped += p.clipped;
    if (seen.has(p.g.id)) {
      duplicates++;
      continue;
    }
    seen.add(p.g.id);
    draws.push(p.g);
  }
  return { centre: c.id, draws, drawn: units.length, duplicates, clipped };
};

// a centre's pooled family over several replicates: unique draws in replicate order (first occurrence wins)
export const pooled = (fams: readonly Family[]) => {
  const seen = new Set<string>();
  const out: Genome[] = [];

  for (const f of fams)
    for (const d of f.draws) {
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      out.push(d);
    }
  return out;
};
