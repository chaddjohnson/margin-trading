// Priority 1B liquidity and execution proxies from development minute bars (PROTOCOL.md §8). Dollar volume is a PROXY:
// close × volume of a regular-session minute (the closing-auction bar is excluded with every non-regular row). A bar's
// high–low range is not its bid–ask spread; Roll's estimator is a model-based proxy with stated assumptions; none of these
// is executable depth or a realized cost.
import type { Panel } from './data.ts';
import { SPEC, todOf, volBin, volBinName } from './spec.ts';
import type { SummaryRow } from './analysis.ts';
import { fmt, quantileSorted, sortedOf } from './stats.ts';

const ORDER = SPEC.principal;
const minuteBucket = (k: number, N: number) =>
  k === 0
    ? 'first-minute'
    : k === N - 1
      ? 'last-minute'
      : `${String(Math.floor((570 + Math.floor(k / 30) * 30) / 60)).padStart(2, '0')}:${String((570 + Math.floor(k / 30) * 30) % 60).padStart(2, '0')}`;

class Groups {
  m = new Map<string, number[]>();
  add(key: string, x: number) {
    (this.m.get(key) ?? this.m.set(key, []).get(key)!).push(x);
  }
}

const qrow = (base: SummaryRow, xs: number[], d = 2): SummaryRow => {
  const s = sortedOf(xs);

  return {
    ...base,
    n: xs.length,
    p10: fmt(quantileSorted(s, 0.1), d),
    p25: fmt(quantileSorted(s, 0.25), d),
    median: fmt(quantileSorted(s, 0.5), d),
    p75: fmt(quantileSorted(s, 0.75), d),
    p90: fmt(quantileSorted(s, 0.9), d)
  };
};

export const liquidity = (p: Panel, firstSession: number) => {
  const dv = new Groups(); // minute dollar volume by stratum
  const daily = new Groups();
  const range = new Groups(); // bps
  const part = new Map<string, { n: number; over: number[]; ratios: number[] }>();
  const implied = new Groups(); // $ notional at 5 % / 10 % of the trailing-5 average minute
  const roll = new Map<string, { est: number[]; non: number }>();
  const coverage = new Map<string, { scheduled: number; present: number }>();
  const addPart = (key: string, ratio: number) => {
    const x = part.get(key) ?? part.set(key, { n: 0, over: [0, 0, 0], ratios: [] }).get(key)!;

    x.n++;
    x.ratios.push(ratio);
    if (ratio > 0.05) x.over[0]!++;
    if (ratio > 0.1) x.over[1]!++;
    if (ratio > 0.25) x.over[2]!++;
  };
  const addRoll = (key: string, closes: number[]) => {
    const x = roll.get(key) ?? roll.set(key, { est: [], non: 0 }).get(key)!;

    if (closes.length < 10) return void x.non++;

    const d: number[] = [];

    for (let i = 1; i < closes.length; i++) d.push(closes[i]! - closes[i - 1]!);

    const a = d.slice(1);
    const b = d.slice(0, -1);
    const ma = a.reduce((u, v) => u + v, 0) / a.length;
    const mb = b.reduce((u, v) => u + v, 0) / b.length;
    let cov = 0;

    for (let i = 0; i < a.length; i++) cov += (a[i]! - ma) * (b[i]! - mb);
    cov /= a.length - 1;

    const mean = closes.reduce((u, v) => u + v, 0) / closes.length;

    if (cov < 0) x.est.push(((2 * Math.sqrt(-cov)) / mean) * 10_000);
    else x.non++;
  };

  for (let s = firstSession; s < p.nSess; s++) {
    const N = p.N[s]!;
    const g0 = p.start[s]!;
    const y = String(p.year[s]);
    const vb = volBinName[volBin(p.vol20[s]!)] ?? 'na';
    const early = p.early[s] ? 'early-close' : 'full-day';
    let day = 0;
    const closesByTod: number[][] = [[], [], []];
    const allCloses: number[] = [];

    for (let k = 0; k < N; k++) {
      const g = g0 + k;
      const mb = minuteBucket(k, N);
      const cov =
        coverage.get(`${y}|${mb}`) ?? coverage.set(`${y}|${mb}`, { scheduled: 0, present: 0 }).get(`${y}|${mb}`)!;

      cov.scheduled++;
      if (!p.present[g]) continue;
      cov.present++;

      const x = p.c[g]! * p.v[g]!;

      day += x;
      dv.add(`year|${y}`, x);
      dv.add(`minute|${mb}`, x);
      dv.add(`vol|${vb}`, x);
      dv.add(`session|${early}`, x);
      dv.add('all|all', x);
      range.add(`year|${y}`, ((p.h[g]! - p.l[g]!) / p.c[g]!) * 10_000);
      range.add(`minute|${mb}`, ((p.h[g]! - p.l[g]!) / p.c[g]!) * 10_000);
      range.add(`vol|${vb}`, ((p.h[g]! - p.l[g]!) / p.c[g]!) * 10_000);
      range.add('all|all', ((p.h[g]! - p.l[g]!) / p.c[g]!) * 10_000);
      closesByTod[todOf(k)]!.push(p.c[g]!);
      allCloses.push(p.c[g]!);
    }
    daily.add(`year|${y}`, day);
    daily.add('all|all', day);
    addRoll(`year|${y}`, allCloses);
    addRoll('all|all', allCloses);
    closesByTod.forEach((cl, t) => addRoll(`tod|${['opening', 'midday', 'late'][t]}`, cl));

    // a hypothetical $100,000 marketable decision at every anchor k = 1 … N − 1, entering in bar k
    for (let k = 1; k < N; k++) {
      const g = g0 + k;
      const tod = ['opening', 'midday', 'late'][todOf(k)]!;
      const keys = ['all|all', `year|${y}`, `tod|${tod}`, `vol|${vb}`];

      if (p.present[g]) for (const key of keys) addPart(`same-minute (ex post)|${key}`, ORDER / (p.c[g]! * p.v[g]!));
      for (const w of [5, 30]) {
        if (k < w) continue;

        let sum = 0;

        for (let x = g - w; x < g; x++) if (p.present[x]) sum += p.c[x]! * p.v[x]!;

        const avg = sum / w;

        if (avg <= 0) continue;
        for (const key of keys) addPart(`trailing-${w}-minute average (causal)|${key}`, ORDER / avg);
        if (w === 5) {
          implied.add(`5%|${keys[1]}`, 0.05 * avg);
          implied.add('5%|all|all', 0.05 * avg);
          implied.add(`10%|${keys[1]}`, 0.1 * avg);
          implied.add('10%|all|all', 0.1 * avg);
        }
      }
      if (k + 5 <= N) {
        let sum = 0;

        for (let x = g; x < g + 5; x++) if (p.present[x]) sum += p.c[x]! * p.v[x]!;
        if (sum > 0)
          for (const key of keys) addPart(`forward-5-minute total (ex post, descriptive)|${key}`, ORDER / sum);
      }
    }
  }

  const split = (key: string) => {
    const [kind, stratum] = key.split('|');

    return { kind: kind!, stratum: stratum! };
  };
  const dollarVolume = [...dv.m.entries()].map(([k, xs]) =>
    qrow({ measure: 'minute dollar volume ($, close × volume)', ...split(k) }, xs, 0)
  );
  const dailyVolume = [...daily.m.entries()].map(([k, xs]) =>
    qrow({ measure: 'session regular-minute dollar volume ($)', ...split(k) }, xs, 0)
  );
  const ranges = [...range.m.entries()].map(([k, xs]) =>
    qrow({ measure: 'minute high-low range (bps of close)', ...split(k) }, xs, 2)
  );
  const participation = [...part.entries()].map(([k, x]) => {
    const [proxy, kind, stratum] = k.split('|');
    const s = sortedOf(x.ratios);

    return {
      proxy: proxy!,
      kind: kind!,
      stratum: stratum!,
      n: x.n,
      shareOver5pct: fmt(x.over[0]! / x.n, 5),
      shareOver10pct: fmt(x.over[1]! / x.n, 5),
      shareOver25pct: fmt(x.over[2]! / x.n, 5),
      ratioMedian: fmt(quantileSorted(s, 0.5), 5),
      ratioP90: fmt(quantileSorted(s, 0.9), 5),
      ratioP99: fmt(quantileSorted(s, 0.99), 5),
      ratioMax: fmt(s[s.length - 1] ?? Number.NaN, 5)
    };
  });
  const impliedNotional = [...implied.m.entries()].map(([k, xs]) => {
    const [rate, kind, stratum] = k.split('|');

    return qrow(
      {
        measure: `notional at ${rate} of the trailing-5 average minute ($ per minute)`,
        kind: kind!,
        stratum: stratum!
      },
      xs,
      0
    );
  });
  const rollRows = [...roll.entries()].map(([k, x]) => ({
    ...qrow(
      { measure: 'Roll spread proxy (bps of mean price; sessions or session-parts with cov < 0)', ...split(k) },
      x.est,
      3
    ),
    nonEstimable: x.non,
    shareNonEstimable: fmt(x.non / (x.non + x.est.length), 4)
  }));
  const coverageRows = [...coverage.entries()].map(([k, x]) => {
    const [year, bucket] = k.split('|');

    return {
      year: year!,
      bucket: bucket!,
      scheduledMinutes: x.scheduled,
      presentMinutes: x.present,
      presentShare: fmt(x.present / x.scheduled, 6)
    };
  });

  return { dollarVolume, dailyVolume, ranges, participation, impliedNotional, roll: rollRows, coverage: coverageRows };
};
