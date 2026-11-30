// Descriptive statistics and the cluster bootstrap (PROTOCOL.md §6). Quantiles interpolate linearly between order
// statistics (standard §0.3). Uncertainty: a cluster bootstrap over ISO weeks of the entry session — B = 2,000 resamples
// of all development weeks with replacement, ONE seeded multiplicity matrix shared by every cell (common random numbers);
// a cell's statistic in a resample is a ratio of week-weighted sums. Minute rows are never treated as independent.
import { createHash } from 'node:crypto';
import { SPEC } from './spec.ts';

export const quantileSorted = (a: Float64Array | number[], f: number) => {
  const n = a.length;

  if (n === 0) return Number.NaN;

  const pos = (n - 1) * f;
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, n - 1);

  return a[lo]! + (a[hi]! - a[lo]!) * (pos - lo);
};

export const sortedOf = (xs: ArrayLike<number>) => Float64Array.from(xs).sort();

export const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;

  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const seedOf = (label: string) => createHash('sha256').update(label).digest().readUInt32BE(0);

export interface Bootstrap {
  B: number;
  W: number; // number of weeks
  weekIndex: Map<number, number>; // ISO week id → 0 … W − 1
  mult: Uint16Array; // [B × W] how often each week is drawn in each resample
  seed: number;
}

export const makeBootstrap = (
  weeks: readonly number[],
  B: number = SPEC.bootstrap.replicates,
  label: string = SPEC.bootstrap.seedLabel
): Bootstrap => {
  const uniq = [...new Set(weeks)].sort((a, b) => a - b);
  const weekIndex = new Map(uniq.map((w, i) => [w, i]));
  const W = uniq.length;
  const mult = new Uint16Array(B * W);
  const seed = seedOf(label);
  const rnd = mulberry32(seed);

  for (let b = 0; b < B; b++) for (let i = 0; i < W; i++) mult[b * W + Math.floor(rnd() * W)]!++;
  return { B, W, weekIndex, mult, seed };
};

// Per-week sums of a cell: the statistic is Σ_w m_w·num_w ÷ Σ_w m_w·den_w in each resample.
export class WeekSums {
  weeks: number[] = [];
  private pos = new Map<number, number>();
  num: number[][];
  den: number[] = [];

  constructor(public nStats: number) {
    this.num = Array.from({ length: nStats }, () => []);
  }

  add(weekIdx: number, values: readonly number[], den = 1) {
    let i = this.pos.get(weekIdx);

    if (i === undefined) {
      i = this.weeks.length;
      this.pos.set(weekIdx, i);
      this.weeks.push(weekIdx);
      for (const a of this.num) a.push(0);
      this.den.push(0);
    }
    for (let k = 0; k < this.nStats; k++) this.num[k]![i]! += values[k]!;
    this.den[i]! += den;
  }

  // 2.5 % / 97.5 % percentile intervals of each statistic (null when the cell is too sparse)
  ci(bs: Bootstrap, n: number): ({ lo: number; hi: number } | null)[] {
    if (this.weeks.length < SPEC.bootstrap.minWeeks || n < SPEC.bootstrap.minN) return this.num.map(() => null);

    const vals = this.num.map(() => new Float64Array(bs.B));
    let valid = 0;

    for (let b = 0; b < bs.B; b++) {
      const row = b * bs.W;
      let den = 0;
      const nums = new Float64Array(this.nStats);

      for (let i = 0; i < this.weeks.length; i++) {
        const m = bs.mult[row + this.weeks[i]!]!;

        if (m === 0) continue;
        den += m * this.den[i]!;
        for (let k = 0; k < this.nStats; k++) nums[k]! += m * this.num[k]![i]!;
      }
      if (den === 0) continue;
      for (let k = 0; k < this.nStats; k++) vals[k]![valid] = nums[k]! / den;
      valid++;
    }
    return vals.map((v) => {
      const s = v.subarray(0, valid).sort();

      return { lo: quantileSorted(s, 0.025), hi: quantileSorted(s, 0.975) };
    });
  }
}

export const fmt = (x: number, d = 6) =>
  Number.isFinite(x) ? Number(x.toFixed(d)) : x === Infinity ? 'inf' : x === -Infinity ? '-inf' : '';
