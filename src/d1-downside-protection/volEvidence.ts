// Assignment 2, stage A2-S2 — DEVELOPMENT-ONLY evidence for the volatility-normalized decline-exit track (T1V)
// (research/d1-downside-protection/MECHANISM_SPEC_T1V.md §6). Non-official CPU diagnostic on the development door D24
// only, sealed BEFORE any T1V variant is evaluated. It computes, as BASELINE STATISTICS ONLY (no counterfactual exit, P&L
// or variant, exactly the S2 convention):
//   1. the distribution over D24 sessions of the two predeclared causal volatility estimates, per symbol and lookback n:
//        ret  σ_d(s, n) = sqrt( Σ_{j=s−n}^{s−1} r_j² / n ),  r_j = C_j / C_{j−1} − 1        (completed closes only)
//        atr  σ_d(s, n) = Σ_{j=s−n}^{s−1} ( max(H_j, C_{j−1}) − min(L_j, C_{j−1}) ) / C_{j−1} / n
//      (C = the session's closing value sClose, H/L = the session high/low; the estimate for session s uses sessions
//      s − n … s − 1 and the close of s − n − 1, all completed before s opens; undefined while s − n − 1 < 0);
//   2. for every D1 virtual trade of the immutable benchmarks' two D1 books (S2's population, development only), the
//      largest volatility multiple its path reached:  zMax(k, n, m) = max over the trade's completed minutes with
//      entryLoss = 1 − P/E ≥ 2% (the smallest magnitude guard of the domain) of  windowDecline_k / (σ_d(s, n) × √k),
//      windowDecline_k = 1 − P/R_k with the 'clamp' reference (R_k = close of s − k, or E when s − k precedes the entry
//      session) — the largest z at which a T1V exit with L = 2% could have triggered on that unchanged path;
//   3. the same zMax in the named development episodes (2020 crash, 2022 bear) to document the pro-cyclicality question
//      (prior evidence: research/risk-management/adaptive-reentry/COMPARISON.md §7.6; research/trailing-buy-entry/
//      PHASE3_ATR.md).
// Outcome labels use the trade's own virtual net (winner: net > 0), as S2.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types src/d1-downside-protection/volEvidence.ts
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../gpu-backend/runtime.ts';
import { openPrefixDoor } from '../vg-d1-growth-joint/data.ts';
import type { VTrade } from '../vg-d1-growth-joint/books.ts';
import { replay } from '../vg-l0-risk-metrics/engine.ts';
import { developmentDoor, log, logDoor, resultsDir } from './context.ts';
import { sealJson } from './records.ts';
import { benchmarkKeys, benchmarks, evalOptions } from './subjects.ts';

assertNonOfficialCpuRun('d1-downside-protection A2-S2 T1V volatility evidence');
requireEngineRuntime('d1-downside-protection A2-S2 T1V volatility evidence');

const outFile = path.join(resultsDir, 'diagnostics', 't1v-volatility.json');

if (fs.existsSync(outFile)) throw new Error('A2-S2 is sealed: results/diagnostics/t1v-volatility.json exists');

const door = await openPrefixDoor(developmentDoor, 'd1-downside-protection A2-S2 T1V volatility evidence', true);

logDoor(developmentDoor, 'A2-S2 T1V volatility evidence (development only; baseline paths, no variant)', {
  sessions: door.sessions,
  last: door.dates.at(-1)
});

type Ds = (typeof door.sym)['GDX']['ds'];
const methods = ['ret', 'atr'] as const;
type Method = (typeof methods)[number];
const N = [5, 10, 20, 40, 60, 120];
const K = [1, 2, 3, 4, 5];
const Z = [5, 10, 15, 20, 25, 30, 40, 50, 60, 80]; // tenths of σ units: the share of trades reaching each level

// the estimate exactly as the engine will compute it (ascending j, one accumulator, one division)
export const sigma = (ds: Ds, s: number, n: number, m: Method): number => {
  if (s - n - 1 < 0) return NaN;

  let acc = 0;

  for (let j = s - n; j <= s - 1; j++) {
    const c0 = ds.sClose[j - 1]!;

    if (m === 'ret') {
      const r = ds.sClose[j]! / c0 - 1;

      acc = acc + r * r;
    } else acc = acc + (Math.max(ds.sHigh[j]!, c0) - Math.min(ds.sLow[j]!, c0)) / c0;
  }
  return m === 'ret' ? Math.sqrt(acc / n) : acc / n;
};

const q = (xs: number[], p: number) => {
  const a = xs.filter(Number.isFinite).sort((x, y) => x - y);

  if (!a.length) return null;

  const h = (a.length - 1) * p;
  const lo = Math.floor(h);

  return a[lo]! + (a[Math.min(lo + 1, a.length - 1)]! - a[lo]!) * (h - lo);
};
const dist = (xs: number[]) => ({
  n: xs.filter(Number.isFinite).length,
  p05: q(xs, 0.05),
  p25: q(xs, 0.25),
  p50: q(xs, 0.5),
  p75: q(xs, 0.75),
  p95: q(xs, 0.95),
  max: q(xs, 1)
});

const episodes = {
  '2020 crash 02-19 → 03-23': ['2020-02-19', '2020-03-23'],
  '2022 bear 01-03 → 10-14': ['2022-01-03', '2022-10-14']
} as const;

// 1. the volatility distributions
const volatility: Record<string, Record<string, Record<string, ReturnType<typeof dist>>>> = {};

for (const sym of ['GDX', 'VGT'] as const) {
  const ds = door.sym[sym].ds;

  volatility[sym] = {};
  for (const m of methods)
    for (const n of N) {
      const all: number[] = [];
      const byEp: Record<string, number[]> = Object.fromEntries(Object.keys(episodes).map((e) => [e, [] as number[]]));

      for (let s = 0; s < door.sessions; s++) {
        const v = sigma(ds, s, n, m);

        all.push(v);
        for (const [e, [a, b]] of Object.entries(episodes))
          if (door.dates[s]! >= a && door.dates[s]! <= b) byEp[e]!.push(v);
      }
      volatility[sym]![`${m}/n${n}`] = {
        all: dist(all),
        ...Object.fromEntries(Object.entries(byEp).map(([e, xs]) => [e, dist(xs)]))
      };
    }
}

// 2–3. zMax of the benchmarks' D1 virtual trades (S2's population)
interface Row {
  benchmark: string;
  book: string;
  id: number;
  entryDate: string;
  exitDate: string | null;
  vNet: number;
  winner: boolean;
  funded: boolean;
  episode: string | null;
  zMax: Record<string, number>; // `${m}/n${n}/k${k}` → the largest multiple reached (0: never with entry loss ≥ 2%)
}

const rows: Row[] = [];
const bms = benchmarks();

for (const key of benchmarkKeys) {
  const r = replay(door, bms[key].subject, evalOptions);
  const funded = new Set(r.result.lots.filter((l) => l.book.startsWith('D1')).map((l) => `${l.book}#${l.trade.id}`));

  for (const book of r.books.filter((b) => b.book.startsWith('D1'))) {
    const ds = door.sym[book.book.slice(3) as 'GDX' | 'VGT'].ds;

    for (const t of book.trades as VTrade[]) {
      if (t.eS < 0) continue;

      const E = t.eRaw;
      const exitS = t.open ? r.result.endIndex : t.fills.at(-1)!.s;
      const exitK = t.open ? ds.sBarCount[exitS]! : t.fills.at(-1)!.k;
      const zMax: Record<string, number> = {};
      const sig = new Map<string, number>();

      for (const m of methods) for (const n of N) for (const k of K) zMax[`${m}/n${n}/k${k}`] = 0;
      for (let s = t.eS; s <= exitS; s++) {
        const start = ds.sBarStart[s]!;
        const count = ds.sBarCount[s]!;
        const k0 = s === t.eS ? t.eK : 0;
        const k1 = s === exitS ? Math.min(exitK, count) : count;

        for (const m of methods) for (const n of N) sig.set(`${m}/n${n}`, sigma(ds, s, n, m));
        for (let k = k0; k < k1; k++) {
          const P = ds.bClose[start + k]!;

          if (!(1 - P / E >= 0.02)) continue;
          for (const kb of K) {
            const R = s - kb >= t.eS ? ds.sClose[s - kb]! : E;
            const wd = 1 - P / R;

            for (const m of methods)
              for (const n of N) {
                const sd = sig.get(`${m}/n${n}`)!;

                if (!(sd > 0)) continue;

                const z = wd / (sd * Math.sqrt(kb));
                const key2 = `${m}/n${n}/k${kb}`;

                if (z > zMax[key2]!) zMax[key2] = z;
              }
          }
        }
      }

      const ed = door.dates[t.eS]!;
      const xd = t.open ? door.dates[r.result.endIndex]! : door.dates[exitS]!;
      let episode: string | null = null;

      for (const [e, [a, b]] of Object.entries(episodes)) if (ed <= b && xd >= a) episode = e;
      rows.push({
        benchmark: key,
        book: book.book,
        id: t.id,
        entryDate: ed,
        exitDate: t.open ? null : xd,
        vNet: Math.round(t.vNet * 100) / 100,
        winner: t.vNet > 0,
        funded: funded.has(`${book.book}#${t.id}`),
        episode,
        zMax
      });
    }
  }
  log(`${key}: ${rows.filter((x) => x.benchmark === key).length} D1 virtual trades`);
}

// summaries: per symbol × method × n × k, the zMax distribution of winners and losers and the share reaching each z
const summary: Record<string, unknown> = {};

for (const book of ['D1:GDX', 'D1:VGT'])
  for (const m of methods)
    for (const n of N)
      for (const k of K) {
        const key2 = `${m}/n${n}/k${k}`;
        const pick = (w: boolean) =>
          rows
            .filter((x) => x.benchmark === 'N/original' && x.book === book && x.winner === w)
            .map((x) => x.zMax[key2]!);
        const wins = pick(true);
        const losses = pick(false);

        summary[`${book}/${key2}`] = {
          winners: dist(wins),
          losers: dist(losses),
          reach: Object.fromEntries(
            Z.map((z) => [
              String(z),
              { winners: wins.filter((x) => x >= z / 10).length, losers: losses.filter((x) => x >= z / 10).length }
            ])
          )
        };
      }

sealJson(
  outFile,
  {
    kind: 'd1-downside-protection A2-S2 T1V volatility evidence (development D24 only; baseline paths; no variant)',
    door: developmentDoor,
    definitions: {
      ret: 'sqrt(Σ_{j=s−n}^{s−1} (C_j/C_{j−1} − 1)² / n)',
      atr: 'Σ_{j=s−n}^{s−1} (max(H_j, C_{j−1}) − min(L_j, C_{j−1})) / C_{j−1} / n',
      zMax: 'max over completed minutes with 1 − P/E ≥ 0.02 of (1 − P/R_k[clamp]) / (σ_d(s, n) × √k)'
    },
    methods,
    N,
    K,
    Z,
    episodes,
    volatility,
    summaryNOriginal: summary,
    rows
  },
  'A2-S2 T1V volatility evidence on D24 (development only; no variant)'
);
log(`A2-S2 sealed: ${rows.length} rows`);
