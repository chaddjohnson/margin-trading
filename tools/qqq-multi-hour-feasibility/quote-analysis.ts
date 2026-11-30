// Analysis of the predeclared development quote/trade sample (PROTOCOL.md Appendix A). Per window: quote-state time
// shares (normal / locked / crossed / invalid), time-weighted quoted spread and half-spread (bps of the midpoint), the
// event-weighted median, the time share at a one-cent spread, displayed top-of-book sizes (delivered in ROUND LOTS — the
// unit inferred from the data: < 0.5 % of sizes are multiples of 100 while trade sizes are in shares — converted at 100
// shares; displayed size is not executable depth), effective spreads of trades against the last normal quote with a
// timestamp ≤ the trade's (µs resolution; equal timestamps count the quote as prior), for all trades and for trades ≥ 100
// shares without conditions Z U T 4 W V 7, and the D24 minute range of the same minutes. Writes
// results/execution/quote-sample-windows.csv and quote-sample-summary.csv (+ .json).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/quote-analysis.ts
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { writeCsv } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { cacheDir, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions } from '../../src/qqq-multi-hour-feasibility/doors.ts';
import { guardRunner } from '../../src/qqq-multi-hour-feasibility/guard.ts';
import { fmt, quantileSorted, sortedOf } from '../../src/qqq-multi-hour-feasibility/stats.ts';

guardRunner('qqq-multi-hour-feasibility quote analysis');

const LOT = 100;
const ORDER = 100_000;
const EXCLUDED = new Set(['Z', 'U', 'T', '4', 'W', 'V', '7']);
const manifest = JSON.parse(fs.readFileSync(path.join(resultsDir, 'execution', 'quote-sample-manifest.json'), 'utf8')) as {
  entries: { date: string; kind: string; quarter: string; window: string; fromUtc: string; toUtc: string; quotes: number; trades: number; sha256: Record<string, string> }[];
};
// RFC 3339 → microseconds since the epoch (keeps sub-millisecond order)
const us = (t: string) => {
  const m = /^(.*T\d\d:\d\d:\d\d)(\.(\d+))?Z$/.exec(t);

  if (!m) throw new Error(`bad time ${t}`);
  return Date.parse(`${m[1]}Z`) * 1000 + Number((m[3] ?? '').padEnd(6, '0').slice(0, 6));
};
const load = (file: string) =>
  zlib
    .gunzipSync(fs.readFileSync(file))
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);

const p = buildPanel(await openDoorSessions('D24', 'quote analysis (minute ranges of the sampled minutes)'));
const sIdx = new Map(p.date.map((d, s) => [d, s]));
const rows: Record<string, string | number>[] = [];

for (const e of manifest.entries) {
  const base = path.join(cacheDir, 'quotes', e.date, e.window);
  const quotes = load(`${base}.quotes.jsonl.gz`).map((q) => ({ t: us(q.t as string), bp: q.bp as number, ap: q.ap as number, bs: q.bs as number, as: q.as as number })).sort((a, b) => a.t - b.t);
  const trades = load(`${base}.trades.jsonl.gz`).map((x) => ({ t: us(x.t as string), p: x.p as number, s: x.s as number, c: (x.c as string[] | null) ?? [] })).sort((a, b) => a.t - b.t);
  const from = Date.parse(e.fromUtc) * 1000;
  const to = Date.parse(e.toUtc) * 1000;
  const cls = (q: { bp: number; ap: number }) => (q.bp <= 0 || q.ap <= 0 ? 'invalid' : q.ap > q.bp ? 'normal' : q.ap === q.bp ? 'locked' : 'crossed');
  // time-weighted states over [from, to): the prevailing quote at `from` is the last one before it
  const dur: Record<string, number> = { normal: 0, locked: 0, crossed: 0, invalid: 0, none: 0 };
  let twSpread = 0;
  let twHalf = 0;
  let oneCent = 0;
  let twBid = 0;
  let twAsk = 0;
  let askCovers = 0;
  let cur: (typeof quotes)[number] | null = null;
  let t = from;
  let qi = 0;

  while (qi < quotes.length && quotes[qi]!.t < from) cur = quotes[qi++]!;

  const spreadsBps: number[] = [];
  const askLots: number[] = [];
  const account = (until: number) => {
    const d = until - t;

    if (d <= 0) return;
    if (!cur) dur.none! += d;
    else {
      const k = cls(cur);

      dur[k]! += d;
      if (k === 'normal') {
        const mid = (cur.ap + cur.bp) / 2;
        const sp = ((cur.ap - cur.bp) / mid) * 10_000;

        twSpread += sp * d;
        twHalf += (sp / 2) * d;
        if (cur.ap - cur.bp <= 0.010001) oneCent += d;
        twBid += cur.bs * LOT * d;
        twAsk += cur.as * LOT * d;
        if (cur.as * LOT >= ORDER / cur.ap) askCovers += d;
      }
    }
    t = until;
  };

  for (; qi < quotes.length && quotes[qi]!.t < to; qi++) {
    account(quotes[qi]!.t);
    cur = quotes[qi]!;
    if (cls(cur) === 'normal') {
      spreadsBps.push(((cur.ap - cur.bp) / ((cur.ap + cur.bp) / 2)) * 10_000);
      askLots.push(cur.as);
    }
  }
  account(to);

  // effective spreads
  let j = 0;
  let asof: (typeof quotes)[number] | null = null;
  const eff = { all: { v: 0, w: 0, n: 0, outside: 0 }, filtered: { v: 0, w: 0, n: 0, outside: 0 } };

  for (const x of trades) {
    if (x.t < from || x.t >= to) continue;
    while (j < quotes.length && quotes[j]!.t <= x.t) {
      if (cls(quotes[j]!) === 'normal') asof = quotes[j]!;
      j++;
    }
    if (!asof) continue;

    const mid = (asof.ap + asof.bp) / 2;
    const es = ((2 * Math.abs(x.p - mid)) / mid) * 10_000;
    const out = x.p > asof.ap + 1e-9 || x.p < asof.bp - 1e-9 ? 1 : 0;
    const groups = x.s >= 100 && !x.c.some((c) => EXCLUDED.has(c)) ? [eff.all, eff.filtered] : [eff.all];

    for (const gp of groups) {
      gp.v += es * x.s;
      gp.w += x.s;
      gp.n++;
      gp.outside += out;
    }
  }

  // the D24 minute range of the window's minutes
  const s = sIdx.get(e.date)!;
  const k0 = Math.round((from / 1e6 - p.openTime[s]!) / 60);
  const k1 = Math.round((to / 1e6 - p.openTime[s]!) / 60);
  let rSum = 0;
  let rN = 0;

  for (let k = k0; k < k1; k++) {
    const g = p.start[s]! + k;

    if (k < p.N[s]! && p.present[g]) {
      rSum += ((p.h[g]! - p.l[g]!) / p.c[g]!) * 10_000;
      rN++;
    }
  }

  const span = to - from;
  const normalDur = dur.normal!;
  const sp = sortedOf(spreadsBps);
  const al = sortedOf(askLots);

  rows.push({
    date: e.date,
    kind: e.kind,
    quarter: e.quarter,
    year: e.date.slice(0, 4),
    window: e.window,
    quotes: quotes.length,
    trades: trades.length,
    shareNormal: fmt(normalDur / span, 5),
    shareLocked: fmt(dur.locked! / span, 5),
    shareCrossed: fmt(dur.crossed! / span, 5),
    shareInvalid: fmt(dur.invalid! / span, 5),
    shareNoQuote: fmt(dur.none! / span, 5),
    twSpreadBps: fmt(normalDur ? twSpread / normalDur : Number.NaN, 4),
    twHalfSpreadBps: fmt(normalDur ? twHalf / normalDur : Number.NaN, 4),
    medianSpreadBps: fmt(quantileSorted(sp, 0.5), 4),
    p90SpreadBps: fmt(quantileSorted(sp, 0.9), 4),
    oneCentTimeShare: fmt(normalDur ? oneCent / normalDur : Number.NaN, 4),
    twBidShares: fmt(normalDur ? twBid / normalDur : Number.NaN, 0),
    twAskShares: fmt(normalDur ? twAsk / normalDur : Number.NaN, 0),
    medianAskShares: fmt(quantileSorted(al, 0.5) * LOT, 0),
    displayedAskCovers100kTimeShare: fmt(normalDur ? askCovers / normalDur : Number.NaN, 4),
    effSpreadBpsVwAll: fmt(eff.all.w ? eff.all.v / eff.all.w : Number.NaN, 4),
    effSpreadBpsVwFiltered: fmt(eff.filtered.w ? eff.filtered.v / eff.filtered.w : Number.NaN, 4),
    tradesFiltered: eff.filtered.n,
    shareTradesOutsideNbboAll: fmt(eff.all.n ? eff.all.outside / eff.all.n : Number.NaN, 4),
    minuteRangeBpsMean: fmt(rN ? rSum / rN : Number.NaN, 3)
  });
}

writeCsv(path.join(resultsDir, 'execution', 'quote-sample-windows.csv'), rows);

// aggregates (medians across windows) by window, year, kind
const num = (r: Record<string, string | number>, k: string) => Number(r[k]);
const agg = (label: string, sel: (r: Record<string, string | number>) => string) => {
  const m = new Map<string, Record<string, string | number>[]>();

  for (const r of rows) (m.get(sel(r)) ?? m.set(sel(r), []).get(sel(r))!).push(r);
  return [...m.entries()].map(([k, rs]) => {
    const med = (f: string) => fmt(quantileSorted(sortedOf(rs.map((r) => num(r, f)).filter(Number.isFinite)), 0.5), 4);
    const p90 = (f: string) => fmt(quantileSorted(sortedOf(rs.map((r) => num(r, f)).filter(Number.isFinite)), 0.9), 4);
    const max = (f: string) => fmt(Math.max(...rs.map((r) => num(r, f)).filter(Number.isFinite)), 4);

    return {
      by: label,
      group: k,
      windows: rs.length,
      twSpreadBpsMedian: med('twSpreadBps'),
      twSpreadBpsP90: p90('twSpreadBps'),
      twSpreadBpsMax: max('twSpreadBps'),
      twHalfSpreadBpsMedian: med('twHalfSpreadBps'),
      oneCentTimeShareMedian: med('oneCentTimeShare'),
      effSpreadBpsFilteredMedian: med('effSpreadBpsVwFiltered'),
      effSpreadBpsFilteredP90: p90('effSpreadBpsVwFiltered'),
      effSpreadBpsFilteredMax: max('effSpreadBpsVwFiltered'),
      twAskSharesMedian: med('twAskShares'),
      displayedAskCovers100kMedian: med('displayedAskCovers100kTimeShare'),
      lockedOrCrossedShareMedian: fmt(quantileSorted(sortedOf(rs.map((r) => num(r, 'shareLocked') + num(r, 'shareCrossed'))), 0.5), 5),
      minuteRangeBpsMedian: med('minuteRangeBpsMean')
    };
  });
};
const summary = [...agg('all', () => 'all'), ...agg('kind', (r) => String(r.kind)), ...agg('window', (r) => String(r.window)), ...agg('year', (r) => String(r.year)), ...agg('kind×window', (r) => `${r.kind}|${r.window}`)];

writeCsv(path.join(resultsDir, 'execution', 'quote-sample-summary.csv'), summary);
console.log(JSON.stringify(summary.filter((r) => r.by !== 'kind×window'), null, 0).slice(0, 4000));
