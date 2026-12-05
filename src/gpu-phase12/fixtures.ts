// gpu-phase12: seeded synthetic N-symbol pool doors (no market data) — GPU Phase 5's adversarial two-symbol generator
// (src/gpu-phase5/fixtures.ts: weekdays with random holidays, 1–30 minute bars on a coarse 0.25 grid for exact ties,
// opening gaps up to ±12 %, missing minutes, early closes, sessions without a closing print, single-bar sessions, regime
// phases) extended to 1…5 symbols sharing ONE calendar, built so that a D1-only pool hits its edge paths:
//   - a common market factor (drift and gap shocks shared by every symbol, scaled per symbol) next to idiosyncratic noise,
//     so several books arm, trigger and exit in the same sessions — three or more same-minute competitors;
//   - bar slots drawn from one session template (the same minute instants across symbols: same-instant decisions, exits
//     and fills of different books) with per-symbol missing minutes (different aligned streams, sparse bars) and, on a
//     `sparse` door, one thin symbol (COPX-like coverage);
//   - every symbol on its own price level (the shares, costs and interest differ by book).
import type { MarketSession } from '#types';
import { Rng } from '../optimizer/rng.ts';
import { sessionOf, weekdays } from '../d1-risk-controls/tests/fixtures.ts';
import { type PoolDoor, fixturePoolDoorOf } from '../d1-pools/door.ts';
import { seedOf } from './context.ts';

const tick = (x: number) => Math.max(0.25, Math.round(x * 4) / 4);

export const FIXTURE_SYMBOLS = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'] as const;

export interface PoolFixtureOptions {
  sessions?: number;
  symbols?: readonly string[]; // 1…5 (default: the first `n` of FIXTURE_SYMBOLS)
  n?: number;
  sparse?: boolean; // the last symbol trades only ≈ 30 % of the template minutes
  correlation?: number; // weight of the market factor in each symbol's moves (default 0.75)
}

export const poolFixtureDoor = (seed: number, o: PoolFixtureOptions = {}): PoolDoor => {
  const sessions = o.sessions ?? 420;
  const symbols = o.symbols ?? FIXTURE_SYMBOLS.slice(0, o.n ?? 5);
  const rho = o.correlation ?? 0.75;
  const rng = new Rng(
    seedOf('pool-fixture-door', seed, symbols.join(','), sessions, o.sparse ? 'sparse' : 'dense', rho)
  );
  const all = weekdays(Math.round(sessions * 1.3), '2017-01-02');
  const dates = all.filter(() => rng.next() > 0.12).slice(0, sessions);
  const early = dates.map(() => rng.next() < 0.04);
  const drift: number[] = [];

  while (drift.length < dates.length) {
    const len = 30 + rng.int(61);
    const mu = [-0.012, -0.004, 0.0, 0.003, 0.008][rng.int(5)]!;

    for (let i = 0; i < len; i++) drift.push(mu);
  }

  // the market factor per session: the opening shock (a common gap on 12 % of the sessions) and the intraday move
  const shock = dates.map(() => (rng.next() < 0.12 ? (rng.next() - 0.6) * 0.24 : null));
  const noise = dates.map(() => (rng.next() - 0.5) * 0.02);
  // the session template: the number of minutes and the instants (slot indices)
  const template = dates.map(() => {
    const nBars = rng.next() < 0.08 ? 1 : 2 + rng.int(29);
    const slots: number[] = [];
    let slot = 0;

    for (let k = 0; k < nBars; k++) {
      if (rng.next() < 0.12) slot += 1 + rng.int(4);
      slots.push(slot++);
    }
    return slots;
  });
  const intraday = template.map((slots) => slots.map(() => rng.next() - 0.5));
  const make = (j: number) => {
    const sr = new Rng(seedOf('pool-fixture-symbol', seed, symbols[j]!, j, sessions));
    const thin = o.sparse && j === symbols.length - 1;
    let p = [40, 100, 25, 60, 150][j % 5]!;

    return dates.map((date, s): MarketSession => {
      const mine = sr.next() < 0.1 ? (sr.next() - 0.6) * 0.24 : drift[s]! + (sr.next() - 0.5) * 0.02;
      const gap =
        shock[s] !== null && sr.next() < 0.85
          ? shock[s]! * (0.6 + 0.8 * sr.next())
          : rho * (drift[s]! + noise[s]!) + (1 - rho) * mine;

      p = tick(p * (1 + gap));

      const bars: { o: number; c: number; h: number; l: number; slot: number }[] = [];
      let last = p;

      template[s]!.forEach((slot, k) => {
        if (k > 0 && (thin ? sr.next() < 0.7 : sr.next() < 0.06)) return; // per-symbol missing minutes
        const o2 = bars.length === 0 ? p : sr.next() < 0.1 ? tick(last * (1 + (sr.next() - 0.6) * 0.06)) : last;
        const move = rho * intraday[s]![k]! + (1 - rho) * (sr.next() - 0.5);
        const c = tick(o2 * (1 + (move + drift[s]! * 4) * 0.04));
        const l = tick(Math.min(o2, c) * (1 - sr.next() * 0.03));
        const h = tick(Math.max(o2, c) * (1 + sr.next() * 0.02));

        bars.push({ o: o2, c, h: Math.max(h, o2, c), l: Math.min(l, o2, c), slot });
        last = c;
      });
      p = last;

      const noClosingPrint = s > 0 && sr.next() < 0.05;

      return sessionOf(date, bars, { early: early[s], ...(noClosingPrint ? { closingPrint: null } : {}) });
    });
  };
  const histories = Object.fromEntries(symbols.map((s, j) => [s, make(j)]));

  return fixturePoolDoorOf(`gpup12-pool-${seed}-${symbols.length}${o.sparse ? 's' : ''}`, histories, symbols);
};
