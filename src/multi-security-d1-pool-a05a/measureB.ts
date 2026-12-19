// Supplementary risk measure B (brief 2026-12-19 §5; ENGINEERING_RESOLUTIONS ER-15): banked (realized) drawdown on the
// liquidation basis with explicit boundary economics. Report-only, beside the sealed A04D measure (unchanged). The
// Python reference and its independent single-pass event ledger: tools/multi-security-d1-pool/a05a/measure_b.py; the
// cross-language vectors: tests/fixtures/measure-b-vectors.json (identical IEEE operations, identical results).
//
//   R banked realized equity, L liquidation equity, H = running max of R only (an unrealized gain never raises it),
//   DD_B = max(H − L) over every evaluated point, rounded rd(x) = r2(floor(x·1e9 + 0.5)/1e9).
//   Boundary kinds: start (flat), carry (nothing realized, no charge), close-adopt (R := L, then the switch charge
//   once), adopt-carry (the switch charge once, nothing realized); the boundary point is evaluated after its
//   economics; path and end points are relative to the boundary state after them.

export type BoundaryKind = 'start' | 'carry' | 'close-adopt' | 'adopt-carry';
export interface SlicePoint {
  t?: number | string;
  liq: number;
  r: number;
}
export interface SliceRecord {
  boundary: { kind: BoundaryKind; t?: number | string; charge?: number };
  path: SlicePoint[];
  end: SlicePoint;
}
export interface PrefixRow {
  slice: number;
  kind: BoundaryKind;
  charge: number;
  before: { R: number; L: number; H: number };
  boundary: { R: number; L: number; gap: number };
  end: { R: number; L: number };
  H: number;
  ddB: number;
}

export class MeasureError extends Error {}

export const r2 = (x: number) => Math.floor(x * 100 + 0.5) / 100;
export const rd = (x: number) => r2(Math.floor(x * 1e9 + 0.5) / 1e9);

export class MeasureB {
  R = 0;
  L = 0;
  H = 0;
  DD = 0;
  k = 0;
  readonly prefix: PrefixRow[] = [];

  private point(R: number, L: number) {
    if (R > this.H) this.H = R;
    const d = this.H - L;

    if (d > this.DD) this.DD = d;
  }

  slice(rec: SliceRecord) {
    const { kind } = rec.boundary;
    const c = rec.boundary.charge ?? 0;

    if (!['start', 'carry', 'close-adopt', 'adopt-carry'].includes(kind) || (this.k === 0) !== (kind === 'start'))
      throw new MeasureError(`slice ${this.k}: boundary kind ${kind}`);
    if (!Number.isFinite(c) || c < 0 || ((kind === 'start' || kind === 'carry') && c !== 0))
      throw new MeasureError(`slice ${this.k}: charge ${c} at a ${kind} boundary (charges only at an actual switch)`);

    const before = { R: this.R, L: this.L, H: this.H };

    if (kind === 'close-adopt') this.R = this.L;
    this.R -= c;
    this.L -= c;
    this.point(this.R, this.L);

    const Rb = this.R;
    const Lb = this.L;
    let last = rec.boundary.t;

    for (const p of rec.path) {
      if (last !== undefined && p.t !== undefined && p.t < last)
        throw new MeasureError(`slice ${this.k}: path timestamps out of order`);
      if (p.t !== undefined) last = p.t;
      this.point(Rb + p.r, Lb + p.liq);
    }
    this.R = Rb + rec.end.r;
    this.L = Lb + rec.end.liq;
    this.point(this.R, this.L);
    this.prefix.push({
      slice: this.k,
      kind,
      charge: c,
      before,
      boundary: { R: Rb, L: Lb, gap: Rb - Lb },
      end: { R: this.R, L: this.L },
      H: this.H,
      ddB: rd(this.DD)
    });
    this.k++;
    return this;
  }

  value() {
    return rd(this.DD);
  }
}

export const composeB = (slices: readonly SliceRecord[]) => {
  const m = new MeasureB();

  for (const s of slices) m.slice(s);
  return m;
};
