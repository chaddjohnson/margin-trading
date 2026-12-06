// MSD1-A04B comparative liquidity diagnostics (PROTOCOL.md §8; brief §2). DESCRIPTIVE, retrospective, training-only
// (D24 door files, sessions 2016-01-04 → 2024-12-31). Volume after a decision is NEVER available at decision time; every
// ratio is a proxy (OHLCV bars cannot show spread, queue position, impact, quotes or trade sequence) and no figure here is
// a capacity certificate. Dollar volume = minute close × minute volume (shares, split-adjusted with the prices: invariant).
// Decisions: every virtual trade of the symbol's three A01 frozen phenotypes (P, A1, A2) as one-book standalone books —
// the same measurement basis for all seven symbols; a decision instant shared by roles is one distinct decision (counts
// of both are reported).
import type { PoolDoor } from '../d1-pools/door.ts';
import type { VBookN, VTradeN } from '../d1-pools/pool.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { type SessionClock, advance } from './clock.ts';
import { clockOfDoor, volumeOf } from './exec.ts';

const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
// the repository's linear-interpolation quantile (vg-d1-growth-joint/fitness.ts) made safe for +Infinity: identical on
// finite samples; an interpolation towards +Infinity is +Infinity
const quantileInf = (sorted: readonly number[], f: number) => {
  if (sorted.length === 0) return NaN;

  const pos = (sorted.length - 1) * f;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);

  if (pos === lo || sorted[lo] === sorted[hi]) return sorted[lo]!;
  if (sorted[hi] === Infinity) return Infinity;
  return quantile(sorted.slice(lo, hi + 1), pos - lo);
};

// distribution of a sample; NaN (undefined) values are dropped, ±Infinity kept (an order facing zero observed volume)
const qs = (xs: number[]) => {
  const s = xs.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);

  return s.length
    ? {
        n: s.length,
        p10: r4(quantileInf(s, 0.1)),
        median: r4(quantileInf(s, 0.5)),
        p90: r4(quantileInf(s, 0.9)),
        p95: r4(quantileInf(s, 0.95)),
        max: r4(s.at(-1)!),
        infinite: s.filter((x) => x === Infinity).length
      }
    : { n: 0, p10: null, median: null, p90: null, p95: null, max: null, infinite: 0 };
};

export const SIZES = [25_000, 50_000, 75_000, 100_000] as const;
export const PARTICIPATION = [0.05, 0.1, 0.2] as const;
export const NEXT_MINUTES = [1, 5, 15, 30, 60] as const;
export const HORIZON_SESSIONS = 10; // time-to-fill censored after 10 sessions
export const SLICES = [
  { id: '2016-2019', first: '2016-01-04', last: '2019-12-31' },
  { id: '2020-2021', first: '2020-01-01', last: '2021-12-31' },
  { id: '2022-2023', first: '2022-01-01', last: '2023-12-29' },
  { id: '2024', first: '2024-01-01', last: '2024-12-31' }
] as const;
const sliceOf = (date: string) => SLICES.find((x) => date >= x.first && date <= x.last)!.id;

// ----- 1. the data inventory of one symbol (by year and by fold slice) -----

export const inventoryOf = (door: PoolDoor, sym: string) => {
  const sd = door.sym[sym]!;
  const ds = sd.ds;
  const vol = volumeOf(door, sym);
  const clock = clockOfDoor(door);
  type Acc = {
    sessions: number;
    early: number;
    noClosingPrint: number;
    scheduledMinutes: number;
    activeMinutes: number;
    zeroVolumeBars: number;
    dollarVolume: number[];
    perActiveMinute: number[];
    perScheduledMinute: number[];
    sessionsWithoutBars: number;
    gaps: number[];
  };
  const acc = new Map<string, Acc>();
  const get = (k: string) => {
    let a = acc.get(k);

    if (!a)
      acc.set(
        k,
        (a = {
          sessions: 0,
          early: 0,
          noClosingPrint: 0,
          scheduledMinutes: 0,
          activeMinutes: 0,
          zeroVolumeBars: 0,
          dollarVolume: [],
          perActiveMinute: [],
          perScheduledMinute: [],
          sessionsWithoutBars: 0,
          gaps: []
        })
      );
    return a;
  };

  for (let s = 0; s < ds.sessionCount; s++) {
    const date = ds.dates[s]!;
    const h = sd.history[s]!;
    const start = ds.sBarStart[s]!;
    const count = ds.sBarCount[s]!;
    const sched = (clock.closeT[s]! - clock.openT[s]!) / 60;
    let dv = 0;
    let zero = 0;

    for (let k = 0; k < count; k++) {
      const v = vol[start + k]!;

      dv += ds.bClose[start + k]! * v;
      if (v === 0) zero++;
    }

    const gap = s > 0 && count > 0 ? ds.bOpen[start]! / ds.sClose[s - 1]! - 1 : NaN;

    for (const key of ['all', date.slice(0, 4), `slice:${sliceOf(date)}`]) {
      const a = get(key);

      a.sessions++;
      if (h.isEarlyClose) a.early++;
      if (Number.isNaN(ds.sClosingPrint[s]!)) a.noClosingPrint++;
      a.scheduledMinutes += sched;
      a.activeMinutes += count;
      a.zeroVolumeBars += zero;
      if (count === 0) a.sessionsWithoutBars++;
      a.dollarVolume.push(dv);
      if (count > 0) a.perActiveMinute.push(dv / count);
      a.perScheduledMinute.push(dv / sched);
      if (Number.isFinite(gap)) a.gaps.push(Math.abs(gap) * 1e4);
    }
  }

  return Object.fromEntries(
    [...acc.entries()].map(([k, a]) => [
      k,
      {
        sessions: a.sessions,
        earlyCloses: a.early,
        sessionsWithoutClosingPrint: a.noClosingPrint,
        sessionsWithoutRegularBars: a.sessionsWithoutBars,
        scheduledMinutes: a.scheduledMinutes,
        activeMinutes: a.activeMinutes,
        coverage: r4(a.activeMinutes / a.scheduledMinutes),
        missingMinuteShare: r4(1 - a.activeMinutes / a.scheduledMinutes),
        zeroVolumeBars: a.zeroVolumeBars,
        dailyDollarVolume: qs(a.dollarVolume),
        dollarVolumePerActiveMinute: qs(a.perActiveMinute),
        dollarVolumePerScheduledMinute: qs(a.perScheduledMinute),
        absOvernightGapBps: qs(a.gaps)
      }
    ])
  );
};

// ----- 2. decision-level capacity on the symbol's standalone decisions -----

// the causal volatility regime of each session: the trailing 20-session realized volatility of close-to-close returns
// (sessions s−20 … s−1; known before session s opens), terciles over the symbol's development sessions
export const regimesOf = (door: PoolDoor, sym: string) => {
  const ds = door.sym[sym]!.ds;
  const n = ds.sessionCount;
  const vol = new Float64Array(n).fill(NaN);

  for (let s = 21; s < n; s++) {
    let m = 0;
    const r: number[] = [];

    for (let i = s - 20; i < s; i++) r.push(Math.log(ds.sClose[i]! / ds.sClose[i - 1]!));
    for (const x of r) m += x;
    m /= r.length;

    let v = 0;

    for (const x of r) v += (x - m) ** 2;
    vol[s] = Math.sqrt(v / (r.length - 1));
  }

  const sorted = [...vol].filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  const t1 = quantile(sorted, 1 / 3);
  const t2 = quantile(sorted, 2 / 3);

  return {
    terciles: [t1, t2],
    of: (s: number) => (Number.isNaN(vol[s]!) ? 'warmup' : vol[s]! <= t1 ? 'low' : vol[s]! <= t2 ? 'mid' : 'high')
  };
};

interface Fill {
  minutes: number | null; // scheduled regular-session minutes from the release to the fill's completion (null: censored)
  sessions: number | null; // session closes crossed
  bars: number; // bars with a fill
  vwapRaw: number | null;
  censored: boolean;
}

// fill `notional` dollars at participation p of each bar's shares at the OHLC4 proxy, from the first bar starting at or
// after `release` (entry: dollars; exit: `shares` given), until done or the horizon (HORIZON_SESSIONS session closes)
const fillFrom = (
  door: PoolDoor,
  sym: string,
  clock: SessionClock,
  release: number,
  p: number,
  want: { dollars?: number; shares?: number }
): Fill => {
  const ds = door.sym[sym]!.ds;
  const vol = volumeOf(door, sym);
  let s = 0;

  while (s < ds.sessionCount && ds.sCloseTime[s]! <= release) s++;

  const s0 = s;
  let gotD = 0;
  let gotS = 0;
  let wsum = 0;
  let bars = 0;

  for (; s < ds.sessionCount && s - s0 < HORIZON_SESSIONS; s++) {
    const start = ds.sBarStart[s]!;

    for (let k = 0; k < ds.sBarCount[s]!; k++) {
      const j = start + k;
      const T = ds.bTime[j]!;

      if (T < release) continue;

      const px = (ds.bOpen[j]! + ds.bHigh[j]! + ds.bLow[j]! + ds.bClose[j]!) / 4;
      let sh = p * vol[j]!;

      if (want.dollars !== undefined) sh = Math.min(sh, (want.dollars - gotD) / px);
      else sh = Math.min(sh, want.shares! - gotS);
      if (!(sh > 0)) continue;
      gotD += sh * px;
      gotS += sh;
      wsum += sh * px;
      bars++;

      const done = want.dollars !== undefined ? gotD >= want.dollars * (1 - 1e-12) : gotS >= want.shares! * (1 - 1e-12);

      if (done) {
        const end = T + 60;
        let minutes = 0;

        for (let i = s0; i <= s; i++)
          minutes += Math.max(0, Math.min(end, clock.closeT[i]!) - Math.max(release, clock.openT[i]!)) / 60;
        return { minutes: r2(minutes), sessions: s - s0, bars, vwapRaw: wsum / gotS, censored: false };
      }
    }
  }
  return { minutes: null, sessions: null, bars, vwapRaw: gotS > 0 ? wsum / gotS : null, censored: true };
};

const dollarsBetween = (door: PoolDoor, sym: string, a: number, b: number) => {
  const ds = door.sym[sym]!.ds;
  const vol = volumeOf(door, sym);
  let x = 0;
  let lo = 0;
  let hi = ds.barCount;

  while (lo < hi) {
    const mid = (lo + hi) >> 1;

    if (ds.bTime[mid]! >= a) hi = mid;
    else lo = mid + 1;
  }
  for (let j = lo; j < ds.barCount && ds.bTime[j]! < b; j++) x += ds.bClose[j]! * vol[j]!;
  return x;
};

const minuteDollars = (door: PoolDoor, sym: string, s: number, k: number) => {
  const ds = door.sym[sym]!.ds;

  if (k >= ds.sBarCount[s]!) return null; // a closing-print fill: no regular minute bar
  const j = ds.sBarStart[s]! + k;

  return ds.bClose[j]! * volumeOf(door, sym)[j]!;
};

export interface DecisionRow {
  symbol: string;
  roles: string; // the A01 roles whose book made this decision (e.g. "P,A2")
  trade: string; // "<role>#<id>" of the first role (traceable identifier)
  decisionUtc: string;
  date: string;
  year: string;
  slice: string;
  regime: string;
  entryMinuteDollarVolume: number | null;
  exitMinuteDollarVolume: number | null;
  exitReason: string | null;
  next: Record<string, number>; // dollar volume in the next N scheduled minutes after the decision
  entry: Record<string, Fill>; // "<size>|<p>"
  exit: Record<string, Fill>;
  entryPriceMoveBps: Record<string, number | null>; // VWAP proxy vs the virtual entry raw (+ = paid more)
  exitPriceMoveBps: Record<string, number | null>; // VWAP proxy vs the virtual exit raw (+ = received less)
}

export const decisionRowsOf = (door: PoolDoor, sym: string, books: Record<string, VBookN>): DecisionRow[] => {
  const clock = clockOfDoor(door);
  const ds = door.sym[sym]!.ds;
  const reg = regimesOf(door, sym);
  const byT = new Map<number, { roles: string[]; t: VTradeN; role: string }>();

  for (const [role, b] of Object.entries(books))
    for (const t of b.trades) {
      const x = byT.get(t.dT);

      if (x) x.roles.push(role);
      else byT.set(t.dT, { roles: [role], t, role });
    }

  const out: DecisionRow[] = [];

  for (const { roles, t, role } of [...byT.values()].sort((a, b) => a.t.dT - b.t.dT)) {
    const date = ds.dates[t.dS]!;
    const vx = t.fills[0] ?? null;
    const row: DecisionRow = {
      symbol: sym,
      roles: roles.join(','),
      trade: `${role}#${t.id}`,
      decisionUtc: new Date(t.dT * 1000).toISOString().slice(0, 16),
      date,
      year: date.slice(0, 4),
      slice: sliceOf(date),
      regime: reg.of(t.dS),
      entryMinuteDollarVolume: t.eS >= 0 ? minuteDollars(door, sym, t.eS, t.eK) : null,
      exitMinuteDollarVolume: vx ? minuteDollars(door, sym, vx.s, vx.k) : null,
      exitReason: vx ? vx.reason : null,
      next: Object.fromEntries(NEXT_MINUTES.map((n) => [String(n), r2(dollarsBetween(door, sym, t.dT, advance(clock, t.dT, n)))])),
      entry: {},
      exit: {},
      entryPriceMoveBps: {},
      exitPriceMoveBps: {}
    };

    for (const size of SIZES)
      for (const p of PARTICIPATION) {
        const key = `${size}|${p}`;
        const e = fillFrom(door, sym, clock, t.dT, p, { dollars: size });

        row.entry[key] = e;
        row.entryPriceMoveBps[key] = e.vwapRaw !== null && t.eS >= 0 ? r2((e.vwapRaw / t.eRaw - 1) * 1e4) : null;
        if (vx && t.eS >= 0) {
          const trig = vx.k < ds.sBarCount[vx.s]! ? ds.bTime[ds.sBarStart[vx.s]! + vx.k]! + 60 : ds.sCloseTime[vx.s]!;
          const x = fillFrom(door, sym, clock, trig, p, { shares: size / t.eRaw });

          row.exit[key] = x;
          row.exitPriceMoveBps[key] = x.vwapRaw !== null ? r2((1 - x.vwapRaw / vx.raw) * 1e4) : null;
        }
      }
    out.push(row);
  }
  return out;
};

// the summary of decision rows: ratios, shares above thresholds, time-to-fill and price moves, by a grouping key
export const decisionSummary = (rows: readonly DecisionRow[], groupOf: (r: DecisionRow) => string) => {
  const groups = new Map<string, DecisionRow[]>();

  for (const r of rows) {
    const g = groupOf(r);

    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(r);
  }

  const ratioStats = (vals: (number | null)[], size: number) => {
    const ratios = vals.flatMap((v) => (v === null ? [] : [v > 0 ? size / v : Infinity]));

    return {
      ...qs(ratios),
      withoutMinuteBar: vals.filter((v) => v === null).length,
      over100pct: ratios.filter((x) => x > 1).length,
      over20pct: ratios.filter((x) => x > 0.2).length,
      over10pct: ratios.filter((x) => x > 0.1).length,
      over5pct: ratios.filter((x) => x > 0.05).length
    };
  };

  return Object.fromEntries(
    [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([g, rs]) => [
        g,
        {
          decisions: rs.length,
          decisionsByRole: rs.reduce((a, r) => a + r.roles.split(',').length, 0),
          entryMinuteRatio: Object.fromEntries(SIZES.map((s) => [String(s), ratioStats(rs.map((r) => r.entryMinuteDollarVolume), s)])),
          exitMinuteRatio: Object.fromEntries(
            SIZES.map((s) => [String(s), ratioStats(rs.filter((r) => r.exitReason !== null).map((r) => r.exitMinuteDollarVolume), s)])
          ),
          nextMinutesOrderShare: Object.fromEntries(
            NEXT_MINUTES.map((n) => [
              String(n),
              Object.fromEntries(SIZES.map((s) => [String(s), qs(rs.map((r) => (r.next[String(n)]! > 0 ? s / r.next[String(n)]! : Infinity)))]))
            ])
          ),
          entryMinutesToFill: Object.fromEntries(
            SIZES.flatMap((s) =>
              PARTICIPATION.map((p) => {
                const xs = rs.map((r) => r.entry[`${s}|${p}`]!);

                return [`${s}|${p}`, { ...qs(xs.flatMap((x) => (x.minutes === null ? [] : [x.minutes]))), censored: xs.filter((x) => x.censored).length, crossedSession: xs.filter((x) => (x.sessions ?? 0) > 0).length }];
              })
            )
          ),
          exitMinutesToFill: Object.fromEntries(
            SIZES.flatMap((s) =>
              PARTICIPATION.map((p) => {
                const xs = rs.flatMap((r) => (r.exit[`${s}|${p}`] ? [r.exit[`${s}|${p}`]!] : []));

                return [`${s}|${p}`, { ...qs(xs.flatMap((x) => (x.minutes === null ? [] : [x.minutes]))), censored: xs.filter((x) => x.censored).length, crossedSession: xs.filter((x) => (x.sessions ?? 0) > 0).length }];
              })
            )
          ),
          entryPriceMoveBps: Object.fromEntries(
            SIZES.flatMap((s) => PARTICIPATION.map((p) => [`${s}|${p}`, qs(rs.flatMap((r) => (r.entryPriceMoveBps[`${s}|${p}`] == null ? [] : [r.entryPriceMoveBps[`${s}|${p}`]!])))]))
          ),
          exitPriceMoveBps: Object.fromEntries(
            SIZES.flatMap((s) => PARTICIPATION.map((p) => [`${s}|${p}`, qs(rs.flatMap((r) => (r.exitPriceMoveBps[`${s}|${p}`] == null ? [] : [r.exitPriceMoveBps[`${s}|${p}`]!])))]))
          )
        }
      ])
  );
};
