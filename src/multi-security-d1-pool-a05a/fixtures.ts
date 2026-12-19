// MSD1-A05A synthetic doors (NO market data): GPU Phase 12's adversarial pool fixture (src/gpu-phase12/fixtures.ts) for
// the edge paths, and a CALM mean-reverting market for the qualification path (a dip-buying D1 book can pass Q1–Q6 on
// it, so the primary, causal-rerun and slice paths are exercised, not only abstention). Both are deterministic in
// their seed; a prefix door is the same sessions cut at n (prefix invariance holds by construction).
import type { MarketSession } from '#types';
import { Rng } from '../optimizer/rng.ts';
import { sessionOf, weekdays } from '../d1-risk-controls/tests/fixtures.ts';
import { type PoolDoor, fixturePoolDoorOf } from '../d1-pools/door.ts';
import { seedOf } from './context.ts';

const tick = (x: number) => Math.max(0.25, Math.round(x * 100) / 100);

export const calmFixtureDoor = (seed: number, symbols: readonly string[], sessions = 520, label = 'calm'): PoolDoor => {
  const rng = new Rng(seedOf('calm-fixture', seed, symbols.join(','), sessions));
  const dates = weekdays(Math.round(sessions * 1.1), '2016-01-04')
    .filter(() => rng.next() > 0.05)
    .slice(0, sessions);
  // a shared mean-reverting factor: slow upward drift, dips of 3–8 % that recover over a few weeks
  const factor: number[] = [];
  let level = 0;
  let target = 0;

  for (let s = 0; s < dates.length; s++) {
    target += 0.0008;
    if (rng.next() < 0.012) level -= 0.03 + rng.next() * 0.04; // a market dip
    level += (target - level) * 0.08 + (rng.next() - 0.5) * 0.012;
    factor.push(level);
  }

  const histories: Record<string, MarketSession[]> = {};

  symbols.forEach((sym, j) => {
    const sr = new Rng(seedOf('calm-fixture-symbol', seed, sym, j, sessions));
    const base = [40, 80, 25, 60, 120][j % 5]!;
    let idio = 0;

    histories[sym] = dates.map((date, s) => {
      // the symbol's own dips (so every book of a pool finds entries the others do not), mean-reverting
      if (sr.next() < 0.02) idio -= 0.03 + sr.next() * 0.04;
      idio = idio * 0.93 + (sr.next() - 0.5) * 0.01;

      const close = base * Math.exp(factor[s]! + idio);
      const open = s === 0 ? close : tick(close * (1 + (sr.next() - 0.5) * 0.006));
      const bars: { o: number; c: number; h: number; l: number; slot: number }[] = [];
      const n = 6 + sr.int(10);
      let last = open;

      for (let k = 0; k < n; k++) {
        const c = tick(k === n - 1 ? close : last + ((close - last) / (n - k)) * (1 + (sr.next() - 0.5) * 0.5));
        const h = tick(Math.max(last, c) * (1 + sr.next() * 0.003));
        const l = tick(Math.min(last, c) * (1 - sr.next() * 0.003));

        // minute slots inside the regular session (390 minutes from the open)
        bars.push({ o: tick(last), c, h: Math.max(h, last, c), l: Math.min(l, last, c), slot: Math.floor((k * 389) / n) });
        last = c;
      }
      return sessionOf(date, bars);
    });
  });
  return fixturePoolDoorOf(`a05a-${label}-${seed}-${symbols.length}`, histories, symbols);
};

// the same sessions cut at n (a prefix door)
export const prefixDoorOf = (d: PoolDoor, n: number, label: string) =>
  fixturePoolDoorOf(
    label,
    Object.fromEntries(d.symbols.map((s) => [s, d.sym[s]!.history.slice(0, n)])),
    d.symbols
  );
