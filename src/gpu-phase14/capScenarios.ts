// gpu-phase14 (gate CB): the PLANTED unconditional-maximum-hold scenarios — hand-built pool doors (no market data) on which
// every precedence class, calendar edge and post-exit path of src/d1-hold-cap/book.ts occurs by construction, each with
// the outcome the frozen semantics require (research/gpu-phase14/PROTOCOL.md §2; the same paths as the unit tests
// src/d1-hold-cap/tests/). tools/gpu-phase14/cap-census.ts evaluates each on the CPU reference AND the GPU and requires
// identical records, books and pooled replays, and the expected exit.
import type { MarketSession } from '#types';
import { type Bar, sessionOf, weekdays } from '../d1-risk-controls/tests/fixtures.ts';
import { grid, pathOf, recovery } from '../d1-risk-controls/tests/scenarios.ts';
import type { D1Grid } from '../vg-d1-growth-joint/books.ts';
import type { D1RiskControls2 } from '../d1-risk-controls-rc2/config.ts';
import type { EmergencyPolicy } from '../d1-gdx-emergency-protection/policy.ts';
import { type PoolDoor, fixturePoolDoorOf } from '../d1-pools/door.ts';
import { type PoolCandidate, type PoolEvalOptions, canonicalCandidate } from '../d1-pools/config.ts';
import { topologyOf } from '../d1-pools/topology.ts';
import { CAP_REASON } from '../d1-hold-cap/config.ts';

export interface Expect {
  book: string;
  trade: number; // 0-based index of the book's virtual trade
  reason?: string; // its exit reason (omitted: not asserted)
  date?: string; // its exit session
  k?: number; // its exit bar
  funded?: boolean; // the pool funded it (true) or refused it (false)
}

export interface CapScenario {
  name: string;
  door: PoolDoor;
  cand: PoolCandidate;
  options: PoolEvalOptions;
  expect: Expect[];
}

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
const ADOPTED: EmergencyPolicy = { family: 'AND', tBps: 975, n: 1, rBps: 100 };
const STOP80: D1RiskControls2 = { protectiveStop: { mode: 'on', stopDistanceTenths: 80 } };
const DISABLED: D1RiskControls2 = {
  protectiveStop: { mode: 'on', stopDistanceTenths: 300 },
  hold: { mode: 'disabled' }
};

type Spec = Bar[] | { bars: Bar[]; early?: boolean; closingPrint?: number | null };
const sessions = (spec: Spec[], dates = weekdays(spec.length)): MarketSession[] =>
  spec.map((x, i) =>
    Array.isArray(x)
      ? sessionOf(dates[i]!, x)
      : sessionOf(dates[i]!, x.bars, {
          ...(x.early ? { early: true } : {}),
          ...(x.closingPrint === undefined ? {} : { closingPrint: x.closingPrint })
        })
  );
// the dip-buy of RC 1's scenarios, filled at 90 on Fri 2021-03-05 (index 4)
const dipThen = (next: Spec[], dates?: string[]) =>
  sessions([flat3(100), flat3(100), flat3(100), flat3(100), DIP, ...next], dates);

const one = (
  name: string,
  hist: MarketSession[],
  days: number,
  o: { g?: D1Grid; controls?: D1RiskControls2 | null; policy?: EmergencyPolicy | null; options?: PoolEvalOptions },
  expect: Omit<Expect, 'book'>[]
): CapScenario => ({
  name,
  door: fixturePoolDoorOf(`gpup14-cap-${name}`, { AAA: hist }, ['AAA']),
  cand: canonicalCandidate({
    topology: topologyOf(['AAA']),
    d1: { 'D1:AAA': o.g ?? grid() },
    controls: o.controls ? { 'D1:AAA': o.controls } : null,
    emergency: o.policy ? { version: 1, books: { 'D1:AAA': o.policy } } : null,
    cap: { version: 1, books: { 'D1:AAA': { mode: 'on', days } } }
  }),
  options: o.options ?? {},
  expect: expect.map((e) => ({ book: 'D1:AAA', ...e }))
});

export const capScenarios = (): CapScenario[] => {
  const out: CapScenario[] = [];
  const rec = pathOf(recovery);

  // timing: day N versus N − 1 (weekend counted); the fill at bar 0
  for (const [n, date] of [
    [1, '2021-03-08'],
    [3, '2021-03-08'],
    [4, '2021-03-09'],
    [5, '2021-03-10'],
    [6, '2021-03-11']
  ] as const)
    out.push(one(`day-${n}`, rec, n, { controls: DISABLED }, [{ trade: 0, reason: CAP_REASON, date, k: 0 }]));
  // a holiday on the due day
  out.push(
    one(
      'holiday',
      dipThen(
        [flat3(92), flat3(94), flat3(95), flat3(96)],
        [...weekdays(5), '2021-03-09', '2021-03-10', '2021-03-11', '2021-03-12']
      ),
      3,
      { controls: DISABLED },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0 }]
    )
  );
  // an early-close due session; a missing opening minute
  out.push(
    one('early-close', dipThen([flat3(92), { bars: flat3(94), early: true }, flat3(95)]), 4, { controls: DISABLED }, [
      { trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0 }
    ])
  );
  out.push(
    one(
      'missing-open-minute',
      dipThen([
        flat3(92),
        [
          { o: 94.5, c: 95, slot: 15 },
          { o: 95, c: 95, slot: 16 }
        ],
        flat3(95)
      ]),
      4,
      { controls: DISABLED },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0 }]
    )
  );
  // the at-open classes keep their label
  const trailingUp: Bar[] = [
    { o: 92, c: 96 },
    { o: 96, c: 100 },
    { o: 100, c: 99 }
  ];

  out.push(
    one(
      'trailing-gap',
      dipThen([
        trailingUp,
        [
          { o: 94, c: 94 },
          { o: 94, c: 95 }
        ],
        flat3(95)
      ]),
      4,
      {},
      [{ trade: 0, reason: 'trailing stop gap', date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'protective-gap',
      dipThen([
        flat3(88),
        [
          { o: 80, c: 80 },
          { o: 80, c: 81 }
        ],
        flat3(81)
      ]),
      4,
      { controls: STOP80 },
      [{ trade: 0, reason: 'protective stop gap', date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'protective-gap-slip',
      dipThen([
        flat3(88),
        [
          { o: 80, c: 80 },
          { o: 80, c: 81 }
        ],
        flat3(81)
      ]),
      4,
      { controls: STOP80, options: { friction: { stopSlippageBps: 25 } } },
      [{ trade: 0, reason: 'protective stop gap', date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'emergency-gap',
      dipThen([
        flat3(88),
        [
          { o: 79, c: 79 },
          { o: 79, c: 80 }
        ],
        flat3(80),
        flat3(81)
      ]),
      4,
      { controls: DISABLED, policy: ADOPTED },
      [{ trade: 0, reason: 'emergency stop gap', date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'emergency-tie-incumbent',
      dipThen([
        flat3(88),
        [
          { o: 79, c: 79 },
          { o: 79, c: 80 }
        ],
        flat3(80),
        flat3(81)
      ]),
      4,
      {
        controls: { protectiveStop: { mode: 'on', stopDistanceTenths: 80 }, hold: { mode: 'disabled' } },
        policy: ADOPTED
      },
      [{ trade: 0, reason: 'protective stop gap', date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'conditional-hold',
      dipThen([
        flat3(88),
        flat3(87),
        [
          { o: 86, c: 86 },
          { o: 86, c: 85.5 },
          { o: 85.5, c: 86 }
        ],
        flat3(86)
      ]),
      5,
      {},
      [{ trade: 0, reason: 'maximum hold', date: '2021-03-10', k: 1 }]
    )
  );
  out.push(
    one(
      'carried-buffer',
      dipThen([
        flat3(91),
        [
          { o: 91, c: 91, slot: 0 },
          { o: 91, c: 91, slot: 1 },
          { o: 91, c: 88, slot: 389 }
        ],
        flat3(87.5),
        flat3(87)
      ]),
      5,
      { g: grid({ maximumHoldDays: 3 }) },
      [{ trade: 0, reason: 'buffered intraday loss', date: '2021-03-10', k: 0 }]
    )
  );
  // later decisions of the session are pre-empted
  out.push(
    one(
      'preempt-trailing',
      dipThen([
        trailingUp,
        [
          { o: 97, c: 96, l: 94 },
          { o: 96, c: 96 }
        ],
        flat3(96)
      ]),
      4,
      {},
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'preempt-protective',
      dipThen([
        flat3(88),
        [
          { o: 85, c: 84, l: 81 },
          { o: 84, c: 84 }
        ],
        flat3(84)
      ]),
      4,
      { controls: STOP80 },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'preempt-emergency',
      dipThen([
        flat3(88),
        [
          { o: 85, c: 84, l: 81 },
          { o: 84, c: 84 }
        ],
        flat3(84)
      ]),
      4,
      { controls: DISABLED, policy: ADOPTED },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0 }]
    )
  );
  out.push(
    one(
      'preempt-buffer',
      dipThen([
        flat3(91),
        flat3(91),
        [
          { o: 91, c: 87.5 },
          { o: 87.5, c: 87 },
          { o: 87, c: 87 }
        ],
        flat3(87)
      ]),
      5,
      { g: grid({ maximumHoldDays: 3 }) },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-10', k: 0 }]
    )
  );
  // hold policies and the emergency window
  out.push(
    one(
      'adaptive',
      dipThen([flat3(93), flat3(95), flat3(96), flat3(97), flat3(98), flat3(99), flat3(100), flat3(101)]),
      7,
      {
        controls: {
          protectiveStop: { mode: 'on', stopDistanceTenths: 300 },
          hold: { mode: 'adaptive', extendedHoldDays: 30, progressTenths: 30 }
        }
      },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-12', k: 0 }]
    )
  );
  out.push(
    one(
      'emergency-window-h3',
      dipThen([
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
      ]),
      10,
      { g: grid({ maximumHoldDays: 3, intradayLossBuffer: 200 }), policy: ADOPTED },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-15', k: 0 }]
    )
  );
  // after the exit: continuation (profitable), the decline gate (losing), zero net
  out.push(
    one('continuation', rec, 5, { controls: DISABLED }, [{ trade: 0, reason: CAP_REASON, date: '2021-03-10', k: 0 }])
  );
  out.push(
    one(
      'decline-gate',
      dipThen([flat3(86), flat3(85), flat3(84), DIP.map((x) => ({ o: x.o - 20, c: x.c - 20 })), flat3(70)]),
      3,
      {
        controls: {
          protectiveStop: { mode: 'on', stopDistanceTenths: 300 },
          declineGate: { mode: 'on', losses: 1, recoveryTenths: 900, maxBlockSessions: 30 }
        }
      },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-08', k: 0 }]
    )
  );
  out.push(
    one(
      'zero-net',
      sessions([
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
        [
          { o: 100, c: 96 },
          { o: 96, c: 94.5 },
          { o: 94.5, c: 96 },
          { o: 96, c: 96 }
        ],
        flat3(96)
      ]),
      1,
      {
        controls: {
          protectiveStop: { mode: 'on', stopDistanceTenths: 300 },
          declineGate: { mode: 'on', losses: 1, recoveryTenths: 900, maxBlockSessions: 30 }
        },
        options: { friction: { costBps: 0, rate: 0 } }
      },
      [{ trade: 0, reason: CAP_REASON, date: '2021-03-08', k: 0 }]
    )
  );

  // two symbols: a decision at the instant of another book's cap exit (refused), one minute later (granted); a refused
  // book's virtual trade capped
  const bbb = sessions([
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
  const aaa = (s0: number) =>
    sessions([
      flat3(100),
      flat3(100),
      flat3(100),
      flat3(100),
      DIP,
      flat3(92),
      [
        { o: 94, c: 94, slot: s0 },
        { o: 94, c: 94, slot: s0 + 1 },
        { o: 94, c: 94, slot: s0 + 2 }
      ],
      flat3(94),
      flat3(95),
      flat3(95),
      flat3(96)
    ]);
  const two = (name: string, s0: number, capB: number | null, expect: Expect[]): CapScenario => ({
    name,
    door: fixturePoolDoorOf(`gpup14-cap-${name}`, { AAA: aaa(s0), BBB: bbb }, ['AAA', 'BBB']),
    cand: canonicalCandidate({
      topology: topologyOf(['AAA', 'BBB']),
      d1: { 'D1:AAA': grid(), 'D1:BBB': grid() },
      controls: null,
      emergency: null,
      cap: {
        version: 1,
        books: { 'D1:AAA': { mode: 'on', days: 4 }, ...(capB ? { 'D1:BBB': { mode: 'on', days: capB } } : {}) }
      }
    }),
    options: {},
    expect
  });

  out.push(
    two('same-instant-refused', 1, null, [
      { book: 'D1:AAA', trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0, funded: true },
      { book: 'D1:BBB', trade: 0, funded: false }
    ])
  );
  out.push(
    two('one-minute-later-granted', 0, null, [
      { book: 'D1:AAA', trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0, funded: true }
    ])
  );
  out.push(
    two('refused-virtual-cap', 1, 2, [
      { book: 'D1:AAA', trade: 0, reason: CAP_REASON, date: '2021-03-09', k: 0, funded: true },
      { book: 'D1:BBB', trade: 0, reason: CAP_REASON, date: '2021-03-11', k: 0, funded: false }
    ])
  );
  return out;
};
