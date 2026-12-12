// MSD1-SD04 AM4 reconciliation-core fixtures (PROTOCOL-1.2.0.md §6; synthetic inputs only, no market data): fail-closed
// comparisons (missing, non-finite, extra and reordered fields; tolerance edges), deterministic R1a subject choice (every
// size present, ≤ 48, canonical order, small records), R1b never accepting the hash alone, R2 completeness, the cap.
//
//   node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test \
//     tools/multi-security-d1-pool/sd04/tests/recon_core.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CENSUS_KINDS,
  CENT,
  type P2Cpu,
  type P2Gpu,
  R1A_MAX,
  RECON_MAX_SUBJECTS,
  compareCensusRow,
  compareP2,
  compareValue,
  pickCensusRows,
  projectedSubjects,
  r2Verdict
} from '../recon_core.ts';

const COLUMNS = [
  'key',
  'id',
  'net',
  'dd',
  'plLiq',
  'bdLiq',
  'plMarked',
  'bdMarked',
  'lots',
  'wins',
  'losses',
  'interest',
  'costs',
  'held',
  'sessions',
  'riskPass',
  'allFunded',
  'bookLots',
  'bookPrincipalDays'
];
const row = (): unknown[] => [
  'EWA+SLV#0.1',
  'dp2-0123456789abcdef',
  85090.93,
  31108.66,
  11171.309451346939,
  19234.90107008469,
  11171.309451346939,
  19188.849566169498,
  9,
  7,
  1,
  25646.58,
  906.31,
  596,
  2264,
  1,
  1,
  [5, 4],
  [85100000, 1200000]
];

describe('compareValue', () => {
  it('exact: equal strings/arrays pass; numbers must be finite and identical', () => {
    assert.equal(compareValue('k', 'a', 'a', 'exact')[0]!.ok, true);
    assert.equal(compareValue('k', [1, 2], [1, 2], 'exact')[0]!.ok, true);
    assert.equal(compareValue('k', [1, 2], [2, 1], 'exact')[0]!.ok, false);
    assert.equal(compareValue('k', 3, 3, 'exact')[0]!.ok, true);
    assert.equal(compareValue('k', 3, 3.0000001, 'exact')[0]!.ok, false);
    assert.equal(compareValue('k', NaN, NaN, 'exact')[0]!.ok, false);
    assert.equal(compareValue('k', undefined, undefined, 'exact')[0]!.ok, false); // a missing field fails
    assert.equal(compareValue('k', { a: 1, b: 2 }, { b: 2, a: 1 }, 'exact')[0]!.ok, true); // key order is not identity
  });
  it('dollar: within one cent passes, beyond fails; non-finite and missing fail', () => {
    assert.equal(compareValue('d', 100, 100 + CENT - 1e-6, 'dollar')[0]!.ok, true); // |Δ| ≤ CENT (replay_core.ts)
    assert.equal(compareValue('d', 100, 100.0101, 'dollar')[0]!.ok, false);
    assert.equal(compareValue('d', 100, 100, 'dollar')[0]!.exact, true);
    assert.equal(compareValue('d', 100, 100.004, 'dollar')[0]!.exact, false);
    assert.equal(compareValue('d', Infinity, Infinity, 'dollar')[0]!.ok, false);
    assert.equal(compareValue('d', 1, undefined, 'dollar')[0]!.ok, false);
    assert.equal(compareValue('d', '1', 1, 'dollar')[0]!.ok, false);
  });
  it('share: within 1e-9', () => {
    assert.equal(compareValue('s', 0.25, 0.25 + 5e-10, 'share')[0]!.ok, true);
    assert.equal(compareValue('s', 0.25, 0.25 + 1e-8, 'share')[0]!.ok, false);
  });
  it('deep-dollar: leaf by leaf, length and key sets must match', () => {
    assert.equal(
      compareValue('p', [1, 2.004], [1, 2], 'deep-dollar').every((c) => c.ok),
      true
    );
    assert.equal(
      compareValue('p', [1, 2], [1, 2, 3], 'deep-dollar').every((c) => c.ok),
      false
    );
    assert.equal(
      compareValue('y', { 2016: 1, 2017: 2 }, { 2016: 1 }, 'deep-dollar').every((c) => c.ok),
      false
    );
    assert.equal(
      compareValue('y', [{ year: 2016, net: 1 }], [{ year: 2016, net: 1.001 }], 'deep-dollar').every((c) => c.ok),
      true
    );
    assert.equal(
      compareValue('y', [{ year: 2016, net: 1 }], [{ year: 2017, net: 1 }], 'deep-dollar').every((c) => c.ok),
      false
    );
  });
});

describe('R1a census rows', () => {
  it('every CENSUS_COLUMNS name has a kind (the order is evidence.ts)', () => {
    assert.deepEqual(Object.keys(CENSUS_KINDS), COLUMNS);
  });
  it('identical rows pass, bit-identical in every field', () => {
    const r = compareCensusRow(COLUMNS, row(), row());

    assert.equal(r.ok, true);
    assert.equal(r.checks.filter((c) => c.exact).length, r.checks.length);
  });
  it('dollar fields tolerate one cent; counts, ids, flags and per-book lots do not', () => {
    const cents = row();

    cents[2] = (cents[2] as number) + 0.009;
    cents[18] = [85100000.004, 1200000];
    assert.equal(compareCensusRow(COLUMNS, row(), cents).ok, true);
    for (const [i, v] of [
      [1, 'dp2-ffff'],
      [8, 10],
      [13, 597],
      [15, 0],
      [16, 0],
      [17, [4, 5]],
      [4, 11171.33]
    ] as const) {
      const b = row();

      b[i] = v;
      assert.equal(compareCensusRow(COLUMNS, row(), b).ok, false, `column ${COLUMNS[i]}`);
    }
  });
  it('a short row, an unknown column or a non-finite value fails closed', () => {
    assert.equal(compareCensusRow(COLUMNS, row(), row().slice(0, -1)).ok, false);
    assert.equal(compareCensusRow([...COLUMNS.slice(0, -1), 'mystery'], row(), row()).ok, false);

    const n = row();

    n[3] = NaN;
    assert.equal(compareCensusRow(COLUMNS, n, n).ok, false);
  });
  it('subject choice: deterministic, canonical order, every size present, ≤ 48', () => {
    const keys = Array.from({ length: 1000 }, (_v, i) => ({ k: `K${String(i).padStart(4, '0')}`, size: i === 997 ? 5 : 1 + (i % 3) }));
    const a = pickCensusRows(
      [...keys].reverse(),
      (r) => r.k,
      (r) => r.size
    );
    const b = pickCensusRows(
      keys,
      (r) => r.k,
      (r) => r.size
    );

    assert.equal(a.length, R1A_MAX);
    assert.deepEqual(a, b);
    assert.deepEqual(
      a.map((r) => r.k),
      [...a.map((r) => r.k)].sort()
    );
    assert.equal(new Set(a.map((r) => r.k)).size, a.length);
    assert.deepEqual([...new Set(a.map((r) => r.size))].sort(), [1, 2, 3, 5]);
    assert.equal(a[0]!.k, 'K0000');
    assert.equal(a.at(-1)!.k, 'K0999');
  });
  it('subject choice: a small record is taken whole; empty gives none', () => {
    const rows = ['b', 'a', 'c'].map((k) => ({ k, size: 1 }));

    assert.deepEqual(
      pickCensusRows(
        rows,
        (r) => r.k,
        (r) => r.size
      ).map((r) => r.k),
      ['a', 'b', 'c']
    );
    assert.deepEqual(
      pickCensusRows(
        [],
        (r: { k: string }) => r.k,
        () => 1
      ),
      []
    );
    const many = Array.from({ length: 50 }, (_v, i) => ({ k: `K${String(i).padStart(2, '0')}`, size: 1 }));

    assert.equal(
      pickCensusRows(
        many,
        (r) => r.k,
        (r) => r.size
      ).length,
      R1A_MAX
    );
  });
});

const env = () => ({ bankedDdLiquidation: 1, bankedDdMarked: 2, principalLossLiquidation: 3, principalLossMarked: 4 });
const centre = () => ({
  net: 1000,
  dd: 200,
  envelope: env(),
  lots: 10,
  wins: 7,
  losses: 3,
  interest: 50,
  costs: 12.5,
  sessionsHeld: 400,
  sessions: 2264,
  years: [{ year: 2016, net: 100 }],
  topEpisodeShare: 0.4,
  signature: 'sig-1',
  funded: { EWA: true, SLV: true }
});
const gpuP2 = (): P2Gpu => ({
  key: 'EWA+SLV#0.1',
  id: 'dp2-1',
  detailHash: 'h1',
  centre: centre(),
  stress: { 'cost 10 bps': { net: 900, dd: 210, envelope: env() }, 'cost 15 bps': { net: 850, dd: 220, envelope: env() } }
});
const cpuP2 = (): P2Cpu => ({
  id: 'dp2-1',
  detailHash: 'h1',
  centre: centre(),
  stress10: { net: 900, dd: 210, envelope: env() }
});

describe('R1b P2 centres', () => {
  it('identical evidence passes', () => {
    const r = compareP2(gpuP2(), cpuP2());

    assert.equal(r.ok, true);
    assert.equal(r.hashEqual, true);
  });
  it('the hash alone is never accepted: a value mismatch fails with equal hashes', () => {
    const c = cpuP2();

    c.centre.envelope.principalLossLiquidation! += 0.5;
    const r = compareP2(gpuP2(), c);

    assert.equal(r.hashEqual, true);
    assert.equal(r.ok, false);
    assert.deepEqual(
      r.checks.filter((x) => !x.ok).map((x) => x.field),
      ['centre.envelope.principalLossLiquidation']
    );
  });
  it('a hash mismatch fails with equal values', () => {
    const c = cpuP2();

    c.detailHash = 'h2';
    assert.equal(compareP2(gpuP2(), c).ok, false);
  });
  it('every compared field fails closed', () => {
    const muts: ((c: P2Cpu) => void)[] = [
      (c) => (c.id = 'x'),
      (c) => (c.centre.net += 0.02),
      (c) => (c.centre.dd -= 0.02),
      (c) => (c.centre.lots += 1),
      (c) => (c.centre.wins += 1),
      (c) => (c.centre.losses += 1),
      (c) => (c.centre.interest += 0.02),
      (c) => (c.centre.costs += 0.02),
      (c) => (c.centre.sessionsHeld += 1),
      (c) => (c.centre.sessions += 1),
      (c) => (c.centre.topEpisodeShare! += 1e-6),
      (c) => (c.centre.signature = 'sig-2'),
      (c) => (c.centre.funded = { EWA: true, SLV: false }),
      (c) => (c.centre.years = [{ year: 2016, net: 101 }]),
      (c) => (c.stress10.net += 0.02),
      (c) => (c.stress10.dd += 0.02),
      (c) => (c.stress10.envelope.bankedDdMarked! += 0.02),
      (c) => delete (c.centre.envelope as Record<string, number>).bankedDdMarked,
      (c) => ((c.centre.envelope as Record<string, number>).extra = 0)
    ];

    muts.forEach((m, i) => {
      const c = cpuP2();

      m(c);
      assert.equal(compareP2(gpuP2(), c).ok, false, `mutation ${i}`);
    });
  });
  it('a failed or missing GPU cost-10-bps stress fails', () => {
    const g = gpuP2();

    g.stress['cost 10 bps'] = { error: 'x' };
    assert.equal(compareP2(g, cpuP2()).ok, false);
    delete g.stress['cost 10 bps'];
    assert.equal(compareP2(g, cpuP2()).ok, false);
  });
  it('within a cent passes', () => {
    const c = cpuP2();

    c.centre.net += 0.009;
    c.stress10.envelope.principalLossMarked! -= 0.009;
    assert.equal(compareP2(gpuP2(), c).ok, true);
  });
});

const subj = (key: string, over: Partial<{ ok: boolean; sem: boolean; id: boolean; lr: boolean; fs: boolean }> = {}) => ({
  key,
  ok: over.ok ?? true,
  semanticsOk: over.sem ?? true,
  idEqual: over.id ?? true,
  legacy: { reconcile: { ok: over.lr ?? true }, semantics: { ok: true } },
  flat: { reconcile: { ok: true }, semantics: { ok: over.fs ?? true } }
});

describe('R2 slice replay', () => {
  it('complete and reconciled passes', () => {
    assert.equal(r2Verdict(['a', 'b'], [subj('b'), subj('a')]).ok, true);
  });
  it('missing, extra or duplicate rows fail', () => {
    assert.equal(r2Verdict(['a', 'b'], [subj('a')]).ok, false);
    assert.equal(r2Verdict(['a'], [subj('a'), subj('b')]).ok, false);
    assert.equal(r2Verdict(['a', 'b'], [subj('a'), subj('a')]).ok, false);
    assert.equal(r2Verdict([], []).ok, false);
  });
  it('identity, envelope or semantics failures fail', () => {
    for (const o of [{ ok: false }, { sem: false }, { id: false }, { lr: false }, { fs: false }])
      assert.equal(r2Verdict(['a'], [subj('a', o)]).ok, false, JSON.stringify(o));
  });
});

describe('the subject cap', () => {
  it('230 reconciliation subjects; worst case 3 slice folds × 1,023 + 200 (1.0.0 §9.4: 3,269) + 230 within 5,000', () => {
    assert.equal(RECON_MAX_SUBJECTS, 230);
    assert.equal(projectedSubjects([1023, 1023, 1023]), 3499);
    assert.ok(projectedSubjects([1023, 1023, 1023]) <= 5000);
    assert.equal(projectedSubjects([0, 0, 0]), 430);
  });
});
