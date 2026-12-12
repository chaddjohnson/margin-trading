// MSD1-SD04 CPU replay and chain core (NON-OFFICIAL, purpose diagnostic; PROTOCOL.md 1.0.0 §9.2/§9.4, PROTOCOL-1.1.0.md
// §8). Pure functions over A04C `outer` results and the sealed GPU slice rows; tested on synthetic fixtures
// (tests/replay_core.test.ts) and on the pilot's real slice records (`replay.ts fixture`).
//
// Semantics (brief §4.1; verified, not changed):
//   * identity: the CPU canonical detail hash (A04C detailHashA04C({...record, risk}), the envelope stripped) must equal
//     the GPU slice row's detail hash; the values NOT in that hash — the GPU risk envelope (whole-run: banked DD and
//     principal loss, marked and liquidation) — are reconciled field by field with the CPU whole-run envelope, and the
//     period figures (slice net/DD, boundary equity, whole net/DD, lots) compared too;
//   * strict three-cap support uses the SLICE-level liquidated principal loss (max over the lots alive in the slice of the
//     canonical tradeRisk principalLossLiq) and the SLICE-level liquidated banked DD reset at the boundary
//     (bankedDrawdown(pts, 'liquidation', boundary close)), both from the CPU replay — never the GPU whole-run envelope;
//   * the banked DD reset at the boundary is recomputed independently from the slice path (realized r and liquidation
//     value liq relative to the boundary point, and the boundary gap g = realized − liquidation at the boundary point,
//     positive when a carried lot is under water): h = running max of r from 0, DD = max(g, g + h − liq); it must
//     equal the canonical value, and every slice figure must be ≤ its whole-run envelope counterpart (a reset window can
//     only lower the maximum);
//   * chains: A04C chainOfRows (A03 chain: 5 bps of $100,000 per open lot closed or adopted at a switch of configuration
//     id; the strict drawdown over exactly observed marks); an abstained or blocked fold = incomplete, no support;
//   * the continuous banked DD across boundaries (A04D rule, no reset) is report-only, never a gate.
import { LIMITS } from '../../../src/multi-security-d1-pool-a04c/context.ts';
import { chainOfRows } from '../../../src/multi-security-d1-pool-a04c/chains.ts';
import { OCCUPANCY_VERSION, exitCountsOf, heldFromLots } from '../../../src/multi-security-d1-pool-sd04/reporting.ts';

export const r2 = (x: number) => Math.round(x * 100) / 100;
export const ENVELOPE = ['bankedDdMarked', 'bankedDdLiquidation', 'principalLossMarked', 'principalLossLiquidation'] as const;
export type EnvelopeField = (typeof ENVELOPE)[number];
export const CENT = 0.01;

// the sealed GPU slice run (stages.ts SliceRun)
export interface GpuRun {
  sliceNet: number;
  sliceDd: number;
  boundaryEquity: number;
  wholeNet: number;
  wholeDd: number;
  envelope: Record<EnvelopeField, number>;
  lots: number;
  detailHash: string;
}
// the CPU figures this core needs from A04C `outer`
export interface CpuRun {
  id: string;
  detailHash: string | null;
  slice: { net: number; markedDd: number; principalLossLiq: number; bankedDdLiq: number; bankedDdMarked: number };
  row: { boundaryEquity: number };
  wholeRun: { net: number; dd: number; lots: number; envelope: Record<EnvelopeField, number> };
  preBoundary: { equity: number; markedDd: number; bankedDdLiq: number };
}

// identity + reconciliation of one run; every check named; the envelope differences reported in dollars
export const reconcile = (g: GpuRun, c: CpuRun) => {
  const envelopeDiff = Object.fromEntries(ENVELOPE.map((f) => [f, r2(Math.abs(g.envelope[f] - c.wholeRun.envelope[f]))])) as Record<
    EnvelopeField,
    number
  >;
  const checks = {
    detailHash: c.detailHash !== null && g.detailHash === c.detailHash,
    sliceNet: r2(g.sliceNet) === r2(c.slice.net),
    sliceDd: r2(g.sliceDd) === r2(c.slice.markedDd),
    boundaryEquity: r2(g.boundaryEquity) === r2(c.row.boundaryEquity),
    wholeNet: r2(g.wholeNet) === r2(c.wholeRun.net),
    wholeDd: r2(g.wholeDd) === r2(c.wholeRun.dd),
    lots: g.lots === c.wholeRun.lots,
    envelope: ENVELOPE.every((f) => envelopeDiff[f] <= CENT)
  };

  return { ok: Object.values(checks).every(Boolean), checks, envelopeDiff };
};

// the slice path relative to the boundary point (A04D slicePathOf): liquidation value and realized level
export interface PathPoint {
  liq: number;
  r: number;
}
// the slice path relative to the boundary point (A04D diagnostic.ts / SD03 replay.ts slicePathOf, unchanged): the boundary
// point is the last path point at or before the boundary close bT (canonical windowOf); gap = its realized − liquidation
export const slicePathFrom = (pts: readonly { t: number; liq: number; r: number }[], bT: number) => {
  let start = pts[0]!;

  for (const q of pts) if (q.t <= bT) start = q;

  const p = pts.filter((q) => q.t > bT).map((q) => ({ liq: q.liq - start.liq, r: q.r - start.r }));

  return { path: p, end: p.at(-1) ?? { liq: 0, r: 0 }, gap: start.r - start.liq };
};

// slice occupancy (msd1-occupancy@1.0.0, brief §3 E1) and exit reasons (msd1-exits@1.0.0, E2) from the DATE-level lot rows:
// the sessions after the boundary; a close is held when a lot is open at it (book index ≥ 0 — book 0 counts), −1 flat
export const sliceOccupancyOf = (
  dates: readonly string[],
  boundary: string,
  lots: readonly { book: string; entry: string; exit: string | null; reason: string | null }[],
  net: number
) => {
  const window = dates.filter((d) => d > boundary);
  const books = [...new Set(lots.map((l) => l.book))];
  const held = books.length ? heldFromLots(window, lots, books) : window.map(() => -1);
  const n = held.filter((v) => v >= 0).length;

  return {
    occupancy: {
      version: OCCUPANCY_VERSION,
      sessions: window.length,
      held: n,
      perBook: Object.fromEntries(books.map((b, i) => [b, held.filter((v) => v === i).length])),
      pool: window.length ? Math.round((n / window.length) * 1e4) / 1e4 : null,
      netPerOccupiedSession: n ? r2(net / n) : null
    },
    exits: exitCountsOf(lots, boundary)
  };
};

// the banked DD (liquidation) of ONE slice reset at the boundary, recomputed independently from its path: the peak starts
// at the boundary point's realized level (relative 0), the boundary point itself counts (its gap g)
export const bankedDdResetOf = (path: readonly PathPoint[], gap: number) => {
  let h = 0;
  let dd = Math.max(0, gap);

  for (const p of path) {
    h = Math.max(h, p.r);
    dd = Math.max(dd, gap + h - p.liq);
  }
  return r2(dd);
};

// the semantic checks of brief §4.1 on one replayed slice (CPU): the strict-support inputs are slice-level and reset
export const semanticsOf = (c: CpuRun, slicePath: { path: readonly PathPoint[]; gap: number } | null) => {
  const independent = slicePath ? bankedDdResetOf(slicePath.path, slicePath.gap) : null;
  const checks = {
    // the independent reset recomputation equals the canonical bankedDrawdown(pts, 'liquidation', boundary)
    bankedDdResetIndependent: independent === null ? null : Math.abs(independent - c.slice.bankedDdLiq) <= CENT,
    // a reset window can only lower the maximum: slice ≤ whole-run (never the whole-run value by accident unless equal)
    principalLossSliceLeWhole: c.slice.principalLossLiq <= c.wholeRun.envelope.principalLossLiquidation + CENT,
    bankedDdSliceLeWhole: c.slice.bankedDdLiq <= c.wholeRun.envelope.bankedDdLiquidation + CENT,
    // liquidation ≥ marked (sign and alias guard)
    bankedLiqGeMarked: c.slice.bankedDdLiq + CENT >= c.slice.bankedDdMarked,
    nonNegative: c.slice.principalLossLiq >= 0 && c.slice.bankedDdLiq >= 0 && c.slice.markedDd >= 0
  };

  return {
    ok: Object.values(checks).every((x) => x !== false),
    checks,
    independentBankedDdReset: independent,
    // how the slice figures relate to the whole run and to the pre-boundary part (report-only)
    distinctFromWholeRun: {
      principalLoss: r2(c.wholeRun.envelope.principalLossLiquidation - c.slice.principalLossLiq),
      bankedDd: r2(c.wholeRun.envelope.bankedDdLiquidation - c.slice.bankedDdLiq)
    },
    preBoundaryBankedDdLiq: c.preBoundary.bankedDdLiq
  };
};

// the continuous banked DD across boundaries (A04D diagnostic.ts continuousBankedDd, unchanged rule; report-only)
export const continuousBankedDd = (
  slices: readonly { path: readonly PathPoint[]; end: { liq: number } }[],
  charges: readonly number[]
) => {
  let off = 0;
  let h = 0;
  let dd = 0;

  slices.forEach((s, k) => {
    off -= charges[k] ?? 0;
    for (const p of s.path) {
      h = Math.max(h, off + p.r);
      dd = Math.max(dd, h - (off + p.liq));
    }
    off += s.end.liq;
    h = Math.max(h, off);
  });
  return r2(dd);
};

// a chain row: the replayed legacy (or flat) run of the selected configuration at one fold, or why it is missing
export type ChainCell =
  | { kind: 'row'; row: unknown; slice: { principalLossLiq: number; bankedDdLiq: number }; path?: readonly PathPoint[]; end?: { liq: number } }
  | { kind: 'abstained' }
  | { kind: 'blocked'; why: string };

export const SUPPORT = {
  strict: 'strict three-cap support',
  legacy: 'legacy support',
  unsupported: 'unsupported',
  incomplete: 'incomplete (an abstained fold)',
  blocked: 'blocked (a CPU/GPU identity or semantics failure)'
} as const;

// one subset's fixed-subset chain C19 → C21 → C23 (the phenotype may change per fold; the security subset never does)
export const chainOfSubset = (cells: readonly ChainCell[]) => {
  if (cells.length !== 3) throw new Error('a chain has exactly three folds (C19, C21, C23)');

  const blocked = cells.filter((c) => c.kind === 'blocked') as { why: string }[];
  const rows = cells.map((c) => (c.kind === 'row' ? ({ row: c.row, slice: c.slice } as never) : null));
  const c = chainOfRows(rows);
  const status = blocked.length
    ? 'blocked'
    : !c.complete
      ? 'incomplete'
      : c.threeCap
        ? 'strict'
        : c.supported
          ? 'legacy'
          : 'unsupported';
  const withPaths = cells.every((x) => x.kind === 'row' && x.path && x.end);

  return {
    status,
    label: SUPPORT[status],
    strict: status === 'strict',
    legacy: status === 'strict' || status === 'legacy',
    blocked: blocked.map((b) => b.why),
    abstained: cells.filter((x) => x.kind === 'abstained').length,
    net: c.net,
    markedDd: c.drawdown,
    drawdownAt: c.drawdownAt,
    charges: r2(c.charges),
    within35: c.within35,
    parts: c.parts,
    continuousBankedDdLiq: withPaths
      ? continuousBankedDd(
          cells.map((x) => x as unknown as { path: PathPoint[]; end: { liq: number } }),
          c.parts.map((p) => p.charge)
        )
      : null,
    limits: LIMITS
  };
};
