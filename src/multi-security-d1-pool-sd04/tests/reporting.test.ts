// MSD1-SD04 errata E1/E2 helpers (brief §3): occupancy with an explicit >= 0 test, correct denominators and N/A
// productivity; exact cap-exit reasons with fold-boundary handling. Synthetic inputs only (no market data).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAP_EXIT,
  D1_MAXIMUM_HOLD,
  exitCountsOf,
  heldFromLots,
  isCapExit,
  legacyRegexCapCount,
  legacyTruthyCount,
  netPerOccupiedSession,
  occupancyOf
} from '../reporting.ts';

describe('E1 occupancy (msd1-occupancy@1.0.0)', () => {
  it('all flat: 0 held, flat share 1, productivity N/A', () => {
    const h = new Int8Array(10).fill(-1);
    const o = occupancyOf(h, 2, 9, 3);

    assert.equal(o.sessions, 8);
    assert.equal(o.held, 0);
    assert.equal(o.flat, 8);
    assert.equal(o.poolOccupancy, 0);
    assert.equal(o.flatShare, 1);
    assert.deepEqual(o.perBook, [0, 0, 0]);
    assert.equal(netPerOccupiedSession(1234, o.held), null);
    // the defective truthiness count reads all-flat as fully held
    assert.equal(legacyTruthyCount(h, 2, 9), 8);
  });

  it('index 0 held counts as held (the truthiness test read it as flat)', () => {
    const h = Int8Array.from([0, 0, 0, -1]);
    const o = occupancyOf(h, 0, 3, 1);

    assert.equal(o.held, 3);
    assert.equal(o.poolOccupancy, 0.75);
    assert.deepEqual(o.perBook, [3]);
    assert.equal(legacyTruthyCount(h, 0, 3), 1); // only the flat −1
  });

  it('indices 1 through 4 each count for their own book', () => {
    for (let b = 1; b <= 4; b++) {
      const h = Int8Array.from([b, -1, b, b]);
      const o = occupancyOf(h, 0, 3, 5);

      assert.equal(o.held, 3);
      assert.equal(o.perBook[b], 3);
      assert.equal(
        o.perBook.reduce((a, x) => a + x, 0),
        3
      );
      assert.equal(o.perBookOccupancy[b], 0.75);
    }
  });

  it('mixed books: per-book shares sum to the pool occupancy; 1 − legacy is NOT the correction', () => {
    const h = Int8Array.from([-1, 0, 0, 1, 2, -1, 4, 3, 0, -1]);
    const o = occupancyOf(h, 0, 9, 5);

    assert.equal(o.held, 7);
    assert.deepEqual(o.perBook, [3, 1, 1, 1, 1]);
    assert.equal(o.flat, 3);
    const sum = o.perBookOccupancy.reduce((a, x) => a! + x!, 0)!;
    assert.ok(Math.abs(sum - o.poolOccupancy!) < 1e-12);
    const legacy = legacyTruthyCount(h, 0, 9) / 10; // flat + books 1..4 = 3 + 4
    assert.equal(legacy, 0.7);
    assert.notEqual(1 - legacy, o.poolOccupancy); // 0.3 ≠ 0.7
    assert.equal(10 - legacyTruthyCount(h, 0, 9), o.perBook[0]); // the identity the audit reconciles
  });

  it('a single-session window', () => {
    const o = occupancyOf(Int8Array.from([-1, 2]), 1, 1, 3);

    assert.equal(o.sessions, 1);
    assert.equal(o.poolOccupancy, 1);
    assert.equal(netPerOccupiedSession(-50, o.held), -50);
  });

  it('an empty window (zero denominator) gives null shares, never NaN or Infinity', () => {
    const o = occupancyOf(Int8Array.from([-1, 0, 0]), 2, 1, 1);

    assert.equal(o.sessions, 0);
    assert.equal(o.poolOccupancy, null);
    assert.equal(o.flatShare, null);
    assert.equal(netPerOccupiedSession(0, 0), null);
  });

  it('partial slice coverage is flagged, not extrapolated', () => {
    const o = occupancyOf(Int8Array.from([-1, 0, 0, 0, 0]), 1, 3, 1, 4);

    assert.equal(o.partial, true);
    assert.equal(o.sessions, 3);
    assert.equal(occupancyOf(Int8Array.from([-1, 0]), 1, 1, 1).partial, false);
  });

  it('refuses values outside −1 … books − 1 and pools beyond five books', () => {
    assert.throws(() => occupancyOf(Int8Array.from([5]), 0, 0, 5));
    assert.throws(() => occupancyOf(Int8Array.from([-2]), 0, 0, 1));
    assert.throws(() => occupancyOf(Int8Array.from([1]), 0, 0, 1));
    assert.throws(() => occupancyOf(Int8Array.from([0]), 0, 0, 6));
    assert.throws(() => occupancyOf(Int8Array.from([0]), 0, 1, 1));
  });

  it('reconstructs held closes from date-level lots, including a carried lot and same-day round trips', () => {
    const dates = ['2020-01-02', '2020-01-03', '2020-01-06', '2020-01-07', '2020-01-08'];
    const lots = [
      { book: 'D1:B', entry: '2019-12-20', exit: '2020-01-03' }, // carried in: held at 01-02 only
      { book: 'D1:A', entry: '2020-01-03', exit: '2020-01-03' }, // same-day round trip: never held at a close
      { book: 'D1:A', entry: '2020-01-06', exit: null } // open at the end
    ];
    const h = heldFromLots(dates, lots, ['D1:A', 'D1:B']);

    assert.deepEqual(h, [1, -1, 0, 0, 0]);
    assert.throws(() =>
      heldFromLots(dates, [lots[2]!, { book: 'D1:B', entry: '2020-01-07', exit: null }], ['D1:A', 'D1:B'])
    );
  });
});

describe('E2 exit reasons (msd1-exits@1.0.0)', () => {
  const lots = [
    { entry: '2019-11-01', exit: '2019-12-20', reason: CAP_EXIT }, // closed before the boundary
    { entry: '2019-12-02', exit: '2020-01-10', reason: CAP_EXIT }, // carried in, cap exit in the window
    { entry: '2020-01-13', exit: '2020-02-01', reason: D1_MAXIMUM_HOLD },
    { entry: '2020-02-03', exit: '2020-02-04', reason: 'emergency stop' },
    { entry: '2020-02-05', exit: '2020-02-20', reason: 'trailing stop' },
    { entry: '2020-02-21', exit: '2020-02-24', reason: 'trailing stop gap' },
    { entry: '2020-02-25', exit: '2020-03-01', reason: 'protective stop' },
    { entry: '2020-03-02', exit: '2020-03-20', reason: 'emergency stop gap' },
    { entry: '2020-03-23', exit: null, reason: null } // open at the end
  ];

  it('counts the exact cap reason only, apart from D1 maximum hold, emergency and trailing stops', () => {
    const c = exitCountsOf(lots, '2019-12-31');

    assert.equal(c.capExits, 1);
    assert.equal(c.d1MaximumHold, 1);
    assert.equal(c.byReason['emergency stop'], 1);
    assert.equal(c.byReason['emergency stop gap'], 1);
    assert.equal(c.byReason['trailing stop'], 1);
    assert.equal(c.byReason['trailing stop gap'], 1);
    assert.equal(c.byReason['protective stop'], 1);
    assert.equal(c.exits, 7);
    assert.equal(c.open, 1);
    assert.equal(c.carriedIn, 1);
    assert.equal(c.carriedInExited, 1);
    assert.ok(isCapExit('unconditional maximum hold'));
    assert.ok(!isCapExit('maximum hold'));
  });

  it('a whole run counts every closed lot; a window end leaves later exits open', () => {
    const all = exitCountsOf(lots);

    assert.equal(all.capExits, 2);
    assert.equal(all.exits, 8);
    assert.equal(all.open, 1);
    const early = exitCountsOf(lots, '2019-12-31', '2020-02-10');
    assert.equal(early.exits, 3); // cap (carried), D1 maximum hold, emergency stop
    assert.equal(early.open, 1); // the 02-05 lot, alive at the window end
  });

  it('the defective regex matches neither the cap reason nor D1 maximum hold', () => {
    const reasons = lots.flatMap((l) => (l.reason ? [l.reason] : []));

    // /cap|max.?hold|hold.?cap/i: 'unconditional maximum hold' has "maximum hold" — "max" + "imum hold" does not
    // match max.?hold (one optional character); 'maximum hold' does not either: the regex counts neither here
    assert.equal(legacyRegexCapCount(reasons), 0);
    assert.equal(legacyRegexCapCount(['max hold', 'hold cap']), 2);
    assert.throws(() => exitCountsOf([{ entry: '2020-01-02', exit: '2020-01-03', reason: null }]));
  });
});
