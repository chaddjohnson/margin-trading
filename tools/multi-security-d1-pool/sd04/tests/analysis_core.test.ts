// MSD1-SD04 analysis/export/ranking core fixtures (brief AM4 "Analysis and exports"; PROTOCOL-1.2.0.md §7 tooling gate;
// synthetic inputs only, no market data): complete chains, abstentions, failures, duplicate roles, empty strata, ties,
// all-plain; the corrected cap-exit counting (exact reason, never the D1 maximum hold); the predeclared export rule.
//
//   node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test \
//     tools/multi-security-d1-pool/sd04/tests/analysis_core.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CAP_EXIT, D1_MAXIMUM_HOLD } from '../../../../src/multi-security-d1-pool-sd04/reporting.ts';
import {
  type Centre,
  type SubsetRow,
  attritionOf,
  averageRanks,
  balancedRatio,
  exportSubjects,
  failureTally,
  overallRanking,
  rankingsOf,
  rolesOf,
  spearman,
  statusOf,
  strataLeaders,
  strataOf,
  topLists,
  tradeSummaryOf
} from '../analysis_core.ts';

let n = 0;
const centre = (o: Partial<Centre> & { key?: string } = {}): Centre => {
  n++;
  const key = o.key ?? `XBI#${n}`;

  return {
    key,
    id: `dp1-${String(n).padStart(4, '0')}`,
    subset: key.split('#')[0]!,
    size: key.split('#')[0]!.split('+').length,
    symbols: key.split('#')[0]!.split('+'),
    robust: 1000,
    p10: 500,
    p90Dd: 20000,
    bdLiq: 10000,
    dd: 15000,
    plLiq: 5000,
    activeInputs: 10,
    net: 50000,
    held: 1000,
    sessions: 2264,
    allPlain: false,
    strata: [],
    qualified: true,
    failed: [],
    ...o
  };
};

describe('roles and the Pareto set', () => {
  it('no qualified centre: every role empty (an abstaining cutoff)', () => {
    const r = rolesOf([centre({ qualified: false, failed: ['Q1'] })]);

    assert.equal(r.qualified, 0);
    assert.deepEqual(Object.values(r.holders), [null, null, null, null]);
    assert.deepEqual(r.pareto, []);
    assert.deepEqual(r.byKey, {});
  });
  it('one centre holds every role (duplicate roles are all listed)', () => {
    const a = centre();
    const r = rolesOf([a, centre({ qualified: false, failed: ['Q4'], robust: 9e9, net: 9e9 })]);

    assert.deepEqual(r.byKey[a.key], ['robust-profit', 'actual-profit', 'balanced', 'lower-drawdown']);
    assert.deepEqual(
      r.pareto.map((c) => c.key),
      [a.key]
    );
  });
  it('distinct holders by their own statistics; confirmation never ranks', () => {
    const rp = centre({ robust: 10000, p10: 6000, net: 40000, p90Dd: 30000 });
    const ap = centre({ robust: 7000, p10: 4000, net: 90000, p90Dd: 31000 });
    const bal = centre({ robust: 6000, p10: 3000, net: 30000, p90Dd: 5000 }); // 1.2 vs rp 0.33
    const ld = centre({ robust: 5000, p10: 2000, net: 20000, p90Dd: 4000 }); // ≥ 50 % of 10,000
    const low = centre({ robust: 4999, p10: 1000, net: 10000, p90Dd: 100 }); // < 50 %: never lower-drawdown
    const r = rolesOf([low, ld, bal, ap, rp]);

    assert.equal(r.holders['robust-profit']!.key, rp.key);
    assert.equal(r.holders['actual-profit']!.key, ap.key);
    assert.equal(r.holders.balanced!.key, low.key); // 4,999 / 100 is the highest ratio (no R floor for balanced)
    assert.equal(r.holders['lower-drawdown']!.key, ld.key);
    assert.equal(r.qualified, 5);
    void bal;
  });
  it('ties break on the robust order', () => {
    const first = centre({ robust: 10000, p10: 9000, net: 50000 });
    const second = centre({ robust: 10000, p10: 8000, net: 50000 });
    const r = rolesOf([second, first]);

    assert.equal(r.holders['actual-profit']!.key, first.key);
    assert.equal(r.holders['lower-drawdown']!.key, first.key);
  });
  it('balanced: P90 DD 0 is +∞ for a positive R; the lower-drawdown floor keeps a non-positive holder eligible', () => {
    assert.equal(balancedRatio(5, 0), Infinity);
    assert.equal(balancedRatio(-5, 0), -Infinity);
    assert.equal(balancedRatio(0, 0), 0);

    const neg = centre({ robust: -100, p10: 1, p90Dd: 9000 });
    const r = rolesOf([neg, centre({ robust: -300, p10: 0, p90Dd: 10 })]);

    assert.equal(r.holders['robust-profit']!.key, neg.key);
    assert.equal(r.holders['lower-drawdown']!.key, neg.key); // −300 < −150: not eligible
  });
  it('Pareto: dominated centres out, identical points all kept, in the robust order', () => {
    const a = centre({ robust: 900, p10: 500, net: 100, dd: 10, p90Dd: 10 });
    const twin = centre({ robust: 800, p10: 500, net: 100, dd: 10, p90Dd: 10 });
    const dominated = centre({ robust: 1000, p10: 400, net: 90, dd: 11, p90Dd: 11 });
    const trade = centre({ robust: 700, p10: 100, net: 200, dd: 50, p90Dd: 50 });
    const r = rolesOf([trade, dominated, twin, a]);

    assert.deepEqual(
      r.pareto.map((c) => c.key),
      [a.key, twin.key, trade.key].sort(
        (x, y) => r.pareto.findIndex((c) => c.key === x) - r.pareto.findIndex((c) => c.key === y)
      )
    );
    assert.equal(
      r.pareto.some((c) => c.key === dominated.key),
      false
    );
    assert.equal(r.pareto.length, 3);
  });
});

describe('composition strata', () => {
  it('memberships (several allowed); other only when none applies', () => {
    assert.deepEqual(strataOf({ symbols: ['DE', 'EWA'], allPlain: true }), ['DE', 'EWA', 'plain']);
    assert.deepEqual(strataOf({ symbols: ['XBI', 'GDX'], allPlain: false }), ['other']);
    assert.deepEqual(strataOf({ symbols: ['XBI'], allPlain: true }), ['plain']);
  });
  it('empty strata stay empty; leaders in the robust order; unqualified excluded', () => {
    const p1 = centre({ key: 'XBI+GDX#0.0', allPlain: true, robust: 100 });
    const p2 = centre({ key: 'XBI+GDX#1.1', allPlain: true, robust: 200 });
    const unq = centre({ key: 'XBI+GDX#2.2', allPlain: true, robust: 900, qualified: false, failed: ['Q2'] });
    const s = strataLeaders([p1, p2, unq], 3);

    assert.deepEqual(s.DE, []);
    assert.deepEqual(s.EWA, []);
    assert.deepEqual(s.other, []);
    assert.deepEqual(
      s.plain.map((c) => c.key),
      [p2.key, p1.key]
    );
  });
});

const row = (o: Partial<SubsetRow> & { subset: string }): SubsetRow => ({
  size: o.subset.split('+').length,
  symbols: o.subset.split('+'),
  censusRows: 10,
  bestNominal: { key: `${o.subset}#0`, net: 1000, dd: 100 },
  bestAny: { key: `${o.subset}#0`, net: 1000, dd: 100 },
  p1Centres: 3,
  tested: 1,
  qualifiedCentres: 1,
  selected: null,
  abstention: 'no tested centre passed Q1–Q6',
  selectedAt: { C19: false, C21: false, C23: false, C24: false },
  chain: null,
  ...o
});
const all = { C19: true, C21: true, C23: true, C24: true };

describe('subset status (the chronology column)', () => {
  it('every precedence case', () => {
    assert.equal(statusOf(row({ subset: 'A', censusRows: 0 })), 'not evaluated');
    assert.equal(statusOf(row({ subset: 'A' })), 'nominal-only');
    assert.equal(statusOf(row({ subset: 'A', selectedAt: { ...all, C19: false } })), 'incomplete'); // no chain
    for (const [st, want] of [
      ['incomplete', 'incomplete'],
      ['blocked', 'incomplete'],
      ['unsupported', 'unsupported'],
      ['legacy', 'unsupported'],
      ['strict', 'qualified']
    ] as const)
      assert.equal(statusOf(row({ subset: 'A', selectedAt: all, chain: { status: st, net: 1, markedDd: 1 } })), want, st);
  });
});

describe('rankings', () => {
  const sA = centre({ key: 'A#0', robust: 5000, p10: 100, p90Dd: 30000, net: 9000, held: 100 });
  const sB = centre({ key: 'B#0', robust: 5000, p10: 300, p90Dd: 10000, net: 8000, held: 0 });
  const sC = centre({ key: 'C+D#0.0', robust: 1000, p10: 900, p90Dd: 20000, net: 7000, held: 10 });
  const rows = [
    row({ subset: 'Z', bestNominal: null, bestAny: { key: 'Z#0', net: 50, dd: 1 } }),
    row({ subset: 'Y', bestNominal: { key: 'Y#0', net: 500, dd: 1 } }),
    row({ subset: 'X', bestNominal: { key: 'X#0', net: 500, dd: 1 } }), // tie with Y on nominal: name order
    row({ subset: 'W', censusRows: 0, bestNominal: null, bestAny: null, p1Centres: 0, tested: 0, qualifiedCentres: 0 }),
    row({ subset: 'A', selected: sA, abstention: null, selectedAt: all, chain: { status: 'legacy', net: 9e5, markedDd: 1 } }),
    row({ subset: 'B', selected: sB, abstention: null, selectedAt: all, chain: { status: 'strict', net: 100, markedDd: 1 } }),
    row({ subset: 'C+D', selected: sC, abstention: null, selectedAt: { ...all, C21: false }, chain: { status: 'incomplete', net: null, markedDd: null } })
  ];
  const ranked = overallRanking(rows);

  it('numbers every subset once: selections in the robust order, then nominal, then name', () => {
    assert.deepEqual(
      ranked.map((r) => [r.rank, r.subset]),
      [
        [1, 'B'], // in the 2 % band with A, higher selection P10
        [2, 'A'],
        [3, 'C+D'],
        [4, 'X'],
        [5, 'Y'],
        [6, 'Z'],
        [7, 'W']
      ]
    );
    assert.deepEqual(
      ranked.map((r) => r.status),
      ['qualified', 'unsupported', 'incomplete', 'nominal-only', 'nominal-only', 'nominal-only', 'not evaluated']
    );
  });
  it('the separate rankings', () => {
    const k = rankingsOf(ranked);

    assert.deepEqual(k.robust, ['B', 'A', 'C+D']);
    assert.deepEqual(k.nominal.slice(0, 3), ['A', 'B', 'C+D']); // bestNominal 1,000 each, tie → overall rank
    assert.deepEqual(k.chronology, ['B', 'A', 'C+D']); // strict, legacy, incomplete
    assert.deepEqual(k.risk, ['B', 'C+D', 'A']); // P90 marked DD ascending
    assert.deepEqual(k.productivity, ['C+D', 'A', 'B']); // 700, 90, N/A (no occupied session) last
    assert.deepEqual(k.bySize[2], ['C+D']);
    assert.deepEqual(k.bySize[3], []);
    assert.equal(k.overall.length, 7);
  });
  it('top lists hold selected subsets only', () => {
    const t = topLists(ranked, 2, 5);

    assert.deepEqual(
      t.overall.map((r) => r.subset),
      ['B', 'A']
    );
    assert.deepEqual(
      t.bySize[1]!.map((r) => r.subset),
      ['B', 'A']
    );
    assert.deepEqual(t.bySize[4], []);
  });
  it('attrition P0 → P3 and the status counts', () => {
    const a = attritionOf(ranked);

    assert.equal(a.p0.subsets, 6);
    assert.equal(a.p0.rows, 60);
    assert.equal(a.p2.selected, 3);
    assert.equal(a.p2.abstained, 4);
    assert.deepEqual(a.p3, { chains: 3, complete: 2, strict: 1, legacy: 2, blocked: 0 });
    assert.deepEqual(a.status, { qualified: 1, unsupported: 1, incomplete: 1, 'nominal-only': 3, 'not evaluated': 1 });
  });
});

describe('failures and correlations', () => {
  it('Q1–Q6 tally: per gate, single (near-miss) and multiple; qualified centres excluded', () => {
    const t = failureTally([
      { qualified: true, failed: [] },
      { qualified: false, failed: ['Q3'] },
      { qualified: false, failed: ['Q3', 'Q6'] },
      { qualified: false, failed: ['Q1', 'Q3', 'Q3'] }
    ]);

    assert.deepEqual(t, { tested: 4, qualified: 1, unqualified: 3, perGate: { Q3: 3, Q6: 1, Q1: 1 }, single: 1, multiple: 2 });
  });
  it('Spearman with average ranks; undefined cases are null', () => {
    assert.deepEqual(averageRanks([10, 20, 20, 30]), [1, 2.5, 2.5, 4]);
    assert.equal(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1);
    assert.equal(spearman([1, 2, 3, 4], [4, 3, 2, 1]), -1);
    assert.ok(Math.abs(spearman([1, 2, 3, 4], [1, 2, 2, 3])! - 0.9486832980505138) < 1e-12);
    assert.equal(spearman([1, 1, 1], [1, 2, 3]), null);
    assert.equal(spearman([1], [1]), null);
    assert.equal(spearman([1, NaN], [1, 2]), null);
    assert.throws(() => spearman([1, 2], [1]));
  });
});

describe('trades (E2: the corrected exit counting)', () => {
  it('cap exits by the exact reason only; the D1 maximum hold is not a cap exit; open lots apart', () => {
    const s = tradeSummaryOf([
      { book: 'XBI', entry: '2016-01-04', exit: '2017-01-03', reason: CAP_EXIT, net: 100, days: 365 },
      { book: 'XBI', entry: '2017-01-10', exit: '2017-03-01', reason: D1_MAXIMUM_HOLD, net: -50, days: 50 },
      { book: 'GDX', entry: '2016-02-01', exit: '2016-02-11', reason: 'trailing stop', net: 30, days: 10 },
      { book: 'GDX', entry: '2018-02-01', exit: '2019-02-01', reason: `${CAP_EXIT} (x)`, net: 20, days: 365 },
      { book: 'GDX', entry: '2024-12-01', exit: null, reason: null, net: 5, days: 30 }
    ]);

    assert.equal(s.capExits, 1);
    assert.equal(s.d1MaximumHold, 1);
    assert.equal(s.exits.open, 1);
    assert.equal(s.holdDays.closed, 4);
    assert.equal(s.holdDays.median, 207.5);
    assert.equal(s.holdDays.max, 365);
    assert.deepEqual(s.books.XBI, { lots: 2, net: 50, capExits: 1, netShare: 50 / 105 });
    assert.deepEqual(s.reentryAfterCap, [{ book: 'XBI', capExit: '2017-01-03', nextEntry: '2017-01-10', gapDays: 7 }]);
  });
  it('no lots: empty summary without NaN', () => {
    const s = tradeSummaryOf([]);

    assert.equal(s.lots, 0);
    assert.equal(s.holdDays.mean, null);
    assert.deepEqual(s.books, {});
  });
});

describe('the predeclared C24 export subjects', () => {
  it('groups in priority order, deduplicated with every reason, all-plain and near-misses, capped with the omitted count', () => {
    const plain = centre({ key: 'XBI+GDX#0.0', allPlain: true, strata: ['S4'], robust: 3000, p10: 100 });
    const de = centre({ key: 'DE#1', robust: 9000, p10: 800 });
    const miss = centre({ key: 'EWA#2', qualified: false, failed: ['Q5'], robust: 99999 });
    const miss2 = centre({ key: 'EWA#3', qualified: false, failed: ['Q5', 'Q6'], robust: 99999 });
    const rescue = centre({ key: 'XBI+GDX+XLB#0.0.0', strata: ['S6'], robust: 100, p10: 1 });
    const rows = [
      row({ subset: 'DE', selected: de, abstention: null, selectedAt: all, chain: { status: 'strict', net: 10, markedDd: 1 } }),
      row({ subset: 'XBI+GDX', selected: plain, abstention: null, selectedAt: all }),
      row({ subset: 'XBI+GDX+XLB', selected: rescue, abstention: null, selectedAt: all }),
      row({ subset: 'EWA' })
    ];
    const ranked = overallRanking(rows);
    const x = exportSubjects({ ranked, centres: [de, plain, miss, miss2, rescue] });
    const by = Object.fromEntries(x.subjects.map((s) => [s.key, s.reasons]));

    assert.deepEqual(
      x.subjects.map((s) => s.key),
      [de.key, plain.key, rescue.key, miss.key]
    );
    assert.ok(by[de.key]!.includes('role: robust-profit') && by[de.key]!.includes('top 20 overall'));
    assert.ok(by[de.key]!.includes('chronology leader (strict)'));
    assert.ok(by[plain.key]!.includes('top 3 of stratum plain') && by[plain.key]!.includes('top 5 plain stratum S4'));
    assert.ok(by[rescue.key]!.includes('top 5 rescue'));
    assert.deepEqual(by[miss.key], ['near-miss (Q5)']); // exactly one failed gate; miss2 (two gates) never exported
    assert.equal(x.omitted, 0);

    const capped = exportSubjects({ ranked, centres: [de, plain, miss, miss2, rescue] }, 2);

    assert.deepEqual(
      capped.subjects.map((s) => s.key),
      [de.key, plain.key]
    );
    assert.equal(capped.omitted, 2);
  });
  it('nothing qualified: only near-misses, deterministic', () => {
    const m = centre({ key: 'EWA#9', qualified: false, failed: ['Q1'] });
    const a = exportSubjects({ ranked: overallRanking([row({ subset: 'EWA' })]), centres: [m] });
    const b = exportSubjects({ ranked: overallRanking([row({ subset: 'EWA' })]), centres: [m] });

    assert.deepEqual(a, b);
    assert.deepEqual(
      a.subjects.map((s) => s.key),
      [m.key]
    );
  });
});
