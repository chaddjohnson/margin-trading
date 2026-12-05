// MSD1-A02 focused tests (synthetic traces; no market data): interval ordering and the closed boundary, the tie order, no
// look-ahead of the timing-only allocation emulator, double counting, censored lots, deterministic metrics, the 112-pool
// manifest, the hard five-book cap and the refusals before evaluation, and merge regressions of the Phase 12 topology API.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, test } from 'node:test';
import {
  type Opp,
  activeSessions,
  coincidence,
  contention,
  emulateFirstEligible,
  groupCoverage,
  holdProfile,
  holder,
  matched,
  outcomeSummary,
  overlap,
  parseCsv,
  quantile,
  traceFromCsv
} from '../analysis.ts';
import {
  PoolAdmissionError,
  UNIVERSE,
  admissionErrors,
  admitPool,
  assertWithinCap,
  candidateCounts,
  categoryOf,
  enumeratePools,
  excludedSubsets,
  roleAssignments,
  standaloneReferences
} from '../pools.ts';
import { POOL_MAX_BOOKS, topologyErrors, topologyId, topologyOf } from '../../d1-pools/topology.ts';

const H = 3600;
// a synthetic lot: decision at session ds (+ hour offset), exit at session xs; one session = one day from 2020-01-06
const T0 = Date.parse('2020-01-06T15:00:00Z') / 1000;
const at = (s: number, h = 0) => T0 + s * 86_400 + h * H;
const opp = (sym: string, trade: number, ds: number, xs: number, o: Partial<Opp> = {}): Opp => ({
  sym,
  role: 'P',
  id: `${sym}-id`,
  trade,
  kind: 'deep',
  dT: at(ds),
  eT: at(ds, 0.25),
  xT: at(xs, 1),
  dS: ds,
  eS: ds,
  xS: xs,
  censored: false,
  net: 100,
  ...o
});
const N = 40;
const hash = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex');

describe('intervals and the closed boundary', () => {
  test('a decision AT the blocker’s exit instant is blocked; one second later it is not', () => {
    const A = [opp('A', 1, 2, 5)];
    const atExit = opp('B', 1, 5, 7, { dT: A[0]!.xT });
    const after = opp('B', 1, 5, 7, { dT: A[0]!.xT + 1 });

    assert.equal(contention(A, [atExit], ['A', 'B']).filter((c) => c.blocked).length, 1);
    assert.equal(contention(A, [after], ['A', 'B']).length, 0);
    assert.equal(holder(A, A[0]!.dT)?.trade, 1);
    assert.equal(holder(A, A[0]!.dT - 1), null);
  });

  test('an exact decision tie is contended only when the blocker precedes in the tie order', () => {
    const A = [opp('A', 1, 3, 6)];
    const B = [opp('B', 1, 3, 4)];

    const ab = contention(A, B, ['A', 'B']);
    const ba = contention(A, B, ['B', 'A']);

    assert.equal(ab[0]!.exactTie, true);
    assert.equal(ab[0]!.blocked, true);
    assert.equal(ba[0]!.blocked, false);
    assert.equal(
      emulateFirstEligible(
        [
          { sym: 'A', opps: A },
          { sym: 'B', opps: B }
        ],
        ['A', 'B']
      ).find((g) => g.sym === 'B')!.outcome,
      'refused'
    );
    assert.equal(
      emulateFirstEligible(
        [
          { sym: 'A', opps: A },
          { sym: 'B', opps: B }
        ],
        ['B', 'A']
      ).find((g) => g.sym === 'A')!.outcome,
      'refused'
    );
  });

  test('later availability: the contended lot outlives the blocker (availability only, no P&L inferred)', () => {
    const A = [opp('A', 1, 2, 5)];
    const B = [opp('B', 1, 3, 9)];
    const c = contention(A, B, ['A', 'B'])[0]!;

    assert.equal(c.laterAvailable, true);
    assert.equal(c.remainingSessions, 4);
    assert.equal(c.remainingDays, 4);
    assert.equal(c.fillInside, true);
  });
});

describe('no look-ahead and determinism of the allocation emulator (timing only)', () => {
  const books = [
    { sym: 'A', opps: [opp('A', 1, 1, 4), opp('A', 2, 8, 12), opp('A', 3, 20, 22)] },
    { sym: 'B', opps: [opp('B', 1, 2, 3), opp('B', 2, 5, 9), opp('B', 3, 13, 25)] },
    { sym: 'C', opps: [opp('C', 1, 4, 6), opp('C', 2, 12, 14), opp('C', 3, 30, 33, { censored: true })] }
  ];
  const tie = ['A', 'B', 'C'];

  test('each decision’s outcome depends only on decisions at or before it', () => {
    const full = emulateFirstEligible(books, tie);

    for (const cut of [3, 8, 12, 20]) {
      const trunc = books.map((b) => ({ sym: b.sym, opps: b.opps.filter((o) => o.dS <= cut) }));
      const part = emulateFirstEligible(trunc, tie);

      assert.deepEqual(part, full.slice(0, part.length));
    }
  });

  test('a funded lot holds the slot through its exit inclusive; refusals never feed back', () => {
    const g = emulateFirstEligible(books, tie);

    assert.deepEqual(
      g.map((x) => `${x.sym}${x.trade}:${x.outcome[0]}`),
      ['A1:g', 'B1:r', 'C1:r', 'B2:g', 'A2:r', 'C2:g', 'B3:r', 'A3:g', 'C3:g']
    );
  });

  test('input order does not matter (deterministic metrics)', () => {
    const shuffled = [books[2]!, books[0]!, books[1]!];

    assert.equal(hash(emulateFirstEligible(shuffled, tie)), hash(emulateFirstEligible(books, tie)));
    assert.equal(hash(groupCoverage(shuffled, tie, N)), hash(groupCoverage(books, tie, N)));
  });

  test('a book deciding inside its own funded lot is an error, never silently accepted', () => {
    assert.throws(
      () => emulateFirstEligible([{ sym: 'A', opps: [opp('A', 1, 1, 5), opp('A', 2, 3, 6)] }], ['A']),
      /holds a lot/
    );
  });
});

describe('double counting and censored lots', () => {
  test('a decision inside two blockers counts once per blocker pairwise and ONCE at the group level', () => {
    const A = { sym: 'A', role: 'P', id: 'a', opps: [opp('A', 1, 1, 10)] };
    const B = { sym: 'B', role: 'P', id: 'b', opps: [opp('B', 1, 2, 9)] };
    const C = { sym: 'C', role: 'P', id: 'c', opps: [opp('C', 1, 5, 6)] };

    assert.equal(contention(A.opps, C.opps, ['A', 'B', 'C']).length, 1);
    assert.equal(contention(B.opps, C.opps, ['A', 'B', 'C']).length, 1);

    const g = groupCoverage([A, B, C], ['A', 'B', 'C'], N);

    assert.equal(g.decisions, 3);
    assert.equal(g.decisionsInsideAnother, 2); // B (inside A) and C (inside A and B) — C counted once
    assert.equal(g.unionActiveSessions, 10);
    assert.equal(g.sumMemberActiveSessions, 10 + 8 + 2);
  });

  test('censored lots are reported apart and never enter realized sums', () => {
    const s = outcomeSummary([
      opp('A', 1, 1, 2, { net: 50 }),
      opp('A', 2, 3, 4, { net: -20 }),
      opp('A', 3, 5, 39, { net: 999, censored: true })
    ]);

    assert.equal(s.closed, 2);
    assert.equal(s.censored, 1);
    assert.equal(s.netClosed, 30);
    assert.equal(s.censoredNet, 999);
    const h = holdProfile([
      { days: 3, censored: false, net: 1 },
      { days: 200, censored: true, net: 1 }
    ]);

    assert.equal(h.closed, 1);
    assert.deepEqual(h.censoredDays, [200]);
    assert.equal(h.countAbove[180], 0);
  });

  test('coincidence: windows are monotone, exact ⊂ same session, symmetric share is symmetric', () => {
    const A = [opp('A', 1, 1, 2), opp('A', 2, 10, 11), opp('A', 3, 20, 21)];
    const B = [opp('B', 1, 1, 3, { dT: at(1, 2) }), opp('B', 2, 13, 14), opp('B', 3, 20, 25, { dT: at(20) })];
    const m = ['exact', 0, 1, 3, 5].map((w) => matched(A, B, w as never, N));

    assert.deepEqual(m, [1, 2, 2, 3, 3]);
    assert.equal(coincidence(A, B, 3, N).symmetricShare, coincidence(B, A, 3, N).symmetricShare);
    assert.equal(coincidence(A, B, 0, N).sessionJaccard, 2 / 4);
  });

  test('overlap counts neither / only / both sessions and calendar days of intersection', () => {
    const o = overlap([opp('A', 1, 2, 5)], [opp('B', 1, 4, 8)], 10);

    assert.deepEqual([o.neither, o.aOnly, o.bOnly, o.both], [3, 2, 3, 2]);
    assert.ok(Math.abs(o.overlapCalendarDays - (at(5, 1) - at(4)) / 86_400) < 1e-12);
    assert.equal(
      activeSessions([opp('A', 1, 2, 5)], 10).reduce((a, b) => a + b, 0),
      4
    );
  });

  test('quantiles interpolate linearly between order statistics', () => {
    assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
    assert.equal(quantile([10, 0], 0.1), 1);
    assert.equal(quantile([], 0.5), null);
  });
});

describe('trace loading (A01 CSV format)', () => {
  const cal = { dates: ['2020-01-06', '2020-01-07', '2020-01-08'], closeTime: [at(0, 6), at(1, 6), at(2, 6)] };
  const trades =
    'symbol,candidate_role,phenotype_id,lot,kind,status,decision_utc,entry_utc,exit_utc,net_pnl_usd\nX,P,x1,1,deep,closed,2020-01-06T15:00:00Z,2020-01-06T15:15:00Z,2020-01-07T16:00:00Z,12.5\nX,P,x1,2,continuation,open_at_window_end_marked,2020-01-08T15:00:00Z,2020-01-08T15:01:00Z,,-3\n';
  const signals =
    'symbol,candidate_role,phenotype_id,trade,kind,event,utc\nX,P,x1,1,deep,decision,2020-01-06T15:00:00Z\nX,P,x1,1,deep,entry_fill,2020-01-06T15:15:00Z\nX,P,x1,2,continuation,decision,2020-01-08T15:00:00Z\n';

  test('lots map 1:1 to decisions; a censored lot ends at the last close', () => {
    const t = traceFromCsv(trades, signals, cal);

    assert.equal(t.opps.length, 2);
    assert.equal(t.opps[1]!.censored, true);
    assert.equal(t.opps[1]!.xT, cal.closeTime[2]);
    assert.equal(t.opps[0]!.xS, 1);
  });

  test('a decision that does not match its lot is refused', () => {
    assert.throws(
      () => traceFromCsv(trades, signals.replace('2020-01-08T15:00:00Z', '2020-01-08T15:05:00Z'), cal),
      /does not match/
    );
  });

  test('quoted CSV cells', () => {
    assert.deepEqual(parseCsv('a,b\n"x,1","y ""z"""\n'), [{ a: 'x,1', b: 'y "z"' }]);
  });
});

describe('the 112-pool manifest and the hard five-book cap', () => {
  const pools = enumeratePools();

  test('exactly 112 distinct pools: 21 / 35 / 35 / 21 by size; categories 26 / 30 / 30 / 26', () => {
    assert.equal(pools.length, 112);
    assert.equal(new Set(pools.map((p) => p.key)).size, 112);
    assert.equal(new Set(pools.map((p) => p.topologyId)).size, 112);
    const by = (f: (p: (typeof pools)[number]) => string | number) =>
      pools.reduce<Record<string, number>>((a, p) => ({ ...a, [f(p)]: (a[f(p)] ?? 0) + 1 }), {});

    assert.deepEqual(
      by((p) => p.size),
      { 2: 21, 3: 35, 4: 35, 5: 21 }
    );
    assert.deepEqual(
      by((p) => p.category),
      { neither: 26, 'VGT only': 30, 'GDX only': 30, both: 26 }
    );
    assert.ok(
      pools.every(
        (p) => p.size >= 2 && p.size <= 5 && p.symbols.every((s) => (UNIVERSE as readonly string[]).includes(s))
      )
    );
    assert.ok(pools.every((p) => JSON.stringify(p.tieOrder) === JSON.stringify(p.symbols)));
  });

  test('every symbol is eligible in every size; no symbol is preferred', () => {
    for (const k of [2, 3, 4, 5]) {
      const counts = UNIVERSE.map((s) => pools.filter((p) => p.size === k && p.symbols.includes(s)).length);

      assert.equal(new Set(counts).size, 1, `size ${k}: ${counts}`);
    }
  });

  test('the six- and seven-symbol subsets are excluded; the seven standalone references are separate', () => {
    const ex = excludedSubsets();

    assert.equal(ex.length, 8);
    assert.ok(ex.every((s) => !pools.some((p) => p.key === s.join('+'))));
    assert.equal(standaloneReferences().length, 7);
    assert.ok(standaloneReferences().every((r) => !pools.some((p) => p.key === r.key)));
  });

  test('candidate counts: 112 primary-only; 9,072 with two alternates per member', () => {
    const c = candidateCounts();

    assert.equal(c.primaryOnly, 112);
    assert.equal(c.allRoles, 21 * 9 + 35 * 27 + 35 * 81 + 21 * 243);
    assert.equal(c.allRoles, 9072);
    assert.equal(
      pools.reduce((a, p) => a + roleAssignments(p.symbols).length, 0),
      9072
    );
  });

  test('refusals BEFORE evaluation: 0, 6, 7 books, duplicates, unknown tickers, invalid tie orders', () => {
    const refuse = (r: { symbols: unknown[]; tieOrder?: unknown[] }) =>
      assert.throws(() => admitPool(r), PoolAdmissionError);

    refuse({ symbols: [] });
    refuse({ symbols: ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT'] });
    refuse({ symbols: [...UNIVERSE] });
    refuse({ symbols: ['COPX', 'COPX'] });
    refuse({ symbols: ['COPX', 'SPY'] });
    refuse({ symbols: ['COPX', 'DE'], tieOrder: ['COPX'] });
    refuse({ symbols: ['COPX', 'DE'], tieOrder: ['COPX', 'COPX'] });
    refuse({ symbols: ['COPX', 'DE'], tieOrder: ['COPX', 'GDX'] });
    assert.throws(() => admitPool({ symbols: ['COPX'] }), PoolAdmissionError); // a one-book pool is not a screened pool
    assert.doesNotThrow(() => admitPool({ symbols: ['COPX'] }, 1)); // …but is admissible as a standalone reference
    for (const p of excludedSubsets()) assert.ok(admissionErrors({ symbols: p }).length > 0);
    assert.throws(() => assertWithinCap({ symbols: ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT'] }), PoolAdmissionError);
    assert.ok(pools.every((p) => assertWithinCap(p)));
  });

  test('tie order is explicit identity (a distinct topology), never another unordered combination', () => {
    const a = admitPool({ symbols: ['VGT', 'GDX', 'COPX'] });
    const b = admitPool({ symbols: ['COPX', 'GDX', 'VGT'], tieOrder: ['VGT', 'GDX', 'COPX'] });

    assert.deepEqual(
      a.books.map((x) => x.symbol),
      ['COPX', 'GDX', 'VGT']
    ); // canonical book order
    assert.deepEqual(a.tieOrder, ['D1:COPX', 'D1:GDX', 'D1:VGT']); // baseline lexical tie order
    assert.notEqual(topologyId(a), topologyId(b));
    assert.deepEqual(b.books, a.books);
  });

  test('categories', () => {
    assert.equal(categoryOf(['COPX', 'DE']), 'neither');
    assert.equal(categoryOf(['VGT', 'DE']), 'VGT only');
    assert.equal(categoryOf(['GDX', 'DE']), 'GDX only');
    assert.equal(categoryOf(['GDX', 'VGT']), 'both');
  });
});

describe('merge regressions: the Phase 12 topology API behaves as the study relies on', () => {
  test('the generic API accepts 1–5 books and refuses 6 and 7 (the global capacity is unchanged here)', () => {
    assert.equal(POOL_MAX_BOOKS, 5);
    assert.deepEqual(topologyErrors(topologyOf(['COPX', 'DE', 'DIS', 'GDX', 'ITB'])), []);
    assert.throws(() => topologyOf(['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT']));
    assert.throws(() => topologyOf([...UNIVERSE]));
    assert.throws(() => topologyOf(['COPX', 'COPX']));
  });

  test('topology identities are stable (the manifest pins them)', () => {
    assert.equal(topologyId(topologyOf(['COPX', 'DE'])), topologyId(topologyOf(['COPX', 'DE'], ['COPX', 'DE'])));
    assert.match(topologyId(topologyOf(['COPX', 'DE'])), /^tp1-[0-9a-f]{16}$/);
  });
});
