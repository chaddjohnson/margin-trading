// MSD1-SD04 analysis assembly fixtures (tools/multi-security-d1-pool/sd04/analysis_build.ts): census folding, the tested
// centre's Rankable form, the fail-closed reproduction of the sealed selection, the cutoff summary (roles, abstentions,
// strata probes, confirmation), the final subset rows with chains, fold stability, Wilson intervals and quantiles.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type ChainOut,
  type ChainsRec,
  type P1Row,
  type P1Stats,
  type P2Ev,
  type SelectionRec,
  type SubsetCensus,
  type Tested,
  cutoffSummary,
  foldCensus,
  failureCounts,
  quantiles,
  rankingsDocOf,
  selectionProblems,
  stabilityOf,
  subsetRowsOf,
  testedOf,
  wilson
} from '../analysis_build.ts';
import { overallRanking, statusOf } from '../analysis_core.ts';
import { type BankView, renderCutoffTables, renderPoolBanks, renderRankings, settingsOf, table } from '../report_render.ts';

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
  it('renders the per-cutoff tables (TABLES.md) without undefined or NaN cells', () => {
    const p1: P1Row[] = tested.map((t) => ({ key: t.key, strata: t.strata, robust: t.robust, censusNet: t.net, riskPass: true, p90Dd: t.p90Dd }));
    const s = cutoffSummary({ cutoff: 'C19', census: new Map(), censusBySize: {}, p1, tested, selection: sel });
    const md = renderCutoffTables([{ cutoff: 'C19', summary: s }, { cutoff: 'C21', summary: s }]).join('\n');

    for (const l of md.split('\n').filter((x) => x.startsWith('|'))) assert.ok(!l.includes('undefined') && !l.includes('NaN'), l);
    assert.ok(md.includes('| P2 qualified centres | 3 | 3 |'));
    assert.ok(md.includes('| Unqualified | 2 | 2 |'));
    assert.ok(md.includes('| robust-profit | DE | `DE#0.1` |'));
    assert.ok(md.includes('| other | — | none qualified |'));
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

describe('the final rankings document', () => {
  const names = ['DE', 'EWA', 'GDX', 'XME'];
  const t24 = [T('DE#0', 900, 50), T('EWA#0', 700, 20), T('GDX#0', 100, 5, { qualified: false, failed: ['Q1', 'Q3'] }), T('GDX#1', 90, 5, { qualified: false, failed: ['Q3'] })];
  const sels = {
    C19: selRec([T('DE#1', 500, 10), T('EWA#0', 400, 10)], names, 'C19'),
    C21: selRec([T('DE#1', 600, 10), T('EWA#1', 300, 10)], names, 'C21'),
    C23: selRec([T('DE#0', 800, 10)], names, 'C23'),
    C24: selRec(t24, names, 'C24')
  };
  const part = (fold: string, id: string | null, net: number, dd: number, bdd = 1000, pl = 1000) => ({ fold, id, sliceNet: net, sliceDd: dd, charge: 0, crossTerm: 0, sliceBankedDdLiq: bdd, slicePrincipalLossLiq: pl });
  const out = (status: ChainOut['status'], net: number, dd: number, parts: ChainOut['parts'], at = 'C19 (minute reset drawdown inside the slice)'): ChainOut => ({
    status, net, markedDd: dd, drawdownAt: at, charges: 0, within35: dd <= 35_000, parts, continuousBankedDdLiq: 30_000, abstained: parts.filter((p) => !p.id).length, blocked: []
  });
  const chains: ChainsRec = {
    counts: { subsets: 4, strict: 1, legacyOnly: 0, unsupported: 0, incomplete: 3, blocked: 0 },
    chains: [
      { subset: 'DE', size: 1, picks: ['DE#1', 'DE#1', 'DE#0'], legacy: out('strict', 9000, 20_000, [part('C19', 'a', -2000, 20_000), part('C21', 'a', 5000, 9000), part('C23', 'b', 6000, 3000)]), flat: out('legacy', 8000, 21_000, []) },
      { subset: 'EWA', size: 1, picks: ['EWA#0', 'EWA#1', null], legacy: out('incomplete', 100, 5000, [part('C19', 'c', 50, 1), part('C21', 'd', 50, 1), part('C23', null, 0, 0)]), flat: out('incomplete', 0, 0, []) },
      { subset: 'GDX', size: 1, picks: [null, null, null], legacy: out('incomplete', 0, 0, []), flat: out('incomplete', 0, 0, []) },
      { subset: 'XME', size: 1, picks: [null, null, null], legacy: out('incomplete', 0, 0, []), flat: out('incomplete', 0, 0, []) }
    ]
  };
  const census = new Map<string, SubsetCensus>(names.map((n, i) => [n, { rows: 4 - i, riskPass: 1, positive: 1, bestNominal: { key: `${n}#0`, net: 100 * (4 - i), dd: 1 }, bestAny: null }]));
  const rows = subsetRowsOf({
    subsets: names.map((n) => ({ name: n, size: 1, symbols: [n] })),
    census,
    selection: sels.C24,
    tested: t24,
    selectedAt: Object.fromEntries(Object.entries(sels).map(([c, s]) => [c, new Map(s.subsets.map((x) => [x.subset, Boolean(x.selected)]))])),
    chains: new Map(chains.chains.map((c) => [c.subset, { subset: c.subset, picks: c.picks, legacy: c.legacy }]))
  });
  const doc = rankingsDocOf({ rows, sels, chains });

  it('numbers every subset with its separate ranking positions, failures and chain detail', () => {
    assert.deepEqual(doc.problems, []);
    assert.deepEqual(doc.ranking.map((r) => [r.rank, r.subset, r.status]), [
      [1, 'DE', 'qualified'],
      [2, 'EWA', 'incomplete'],
      [3, 'GDX', 'nominal-only'],
      [4, 'XME', 'nominal-only']
    ]);
    assert.deepEqual(doc.ranking[0]!.positions, { size: 1, robust: 1, nominal: 1, chronology: 1, risk: 1, productivity: 1 });
    assert.equal(doc.ranking[2]!.positions.robust, null);
    assert.deepEqual(doc.ranking[2]!.failures, { Q1: 1, Q3: 2 });
    assert.equal(doc.ranking[0]!.chain!.legacy.parts.length, 3);
    assert.equal(doc.ranking[0]!.trades!.capExits, 1);
    assert.deepEqual(failureCounts([{ qualified: true, failed: [] }]), {});
  });
  it('attributes slice results over complete chains and counts statuses', () => {
    assert.equal(doc.chains.legacy.strict!.count, 1);
    assert.equal(doc.chains.flat.legacy!.count, 1);
    assert.deepEqual(doc.chains.bySize[1], { strict: 1, legacy: 0, unsupported: 0, incomplete: 3, blocked: 0 });
    assert.equal(doc.chains.attribution[0]!.slice, '2020–2021');
    assert.equal(doc.chains.attribution[0]!.chains, 1);
    assert.equal(doc.chains.attribution[0]!.negative, 1);
    assert.equal(doc.chains.attribution[0]!.maxDdHere, 1);
    assert.equal(doc.chains.continuousBankedDdOver25k, 1);
    assert.equal(doc.statusCounts.qualified, 1);
    assert.equal(doc.stability.length, 3);
  });
  it('fails closed when a chain does not chain the sealed fold selections', () => {
    const bad = structuredClone(chains);

    bad.chains[0]!.picks[1] = 'DE#0';
    assert.ok(rankingsDocOf({ rows, sels, chains: bad }).problems.some((p) => p.includes('chain pick C21')));
  });
  it('renders RANKINGS.md: every subset numbered once, consistent table widths, the top lists and separate rankings', () => {
    const md = renderRankings(doc, { source: 'analysis/rankings.json', sha256: 'abc' });
    const full = md.slice(md.indexOf('## The complete numbered ranking'));
    const numbered = full.split('\n').filter((l) => /^\| \d+ \| /.test(l));

    assert.deepEqual(numbered.map((l) => l.split(' | ')[1]), ['DE', 'EWA', 'GDX', 'XME']);
    for (const l of md.split('\n').filter((x) => x.startsWith('|'))) assert.ok(!l.includes('undefined') && !l.includes('NaN'), l);
    assert.ok(md.includes('| 1 | DE | qualified | `DE#0` |'));
    assert.ok(md.includes('| Q1×1 Q3×2 |'));
    assert.ok(md.includes('| Y Y Y Y | strict $9,000 / $20,000 |'));
    assert.ok(md.includes('### Size 2\n\nNo subset of this size has a C24 selection.'));
    assert.ok(md.includes('| nominal-only | 2 |'));
  });
  it('renders POOL_BANKS.md member ids from the configuration tuple and exact settings', () => {
    const bank = (s: string, i: number): BankView => ({ index: i, label: `${s} L${i}`, id: `${s.toLowerCase()}-${i}`, roles: ['robust-leader'], plain: false, cap: i ? 15 : null, em: i === 0, centreNet: 1000, centreDd: 500, selectRobust: 900, settings: 'x=1' });
    const banks = { C24: { DE: [bank('DE', 0), bank('DE', 1)], EWA: [bank('EWA', 0), bank('EWA', 1)] } };
    const md = renderPoolBanks({
      cutoffs: ['C24'],
      symbols: ['DE', 'EWA'],
      banks,
      census: { C24: { bySize: [0, 4, 4], total: 8 } },
      selected: { C24: [{ subset: 'DE+EWA', key: 'DE+EWA#1.0', id: 'pool-1', robust: 5000, p10: 100, p90Dd: 20_000 }] },
      sources: 'fixtures'
    });

    assert.ok(md.includes('| DE+EWA | DE:1 EWA:0 | `de-1` `ewa-0` | `pool-1` | $5,000 | $100 | $20,000 |'));
    assert.ok(md.includes('| DE | 0 | DE L0 | `de-0` | robust-leader | no | — | AND 975/1/100 |'));
    assert.ok(md.includes('| C24 | 2 | 2 | 4 / 4 | 8 |'));
    assert.equal(
      settingsOf({ d1: { 'D1:DE': { a: 1, b: 2 } }, controls: { 'D1:DE': { gate: { mode: 'on', n: 4 } } }, emergency: null, cap: { books: { 'D1:DE': { days: 15 } } } }),
      'a=1, b=2; controls: gate{mode=on, n=4}; cap: 15 d; emergency: OFF'
    );
    assert.throws(() => table([['a', 'l']], [['1', '2']]), /2 cells/);
  });
});
