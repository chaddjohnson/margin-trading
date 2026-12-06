// The unconditional maximum hold on synthetic paths (no market data): the cap book equals the existing book when the cap
// never becomes due (RC 2 and the sealed emergency book, every control family, both stop fills, stresses); the exact
// timing (age from the entry-fill session in calendar days, day N versus N − 1, the entry session, weekends, holidays,
// early closes, a missing opening minute); the fill (the opening trade, cost, interest, no slippage) and the net; every
// precedence case at the open (gapped trailing / protective / emergency stops with E4's tie rule, a due conditional hold,
// a carried buffered sale) and the pre-empted intraday decisions; the hold policies (legacy, disabled, adaptive); the
// continuation window after a profitable cap exit, the decline gate after a losing or zero-net one; the emergency window
// left at H(s); the stop-slippage stress; and invariants on random paths.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MarketSession } from '#types';
import type { Dataset } from '../../four-family/data.ts';
import { type D1Grid, type Friction, baseFriction } from '../../vg-d1-growth-joint/books.ts';
import { type Bar, datasetOf, sessionOf, weekdays } from '../../d1-risk-controls/tests/fixtures.ts';
import { crash, grid, pathOf, recovery, whipsaw } from '../../d1-risk-controls/tests/scenarios.ts';
import { runD1BookRc2 } from '../../d1-risk-controls-rc2/book.ts';
import type { D1RiskControls2 } from '../../d1-risk-controls-rc2/config.ts';
import { runD1BookEmergency } from '../../d1-gdx-emergency-protection/book.ts';
import type { EmergencyPolicy } from '../../d1-gdx-emergency-protection/policy.ts';
import { secondsPerYear } from '../../shared-margin-portfolio/strategy.ts';
import { type CapVBook, runD1BookCap } from '../book.ts';
import { CAP_REASON } from '../config.ts';

const opts = (ds: Dataset, friction?: Friction) => ({
  armStart: 0,
  accountingStart: 0,
  endIndex: ds.sessionCount - 1,
  friction
});
const flat3 = (p: number): Bar[] => [
  { o: p, c: p },
  { o: p, c: p },
  { o: p, c: p }
];
const ADOPTED: EmergencyPolicy = { family: 'AND', tBps: 975, n: 1, rBps: 100 };
const C = (o: D1RiskControls2) => o;
const STOP = (d: number) => C({ protectiveStop: { mode: 'on', stopDistanceTenths: d } });
const DISABLED = C({ protectiveStop: { mode: 'on', stopDistanceTenths: 300 }, hold: { mode: 'disabled' } });

// sessions on consecutive weekdays from Mon 2021-03-01, or on explicit dates
const sessions = (
  spec: (Bar[] | { bars: Bar[]; early?: boolean; closingPrint?: number | null })[],
  dates = weekdays(spec.length)
) =>
  spec.map((x, i) =>
    Array.isArray(x)
      ? sessionOf(dates[i]!, x)
      : sessionOf(dates[i]!, x.bars, {
          ...(x.early ? { early: true } : {}),
          ...(x.closingPrint === undefined ? {} : { closingPrint: x.closingPrint })
        })
  );
// the dip-buy of RC 1's scenarios: armed at 89.5, rebound at 90, filled at the next minute's open 90 on Fri 2021-03-05 (index 4)
const DIP: Bar[] = [
  { o: 95, c: 95 },
  { o: 95, c: 89.5 },
  { o: 89.5, c: 89 },
  { o: 89, c: 90 },
  { o: 90, c: 90.5 }
];
const dipThen = (next: (Bar[] | { bars: Bar[]; early?: boolean; closingPrint?: number | null })[], dates?: string[]) =>
  sessions([flat3(100), flat3(100), flat3(100), flat3(100), DIP, ...next], dates);

const cap = (
  ss: MarketSession[],
  c: D1RiskControls2 | null,
  days: number,
  policy: EmergencyPolicy | null = null,
  g: D1Grid = grid(),
  fr?: Friction
) => {
  const ds = datasetOf(ss);

  return { ds, b: runD1BookCap(ds, 'VGT', g, c, policy, days, opts(ds, fr)) };
};
const base = (
  ds: Dataset,
  c: D1RiskControls2 | null,
  policy: EmergencyPolicy | null = null,
  g: D1Grid = grid(),
  fr?: Friction
) => (policy ? runD1BookEmergency(ds, 'VGT', g, c, policy, opts(ds, fr)) : runD1BookRc2(ds, 'VGT', g, c, opts(ds, fr)));
const behaviour = (b: object) => {
  const { key: _k, cap: _c, ...rest } = b as CapVBook;

  return rest;
};
const exitOf = (ds: Dataset, b: CapVBook, i = 0) => {
  const t = b.trades[i]!;
  const f = t.fills.at(-1)!;

  return {
    date: ds.dates[f.s]!,
    k: f.k,
    raw: f.raw,
    price: f.price,
    reason: f.reason,
    t: f.t,
    s: f.s,
    net: t.vNet,
    entry: t.eS,
    eRaw: t.eRaw,
    ePrice: t.ePrice
  };
};
// the engine's own arithmetic (ShadowBook.open / close, interestOn): the expected net of an exit at `raw` on session s
const netOf = (ds: Dataset, eS: number, eRaw: number, s: number, raw: number, fr: Friction = baseFriction) => {
  const entry = eRaw * (1 + fr.costBps / 10000);
  const shares = 100_000 / entry;
  const price = raw * (1 - fr.costBps / 10000);
  const interest = 100_000 * fr.rate * ((ds.sTime[s]! - ds.sTime[eS]!) / secondsPerYear);

  return shares * price - 100_000 - interest;
};

describe('OFF / never due: the cap book is the existing book', () => {
  const controls: (D1RiskControls2 | null)[] = [
    null,
    STOP(80),
    C({ protectiveStop: { mode: 'on', stopDistanceTenths: 80, activation: 'entry-day' } }),
    DISABLED,
    C({
      protectiveStop: { mode: 'on', stopDistanceTenths: 120 },
      hold: { mode: 'adaptive', extendedHoldDays: 20, progressTenths: 30 }
    }),
    C({ declineGate: { mode: 'on', losses: 2, recoveryTenths: 500, maxBlockSessions: 10 } })
  ];
  const frictions: (Friction | undefined)[] = [
    undefined,
    { ...baseFriction, stopFill: 'next-open', stopSlippageBps: 25 },
    { ...baseFriction, costBps: 10, rate: 0.14 }
  ];

  for (const [name, days] of Object.entries({ crash, recovery, whipsaw }))
    it(`${name}: cap 3650 days = RC 2 and = the sealed emergency book, for every control family and friction`, () => {
      const ds = datasetOf(pathOf(days));

      for (const c of controls)
        for (const fr of frictions)
          for (const policy of [null, ADOPTED, { family: 'OR', tBps: 800, n: 2, rBps: 150 } as EmergencyPolicy]) {
            if (policy && c?.protectiveStop?.mode === 'on' && c.protectiveStop.activation === 'entry-day') continue;
            const ref = base(ds, c, policy, grid(), fr);
            const got = runD1BookCap(ds, 'VGT', grid(), c, policy, 3650, opts(ds, fr));

            assert.deepEqual(
              behaviour(got),
              behaviour(ref),
              `${name} ${JSON.stringify(c)} ${JSON.stringify(fr)} ${JSON.stringify(policy)}`
            );
            assert.equal(got.key, `${ref.key}|cap:3650`);
            assert.deepEqual(got.cap, {
              days: 3650,
              exits: 0,
              dueSessions: 0,
              preempted: {},
              replaced: {},
              trades: []
            });
          }
    });
});

describe('timing: the first regular session with calendar age ≥ N, at its opening trade', () => {
  it('day N versus N − 1 (weekend counted; entry Fri 2021-03-05)', () => {
    const ss = pathOf(recovery);
    // N → the exit session (Mon 03-08 is age 3, Tue 4, Wed 5, Thu 6)
    for (const [n, date, age] of [
      [1, '2021-03-08', 3],
      [2, '2021-03-08', 3],
      [3, '2021-03-08', 3],
      [4, '2021-03-09', 4],
      [5, '2021-03-10', 5],
      [6, '2021-03-11', 6]
    ] as const) {
      const { ds, b } = cap(ss, DISABLED, n);
      const x = exitOf(ds, b);
      const start = ds.sBarStart[x.s]!;

      assert.equal(x.date, date, `N=${n}`);
      assert.equal(x.reason, CAP_REASON);
      assert.equal(x.k, 0);
      assert.equal(x.raw, ds.sOpen[x.s]);
      assert.equal(x.raw, ds.bOpen[start]);
      assert.equal(x.t, ds.bTime[start]);
      assert.equal(b.cap.trades[0]!.age, age);
      assert.equal(b.cap.trades[0]!.entrySession, '2021-03-05');
      // the fill: the per-side cost, no slippage; the net with the accrued interest (non-zero)
      assert.equal(x.price, x.raw * (1 - 5 / 10000));
      assert.equal(x.net, netOf(ds, x.entry, x.eRaw, x.s, x.raw));
      assert.ok(100_000 * 0.11 * ((ds.sTime[x.s]! - ds.sTime[x.entry]!) / secondsPerYear) > 0);
      // the session before has age < N: the position was still open at its close
      assert.ok((ds.sTime[x.s - 1]! - ds.sTime[x.entry]!) / 86400 < n || x.s - 1 === x.entry);
    }
  });

  it('a holiday on the day the cap becomes due moves the exit to the next session (age counted in calendar days)', () => {
    const dates = [...weekdays(5), '2021-03-09', '2021-03-10', '2021-03-11', '2021-03-12']; // Mon 03-08 is a holiday
    const ss = dipThen([flat3(92), flat3(94), flat3(95), flat3(96)], dates);
    const { ds, b } = cap(ss, DISABLED, 3);
    const x = exitOf(ds, b);

    assert.equal(x.date, '2021-03-09');
    assert.equal(b.cap.trades[0]!.age, 4);
  });

  it('the entry session never exits by the cap (age 0), even at N = 1', () => {
    const { ds, b } = cap(pathOf(recovery), DISABLED, 1);

    for (const t of b.trades) for (const f of t.fills) if (f.reason === CAP_REASON) assert.ok(f.s > t.eS);
    assert.equal(exitOf(ds, b).date, '2021-03-08');
  });

  it('an early-close session is an ordinary session: the cap exits at its opening trade', () => {
    const ss = dipThen([flat3(92), { bars: flat3(94), early: true }, flat3(95)]);
    const { ds, b } = cap(ss, DISABLED, 4);
    const x = exitOf(ds, b);

    assert.equal(x.date, '2021-03-09');
    assert.equal(ds.sCloseTime[x.s]! - ds.sTime[x.s]!, 18 * 3600);
    assert.equal(x.k, 0);
    assert.equal(x.raw, 94);
  });

  it('a missing opening minute: the opening trade is the first regular minute with trades', () => {
    const ss = dipThen([
      flat3(92),
      [
        { o: 94.5, c: 95, slot: 15 },
        { o: 95, c: 95, slot: 16 }
      ],
      flat3(95)
    ]);
    const { ds, b } = cap(ss, DISABLED, 4);
    const x = exitOf(ds, b);

    assert.equal(x.date, '2021-03-09');
    assert.equal(x.raw, 94.5);
    assert.equal(x.t, ds.sTime[x.s]! + (14 * 60 + 30 + 15) * 60);
  });
});

describe('after the exit: the ordinary close → onExit path', () => {
  it('a profitable cap exit opens the continuation window (a rapid re-entry follows); the record is the same machine', () => {
    const { ds, b } = cap(pathOf(recovery), DISABLED, 5);

    assert.equal(exitOf(ds, b).reason, CAP_REASON);
    assert.ok(exitOf(ds, b).net > 0);
    assert.ok(
      b.trades.slice(1).some((t) => t.kind === 'continuation'),
      'a continuation re-entry after the cap exit'
    );
  });

  it('a losing cap exit is a failed attempt of the decline gate (episode, block)', () => {
    const gate = C({
      protectiveStop: { mode: 'on', stopDistanceTenths: 300 },
      declineGate: { mode: 'on', losses: 1, recoveryTenths: 900, maxBlockSessions: 30 }
    });
    const ss = dipThen([flat3(86), flat3(85), flat3(84), DIP.map((x) => ({ o: x.o - 20, c: x.c - 20 })), flat3(70)]);
    const { ds, b } = cap(ss, gate, 3);
    const x = exitOf(ds, b);

    assert.equal(x.reason, CAP_REASON);
    assert.ok(x.net < 0);
    assert.equal(x.date, '2021-03-08');
    const ev = b.rc.events.map((e) => e.type);

    assert.ok(ev.includes('episode start'));
    assert.ok(ev.includes('block engaged'));
    assert.equal(b.rc.summary.blocks, 1);
  });

  it('a zero-net cap exit (no cost, no interest, exit at the entry price) is a failed attempt and opens no continuation', () => {
    const fr: Friction = { ...baseFriction, costBps: 0, rate: 0 };
    const gate = C({
      protectiveStop: { mode: 'on', stopDistanceTenths: 300 },
      declineGate: { mode: 'on', losses: 1, recoveryTenths: 900, maxBlockSessions: 30 }
    });
    const ss = sessions([
      flat3(112.5),
      flat3(112.5),
      flat3(112.5),
      flat3(112.5),
      [
        { o: 112.5, c: 112.5 },
        { o: 112.5, c: 100.8 },
        { o: 100.8, c: 99.5 },
        { o: 99.5, c: 100.5 },
        { o: 100, c: 100 }
      ],
      flat3(100),
      // a 5 % pullback from 100 would arm a continuation (P 5 %) if one were open
      [
        { o: 100, c: 96 },
        { o: 96, c: 94.5 },
        { o: 94.5, c: 96 },
        { o: 96, c: 96 }
      ],
      flat3(96)
    ]);
    const { ds, b } = cap(ss, gate, 1, null, grid(), fr);
    const x = exitOf(ds, b);

    assert.equal(x.reason, CAP_REASON);
    assert.equal(x.eRaw, 100);
    assert.equal(x.raw, 100);
    assert.equal(x.net, 0);
    assert.ok(b.rc.events.some((e) => e.type === 'episode start'));
    assert.ok(!b.trades.some((t) => t.kind === 'continuation'));
  });
});

describe('precedence at the open: the existing at-open exits keep their label and fill', () => {
  it('(a) a trailing stop gapped through at the open', () => {
    // Mon's high 100 raises the stop to 95 (active: profitable); Tue (age 4 = N) opens at 94, below it
    const ss = dipThen([
      [
        { o: 92, c: 96 },
        { o: 96, c: 100 },
        { o: 100, c: 99 }
      ],
      [
        { o: 94, c: 94 },
        { o: 94, c: 95 }
      ],
      flat3(95)
    ]);
    const { ds, b } = cap(ss, null, 4);
    const x = exitOf(ds, b);

    assert.equal(x.date, '2021-03-09');
    assert.equal(x.reason, 'trailing stop gap');
    assert.equal(x.raw, 94);
    assert.deepEqual(b.cap.preempted, { 'trailing stop gap': 1 });
    assert.equal(b.cap.exits, 0);
    assert.deepEqual(behaviour(b), behaviour(base(ds, null)));
  });

  it('(a) a protective stop gapped through at the open (and its slippage stress unchanged)', () => {
    const ss = dipThen([
      flat3(88),
      [
        { o: 80, c: 80 },
        { o: 80, c: 81 }
      ],
      flat3(81)
    ]);

    for (const fr of [undefined, { ...baseFriction, stopSlippageBps: 25 }]) {
      const { ds, b } = cap(ss, STOP(80), 4, null, grid(), fr);
      const x = exitOf(ds, b);

      assert.equal(x.reason, 'protective stop gap');
      assert.equal(x.raw, 80);
      assert.deepEqual(b.cap.preempted, { 'protective stop gap': 1 });
      assert.deepEqual(behaviour(b), behaviour(base(ds, STOP(80), null, grid(), fr)));
    }
  });

  it('(a) an emergency stop gapped through at the open (hold disabled: H = ∞), the restriction armed; E4 ties keep the incumbent label', () => {
    const ss = dipThen([
      flat3(88),
      [
        { o: 79, c: 79 },
        { o: 79, c: 80 }
      ],
      flat3(80),
      flat3(81)
    ]);
    const { ds, b } = cap(ss, DISABLED, 4, ADOPTED);
    const x = exitOf(ds, b);

    assert.equal(x.reason, 'emergency stop gap');
    assert.equal(b.em!.summary.emergencyGapExits, 1);
    assert.equal(b.em!.summary.restrictionActivations, 1);
    assert.deepEqual(b.cap.preempted, { 'emergency stop gap': 1 });
    assert.deepEqual(behaviour(b), behaviour(base(ds, DISABLED, ADOPTED)));

    // the incumbent protective level (82.8) gaps identically: E4 keeps 'protective stop gap', a tie, nothing armed
    const inc = C({ protectiveStop: { mode: 'on', stopDistanceTenths: 80 }, hold: { mode: 'disabled' } });
    const r2 = cap(ss, inc, 4, ADOPTED);

    assert.equal(exitOf(r2.ds, r2.b).reason, 'protective stop gap');
    assert.equal(r2.b.em!.summary.incumbentLabelTies, 1);
    assert.equal(r2.b.em!.summary.restrictionActivations, 0);
    assert.deepEqual(r2.b.cap.preempted, { 'protective stop gap': 1 });
  });

  it('(b) a due conditional maximum hold below break-even keeps its label and its own fill just after the open', () => {
    // legacy hold 5 days = N: Wed 03-10 (age 5) opens at a loss
    const ss = dipThen([
      flat3(88),
      flat3(87),
      [
        { o: 86, c: 86 },
        { o: 86, c: 85.5 },
        { o: 85.5, c: 86 }
      ],
      flat3(86)
    ]);
    const { ds, b } = cap(ss, null, 5);
    const x = exitOf(ds, b);

    assert.equal(x.date, '2021-03-10');
    assert.equal(x.reason, 'maximum hold');
    assert.equal(x.k, 1);
    assert.deepEqual(b.cap.preempted, { 'maximum hold': 1 });
    assert.deepEqual(behaviour(b), behaviour(base(ds, null)));
    // the same lot PROFITABLE at that open: the conditional hold is not due, the cap exits it
    const r2 = cap(dipThen([flat3(92), flat3(93), flat3(94), flat3(94)]), null, 5);

    assert.equal(exitOf(r2.ds, r2.b).reason, CAP_REASON);
    assert.equal(exitOf(r2.ds, r2.b).date, '2021-03-10');
  });

  it('(a) a buffered sale carried from the previous session fills at the same opening trade and keeps its label', () => {
    // legacy hold 3: Tue's last regular minute (15:59) closes beyond the 2 % buffer → carried; Wed is age 5 = N
    const g = grid({ maximumHoldDays: 3 });
    const ss = dipThen([
      flat3(91),
      [
        { o: 91, c: 91, slot: 0 },
        { o: 91, c: 91, slot: 1 },
        { o: 91, c: 88, slot: 389 }
      ],
      flat3(87.5),
      flat3(87)
    ]);
    const { ds, b } = cap(ss, null, 5, null, g);
    const x = exitOf(ds, b);

    assert.equal(x.date, '2021-03-10');
    assert.equal(x.reason, 'buffered intraday loss');
    assert.equal(x.k, 0);
    assert.deepEqual(b.cap.preempted, { 'buffered intraday loss': 1 });
    assert.deepEqual(behaviour(b), behaviour(base(ds, null, null, g)));
  });
});

describe('precedence at the open: later decisions of the session are pre-empted by the cap', () => {
  it('a trailing stop reached inside the opening minute (no gap)', () => {
    const ss = dipThen([
      [
        { o: 92, c: 96 },
        { o: 96, c: 100 },
        { o: 100, c: 99 }
      ],
      [
        { o: 97, c: 96, l: 94 },
        { o: 96, c: 96 }
      ],
      flat3(96)
    ]);
    const ref = base(datasetOf(ss), null);
    const { ds, b } = cap(ss, null, 4);

    assert.equal(ref.trades[0]!.fills[0]!.reason, 'trailing stop');
    assert.equal(exitOf(ds, b).reason, CAP_REASON);
    assert.equal(exitOf(ds, b).raw, 97);
    assert.deepEqual(b.cap.replaced, { 'trailing stop': 1 });
  });

  it('a protective stop and an emergency stop reached inside the session', () => {
    // L_p = 82.8 (8 %); L_e ≈ 81.4 (a 9.75 % liquidation-equivalent loss on age 4): the opening minute's low 81 reaches both
    const ss = dipThen([
      flat3(88),
      [
        { o: 85, c: 84, l: 81 },
        { o: 84, c: 84 }
      ],
      flat3(84)
    ]);

    for (const [c, policy, reason] of [
      [STOP(80), null, 'protective stop'],
      [DISABLED, ADOPTED, 'emergency stop']
    ] as const) {
      const ds = datasetOf(ss);
      const ref = base(ds, c, policy);
      const { b } = cap(ss, c, 4, policy);

      assert.equal(ref.trades[0]!.fills[0]!.reason, reason);
      assert.equal(exitOf(ds, b).reason, CAP_REASON);
      assert.equal(exitOf(ds, b).raw, 85);
      assert.deepEqual(b.cap.replaced, { [reason]: 1 });
      if (policy) assert.equal(b.em!.summary.restrictionActivations, 0); // a cap exit never arms the restriction
    }
  });

  it('a buffered loss signalled in the session (fill after its signal minute)', () => {
    const g = grid({ maximumHoldDays: 3 });
    // Wed (age 5 = N, hold 3) opens profitable at 91 (no conditional hold); its first minute closes beyond the 2 % buffer
    const ss = dipThen([
      flat3(91),
      flat3(91),
      [
        { o: 91, c: 87.5 },
        { o: 87.5, c: 87 },
        { o: 87, c: 87 }
      ],
      flat3(87)
    ]);
    const ds = datasetOf(ss);
    const ref = base(ds, null, null, g);
    const { b } = cap(ss, null, 5, null, g);

    assert.equal(ref.trades[0]!.fills[0]!.reason, 'buffered intraday loss');
    assert.equal(exitOf(ds, b).reason, CAP_REASON);
    assert.equal(exitOf(ds, b).raw, 91);
    assert.deepEqual(b.cap.replaced, { 'buffered intraday loss': 1 });
  });
});

describe('hold policies and the emergency window', () => {
  it('adaptive hold: the cap acts on its own clock whatever the extension; the extension is still recorded', () => {
    const ad = C({
      protectiveStop: { mode: 'on', stopDistanceTenths: 300 },
      hold: { mode: 'adaptive', extendedHoldDays: 30, progressTenths: 30 }
    });
    const ss = dipThen([flat3(93), flat3(95), flat3(96), flat3(97), flat3(98), flat3(99), flat3(100), flat3(101)]);
    const { ds, b } = cap(ss, ad, 7);
    const x = exitOf(ds, b);

    assert.equal(x.reason, CAP_REASON);
    assert.equal(x.date, '2021-03-12');
    assert.equal(b.rc.trades[0]!.hold.effectiveDaysAtExit, 30);
    assert.ok(b.rc.trades[0]!.hold.extendedFrom !== null);
  });

  it('the emergency stop stays active through H(s), not the cap: legacy hold 3 with a cap of 10 — no emergency exit after age 3', () => {
    // a 20 % loss buffer keeps the legacy buffered exit out of the way of this check
    const g = grid({ maximumHoldDays: 3, intradayLossBuffer: 200 });
    const pol: EmergencyPolicy = ADOPTED;
    // profitable at the opens (no conditional hold), a deep intraday drop on Wed (age 5 > H = 3): no emergency stop
    const ss = dipThen([
      flat3(92),
      flat3(92),
      [
        { o: 92, c: 92 },
        { o: 92, c: 80, l: 79 },
        { o: 80, c: 91 }
      ],
      flat3(91),
      flat3(91),
      flat3(92),
      flat3(92),
      flat3(93)
    ]);
    const ds = datasetOf(ss);
    const ref = base(ds, null, pol, g);
    const { b } = cap(ss, null, 10, pol, g);

    assert.equal((ref as CapVBook).em!.summary.emergencyExits, 0);
    assert.equal(b.em!.summary.emergencyExits, 0);
    assert.equal(exitOf(ds, b).reason, CAP_REASON);
    assert.equal(exitOf(ds, b).date, '2021-03-15');
    assert.deepEqual(b.em!.trades[0]!.lastActiveHold, 3);
  });

  it('the cap never changes a book while it is not due (logs, restriction, counters equal the uncapped book up to the exit)', () => {
    const ss = pathOf(crash);
    const ds = datasetOf(ss);
    const ref = base(ds, DISABLED, ADOPTED);
    const { b } = cap(ss, DISABLED, 60, ADOPTED);

    assert.deepEqual(behaviour(b), behaviour(ref));
  });
});

describe('the stop-slippage stress does not touch a cap exit', () => {
  it('cap exit price = raw × (1 − cost) under next-open stops and 25 bps slippage', () => {
    const fr: Friction = { ...baseFriction, stopFill: 'next-open', stopSlippageBps: 25 };
    const { ds, b } = cap(pathOf(recovery), DISABLED, 5, null, grid(), fr);
    const x = exitOf(ds, b);

    assert.equal(x.reason, CAP_REASON);
    assert.equal(x.price, x.raw * (1 - 5 / 10000));
    assert.equal(x.net, netOf(ds, x.entry, x.eRaw, x.s, x.raw, fr));
  });
});

// ----- random paths -----

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;

  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const tick = (x: number) => Math.max(1, Math.round(x * 4) / 4);
const randomPath = (seed: number, n = 160): MarketSession[] => {
  const r = rng(seed);
  const dates = weekdays(Math.round(n * 1.25))
    .filter(() => r() > 0.15)
    .slice(0, n);
  let p = 100;

  return dates.map((d) => {
    const gap = r() < 0.15 ? (r() - 0.55) * 0.16 : (r() - 0.5) * 0.02;
    const bars: Bar[] = [];
    let slot = r() < 0.1 ? 1 + Math.floor(r() * 20) : 0;

    p = tick(p * (1 + gap));
    for (let k = 0, m = 1 + Math.floor(r() * 8); k < m; k++) {
      const c = tick(p * (1 + (r() - 0.52) * 0.05));

      bars.push({
        o: p,
        c,
        l: tick(Math.min(p, c) * (1 - r() * 0.02)),
        h: tick(Math.max(p, c) * (1 + r() * 0.02)),
        slot
      });
      slot += 1 + (r() < 0.2 ? Math.floor(r() * 10) : 0);
      p = c;
    }
    return sessionOf(d, bars, {
      ...(r() < 0.05 ? { early: true } : {}),
      ...(r() < 0.05 ? { closingPrint: null } : {})
    });
  });
};

describe('invariants on random paths', () => {
  it('every capped lot exits no later than its first due session; cap exits at bar 0 at the open; dueSessions = exits + pre-empted; deterministic', () => {
    let exits = 0;
    let preempted = 0;
    const r = rng(7);
    const controls: (D1RiskControls2 | null)[] = [
      null,
      STOP(60),
      DISABLED,
      C({ declineGate: { mode: 'on', losses: 2, recoveryTenths: 400, maxBlockSessions: 8 } })
    ];

    for (let seed = 1; seed <= 60; seed++) {
      const ss = randomPath(seed);
      const ds = datasetOf(ss);

      for (const days of [1, 2, 3, 5, 8, 13, 21]) {
        const c = controls[Math.floor(r() * controls.length)]!;
        const policy = r() < 0.4 ? ADOPTED : null;
        const g = grid({
          targetPercentChange: 40 + Math.floor(r() * 60),
          maximumHoldDays: 2 + Math.floor(r() * 12),
          tickWindowSize: 2 + Math.floor(r() * 5)
        });
        let b: CapVBook;

        try {
          b = runD1BookCap(ds, 'VGT', g, c, policy, days, opts(ds));
        } catch (e) {
          // the canonical engine refuses this configuration too (never because of the cap)
          assert.throws(() => base(ds, c, policy, g), { message: (e as Error).message });
          continue;
        }

        assert.deepEqual(runD1BookCap(ds, 'VGT', g, c, policy, days, opts(ds)), b);
        for (const t of b.trades) {
          if (t.eS < 0) continue;

          const due = (() => {
            for (let s = t.eS + 1; s < ds.sessionCount; s++)
              if ((ds.sTime[s]! - ds.sTime[t.eS]!) / 86400 >= days) return s;
            return Infinity;
          })();
          const f = t.fills.at(-1);

          if (!f) {
            assert.ok(due > ds.sessionCount - 1, 'an open lot past its due session');
            continue;
          }
          assert.ok(f.s <= due, `exit ${ds.dates[f.s]} after the due session`);
          if (f.reason === CAP_REASON) {
            assert.equal(f.s, due);
            assert.equal(f.k, 0);
            assert.equal(f.raw, ds.sOpen[f.s]);
            assert.equal(f.t, ds.bTime[ds.sBarStart[f.s]!]);
            exits++;
          }
        }
        assert.equal(b.cap.exits, b.trades.filter((t) => t.fills.at(-1)?.reason === CAP_REASON).length);
        assert.equal(b.cap.dueSessions, b.cap.exits + Object.values(b.cap.preempted).reduce((a, v) => a + v, 0));
        preempted += Object.values(b.cap.preempted).reduce((a, v) => a + v, 0);
      }
    }
    assert.ok(exits > 300, `${exits} cap exits`);
    assert.ok(preempted > 10, `${preempted} pre-empted due sessions`);
  });
});
