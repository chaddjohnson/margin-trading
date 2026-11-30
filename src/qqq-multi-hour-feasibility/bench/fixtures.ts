// Adversarial synthetic fixtures of the FSW parity gate (PROTOCOL.md §12.4), each with its expected trade ledger on the
// authoritative CPU reference: threshold-exact prices, a missing entry minute, stop and target in the same bar, a gap
// through a stop over a weekend with financing, entry near the close and a signal at the last bar, a synthetic 2:1 split
// applied by the door (the canonical adjustSessionsForSplits) before both engines, carry across a year boundary with a
// time exit due exactly at the close, a target gap at the open, and an intraday time exit landing on a missing minute.
import type { MarketSession } from '#types';
import { adjustSessionsForSplits } from '../../lib/corporateActions.ts';
import { buildPanel } from '../data.ts';
import { type BarSpec, flat, session } from '../tests/fixtures.ts';
import { type FswConfig, type FswDataset, REASON, datasetOf } from './fsw.ts';

export interface Fixture {
  name: string;
  ds: FswDataset;
  config: FswConfig;
  expect: { entryBar: [number, number]; exitBar: [number, number]; reason: number; nights?: number }[]; // [session, minute or N]
}

const base: FswConfig = {
  family: 0,
  d: 0.005,
  r: 0.002,
  wIdx: 0,
  T: 0,
  S: 0.01,
  H: 100_000,
  carry: 0,
  c: 0.0005,
  rate: 0.11
};
const bar = (k: number, o: number, h: number, l: number, c: number): BarSpec => ({ k, o, h, l, c });
const ds = (sessions: MarketSession[]) => datasetOf(buildPanel(sessions), 0);

export const fixtures = (): Fixture[] => {
  const out: Fixture[] = [];

  // F1: arming at an exact depth, a rebound signal at exactly Lmin·(1 + r), the entry minute missing, stop and target
  // touched in one bar (stop first)
  {
    const r = 0.002;
    const lmin = 100.2;
    const sig = lmin * (1 + r);
    const E = 100.4;
    const S = 0.003;
    const T = 0.003;
    const bars: BarSpec[] = [];

    for (let k = 0; k < 390; k++) {
      let b = bar(k, 100, 100, 100, 100);

      if (k >= 20 && k <= 25) b = bar(k, 101, 101, 101, 101);
      else if (k >= 26 && k <= 29) b = bar(k, 100.8, 100.8, 100.8, 100.8);
      else if (k === 30) b = bar(k, 100.8, 100.8, 100.45, 100.49);
      else if (k === 31) b = bar(k, 100.45, 100.45, lmin, 100.3);
      else if (k >= 32 && k <= 39) b = bar(k, 100.3, 100.3, 100.3, 100.3);
      else if (k === 40) b = bar(k, 100.3, sig, 100.3, sig);
      else if (k === 42) b = bar(k, E, E, E, E);
      else if (k > 42 && k < 50) b = bar(k, E, E, E, E);
      else if (k === 50) b = bar(k, E, E * (1 + T) + 0.01, E * (1 - S) - 0.01, E);
      else if (k > 50) b = bar(k, 100.35, 100.35, 100.35, 100.35);
      if (k !== 41) bars.push(b);
    }
    out.push({
      name: 'F1 threshold-exact rebound, missing entry minute, stop and target in one bar',
      ds: ds([session('2019-06-10', bars, 100.35)]),
      config: { ...base, r, S, T },
      expect: [{ entryBar: [0, 42], exitBar: [0, 50], reason: REASON.stop }]
    });
  }
  // F2: breakout, carry over a weekend, the Monday open gaps through the stop (3 nights of financing)
  {
    const fri = flat(
      '2019-06-14',
      100,
      [
        bar(60, 100, 100.5, 100, 100.5),
        ...Array.from({ length: 329 }, (_, i) => bar(61 + i, 100.5, 100.5, 100.5, 100.5))
      ],
      [],
      100.5
    );
    const mon = flat('2019-06-17', 98, [], [], 98);

    out.push({
      name: 'F2 breakout carried over a weekend, gap through the stop',
      ds: ds([fri, mon]),
      config: { ...base, family: 1, wIdx: 1, carry: 1, S: 0.01 },
      expect: [{ entryBar: [0, 61], exitBar: [1, 0], reason: REASON.stopGap, nights: 3 }]
    });
  }
  // F3: a signal at the second-to-last bar enters at the last bar and exits flat at the closing print; a signal at the
  // last bar of the next session expires
  {
    const a = flat(
      '2019-06-10',
      100,
      [bar(388, 100, 100.3, 100, 100.3), bar(389, 100.3, 100.3, 100.3, 100.3)],
      [],
      100.25
    );
    const b = flat('2019-06-11', 100, [bar(389, 100, 100.5, 100, 100.5)], [], 100.5);

    out.push({
      name: 'F3 entry near the close, flat at the close; a last-bar signal expires',
      ds: ds([a, b]),
      config: { ...base, family: 1, wIdx: 0, carry: 0 },
      expect: [{ entryBar: [0, 389], exitBar: [0, 390], reason: REASON.close }]
    });
  }
  // F4: a synthetic 2:1 split between the sessions, applied by the door (canonical adjustment) before both engines; the
  // lot is carried across it and leaves by time on the next session
  {
    const d1 = flat(
      '2019-06-10',
      100,
      [
        bar(100, 100, 100.6, 100, 100.6),
        ...Array.from({ length: 289 }, (_, i) => bar(101 + i, 100.6, 100.6, 100.6, 100.6))
      ],
      [],
      100.6
    );
    const d2 = flat('2019-06-11', 50.3, [], [], 50.3);
    const adj = adjustSessionsForSplits([d1, d2], 'FIX', [
      { symbol: 'FIX', effectiveDate: '2019-06-11', ratio: 2, source: 'synthetic fixture' }
    ]);

    if (adj.applied.length !== 1) throw new Error('the synthetic split was not applied');
    out.push({
      name: 'F4 synthetic 2:1 split adjusted by the door, carried across it, time exit',
      ds: ds(adj.sessions),
      config: { ...base, family: 1, wIdx: 0, carry: 1, H: 400 },
      expect: [{ entryBar: [0, 101], exitBar: [1, 111], reason: REASON.time, nights: 1 }]
    });
  }
  // F5: carry across the year boundary 2019-12-31 → 2020-01-02 (2 nights); the time exit is due exactly at the close
  {
    const y1 = flat(
      '2019-12-31',
      100,
      [
        bar(199, 100, 100.5, 100, 100.5),
        ...Array.from({ length: 190 }, (_, i) => bar(200 + i, 100.5, 100.5, 100.5, 100.5))
      ],
      [],
      100.5
    );
    const y2 = flat('2020-01-02', 100.7, [], [], 100.8);

    out.push({
      name: 'F5 carry across a year boundary, time exit exactly at the close',
      ds: ds([y1, y2]),
      config: { ...base, family: 1, wIdx: 0, carry: 1, H: 580 },
      expect: [{ entryBar: [0, 200], exitBar: [1, 390], reason: REASON.timeAtClose, nights: 2 }]
    });
  }
  // F6: a target gap at the next open
  {
    const a = flat(
      '2019-06-12',
      100,
      [
        bar(100, 100, 100.6, 100, 100.6),
        ...Array.from({ length: 289 }, (_, i) => bar(101 + i, 100.6, 100.6, 100.6, 100.6))
      ],
      [],
      100.6
    );
    const b = flat('2019-06-13', 103, [], [], 103);

    out.push({
      name: 'F6 target gap at the next open',
      ds: ds([a, b]),
      config: { ...base, family: 1, wIdx: 0, carry: 1, T: 0.02 },
      expect: [{ entryBar: [0, 101], exitBar: [1, 0], reason: REASON.targetGap, nights: 1 }]
    });
  }
  // F7: an intraday time exit whose minute is missing (the next present bar's open) and a breakout close exactly equal to
  // the reference high (strict: no signal)
  {
    const missing = [161, 162];
    const a = flat(
      '2019-06-18',
      100,
      [
        bar(40, 100, 100, 100, 100),
        bar(100, 100, 100.4, 100, 100.4),
        ...Array.from({ length: 289 }, (_, i) => bar(101 + i, 100.4, 100.4, 100.4, 100.4)).filter(
          (b) => !missing.includes(b.k)
        )
      ],
      missing,
      100.4
    );

    out.push({
      name: 'F7 time exit on a missing minute; a close equal to the reference high does not signal',
      ds: ds([a]),
      config: { ...base, family: 1, wIdx: 0, H: 60 },
      expect: [{ entryBar: [0, 101], exitBar: [0, 163], reason: REASON.time }]
    });
  }
  return out;
};
