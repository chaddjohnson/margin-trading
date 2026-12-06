// The unconditional maximum hold in D1-only pools (no market data): the configuration's validation and canonical form; OFF
// identities, evaluation keys and records byte-identical to the existing ones (absent, null, all-OFF); distinct ON
// identities; per-book isolation (a capped book equals its standalone run; caps and emergency policies mixed, each book
// independent); funded lots inheriting the virtual cap exit; the record's cap counters; the same-instant rule (a decision
// at the instant of another book's cap exit is refused: decisions precede same-instant exits); a refused book's virtual
// cap exits (the record counts the funded ones); tie orders; refusals before evaluation (invalid days, unknown books, a cap on a disabled book, six books).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MarketSession } from '#types';
import { type Bar, sessionOf, weekdays } from '../../d1-risk-controls/tests/fixtures.ts';
import { grid } from '../../d1-risk-controls/tests/scenarios.ts';
import { runD1BookRc2 } from '../../d1-risk-controls-rc2/book.ts';
import { runD1BookEmergency } from '../../d1-gdx-emergency-protection/book.ts';
import type { EmergencyPolicy } from '../../d1-gdx-emergency-protection/policy.ts';
import { poolFixtureDoor } from '../../gpu-phase12/fixtures.ts';
import { randomPoolSubjects } from '../../gpu-phase12/poolSubjects.ts';
import { fixturePoolDoorOf } from '../../d1-pools/door.ts';
import { topologyOf, bookIdsOf, symbolOfBook } from '../../d1-pools/topology.ts';
import {
  type PoolCandidate,
  PoolConfigError,
  canonicalCandidate,
  candidateErrors,
  candidateId,
  poolEvalKey,
  poolSupportErrors
} from '../../d1-pools/config.ts';
import { booksOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../../d1-pools/evaluate.ts';
import { CAP_MAX_DAYS, CAP_REASON, CapConfigError, canonicalCap, capErrors } from '../config.ts';
import { runD1BookCap } from '../book.ts';

const ro = { cache: false };
const ADOPTED: EmergencyPolicy = { family: 'AND', tBps: 975, n: 1, rBps: 100 };
const ids3 = ['D1:AAA', 'D1:BBB', 'D1:CCC'];

describe('configuration', () => {
  it('canonical form: OFF is null (absent, null, every book off); ON books only, in book order', () => {
    assert.equal(canonicalCap(null, ids3), null);
    assert.equal(canonicalCap(undefined, ids3), null);
    assert.equal(canonicalCap({ version: 1, books: {} }, ids3), null);
    assert.equal(canonicalCap({ version: 1, books: { 'D1:AAA': { mode: 'off' } } }, ids3), null);
    assert.deepEqual(
      canonicalCap(
        {
          version: 1,
          books: { 'D1:CCC': { mode: 'on', days: 30 }, 'D1:BBB': { mode: 'off' }, 'D1:AAA': { mode: 'on', days: 5 } }
        },
        ids3
      ),
      { version: 1, books: { 'D1:AAA': { mode: 'on', days: 5 }, 'D1:CCC': { mode: 'on', days: 30 } } }
    );
  });

  it('refuses invalid values before any evaluation: zero, negative, fractional, non-finite, strings, out of domain, unknown keys/books/versions', () => {
    for (const days of [0, -1, 1.5, NaN, Infinity, -Infinity, '5', null, undefined, CAP_MAX_DAYS + 1, 1e9])
      assert.ok(capErrors({ version: 1, books: { 'D1:AAA': { mode: 'on', days } } }, ids3).length > 0, String(days));
    for (const bad of [
      { version: 2, books: {} },
      { version: 1 },
      { version: 1, books: { 'D1:ZZZ': { mode: 'on', days: 5 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'on', days: 5, extra: 1 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'off', days: 5 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'maybe', days: 5 } } },
      { version: 1, books: { 'D1:AAA': 30 } },
      { version: 1, books: {}, extra: true },
      [],
      'cap'
    ])
      assert.throws(() => canonicalCap(bad, ids3), CapConfigError, JSON.stringify(bad));
    assert.deepEqual(capErrors({ version: 1, books: { 'D1:AAA': { mode: 'on', days: CAP_MAX_DAYS } } }, ids3), []);
  });
});

// ----- pool candidates on synthetic doors -----

const subjects = (door: ReturnType<typeof poolFixtureDoor>, n: number, label: string): PoolCandidate[] =>
  randomPoolSubjects(topologyOf([...door.symbols]), n, label).map((s) => s.cand);

describe('identity: OFF never serialized; ON distinct', () => {
  it('absent, null and all-OFF caps give the existing canonical candidate, identity and evaluation key, byte for byte', () => {
    const door = poolFixtureDoor(3, { n: 4 });

    for (const c of subjects(door, 30, 'A04-CAP-ID')) {
      const ids = bookIdsOf(c.topology);
      const ref = canonicalCandidate(c);

      assert.ok(!('cap' in ref));
      for (const off of [
        null,
        undefined,
        { version: 1, books: {} },
        { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'off' }])) }
      ]) {
        const x = canonicalCandidate({ ...c, cap: off });

        assert.equal(JSON.stringify(x), JSON.stringify(ref));
        assert.equal(candidateId(x), candidateId(ref));
        assert.equal(poolEvalKey('D24', x, {}), poolEvalKey('D24', ref, {}));
      }
      // ON: a distinct identity per book and per day count
      const seen = new Set([candidateId(ref)]);

      for (const b of ids)
        for (const days of [5, 30, 180]) {
          const id = candidateId({ ...c, cap: { version: 1, books: { [b]: { mode: 'on', days } } } });

          assert.ok(!seen.has(id), `${b} ${days}`);
          seen.add(id);
        }
      assert.ok(
        candidateId({
          ...c,
          cap: { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'on', days: 30 }])) }
        }).startsWith('dp1-')
      );
    }
  });

  it('refusals: a cap on a book outside the topology, invalid days, a cap on a disabled book; six books are refused by the topology', () => {
    const door = poolFixtureDoor(4, { n: 3 });
    const c = subjects(door, 1, 'A04-CAP-REF')[0]!;
    const ids = bookIdsOf(c.topology);

    assert.ok(candidateErrors({ ...c, cap: { version: 1, books: { 'D1:ZZZ': { mode: 'on', days: 5 } } } }).length > 0);
    assert.throws(
      () => canonicalCandidate({ ...c, cap: { version: 1, books: { [ids[0]!]: { mode: 'on', days: 0 } } } }),
      PoolConfigError
    );
    const on = canonicalCandidate({ ...c, cap: { version: 1, books: { [ids[0]!]: { mode: 'on', days: 10 } } } });

    assert.ok(
      poolSupportErrors(on, { enabled: { [ids[0]!]: false } }).some((e) => e.includes('unconditional maximum hold'))
    );
    assert.deepEqual(poolSupportErrors(on, { enabled: { [ids[1]!]: false } }), []);
    assert.throws(() => topologyOf(['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']));
  });
});

describe('evaluation: isolation, funded lots, records', () => {
  it('each book of a capped pool = its standalone run (caps and emergency policies mixed); funded lots inherit the virtual exits; OFF records unchanged', () => {
    let capped = 0;
    let fundedCap = 0;

    for (const seed of [0, 1, 2, 5]) {
      const door = poolFixtureDoor(seed, { n: 5, sessions: 420 });

      for (const c of subjects(door, 6, `A04-CAP-ISO-${seed}`)) {
        const ids = bookIdsOf(c.topology);
        const caps = {
          version: 1 as const,
          books: {
            [ids[0]!]: { mode: 'on' as const, days: 5 },
            [ids[2]!]: { mode: 'on' as const, days: 20 },
            ...(ids[4] ? { [ids[4]]: { mode: 'on' as const, days: 1 } } : {})
          }
        };
        const emergency = {
          version: 1 as const,
          books: { [ids[0]!]: ADOPTED, [ids[1]!]: { family: 'STAB', tBps: 900, n: 2 } as EmergencyPolicy }
        };
        const off = canonicalCandidate({ ...c, emergency });
        const on = canonicalCandidate({ ...c, emergency, cap: caps });
        const books = booksOfPool(door, on, {}, ro);

        for (const b of books) {
          const s = symbolOfBook(on.topology, b.book);
          const ds = door.sym[s]!.ds;
          const o = { armStart: 0, accountingStart: 0, endIndex: ds.sessionCount - 1 };
          const days = on.cap!.books[b.book]?.mode === 'on' ? (on.cap!.books[b.book] as { days: number }).days : null;
          const policy = on.emergency?.books[b.book] ?? null;
          const ref =
            days !== null
              ? runD1BookCap(ds, s as never, on.d1[b.book]!, on.controls?.[b.book], policy, days, o)
              : policy
                ? runD1BookEmergency(ds, s as never, on.d1[b.book]!, on.controls?.[b.book], policy, o)
                : runD1BookRc2(ds, s as never, on.d1[b.book]!, on.controls?.[b.book], o);

          assert.deepEqual(b, ref, `${seed} ${b.book}`);
        }

        // an uncapped book is the same object-for-object as in the OFF candidate
        const offBooks = booksOfPool(door, off, {}, ro);

        assert.deepEqual(books[1], offBooks[1]);
        if (ids[3]) assert.deepEqual(books[3], offBooks[3]);

        const x = runPoolCandidate(door, on, {}, false, false, ro);
        const rec = evaluatePool(door, on, {}, ro);
        const recOff = evaluatePool(door, off, {}, ro);

        assert.ok(!('cap' in recOff));
        assert.ok('cap' in rec);
        assert.deepEqual(Object.keys(rec.cap!), Object.keys(on.cap!.books));
        for (const [b, v] of Object.entries(rec.cap!)) {
          const vb = x.books.find((y) => y.book === b);

          assert.deepEqual(Object.keys(v), ['days', 'funded']);
          assert.equal(
            v.funded,
            x.result.lots.filter((l) => l.book === b && !l.open && l.fills.at(-1)!.reason === CAP_REASON).length
          );
          capped += vb ? vb.trades.filter((t) => t.fills.at(-1)?.reason === CAP_REASON).length : 0;
          fundedCap += v.funded;
        }
        // a funded lot's exit is its virtual trade's exit (instant, raw price, reason)
        for (const l of x.result.lots) {
          if (l.open) continue;

          const t = x.books
            .find((y) => y.book === l.book)!
            .trades.find((tt) => tt.id === (l as unknown as { trade: { id: number } }).trade.id)!;
          const vf = t.fills.at(-1)!;
          const lf = l.fills.at(-1)!;

          assert.equal(lf.t, vf.t);
          assert.equal(lf.raw, vf.raw);
          assert.equal(lf.reason, vf.reason);
        }
        // the detailed replay agrees with the search record
        const d = evaluatePoolDetail(door, on, {}, ro);

        assert.equal(d.net, rec.net);
        assert.ok(
          d.risk.rows.filter((r) => r.reason === CAP_REASON).length ===
            Object.values(rec.cap!).reduce((a, v) => a + v.funded, 0)
        );
      }
    }
    assert.ok(capped > 50, `${capped} virtual cap exits`);
    assert.ok(fundedCap > 10, `${fundedCap} funded cap exits`);
  });
});

// ----- hand-built two-symbol doors: the same-instant rule and a refused book's virtual cap exits -----

const flat3 = (p: number): Bar[] => [
  { o: p, c: p },
  { o: p, c: p },
  { o: p, c: p }
];
const DIP: Bar[] = [
  { o: 95, c: 95 },
  { o: 95, c: 89.5 },
  { o: 89.5, c: 89 },
  { o: 89, c: 90 },
  { o: 90, c: 90.5 }
];
const days = (spec: Bar[][]): MarketSession[] => {
  const dates = weekdays(spec.length);

  return spec.map((b, i) => sessionOf(dates[i]!, b));
};

describe('the allocator around a cap exit (two symbols)', () => {
  // AAA: dip-buy Fri 03-05 (index 4), funded; its cap (N = 4) exits at Tue 03-09's first trade.
  // BBB: armed Mon 03-08 (a 10 % dip below its 3-session high), rebounds in Tue's first minute (09:30–09:31): its decision
  // is at 09:31.
  const bbb = days([
    flat3(100),
    flat3(100),
    flat3(100),
    flat3(100),
    flat3(100),
    [
      { o: 100, c: 95 },
      { o: 95, c: 89.5 },
      { o: 89.5, c: 89 },
      { o: 89, c: 89.2 }
    ],
    [
      { o: 89, c: 90, slot: 0 },
      { o: 90, c: 90.5, slot: 1 },
      { o: 90.5, c: 91, slot: 2 }
    ],
    flat3(92),
    flat3(93),
    flat3(94),
    flat3(95)
  ]);
  const aaa = (firstSlot: number) =>
    days([
      flat3(100),
      flat3(100),
      flat3(100),
      flat3(100),
      DIP,
      flat3(92),
      [
        { o: 94, c: 94, slot: firstSlot },
        { o: 94, c: 94, slot: firstSlot + 1 },
        { o: 94, c: 94, slot: firstSlot + 2 }
      ],
      flat3(94),
      flat3(95),
      flat3(95),
      flat3(96)
    ]);
  const cand = (capB: number | null = null, tie: string[] = ['AAA', 'BBB']) =>
    canonicalCandidate({
      topology: topologyOf(['AAA', 'BBB'], tie),
      d1: { 'D1:AAA': grid(), 'D1:BBB': grid() },
      controls: null,
      emergency: null,
      cap: {
        version: 1,
        books: { 'D1:AAA': { mode: 'on', days: 4 }, ...(capB ? { 'D1:BBB': { mode: 'on', days: capB } } : {}) }
      }
    });

  it("a decision at the instant of another book's cap exit is refused (decisions precede same-instant exits); one minute later it is granted", () => {
    // AAA's Tue opening minute at 09:31: its cap exit instant = BBB's decision instant → refused
    const same = fixturePoolDoorOf('a04-same-instant', { AAA: aaa(1), BBB: bbb }, ['AAA', 'BBB']);
    const x1 = runPoolCandidate(same, cand(), {}, true, false, ro);
    const aExit = x1.result.lots.find((l) => l.book === 'D1:AAA')!.fills.at(-1)!;
    const bDecision = x1.books.find((b) => b.book === 'D1:BBB')!.trades[0]!;

    assert.equal(aExit.reason, CAP_REASON);
    assert.equal(aExit.t, bDecision.dT);
    assert.ok(!x1.result.lots.some((l) => l.book === 'D1:BBB'), 'BBB refused at the same instant');
    assert.equal(x1.result.decisions['D1:BBB']!.refused, 1);

    // AAA's opening minute at 09:30: its cap exit precedes BBB's 09:31 decision → granted
    const before = fixturePoolDoorOf('a04-before', { AAA: aaa(0), BBB: bbb }, ['AAA', 'BBB']);
    const x2 = runPoolCandidate(before, cand(), {}, true, false, ro);

    assert.ok(
      x2.result.lots.some((l) => l.book === 'D1:BBB'),
      'BBB granted after the exit'
    );
    // the tie order does not matter here (different instants, one slot)
    const x3 = runPoolCandidate(before, cand(null, ['BBB', 'AAA']), {}, true, false, ro);

    assert.equal(x3.result.lots.length, x2.result.lots.length);
  });

  it("a refused book's virtual trade is capped too (virtual exit, no funded lot); the record counts virtual and funded exits apart", () => {
    const same = fixturePoolDoorOf('a04-same-instant-2', { AAA: aaa(1), BBB: bbb }, ['AAA', 'BBB']);
    const c = cand(2);
    const x = runPoolCandidate(same, c, {}, true, false, ro);
    const b = x.books.find((y) => y.book === 'D1:BBB')!;

    assert.equal(b.trades[0]!.fills.at(-1)!.reason, CAP_REASON);
    assert.ok(!x.result.lots.some((l) => l.book === 'D1:BBB'));

    const rec = evaluatePool(same, c, {}, ro);

    assert.deepEqual(rec.cap, { 'D1:AAA': { days: 4, funded: 1 }, 'D1:BBB': { days: 2, funded: 0 } });
  });
});
