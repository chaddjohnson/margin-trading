// Synthetic sessions with known outcomes (no market data).
import type { MarketSession, Tick } from '#types';

export interface BarSpec {
  k: number; // minute index
  o: number;
  h: number;
  l: number;
  c: number;
  v?: number;
}

// A June 2019 date's session (EDT: 09:30 New York = 13:30 UTC). `bars` lists present minutes; others are missing.
export const session = (date: string, bars: BarSpec[], cp?: number, early = false): MarketSession => {
  const openTime = Date.parse(`${date}T13:30:00Z`) / 1000;
  const N = early ? 210 : 390;
  const ticks: Tick[] = bars
    .sort((a, b) => a.k - b.k)
    .map((b) => ({
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
      volume: b.v ?? 1000,
      time: openTime + 60 * b.k,
      trades: Number.NaN
    }));
  const last = ticks.at(-1)!;
  const close = cp ?? last.close;

  return {
    date,
    time: Date.parse(date) / 1000,
    openTime,
    closeTime: openTime + N * 60,
    isEarlyClose: early,
    bars: ticks,
    open: ticks[0]!.open,
    high: Math.max(...ticks.map((t) => t.high), close),
    low: Math.min(...ticks.map((t) => t.low), close),
    close,
    volume: ticks.reduce((a, t) => a + t.volume, 0),
    trades: Number.NaN,
    closingPrint: cp
  };
};

// A flat full session at price x (every minute present, o = h = l = c = x) with overrides.
export const flat = (
  date: string,
  x: number,
  overrides: BarSpec[] = [],
  missing: number[] = [],
  cp = x,
  early = false
) => {
  const N = early ? 210 : 390;
  const map = new Map<number, BarSpec>();

  for (let k = 0; k < N; k++) if (!missing.includes(k)) map.set(k, { k, o: x, h: x, l: x, c: x });
  for (const b of overrides) map.set(b.k, b);
  return session(date, [...map.values()], cp, early);
};

// consecutive June 2019 weekdays
export const dates = [
  '2019-06-10',
  '2019-06-11',
  '2019-06-12',
  '2019-06-13',
  '2019-06-14',
  '2019-06-17',
  '2019-06-18',
  '2019-06-19'
];
