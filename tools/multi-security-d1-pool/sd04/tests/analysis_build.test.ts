// MSD1-SD04 analysis assembly fixtures (tools/multi-security-d1-pool/sd04/analysis_build.ts): census folding, the tested
// centre's Rankable form, the fail-closed reproduction of the sealed selection, the cutoff summary (roles, abstentions,
// strata probes, confirmation), the final subset rows with chains, fold stability, Wilson intervals and quantiles.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type P1Row,
  type P1Stats,
  type P2Ev,
  type SelectionRec,
  type SubsetCensus,
  type Tested,
  cutoffSummary,
  foldCensus,
  quantiles,
  selectionProblems,
  stabilityOf,
  subsetRowsOf,
  testedOf,
  wilson
} from '../analysis_build.ts';
import { overallRanking, statusOf } from '../analysis_core.ts';

const COLS = ['key', 'id', 'net', 'dd', 'plLiq', 'bdLiq', 'plMarked', 'bdMarked', 'lots', 'wins', 'losses', 'interest', 'costs', 'held', 'sessions', 'riskPass', 'allFunded', 'bookLots', 'bookPrincipalDays'];
const crow = (key: string, net: number, riskPass: boolean, dd = 10_000) => [key, `id-${key}`, net, dd, 1000, 2000, 0, 0, 5, 3, 2, 10, 5, 300, 1000, riskPass, true, '', ''];

const stats = (id: string, robust: number, p10: number, p90Dd = 20_000): P1Stats => ({ id, robust, median: robust, p10, p90Net: robust * 2, p90Dd });
const ev = (key: string, over: Partial<P2Ev> = {}): P2Ev => ({
  key,
  id: `id-${key}`,
  subset: key.slice(0, key.indexOf('#')),
  role: 'band-choice',
  strata: ['S1'],
  qualified: true,
  failed: [],
  centre: { net: 1, dd: 1, sessionsHeld: 300, sessions: 1000, lots: 5, interest: 10, costs: 5 },
  confirm: { p10: 100, median: 200, p90Net: 300, p90Dd: 20_000, robust: 150, n: 380 },
  confirmEnvelopeP90: { markedDd: 20_000, principalLossLiq: 5_000, bankedDdLiq: 6_000 },
  stress: { 'cost 10 bps': { net: 50, dd: 1 } },
  secondary35: { qualified: true },
  participation: { DE: { status: 'funded', principalDaysShare: 1, lots: 5 } },
  detailLots: [
    { book: 'DE', entry: '2017-01-03', exit: '2017-02-01', net: 100, reason: 'take profit', days: 29 },
    { book: 'DE', entry: '2017-03-01', exit: '2017-06-01', net: -50, reason: 'unconditional maximum hold', days: 92 },
    { book: 'DE', entry: '2017-06-05', exit: null, net: 10, reason: null, days: 10 }
  ] as never,
  detailHash: `h-${key}`,
  ...over
});
const T = (key: string, robust: number, p10: number, over: Partial<P2Ev> = {}, net = robust, strata = ['S1']): Tested =>
  testedOf(
    ev(key, over),
    stats(`id-${key}`, robust, p10),
    { net, dd: 10_000, plLiq: 1000, bdLiq: 2000, held: 300, sessions: 1000, riskPass: true },
    { activeInputs: 4, allPlain: key.startsWith('EWA'), symbols: key.slice(0, key.indexOf('#')).split('+') },
    strata
  );

const selRec = (tested: readonly Tested[], subsets: string[], cutoff = 'C19'): SelectionRec => {
  const order = (xs: Tested[]) => [...xs].sort((a, b) => b.robust - a.robust); // fixtures: distinct R, far apart (no band)

  return {
    cutoff,
    subsets: subsets.map((s) => {
      const ts = tested.filter((t) => t.subset === s);
      const q = order(ts.filter((t) => t.qualified));

      return {
        subset: s,
        size: s.split('+').length,
        p1Centres: ts.length + 1,
        tested: ts.map((t) => ({ key: t.key, role: t.role, qualified: t.qualified, failed: [...t.failed] })),
        qualified: q.length,
        selected: q[0] ? { key: q[0].key, id: q[0].id, members: [`m-${q[0].key}`], robust: q[0].robust, p10: q[0].p10, p90Dd: q[0].p90Dd } : null,
        abstention: q[0] ? null : ts.length ? 'no tested centre passed Q1–Q6' : 'no centre tested'
      };
    }),
    counts: { selected: 0, abstained: 0, qualifiedCentres: 0 },
    ranking: order(tested.filter((t) => t.qualified)).map((t, i) => ({ rank: i + 1, key: t.key })),
    diagnostics: []
  };
};

describe('census folding', () => {
  it('keeps the best risk-passing row and the best row of any status per subset; ties keep the first (canonical) row', () => {
    const acc = new Map<string, SubsetCensus>();

    foldCensus(acc, COLS, [crow('DE#0', 500, false), crow('DE#1', 300, true), crow('DE#2', 300, true), crow('DE#3', -5, false)]);
    foldCensus(acc, COLS, [crow('EWA#0', -1, false)]);

    const de = acc.get('DE')!;

    assert.equal(de.rows, 4);
    assert.equal(de.riskPass, 2);
    assert.equal(de.positive, 3);
    assert.deepEqual(de.bestNominal, { key: 'DE#1', net: 300, dd: 10_000 });
    assert.deepEqual(de.bestAny, { key: 'DE#0', net: 500, dd: 10_000 });
    assert.equal(acc.get('EWA')!.bestNominal, null);
  });
  it('refuses a missing column and a non-finite net', () => {
    assert.throws(() => foldCensus(new Map(), COLS.filter((c) => c !== 'riskPass'), []), /riskPass/);
    assert.throws(() => foldCensus(new Map(), COLS, [crow('DE#0', NaN, true)]), /non-finite/);
  });
});

describe('tested centres and the selection self-check', () => {
  const tested = [
    T('DE#0.1', 900, 50),
    T('DE#1.1', 1000, 40, { qualified: false, failed: ['Q4'], role: 'band-choice' }),
    T('DE#2.2', 400, 30, { role: 'runner-up' }),
    T('EWA#0', 700, 20, { role: 'global', strata: ['S4'] }, 700, ['S4']),
    T('DE+EWA#0.0', 100, 5, { qualified: false, failed: ['Q2', 'Q3'] })
  ];
  const sel = selRec(tested, ['DE', 'EWA', 'DE+EWA', 'GDX']);

  it('builds the Rankable form from the selection statistics and the census row', () => {
    const t = tested[0]!;

    assert.equal(t.robust, 900);
    assert.equal(t.p10, 50);
    assert.equal(t.bdLiq, 2000);
    assert.equal(t.activeInputs, 4);
    assert.deepEqual(t.symbols, ['DE']);
    assert.deepEqual(t.confirm, { p10: 100, p50: 200, p90: 300, p90Dd: 20_000 });
    assert.equal(t.stress10, 50);
  });
  it('reproduces the sealed selection exactly (no problems)', () => {
    assert.deepEqual(selectionProblems(tested, sel), []);
  });
  it('fails closed on a different selection, a missing tested centre, a changed verdict and a reordered ranking', () => {
    const wrong = structuredClone(sel);

    wrong.subsets[0]!.selected!.key = 'DE#2.2';
    assert.ok(selectionProblems(tested, wrong).some((p) => p.includes('selection')));
    assert.ok(selectionProblems(tested.slice(1), sel).some((p) => p.includes('tested keys')));

    const verdict = structuredClone(sel);

    verdict.subsets[0]!.tested[0]!.qualified = false;
    assert.ok(selectionProblems(tested, verdict).some((p) => p.includes('qualified/role')));

    const rank = structuredClone(sel);

    rank.ranking.reverse();
    assert.ok(selectionProblems(tested, rank).some((p) => p.includes('ranking')));
  });
  it('summarizes a cutoff: roles, abstentions by reason, strata probes, failures, confirmation, selected trades', () => {
    const p1: P1Row[] = [
      ...tested.map((t) => ({ key: t.key, strata: t.strata, robust: t.robust, censusNet: t.net, riskPass: true, p90Dd: t.p90Dd })),
      { key: 'GDX#0', strata: ['S7'], robust: -5, censusNet: -5, riskPass: false, p90Dd: 50_000 }
    ];
    const s = cutoffSummary({ cutoff: 'C19', census: new Map(), censusBySize: { 3: 12_000, 4: 3_000 }, p1, tested, selection: sel });

    assert.deepEqual(s.problems, []);
    assert.equal(s.counts.selected, 2);
    assert.equal(s.counts.abstained, 2);
    assert.deepEqual(s.counts.abstentions, { 'no tested centre passed Q1–Q6': 1, 'no centre tested': 1 });
    assert.deepEqual(s.counts.p2ByRole, { 'band-choice': { tested: 3, qualified: 1 }, 'runner-up': { tested: 1, qualified: 1 }, global: { tested: 1, qualified: 1 } });
    assert.equal(s.roles['robust-profit']!.key, 'DE#0.1');
    assert.equal(s.roles['actual-profit']!.key, 'DE#0.1');
    assert.equal(s.roles['robust-profit']!.trades.capExits, 1);
    assert.equal(s.roles['robust-profit']!.trades.reentryAfterCap.reentered, 1);
    assert.equal(s.failures.unqualified, 2);
    assert.equal(s.failures.single, 1);
    assert.equal(s.failures.multiple, 1);
    assert.equal(s.strataProbe.S7!.p1, 1);
    assert.equal(s.strataProbe.S7!.p1Plausible, 0);
    assert.equal(s.strataProbe.S4!.p2Qualified, 1);
    assert.deepEqual(s.frames[3], { census: 12_000, beyondTop5000: 7_000 });
    assert.deepEqual(s.frames[5], { census: 0, beyondTop5000: 0 });
    assert.equal(s.selected.length, 2);
    assert.equal(s.selected[0]!.occupancy, 0.3);
    assert.equal(s.confirmation.qualified.p10.n, 3);
    assert.deepEqual(s.strataLeaders.plain!.map((x) => x.key), ['EWA#0']);
    assert.deepEqual(s.strataLeaders.other, []);
  });
});

describe('final rows, chains and stability', () => {
  const t24 = [T('DE#0', 900, 50), T('EWA#0', 700, 20), T('GDX#0', 100, 5, { qualified: false, failed: ['Q1'] })];
  const s24 = selRec(t24, ['DE', 'EWA', 'GDX', 'XME'], 'C24');
  const census = new Map<string, SubsetCensus>([
    ['DE', { rows: 3, riskPass: 1, positive: 2, bestNominal: { key: 'DE#0', net: 900, dd: 1 }, bestAny: { key: 'DE#0', net: 900, dd: 1 } }],
    ['GDX', { rows: 2, riskPass: 0, positive: 0, bestNominal: null, bestAny: { key: 'GDX#0', net: -3, dd: 1 } }],
    ['EWA', { rows: 1, riskPass: 1, positive: 1, bestNominal: { key: 'EWA#0', net: 700, dd: 1 }, bestAny: { key: 'EWA#0', net: 700, dd: 1 } }]
  ]);
  const yes = (xs: string[]) => new Map(xs.map((x) => [x, true]));
  const rows = subsetRowsOf({
    subsets: ['DE', 'EWA', 'GDX', 'XME'].map((n) => ({ name: n, size: 1, symbols: [n] })),
    census,
    selection: s24,
    tested: t24,
    selectedAt: { C19: yes(['DE', 'EWA']), C21: yes(['DE']), C23: yes(['DE', 'EWA']), C24: yes(['DE', 'EWA']) },
    chains: new Map([
      ['DE', { subset: 'DE', picks: ['a', 'b', 'c'], legacy: { status: 'strict' as const, net: 5_000, markedDd: 9_000 } }],
      ['EWA', { subset: 'EWA', picks: ['a', null, 'c'], legacy: { status: 'incomplete' as const, net: null, markedDd: null } }]
    ])
  });

  it('maps every subset with its census, selection, chain and per-cutoff selection flags', () => {
    const by = Object.fromEntries(rows.map((r) => [r.subset, r]));

    assert.equal(by.DE!.selected!.key, 'DE#0');
    assert.equal(by.DE!.chain!.status, 'strict');
    assert.equal(by.EWA!.selectedAt.C21, false);
    assert.equal(by.GDX!.selected, null);
    assert.equal(by.GDX!.abstention, 'no tested centre passed Q1–Q6');
    assert.equal(by.XME!.censusRows, 0);
    assert.equal(by.XME!.chain, null);
  });
  it('numbers them with the predeclared statuses', () => {
    const ranked = overallRanking(rows);

    assert.deepEqual(ranked.map((r) => [r.subset, r.status]), [
      ['DE', 'qualified'],
      ['EWA', 'incomplete'],
      ['GDX', 'nominal-only'],
      ['XME', 'not evaluated']
    ]);
    assert.equal(statusOf(ranked[0]!), 'qualified');
  });
  it('refuses a subset without a selection row', () => {
    assert.throws(
      () => subsetRowsOf({ subsets: [{ name: 'KBE', size: 1, symbols: ['KBE'] }], census, selection: s24, tested: t24, selectedAt: {}, chains: null }),
      /no selection row/
    );
  });
  it('measures fold stability on the subsets selected at both cutoffs', () => {
    const a = selRec([T('DE#0', 900, 50), T('EWA#0', 700, 20), T('XME#0', 300, 1)], ['DE', 'EWA', 'XME'], 'C19');
    const b = selRec([T('DE#0', 800, 50), T('EWA#1', 100, 20)], ['DE', 'EWA', 'XME'], 'C21');
    const s = stabilityOf(a, b);

    assert.equal(s.bothSelected, 2);
    assert.equal(s.sameMembers, 1);
    assert.equal(s.robustSpearman, 1);
  });
});

describe('Wilson intervals and quantiles', () => {
  it('matches known values and handles empty inputs', () => {
    const w = wilson(5, 10);

    assert.ok(Math.abs(w.lo! - 0.2366) < 1e-4 && Math.abs(w.hi! - 0.7634) < 1e-4);
    assert.deepEqual(wilson(0, 0), { share: null, lo: null, hi: null });
    assert.equal(wilson(0, 20).lo, 0);
    assert.deepEqual(quantiles([3, 1, 2, NaN]), { n: 3, min: 1, p10: 1.2, p50: 2, p90: 2.8, max: 3 });
    assert.deepEqual(quantiles([]), { n: 0, min: null, p10: null, p50: null, p90: null, max: null });
  });
});
