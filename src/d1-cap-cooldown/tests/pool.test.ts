// The post-cap reentry cooldown (MSD1 A04D; contract research/multi-security-d1-pool/assignment04d/FEATURE_CONTRACT.md),
// no market data:
//   - the configuration: canonical form, refusals before evaluation (invalid values, unknown books / keys / versions, a
//     cooldown without its book's cap, a cooldown on a disabled book, six books);
//   - identities: OFF never serialized (absent, null, every book off → the existing identity, key and record byte for
//     byte); ON distinct per book and per N;
//   - the allocator rule on HAND-BUILT virtual trades (exact windows): S counts as session 1; eligibility at the open of
//     S + N; holidays are not sessions; a virtual-only cap exit and every non-cap reason never arm; several opportunities
//     in one window all refused, none queued; re-arming after expiry; other books unaffected; the same-instant rule
//     unchanged; precedence (blackout and the funding start before the cooldown; the cooldown before 'slot occupied');
//     the door's end; a partial exit before the cap;
//   - real D1 books on synthetic pool doors (random cooled candidates, caps and emergency policies mixed): the books are
//     unchanged by the cooldown; every cooldown refusal lies in an armed window and every decision in an armed window is
//     refused; removing the refused trades from the books and replaying cap-only gives the same pooled replay (refused,
//     never queued, no other effect); the record's counters.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MarketSession } from '#types';
import { type Bar, sessionOf, weekdays } from '../../d1-risk-controls/tests/fixtures.ts';
import { poolFixtureDoor } from '../../gpu-phase12/fixtures.ts';
import { randomPoolSubjects } from '../../gpu-phase12/poolSubjects.ts';
import { fixturePoolDoorOf } from '../../d1-pools/door.ts';
import { topologyOf, bookIdsOf } from '../../d1-pools/topology.ts';
import {
  type PoolCandidate,
  PoolConfigError,
  canonicalCandidate,
  candidateErrors,
  candidateId,
  poolEvalKey,
  poolSupportErrors
} from '../../d1-pools/config.ts';
import {
  booksOfPool,
  datasetsOfPool,
  evaluatePool,
  evaluatePoolDetail,
  runPoolCandidate
} from '../../d1-pools/evaluate.ts';
import { type VBookN, type VTradeN, d1PoolSpec, runPoolN } from '../../d1-pools/pool.ts';
import { CAP_REASON } from '../../d1-hold-cap/config.ts';
import {
  COOLDOWN_MAX_SESSIONS,
  COOLDOWN_REASON,
  CooldownConfigError,
  canonicalCooldown,
  cooldownErrors
} from '../config.ts';

const ro = { cache: false };
const ids3 = ['D1:AAA', 'D1:BBB', 'D1:CCC'];

describe('configuration', () => {
  it('canonical form: OFF is null (absent, null, every book off); ON books only, in book order', () => {
    assert.equal(canonicalCooldown(null, ids3), null);
    assert.equal(canonicalCooldown(undefined, ids3), null);
    assert.equal(canonicalCooldown({ version: 1, books: {} }, ids3), null);
    assert.equal(canonicalCooldown({ version: 1, books: { 'D1:AAA': { mode: 'off' } } }, ids3), null);
    assert.deepEqual(
      canonicalCooldown(
        {
          version: 1,
          books: {
            'D1:CCC': { mode: 'on', sessions: 10 },
            'D1:BBB': { mode: 'off' },
            'D1:AAA': { mode: 'on', sessions: 1 }
          }
        },
        ids3
      ),
      { version: 1, books: { 'D1:AAA': { mode: 'on', sessions: 1 }, 'D1:CCC': { mode: 'on', sessions: 10 } } }
    );
  });

  it('refuses invalid values before any evaluation: zero, negative, fractional, non-finite, strings, out of domain, unknown keys/books/versions', () => {
    for (const sessions of [0, -1, 1.5, NaN, Infinity, -Infinity, '2', null, undefined, COOLDOWN_MAX_SESSIONS + 1, 1e9])
      assert.ok(
        cooldownErrors({ version: 1, books: { 'D1:AAA': { mode: 'on', sessions } } }, ids3).length > 0,
        String(sessions)
      );
    for (const bad of [
      { version: 2, books: {} },
      { version: 1 },
      { version: 1, books: { 'D1:ZZZ': { mode: 'on', sessions: 2 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'on', sessions: 2, extra: 1 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'on', days: 2 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'off', sessions: 2 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'maybe', sessions: 2 } } },
      { version: 1, books: { 'D1:AAA': 3 } },
      { version: 1, books: {}, extra: true },
      [],
      'cooldown'
    ])
      assert.throws(() => canonicalCooldown(bad, ids3), CooldownConfigError, JSON.stringify(bad));
    assert.deepEqual(
      cooldownErrors({ version: 1, books: { 'D1:AAA': { mode: 'on', sessions: COOLDOWN_MAX_SESSIONS } } }, ids3),
      []
    );
  });
});

// ----- pool candidates on synthetic doors -----

const subjects = (door: ReturnType<typeof poolFixtureDoor>, n: number, label: string, mode = 'off' as never) =>
  randomPoolSubjects(topologyOf([...door.symbols]), n, label, mode).map((s) => s.cand);
const capAll = (ids: readonly string[], days: number) => ({
  version: 1 as const,
  books: Object.fromEntries(ids.map((b) => [b, { mode: 'on' as const, days }]))
});
const cdOf = (books: Record<string, number>) => ({
  version: 1 as const,
  books: Object.fromEntries(Object.entries(books).map(([b, n]) => [b, { mode: 'on' as const, sessions: n }]))
});

describe('identity: OFF never serialized; ON distinct; refusals', () => {
  it('absent, null and all-OFF cooldowns give the existing candidate, identity, evaluation key and record, byte for byte', () => {
    const door = poolFixtureDoor(3, { n: 4, sessions: 300 });

    for (const c of subjects(door, 12, 'A04D-CD-ID')) {
      const ids = bookIdsOf(c.topology);
      const capped = canonicalCandidate({ ...c, cap: capAll(ids, 10) });
      const ref = canonicalCandidate(capped);

      assert.ok(!('cooldown' in ref));
      for (const off of [
        null,
        undefined,
        { version: 1, books: {} },
        { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'off' }])) }
      ]) {
        const x = canonicalCandidate({ ...capped, cooldown: off });

        assert.equal(JSON.stringify(x), JSON.stringify(ref));
        assert.equal(candidateId(x), candidateId(ref));
        assert.equal(poolEvalKey('D24', x, {}), poolEvalKey('D24', ref, {}));
      }
      assert.equal(JSON.stringify(evaluatePool(door, capped, {}, ro)), JSON.stringify(evaluatePool(door, ref, {}, ro)));
      // ON: a distinct identity per book and per session count
      const seen = new Set([candidateId(ref)]);

      for (const b of ids)
        for (const n of [1, 2, 3, 5, 10]) {
          const id = candidateId({ ...capped, cooldown: cdOf({ [b]: n }) });

          assert.ok(!seen.has(id), `${b} ${n}`);
          seen.add(id);
        }
    }
  });

  it('refusals: a cooldown without its book cap, on a book outside the topology, invalid sessions, on a disabled book; six books are refused by the topology', () => {
    const door = poolFixtureDoor(4, { n: 3 });
    const c = subjects(door, 1, 'A04D-CD-REF')[0]!;
    const ids = bookIdsOf(c.topology);

    // no cap at all, or the cap on another book
    assert.ok(candidateErrors({ ...c, cooldown: cdOf({ [ids[0]!]: 2 }) }).some((e) => e.includes('needs the book')));
    assert.ok(
      candidateErrors({
        ...c,
        cap: { version: 1, books: { [ids[1]!]: { mode: 'on', days: 10 } } },
        cooldown: cdOf({ [ids[0]!]: 2 })
      }).some((e) => e.includes('needs the book'))
    );
    assert.throws(() => canonicalCandidate({ ...c, cooldown: cdOf({ [ids[0]!]: 2 }) }), PoolConfigError);
    assert.ok(
      candidateErrors({ ...c, cap: capAll(ids, 10), cooldown: cdOf({ 'D1:ZZZ': 2 }) }).some((e) =>
        e.includes('not a book')
      )
    );
    assert.throws(
      () => canonicalCandidate({ ...c, cap: capAll(ids, 10), cooldown: cdOf({ [ids[0]!]: 0 }) }),
      PoolConfigError
    );
    const on = canonicalCandidate({ ...c, cap: capAll(ids, 10), cooldown: cdOf({ [ids[0]!]: 3 }) });

    assert.ok(poolSupportErrors(on, { enabled: { [ids[0]!]: false } }).some((e) => e.includes('cooldown')));
    assert.deepEqual(
      poolSupportErrors(on, { enabled: { [ids[1]!]: false } }).filter((e) => e.includes('cooldown')),
      []
    );
    assert.throws(() => topologyOf(['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']));
  });
});

// ----- the allocator rule on hand-built virtual trades -----

const FLAT: Bar[] = [0, 1, 2, 3].map(() => ({ o: 100, c: 100 }));
const sessionsOf = (dates: string[]): MarketSession[] => dates.map((d) => sessionOf(d, FLAT));

interface T {
  id: number;
  dS: number;
  dK: number; // decision bar; the entry fills at bar dK + 1 of the same session
  xS: number;
  xK: number; // exit bar (4 = the closing print)
  reason: string;
  partial?: { s: number; k: number; f: number };
}

// A two-symbol door (AAA, BBB) on the given dates; books built from T specs
const harness = (dates: string[]) => {
  const door = fixturePoolDoorOf(`a04d-${dates[0]}-${dates.length}`, { AAA: sessionsOf(dates), BBB: sessionsOf(dates) }, [
    'AAA',
    'BBB'
  ]);
  const ds = door.sym.AAA!.ds;
  const timeAt = (s: number, k: number) => (k >= ds.sBarCount[s]! ? ds.sCloseTime[s]! : ds.bTime[ds.sBarStart[s]! + k]!);
  const book = (b: string, ts: T[]): VBookN => ({
    book: b,
    key: b,
    trades: ts.map(
      (x): VTradeN => ({
        book: b,
        id: x.id,
        kind: 'deep',
        dS: x.dS,
        dT: timeAt(x.dS, x.dK),
        dPrice: 100,
        eS: x.dS,
        eK: x.dK + 1,
        eT: timeAt(x.dS, x.dK + 1),
        eRaw: 100,
        ePrice: 100.05,
        fills: [
          ...(x.partial
            ? [
                {
                  s: x.partial.s,
                  k: x.partial.k,
                  t: timeAt(x.partial.s, x.partial.k),
                  raw: 100,
                  price: 99.95,
                  partial: true,
                  f: x.partial.f,
                  reason: 'trailing stop'
                }
              ]
            : []),
          { s: x.xS, k: x.xK, t: timeAt(x.xS, x.xK), raw: 100, price: 99.95, partial: false, f: 1, reason: x.reason }
        ],
        open: false,
        vNet: 0,
        vInterest: 0
      })
    ),
    signals: ts.length,
    firstDecision: null,
    endIndex: dates.length - 1,
    standalone: { net: 0, realized: 0, minuteDd: 0, dailyDd: 0 }
  });
  const spec = d1PoolSpec(topologyOf(['AAA', 'BBB']));
  const run = (books: VBookN[], o: Parameters<typeof runPoolN>[3] = {}) =>
    runPoolN(datasetsOfPool(door), books, spec, { detail: true, endIndex: dates.length - 1, ...o });

  return { door, book, run, timeAt };
};

const refusedBy = (r: ReturnType<ReturnType<typeof harness>['run']>, reason: string) =>
  r.funding.filter((f) => f.reason === reason).map((f) => `${f.book}#${f.trade}`);
const lotsOf = (r: ReturnType<ReturnType<typeof harness>['run']>) => r.lots.map((l) => `${l.book}#${l.trade.id}`);

describe('the allocator rule (hand-built virtual trades)', () => {
  const dates = weekdays(16, '2021-03-01'); // Mon 03-01 … ; session S = 5 is Mon 03-08
  const H = harness(dates);
  // AAA: funded at s1, cap exit at s5's opening trade; re-entry opportunities at s5 bar 2, s6 bar 1, s7 bar 0 (the exact
  // open), s8 bar 1, each a short trade exiting at its session's bar 3
  const aaa = H.book('D1:AAA', [
    { id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason: CAP_REASON },
    { id: 2, dS: 5, dK: 2, xS: 5, xK: 3, reason: 'trailing stop' },
    { id: 3, dS: 6, dK: 1, xS: 6, xK: 3, reason: 'trailing stop' },
    { id: 4, dS: 7, dK: 0, xS: 7, xK: 3, reason: 'trailing stop' },
    { id: 5, dS: 8, dK: 1, xS: 8, xK: 3, reason: 'trailing stop' },
    { id: 6, dS: 9, dK: 1, xS: 9, xK: 3, reason: 'trailing stop' }
  ]);

  it('S counts as session 1; eligibility resumes at the open of S + N; refused, never queued', () => {
    const off = H.run([aaa]);

    assert.deepEqual(lotsOf(off), ['D1:AAA#1', 'D1:AAA#2', 'D1:AAA#3', 'D1:AAA#4', 'D1:AAA#5', 'D1:AAA#6']);
    for (const [n, refused] of [
      [1, ['D1:AAA#2']],
      [2, ['D1:AAA#2', 'D1:AAA#3']],
      [3, ['D1:AAA#2', 'D1:AAA#3', 'D1:AAA#4']],
      [4, ['D1:AAA#2', 'D1:AAA#3', 'D1:AAA#4', 'D1:AAA#5']],
      [5, ['D1:AAA#2', 'D1:AAA#3', 'D1:AAA#4', 'D1:AAA#5', 'D1:AAA#6']],
      [COOLDOWN_MAX_SESSIONS, ['D1:AAA#2', 'D1:AAA#3', 'D1:AAA#4', 'D1:AAA#5', 'D1:AAA#6']]
    ] as const) {
      const r = H.run([aaa], { cooldown: { 'D1:AAA': n } });

      assert.deepEqual(refusedBy(r, COOLDOWN_REASON), refused, `N = ${n}`);
      assert.deepEqual(
        lotsOf(r),
        ['D1:AAA#1', 'D1:AAA#2', 'D1:AAA#3', 'D1:AAA#4', 'D1:AAA#5', 'D1:AAA#6'].filter(
          (x) => !(refused as readonly string[]).includes(x)
        ),
        `N = ${n}: no queue, no resurrection at expiry`
      );
      assert.deepEqual(r.cooldownRefused, { 'D1:AAA': refused.length });
      assert.equal(r.refusals[COOLDOWN_REASON], refused.length);
      assert.equal(r.decisions['D1:AAA']!.refused, refused.length);
    }
    // the exact open of S + N: N = 2 → trade 4 (s7 bar 0) is the first eligible decision
    const r2 = H.run([aaa], { cooldown: { 'D1:AAA': 2 } });

    assert.equal(r2.lots[1]!.trade.id, 4);
    assert.equal(r2.lots[1]!.entryS, 7);
  });

  it('OFF: no option, null, {} and a cooldown on a never-capped book are the existing replay (the counter only when ON)', () => {
    const bbb = H.book('D1:BBB', [{ id: 1, dS: 11, dK: 0, xS: 12, xK: 2, reason: 'trailing stop' }]);
    const ref = H.run([aaa, bbb]);

    assert.ok(!('cooldownRefused' in ref));
    for (const cooldown of [undefined, null, {}]) assert.deepEqual(H.run([aaa, bbb], { cooldown }), ref);

    const onB = H.run([aaa, bbb], { cooldown: { 'D1:BBB': 10 } });
    const { cooldownRefused, ...rest } = onB;

    assert.deepEqual(rest, ref);
    assert.deepEqual(cooldownRefused, { 'D1:BBB': 0 });
  });

  it('holidays are not sessions: the window counts the door calendar', () => {
    // drop Wed 03-10 (a holiday): S = 5 (Mon 03-08), s6 = Tue 03-09, s7 = Thu 03-11
    const hol = weekdays(17, '2021-03-01').filter((d) => d !== '2021-03-10');
    const Hh = harness(hol);
    const a = Hh.book('D1:AAA', [
      { id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason: CAP_REASON },
      { id: 2, dS: 6, dK: 1, xS: 6, xK: 3, reason: 'trailing stop' },
      { id: 3, dS: 7, dK: 1, xS: 7, xK: 3, reason: 'trailing stop' }
    ]);
    const r = Hh.run([a], { cooldown: { 'D1:AAA': 2 } });

    assert.deepEqual(refusedBy(r, COOLDOWN_REASON), ['D1:AAA#2']);
    assert.equal(Hh.door.dates[7], '2021-03-11', 'eligible on the second trading session after the exit session');
    assert.deepEqual(lotsOf(r), ['D1:AAA#1', 'D1:AAA#3']);
  });

  it('a virtual-only cap exit and every non-cap exit reason never arm', () => {
    // BBB holds the slot s0 … s9; AAA's trade 1 is refused (slot) and cap-exits virtually at s5
    const bbb = H.book('D1:BBB', [{ id: 1, dS: 0, dK: 0, xS: 9, xK: 0, reason: 'trailing stop' }]);
    const a = H.book('D1:AAA', [
      { id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason: CAP_REASON },
      { id: 2, dS: 6, dK: 1, xS: 6, xK: 3, reason: 'trailing stop' },
      { id: 3, dS: 9, dK: 2, xS: 9, xK: 3, reason: 'trailing stop' }
    ]);
    const r = H.run([a, bbb], { cooldown: { 'D1:AAA': 10, 'D1:BBB': 10 } });

    assert.deepEqual(refusedBy(r, COOLDOWN_REASON), []);
    assert.deepEqual(refusedBy(r, 'slot occupied'), ['D1:AAA#1', 'D1:AAA#2']);
    assert.ok(lotsOf(r).includes('D1:AAA#3'));
    for (const reason of [
      'maximum hold',
      'trailing stop',
      'trailing stop gap',
      'protective stop',
      'protective stop gap',
      'buffered intraday loss',
      'emergency stop',
      'emergency stop gap'
    ]) {
      const b = H.book('D1:AAA', [
        { id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason },
        { id: 2, dS: 5, dK: 2, xS: 5, xK: 3, reason: 'trailing stop' }
      ]);
      const x = H.run([b], { cooldown: { 'D1:AAA': 10 } });

      assert.deepEqual(refusedBy(x, COOLDOWN_REASON), [], reason);
      assert.deepEqual(lotsOf(x), ['D1:AAA#1', 'D1:AAA#2'], reason);
    }
  });

  it('several opportunities in one window: all refused, counted, none queued; re-armed after expiry by the next funded cap exit', () => {
    const a = H.book('D1:AAA', [
      { id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason: CAP_REASON },
      { id: 2, dS: 5, dK: 1, xS: 5, xK: 2, reason: 'trailing stop' },
      { id: 3, dS: 5, dK: 3, xS: 5, xK: 4, reason: 'trailing stop' },
      { id: 4, dS: 6, dK: 0, xS: 6, xK: 1, reason: 'trailing stop' },
      { id: 5, dS: 8, dK: 0, xS: 11, xK: 0, reason: CAP_REASON },
      { id: 6, dS: 11, dK: 1, xS: 11, xK: 2, reason: 'trailing stop' },
      { id: 7, dS: 12, dK: 1, xS: 12, xK: 2, reason: 'trailing stop' }
    ]);
    const r = H.run([a], { cooldown: { 'D1:AAA': 3 } });

    assert.deepEqual(refusedBy(r, COOLDOWN_REASON), ['D1:AAA#2', 'D1:AAA#3', 'D1:AAA#4', 'D1:AAA#6', 'D1:AAA#7']);
    assert.deepEqual(lotsOf(r), ['D1:AAA#1', 'D1:AAA#5']);
    assert.equal(r.lots[1]!.entryS, 8, 'nothing funded at the expiry open s8 except the decision taken there');
  });

  it('other books are unaffected; the slot is free at once; a cooldown refusal while another book holds the slot keeps the occupant', () => {
    const a = H.book('D1:AAA', [
      { id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason: CAP_REASON },
      { id: 2, dS: 6, dK: 2, xS: 6, xK: 3, reason: 'trailing stop' }
    ]);
    const bbb = H.book('D1:BBB', [
      { id: 1, dS: 5, dK: 1, xS: 7, xK: 0, reason: CAP_REASON },
      { id: 2, dS: 7, dK: 1, xS: 7, xK: 2, reason: 'trailing stop' }
    ]);
    const r = H.run([a, bbb], { cooldown: { 'D1:AAA': 3 } });

    assert.deepEqual(lotsOf(r), ['D1:AAA#1', 'D1:BBB#1', 'D1:BBB#2']);
    const f = r.funding.find((x) => x.book === 'D1:AAA' && x.trade === 2)!;

    assert.equal(f.reason, COOLDOWN_REASON);
    assert.equal(f.occupantBook, 'D1:BBB');
    // BBB's own funded cap exit arms only when BBB is cooled
    const r2 = H.run([a, bbb], { cooldown: { 'D1:AAA': 3, 'D1:BBB': 1 } });

    assert.deepEqual(refusedBy(r2, COOLDOWN_REASON), ['D1:AAA#2', 'D1:BBB#2']);
  });

  it('the same-instant rule is unchanged: a decision at the instant of a funded cap exit sees the slot occupied; the capped book cannot decide at its own exit instant', () => {
    const a = H.book('D1:AAA', [{ id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason: CAP_REASON }]);
    // BBB decides exactly at AAA's exit instant (s5 bar 0)
    const bbb = H.book('D1:BBB', [{ id: 1, dS: 5, dK: 0, xS: 5, xK: 3, reason: 'trailing stop' }]);

    for (const cooldown of [undefined, { 'D1:AAA': 2 }]) {
      const r = H.run([a, bbb], { cooldown });

      assert.deepEqual(refusedBy(r, 'slot occupied'), ['D1:BBB#1']);
    }
    const self = H.book('D1:AAA', [
      { id: 1, dS: 1, dK: 0, xS: 5, xK: 0, reason: CAP_REASON },
      { id: 2, dS: 5, dK: 0, xS: 5, xK: 3, reason: 'trailing stop' }
    ]);

    assert.throws(() => H.run([self], { cooldown: { 'D1:AAA': 2 } }), /decided while it holds a lot/);
  });

  it('precedence: the funding start and a blackout are reported before the cooldown, the cooldown before the occupied slot', () => {
    const r = H.run([aaa], { cooldown: { 'D1:AAA': 5 }, blackouts: [{ first: 6, last: 6 }] });

    assert.deepEqual(refusedBy(r, 'blackout'), ['D1:AAA#3']);
    assert.deepEqual(refusedBy(r, COOLDOWN_REASON), ['D1:AAA#2', 'D1:AAA#4', 'D1:AAA#5', 'D1:AAA#6']);
    assert.deepEqual(r.cooldownRefused, { 'D1:AAA': 4 });
  });

  it("the door's end: a window past the last session; a partial exit before the cap; a cap exit on the last session", () => {
    const a = H.book('D1:AAA', [
      { id: 1, dS: 1, dK: 0, xS: 14, xK: 0, reason: CAP_REASON, partial: { s: 3, k: 1, f: 0.5 } },
      { id: 2, dS: 14, dK: 2, xS: 14, xK: 3, reason: 'trailing stop' },
      { id: 3, dS: 15, dK: 1, xS: 15, xK: 3, reason: 'trailing stop' }
    ]);
    const r = H.run([a], { cooldown: { 'D1:AAA': 10 } });

    assert.deepEqual(refusedBy(r, COOLDOWN_REASON), ['D1:AAA#2', 'D1:AAA#3']);
    assert.equal(r.lots.length, 1);
    assert.equal(r.lots[0]!.fills.length, 2);
    // a cap exit on the last session's close, nothing after it
    const b = H.book('D1:AAA', [{ id: 1, dS: 1, dK: 0, xS: 15, xK: 4, reason: CAP_REASON }]);

    assert.deepEqual(H.run([b], { cooldown: { 'D1:AAA': 3 } }).cooldownRefused, { 'D1:AAA': 0 });
  });
});

// ----- real D1 books on synthetic pool doors -----

// the armed windows of a run, from its detail funding log and lots (an independent statement of the rule)
const checkWindows = (
  x: ReturnType<typeof runPoolCandidate>,
  cooldown: Record<string, number>
): { refused: number; inWindow: number } => {
  const r = x.result;
  const exits = r.lots
    .filter((l) => !l.open && l.fills.at(-1)!.reason === CAP_REASON)
    .map((l) => ({ book: l.book, s: l.fills.at(-1)!.s, t: l.fills.at(-1)!.t }));
  let refused = 0;
  let inWindow = 0;

  for (const f of r.funding) {
    const n = cooldown[f.book];
    // the latest funded cap exit of the same book strictly before the decision instant (decisions precede exits)
    const prior = exits.filter((e) => e.book === f.book && e.t < f.t).at(-1);
    const armed = n !== undefined && prior !== undefined && f.s < prior.s + n;

    if (f.reason === COOLDOWN_REASON) {
      refused++;
      assert.ok(armed, `${f.book}#${f.trade} refused outside a window`);
    }
    if (armed) {
      inWindow++;
      assert.ok(
        ['component disabled', 'before the funding start', 'blackout', COOLDOWN_REASON].includes(f.reason),
        `${f.book}#${f.trade} in a window but ${f.reason || 'granted'}`
      );
    }
  }
  return { refused, inWindow };
};

describe('real D1 books on synthetic pool doors', () => {
  it('books unchanged; refusals exactly in the armed windows; removing the refused trades and replaying cap-only gives the same pooled replay; the record counters', () => {
    let refusedTotal = 0;
    let armedTotal = 0;
    let cases = 0;

    for (const seed of [0, 1, 2, 3]) {
      const door = poolFixtureDoor(seed, { n: 5, sessions: 420 });

      for (const [i, c] of subjects(door, 8, `A04D-CD-RB-${seed}`, 'mixed' as never).entries()) {
        const ids = bookIdsOf(c.topology);
        const days = [3, 5, 10, 20][i % 4]!;
        const cap = capAll(ids, days);
        const cd = Object.fromEntries(ids.filter((_, j) => (i + j) % 3 !== 2).map((b, j) => [b, [1, 2, 3, 5, 10][(i + j) % 5]!]));
        const capOnly = canonicalCandidate({ ...c, cap });
        const on = canonicalCandidate({ ...c, cap, cooldown: cdOf(cd) });

        // the books do not see the cooldown
        assert.deepEqual(booksOfPool(door, on, {}, ro), booksOfPool(door, capOnly, {}, ro));

        const x = runPoolCandidate(door, on, {}, true, false, ro);
        const w = checkWindows(x, cd);

        refusedTotal += w.refused;
        // removal oracle: the same books without the cooldown-refused trades, replayed cap-only (no cooldown)
        const blocked = new Set(x.result.funding.filter((f) => f.reason === COOLDOWN_REASON).map((f) => `${f.book}#${f.trade}`));
        const books = x.books.map((b) => ({ ...b, trades: b.trades.filter((t) => !blocked.has(`${b.book}#${t.id}`)) }));
        const y = runPoolN(datasetsOfPool(door), books, d1PoolSpec(on.topology), {
          detail: true,
          endIndex: door.sessions - 1
        });

        assert.equal(y.net, x.result.net);
        assert.deepEqual(y.dd, x.result.dd);
        assert.equal(y.lots.length, x.result.lots.length);
        assert.deepEqual(
          y.lots.map((l) => [l.book, l.trade.id, l.net]),
          x.result.lots.map((l) => [l.book, l.trade.id, l.net])
        );
        assert.deepEqual(y.daily, x.result.daily);

        // the record's counters
        const rec = evaluatePool(door, on, {}, ro);

        assert.deepEqual(Object.keys(rec.cooldown!), Object.keys(on.cooldown!.books));
        for (const [b, v] of Object.entries(rec.cooldown!)) {
          assert.deepEqual(Object.keys(v), ['sessions', 'refused']);
          assert.equal(v.sessions, cd[b]);
          assert.equal(v.refused, x.result.funding.filter((f) => f.book === b && f.reason === COOLDOWN_REASON).length);
          armedTotal += rec.cap![b]!.funded;
        }
        const d = evaluatePoolDetail(door, on, {}, ro);

        assert.equal(d.net, rec.net);
        cases++;
      }
    }
    assert.equal(cases, 32);
    assert.ok(refusedTotal > 20, `${refusedTotal} cooldown refusals`);
    assert.ok(armedTotal > 20, `${armedTotal} funded cap exits of cooled books`);
  });
});

export const _types = null as unknown as PoolCandidate;
