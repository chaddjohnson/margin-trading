// MSD1-SD04 §4.1 semantic fixtures (brief §4.1; synthetic inputs only, no market data): the strict-support inputs are the
// SLICE-level liquidated principal loss and the banked DD (liq.) reset at the boundary, never the whole-run envelope; the
// independent reset recomputation equals the canonical bankedDrawdown; identity + envelope reconciliation beyond the hash;
// chains (A04C chainOfRows: switch charges, abstentions, strict vs legacy, cut-off edges); occupancy with funded book 0 and
// flat −1; exact cap-exit reasons; the continuous banked DD (no reset, report-only).
//
//   node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test \
//     tools/multi-security-d1-pool/sd04/tests/replay_core.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bankedDrawdown } from '../../../../src/vg-l0-risk-metrics/metrics.ts';
import type { PathPoint as CanonPoint } from '../../../../src/vg-l0-risk-metrics/ledger.ts';
import { CAP_EXIT, D1_MAXIMUM_HOLD } from '../../../../src/multi-security-d1-pool-sd04/reporting.ts';
import {
  type ChainCell,
  type CpuRun,
  type GpuRun,
  bankedDdResetOf,
  chainOfSubset,
  continuousBankedDd,
  reconcile,
  semanticsOf,
  sliceOccupancyOf,
  slicePathFrom
} from '../replay_core.ts';

// ----- a synthetic absolute path: pre-boundary loss larger than the in-slice loss, a lot open across the boundary -----
const B = 100; // the boundary close time
const P = (t: number, r: number, liq: number, lot: number | null = 0): CanonPoint => ({
  t,
  date: `d${t}`,
  m: liq + 10, // marked ≥ liquidation (sale cost 10)
  liq,
  r,
  lot
});
const pts: CanonPoint[] = [
  P(0, 0, 0, null),
  P(10, 0, 5_000), // lot A runs up (unrealized)
  P(20, 20_000, 20_000, null), // A closes: banked +20,000
  P(30, 20_000, -15_000), // lot B: deep liquidation loss BEFORE the boundary (35,000 below the banked high)
  P(40, -10_000, -10_000, null), // B closes at −30,000
  P(90, -10_000, -12_000), // lot C opened before the boundary, under water at the boundary
  P(B, -10_000, -14_000), // the boundary close: gap = r − liq = 4,000
  P(110, -10_000, -18_000), // C deeper INSIDE the slice (8,000 below the boundary realized level)
  P(120, -12_000, -12_000, null), // C closes at −2,000
  P(130, -12_000, -9_000), // lot D profitable
  P(140, -2_000, -2_000, null), // D closes +10,000: new banked high −2,000 relative −… (r rel +8,000)
  P(150, -2_000, -7_500), // lot E under water after the new high: banked DD 5,500 from the new high
  P(160, -4_000, -4_000, null)
];

describe('§4.1 banked DD (liquidation) reset at the boundary', () => {
  const sp = slicePathFrom(pts, B);
  const canonical = bankedDrawdown(pts, 'liquidation', B).max;
  const whole = bankedDrawdown(pts, 'liquidation').max;

  it('the boundary point is the last point at or before the close; the gap counts an under-water carried lot', () => {
    assert.equal(sp.gap, 4_000);
    assert.equal(sp.path.length, 6);
    assert.deepEqual(sp.path[0], { liq: -4_000, r: 0 });
  });
  it('the independent recomputation equals the canonical bankedDrawdown(pts, liquidation, boundary)', () => {
    assert.equal(bankedDdResetOf(sp.path, sp.gap), Math.round(canonical * 100) / 100);
    // expected by hand: peak = the boundary realized level −10,000; deepest liquidation −18,000 → 8,000
    assert.equal(canonical, 8_000);
  });
  it('the slice value differs from the whole-run value (the pre-boundary high 20,000 → the trough −18,000 = 38,000)', () => {
    assert.equal(whole, 38_000);
    assert.notEqual(canonical, whole);
  });
  it('a reset that ignored the boundary gap would understate the carried lot (regression guard)', () => {
    assert.equal(bankedDdResetOf(sp.path, 0), 4_000); // −4,000 relative to the boundary's own liquidation level
    assert.ok(bankedDdResetOf(sp.path, sp.gap) > bankedDdResetOf(sp.path, 0));
  });
  it('no carried lot (gap 0) and a flat path: 0', () => {
    assert.equal(bankedDdResetOf([], 0), 0);
    assert.equal(bankedDdResetOf([{ r: 0, liq: 0 }], 0), 0);
  });
});

// ----- identity + reconciliation beyond the hash -----
const env = { bankedDdMarked: 30_000, bankedDdLiquidation: 35_000, principalLossMarked: 29_000, principalLossLiquidation: 30_000 };
const gpu: GpuRun = {
  sliceNet: 6_000,
  sliceDd: 7_500,
  boundaryEquity: -10_000,
  wholeNet: -4_000,
  wholeDd: 36_000,
  envelope: env,
  lots: 5,
  detailHash: 'h1'
};
const cpu = (o: Partial<CpuRun> = {}): CpuRun => ({
  id: 'x',
  detailHash: 'h1',
  slice: { net: 6_000, markedDd: 7_500, principalLossLiq: 8_000, bankedDdLiq: 8_000, bankedDdMarked: 7_000 },
  row: { boundaryEquity: -10_000 },
  wholeRun: { net: -4_000, dd: 36_000, lots: 5, envelope: { ...env } },
  preBoundary: { equity: -10_000, markedDd: 36_000, bankedDdLiq: 35_000 },
  ...o
});

describe('§4.1 identity and envelope reconciliation', () => {
  it('equal hash and equal values: ok', () => assert.equal(reconcile(gpu, cpu()).ok, true));
  it('a hash mismatch fails even with equal values', () => {
    const r = reconcile(gpu, cpu({ detailHash: 'h2' }));

    assert.equal(r.ok, false);
    assert.equal(r.checks.detailHash, false);
  });
  it('equal hash but an envelope value 0.02 apart fails (hash equality is not risk equality)', () => {
    const r = reconcile(gpu, cpu({ wholeRun: { net: -4_000, dd: 36_000, lots: 5, envelope: { ...env, principalLossLiquidation: 30_000.02 } } }));

    assert.equal(r.checks.detailHash, true);
    assert.equal(r.checks.envelope, false);
    assert.equal(r.envelopeDiff.principalLossLiquidation, 0.02);
  });
  it('an envelope swap of marked and liquidation fields is caught (field alias guard)', () => {
    const swapped = { ...env, bankedDdMarked: env.bankedDdLiquidation, bankedDdLiquidation: env.bankedDdMarked };

    assert.equal(reconcile({ ...gpu, envelope: swapped }, cpu()).checks.envelope, false);
  });
  it('a CPU run without a hash never reconciles', () => assert.equal(reconcile(gpu, cpu({ detailHash: null })).ok, false));
  it('the GPU envelope is the WHOLE-RUN envelope: it is compared with the CPU whole run, never with the slice', () => {
    // the slice figures (8,000) differ from the envelope (35,000/30,000) and the reconciliation still passes
    const r = reconcile(gpu, cpu());

    assert.equal(r.ok, true);
    assert.notEqual(cpu().slice.principalLossLiq, gpu.envelope.principalLossLiquidation);
  });
});

describe('§4.1 semantics of one replayed slice', () => {
  const sp = slicePathFrom(pts, B);

  it('canonical slice figures: ok, distinct from the whole run', () => {
    const s = semanticsOf(cpu(), sp);

    assert.equal(s.ok, true);
    assert.equal(s.independentBankedDdReset, 8_000);
    assert.equal(s.distinctFromWholeRun.bankedDd, 27_000);
    assert.equal(s.distinctFromWholeRun.principalLoss, 22_000);
  });
  it('a slice banked DD that is not the reset value (e.g. the whole-run value) fails the independent check', () => {
    const s = semanticsOf(cpu({ slice: { ...cpu().slice, bankedDdLiq: 35_000 } }), sp);

    assert.equal(s.checks.bankedDdResetIndependent, false);
    assert.equal(s.ok, false);
  });
  it('a slice principal loss above the whole-run maximum fails (sign/alias guard)', () => {
    assert.equal(semanticsOf(cpu({ slice: { ...cpu().slice, principalLossLiq: 30_000.5 } }), null).checks.principalLossSliceLeWhole, false);
  });
  it('liquidation banked DD below the marked one fails', () => {
    assert.equal(semanticsOf(cpu({ slice: { ...cpu().slice, bankedDdMarked: 9_000 } }), null).checks.bankedLiqGeMarked, false);
  });
  it('a negative (sign-flipped) slice figure fails', () => {
    assert.equal(semanticsOf(cpu({ slice: { ...cpu().slice, principalLossLiq: -8_000 } }), null).checks.nonNegative, false);
  });
  it('without a path (flat-start run) the independent check is skipped, not passed by accident', () => {
    const s = semanticsOf(cpu(), null);

    assert.equal(s.checks.bankedDdResetIndependent, null);
    assert.equal(s.independentBankedDdReset, null);
  });
});

// ----- chains -----
interface Lot {
  book: string;
  entry: string;
  exit: string | null;
  net: number;
  mae: number;
  maeAt: string | null;
}
const row = (id: string, boundary: string, boundaryEquity: number, net: number, dd: number, lots: Lot[], closes?: { date: string; equity: number }[]) => ({
  label: id,
  id,
  boundary,
  boundaryEquity,
  sliceNet: net,
  sliceDd: dd,
  closes: closes ?? [
    { date: `${boundary}z1`, equity: boundaryEquity + net / 2 },
    { date: `${boundary}z2`, equity: boundaryEquity + net }
  ],
  lots
});
const cell = (r: ReturnType<typeof row>, pl = 5_000, bd = 5_000): ChainCell => ({ kind: 'row', row: r, slice: { principalLossLiq: pl, bankedDdLiq: bd } });
// fold boundaries as sortable strings
const b1 = '2019-12-31';
const b2 = '2021-12-31';
const b3 = '2023-12-29';
const closedLot = (entry: string, exit: string, net: number): Lot => ({ book: 'GDX', entry, exit, net, mae: Math.min(0, net), maeAt: entry });

describe('chains (A04C chainOfRows): support labels', () => {
  const ok3 = (pl: [number, number, number] = [5_000, 5_000, 5_000], bd: [number, number, number] = [5_000, 5_000, 5_000]) => [
    cell(row('a', b1, 0, 10_000, 8_000, [closedLot('2020-02-03', '2020-03-02', 10_000)]), pl[0], bd[0]),
    cell(row('a', b2, 0, 5_000, 6_000, [closedLot('2022-02-01', '2022-03-01', 5_000)]), pl[1], bd[1]),
    cell(row('a', b3, 0, 3_000, 4_000, [closedLot('2024-02-01', '2024-03-01', 3_000)]), pl[2], bd[2])
  ];

  it('complete, positive, every slice inside the caps: strict', () => {
    const c = chainOfSubset(ok3());

    assert.equal(c.status, 'strict');
    assert.equal(c.strict, true);
    assert.equal(c.legacy, true);
    assert.equal(c.net, 18_000);
    assert.equal(c.charges, 0); // the same configuration id continues: no switch charge
  });
  it('a slice principal loss (liq.) of $25,000.01: legacy only (strict fails at the cap)', () => {
    assert.equal(chainOfSubset(ok3([5_000, 25_000.01, 5_000])).status, 'legacy');
    assert.equal(chainOfSubset(ok3([5_000, 25_000, 5_000])).status, 'strict'); // ≤ is inside
  });
  it('a slice banked DD (liq., reset) of $25,000.01: legacy only', () => {
    assert.equal(chainOfSubset(ok3(undefined, [5_000, 5_000, 25_000.01])).status, 'legacy');
    assert.equal(chainOfSubset(ok3(undefined, [5_000, 5_000, 25_000])).status, 'strict');
  });
  it('an abstained fold: incomplete (no support of any kind)', () => {
    const c3 = ok3();
    const c = chainOfSubset([c3[0]!, { kind: 'abstained' }, c3[2]!]);

    assert.equal(c.status, 'incomplete');
    assert.equal(c.legacy, false);
    assert.equal(c.abstained, 1);
  });
  it('a CPU/GPU identity or semantics failure: blocked (never strict)', () => {
    const c3 = ok3();
    const c = chainOfSubset([c3[0]!, c3[1]!, { kind: 'blocked', why: 'C23: identity failure' }]);

    assert.equal(c.status, 'blocked');
    assert.equal(c.strict, false);
    assert.deepEqual(c.blocked, ['C23: identity failure']);
  });
  it('chained net ≤ 0: unsupported', () => {
    const c = chainOfSubset([
      cell(row('a', b1, 0, 1_000, 2_000, [])),
      cell(row('a', b2, 0, -3_000, 4_000, [])),
      cell(row('a', b3, 0, 2_000, 1_000, []))
    ]);

    assert.equal(c.net, 0);
    assert.equal(c.status, 'unsupported');
  });
  it('chained marked DD above $40,000 (a slice minute reset drawdown): unsupported; exactly $40,000: supported', () => {
    const mk = (dd: number) =>
      chainOfSubset([cell(row('a', b1, 0, 50_000, dd, [])), cell(row('a', b2, 0, 1_000, 1_000, [])), cell(row('a', b3, 0, 1_000, 1_000, []))]);

    assert.equal(mk(40_000.01).status, 'unsupported');
    assert.equal(mk(40_000).status, 'strict');
  });
  it('the cross-boundary term: an earlier peak and a later slice minimum chain into the drawdown', () => {
    // slice 1 peaks at +30,000 (a session close) and ends at +30,000; slice 2 falls to −15,000 relative (a close) → 45,000
    const c = chainOfSubset([
      cell(row('a', b1, 0, 30_000, 1_000, [], [{ date: `${b1}z`, equity: 30_000 }])),
      cell(row('a', b2, 0, -15_000, 15_000, [], [{ date: `${b2}z`, equity: -15_000 }])),
      cell(row('a', b3, 0, 20_000, 1_000, [], [{ date: `${b3}z`, equity: 20_000 }]))
    ]);

    assert.equal(c.markedDd, 15_000);
    assert.equal(c.status, 'strict');
  });
});

describe('chains: switch charges (5 bps of $100,000 per open lot closed or adopted)', () => {
  it('a switch with one lot open at the previous end and one adopted at the boundary: 2 × $50', () => {
    const open1: Lot = { book: 'GDX', entry: '2021-06-01', exit: null, net: 1_000, mae: -500, maeAt: '2021-07-01' };
    const carried: Lot = { book: 'SLV', entry: '2021-11-01', exit: '2022-02-01', net: 2_000, mae: -300, maeAt: '2021-11-15' };
    const c = chainOfSubset([
      cell(row('a', b1, 0, 10_000, 1_000, [open1])),
      cell(row('b', b2, 0, 10_000, 1_000, [carried])),
      cell(row('b', b3, 0, 10_000, 1_000, []))
    ]);

    assert.equal(c.charges, 100);
    assert.equal(c.net, 30_000 - 100);
    assert.deepEqual(c.parts.map((p) => p.charge), [0, 100, 0]);
  });
  it('the same id continuing never charges, even with open lots (no double counting)', () => {
    const open1: Lot = { book: 'GDX', entry: '2021-06-01', exit: null, net: 1_000, mae: -500, maeAt: '2021-07-01' };
    const c = chainOfSubset([
      cell(row('a', b1, 0, 10_000, 1_000, [open1])),
      cell(row('a', b2, 0, 10_000, 1_000, [open1])),
      cell(row('a', b3, 0, 10_000, 1_000, [open1]))
    ]);

    assert.equal(c.charges, 0);
  });
});

describe('continuous banked DD across boundaries (no reset; report-only)', () => {
  it('a later slice falling below an earlier banked high counts across the boundary', () => {
    const s1 = { path: [{ r: 10_000, liq: 10_000 }], end: { liq: 10_000 } };
    const s2 = { path: [{ r: 0, liq: -6_000 }], end: { liq: -6_000 } };
    const s3 = { path: [{ r: 0, liq: 0 }], end: { liq: 0 } };

    // high 10,000 (slice 1); slice 2 at offset 10,000 − 50 charge: liq 3,950 → DD 6,050
    assert.equal(continuousBankedDd([s1, s2, s3], [0, 50, 0]), 6_050);
    // a per-slice reset would see only 6,000: the continuous figure is never the strict gate
    assert.equal(bankedDdResetOf(s2.path, 0), 6_000);
  });
  it('chainOfSubset reports it only when every fold has a legacy path; strict status unaffected', () => {
    const r = (id: string, b: string) => row(id, b, 0, 1_000, 500, []);
    const withPath: ChainCell = { kind: 'row', row: r('a', b1), slice: { principalLossLiq: 0, bankedDdLiq: 0 }, path: [{ r: 0, liq: -30_000 }], end: { liq: 1_000 } };
    const c = chainOfSubset([withPath, { ...withPath, row: r('a', b2) }, { ...withPath, row: r('a', b3) }]);

    assert.equal(c.continuousBankedDdLiq, 30_000); // above $25,000 …
    assert.equal(c.status, 'strict'); // … and still strict: continuous banked DD is not a hard cap
    assert.equal(chainOfSubset([cell(r('a', b1)), cell(r('a', b2)), cell(r('a', b3))]).continuousBankedDdLiq, null);
  });
});

describe('slice occupancy (funded book 0, flat −1) and exact cap exits', () => {
  const dates = ['2019-12-30', '2019-12-31', '2020-01-02', '2020-01-03', '2020-01-06', '2020-01-07'];
  const lots = [
    // book index 0 (first seen) carried across the boundary — a truthiness count would drop it
    { book: 'DE', entry: '2019-12-30', exit: '2020-01-03', reason: CAP_EXIT },
    { book: 'GDX', entry: '2020-01-06', exit: null, reason: null },
    { book: 'DE', entry: '2019-12-01', exit: '2019-12-20', reason: D1_MAXIMUM_HOLD } // before the slice
  ];
  const o = sliceOccupancyOf(dates, '2019-12-31', lots, 4_000);

  it('book 0 counts as held; flat closes do not', () => {
    assert.equal(o.occupancy.sessions, 4);
    assert.equal(o.occupancy.held, 3); // 2020-01-02 (DE, book 0), 2020-01-06 and 2020-01-07 (GDX, open)
    assert.deepEqual(o.occupancy.perBook, { DE: 1, GDX: 2 });
    assert.equal(o.occupancy.netPerOccupiedSession, 1_333.33);
  });
  it('the carried lot exiting inside the slice is a cap exit; the pre-slice D1 maximum hold is not counted', () => {
    assert.equal(o.exits.capExits, 1);
    assert.equal(o.exits.d1MaximumHold, 0);
    assert.equal(o.exits.open, 1);
    assert.equal(o.exits.carriedIn, 1);
  });
  it('an all-flat slice: productivity N/A', () => {
    const f = sliceOccupancyOf(dates, '2019-12-31', [], 0);

    assert.equal(f.occupancy.held, 0);
    assert.equal(f.occupancy.netPerOccupiedSession, null);
  });
});
