// Supplementary risk measure B (brief 2026-12-19 §5; ENGINEERING_RESOLUTIONS ER-15): banked (realized) drawdown on the
// liquidation basis with explicit boundary economics. Report-only, beside the sealed A04D measure (unchanged). The
// Python reference and its independent single-pass event ledger: tools/multi-security-d1-pool/a05a/measure_b.py; the
// cross-language vectors: tests/fixtures/measure-b-vectors.json (identical IEEE operations, identical results).
//
//   R banked realized equity, L liquidation equity, H = running max of R only (an unrealized gain never raises it),
//   DD_B = max(H − L) over every evaluated point, rounded rd(x) = floor(floor(x·1e9 + ½)/1e7 + ½)/100 in EXACT decimal
//   arithmetic (BigInt) on x's shortest round-trip decimal (review 2: the binary formula rounded 1.005 to 1.00).
//   Inputs are validated: r and liq present and finite, charges finite ≥ 0, timestamps (where given) non-decreasing
//   within and across slices.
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

export const r2 = (x: number) => Math.floor(x * 100 + 0.5) / 100; // the sealed A04D comparison's rounding (unchanged)

// x's shortest round-trip decimal as m · 10^e (exact)
const decimalOf = (x: number): { m: bigint; e: number } => {
  const s = String(x);
  const [mant, ex] = s.split('e') as [string, string | undefined];
  const neg = mant.startsWith('-');
  const [ip, fp = ''] = (neg ? mant.slice(1) : mant).split('.') as [string, string | undefined];
  const m = BigInt(ip + fp) * (neg ? -1n : 1n);

  return { m, e: Number(ex ?? 0) - fp.length };
};
const floorDiv = (a: bigint, b: bigint) => {
  const q = a / b;

  return a % b !== 0n && (a < 0n) !== (b < 0n) ? q - 1n : q;
};
// floor(v · 10^places + ½) for v = m · 10^e, exactly
const floorHalf = (m: bigint, e: number, places: number) => {
  const k = e + places;

  if (k >= 0) return m * 10n ** BigInt(k);
  const d = 10n ** BigInt(-k);

  return floorDiv(2n * m + d, 2n * d);
};

export const rd = (x: number) => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new MeasureError(`rd: not a finite number (${String(x)})`);
  const { m, e } = decimalOf(x);
  const nano = floorHalf(m, e, 9); // integer nano-dollars
  const cents = floorDiv(2n * nano + 10n ** 7n, 2n * 10n ** 7n);

  return Number(`${cents}e-2`);
};
const finite = (x: unknown, what: string) => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new MeasureError(`${what}: missing or not a finite number (${String(x)})`);
  return x;
};

export class MeasureB {
  R = 0;
  L = 0;
  H = 0;
  DD = 0;
  k = 0;
  private lastT: number | string | undefined = undefined; // across slices
  readonly prefix: PrefixRow[] = [];

  private time(t: number | string | undefined, where: string) {
    if (t === undefined) return;
    if (!((typeof t === 'number' && Number.isFinite(t)) || typeof t === 'string'))
      throw new MeasureError(`slice ${this.k}: ${where} timestamp ${String(t)} invalid`);
    if (this.lastT !== undefined) {
      if (typeof t !== typeof this.lastT) throw new MeasureError(`slice ${this.k}: ${where} timestamp of another type`);
      if (t < this.lastT) throw new MeasureError(`slice ${this.k}: ${where} timestamp ${t} before ${this.lastT} (out of order)`);
    }
    this.lastT = t;
  }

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
    if (typeof c !== 'number' || !Number.isFinite(c) || c < 0 || ((kind === 'start' || kind === 'carry') && c !== 0))
      throw new MeasureError(`slice ${this.k}: charge ${c} at a ${kind} boundary (charges only at an actual switch)`);
    if (!Array.isArray(rec.path) || !rec.end || typeof rec.end !== 'object')
      throw new MeasureError(`slice ${this.k}: path list and end point required`);
    this.time(rec.boundary.t, 'boundary');
    rec.path.forEach((p, i) => {
      finite(p.r, `slice ${this.k} path ${i} r`);
      finite(p.liq, `slice ${this.k} path ${i} liq`);
      this.time(p.t, `path ${i}`);
    });
    finite(rec.end.r, `slice ${this.k} end r`);
    finite(rec.end.liq, `slice ${this.k} end liq`);
    this.time(rec.end.t, 'end');

    const before = { R: this.R, L: this.L, H: this.H };

    if (kind === 'close-adopt') this.R = this.L;
    this.R -= c;
    this.L -= c;
    this.point(this.R, this.L);

    const Rb = this.R;
    const Lb = this.L;

    for (const p of rec.path) this.point(Rb + p.r, Lb + p.liq);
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
