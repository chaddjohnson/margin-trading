// Priority 2 market-behavior measurements (PROTOCOL.md §5–§6) on the development door D24 only. Fixed, predeclared panel:
// every cell is computed and published (empty cells included); nothing is ranked, selected or extended by an outcome.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { type Panel, lastPrice } from './data.ts';
import { type EventList, allEventLists } from './events.ts';
import { CENSOR, FP, NEXIT, NLEV, type Obs, TOUCH, fixedReturns, netReturn, newObs, observe } from './outcomes.ts';
import { SPEC, exitNames, periodOf, signedBin, signedBinName, todOf, volBin, volBinName } from './spec.ts';
import { type Bootstrap, WeekSums, fmt, makeBootstrap, quantileSorted, sortedOf } from './stats.ts';

export const FIRST_SESSION = SPEC.warmupSessions; // the 22nd development session (index 21)
const TOD30 = 13;
const MODES = ['same', 'cross'] as const;
const OVERNIGHT_EXITS = new Set([exitNames.indexOf('nextOpen'), exitNames.indexOf('nextClose')]);

// ---------- matched-baseline cells (every-minute unconditional anchors) ----------
export interface BaselineCells {
  // index: ((((e * 2 + mode) * 9 + yearIdx) * 4 + vol) * 13 + tod30)
  n: Float64Array;
  sum: Float64Array;
  anchors: number;
}
const cellIdx = (e: number, mode: number, y: number, v: number, t30: number) =>
  (((e * 2 + mode) * 9 + y) * 4 + v) * TOD30 + t30;

export const baselineCells = (p: Panel): BaselineCells => {
  const size = NEXIT * 2 * 9 * 4 * TOD30;
  const n = new Float64Array(size);
  const sum = new Float64Array(size);
  const ret = new Float64Array(NEXIT);
  const same = new Uint8Array(NEXIT);
  let anchors = 0;

  for (let s = FIRST_SESSION; s < p.nSess; s++) {
    const y = p.year[s]! - 2016;
    const v = volBin(p.vol20[s]!);

    for (let k = 1; k < p.N[s]!; k++) {
      if (!fixedReturns(p, s, k, ret, same)) continue;
      anchors++;

      const t30 = Math.min(TOD30 - 1, Math.floor(k / 30));

      for (let e = 0; e < NEXIT; e++) {
        const r = ret[e]!;

        if (Number.isNaN(r)) continue;

        const i = cellIdx(e, same[e] ? 0 : 1, y, v, t30);

        n[i]!++;
        sum[i]! += r;
      }
    }
  }
  return { n, sum, anchors };
};

// matched mean with the frozen fallback: (year, vol, tod30) → (vol, tod30) pooled over years → (tod30) pooled
export const matchedMean = (
  bc: BaselineCells,
  e: number,
  mode: number,
  y: number,
  v: number,
  t30: number
): [number, number] => {
  const i = cellIdx(e, mode, y, v, t30);

  if (bc.n[i]! >= SPEC.matchedMinCell) return [bc.sum[i]! / bc.n[i]!, 1];

  let n = 0;
  let sm = 0;

  for (let yy = 0; yy < 9; yy++) {
    const j = cellIdx(e, mode, yy, v, t30);

    n += bc.n[j]!;
    sm += bc.sum[j]!;
  }
  if (n >= SPEC.matchedMinCell) return [sm / n, 2];
  n = 0;
  sm = 0;
  for (let yy = 0; yy < 9; yy++)
    for (let vv = 0; vv < 4; vv++) {
      const j = cellIdx(e, mode, yy, vv, t30);

      n += bc.n[j]!;
      sm += bc.sum[j]!;
    }
  return n > 0 ? [sm / n, 3] : [Number.NaN, 4];
};

// ---------- per-observation strata ----------
interface Meta {
  year: Int16Array;
  vol: Int8Array;
  tod: Int8Array;
  tod30: Int8Array;
  trend: Int8Array; // 1 up, 0 down, −1 n/a
  intraday: Int8Array; // 1 up, 0 down, −1 n/a
  period: string[];
  week: Int32Array; // bootstrap week index
  day: Int32Array; // session index
  episode: Int32Array;
  entryClock: Int32Array;
}

const metaOf = (p: Panel, o: Obs, bs: Bootstrap, episode?: Int32Array): Meta => {
  const M = o.M;
  const m: Meta = {
    year: new Int16Array(M),
    vol: new Int8Array(M),
    tod: new Int8Array(M),
    tod30: new Int8Array(M),
    trend: new Int8Array(M),
    intraday: new Int8Array(M),
    period: new Array<string>(M),
    week: new Int32Array(M),
    day: new Int32Array(M),
    episode: episode ?? new Int32Array(M).fill(-1),
    entryClock: new Int32Array(M)
  };

  for (let i = 0; i < M; i++) {
    const s = o.anchorS[i]!;
    const k = o.anchorK[i]!;

    m.year[i] = p.year[s]!;
    m.vol[i] = volBin(p.vol20[s]!);
    m.tod[i] = todOf(k);
    m.tod30[i] = Math.min(TOD30 - 1, Math.floor(k / 30));
    m.trend[i] = Number.isNaN(p.trend20[s]!) ? -1 : p.trend20[s]! >= 0 ? 1 : 0;

    const px = lastPrice(p, p.start[s]! + k - 1);

    m.intraday[i] = Number.isNaN(px) ? -1 : px >= p.sessOpen[s]! ? 1 : 0;
    m.period[i] = periodOf(p.date[s]!);
    m.week[i] = bs.weekIndex.get(p.week[s]!) ?? -1;
    m.day[i] = s;
    m.entryClock[i] = p.start[s]! + k;
  }
  return m;
};

// ---------- the summary of one observation set ----------
const STRATA: { kind: string; of: (m: Meta, i: number) => string | null; ci: boolean }[] = [
  { kind: 'all', of: () => 'all', ci: true },
  { kind: 'ex2020', of: (m, i) => (m.year[i] === 2020 ? null : 'ex2020'), ci: true },
  { kind: 'year', of: (m, i) => String(m.year[i]), ci: true },
  { kind: 'tod', of: (m, i) => ['opening', 'midday', 'late'][m.tod[i]!]!, ci: false },
  { kind: 'vol', of: (m, i) => volBinName[m.vol[i]!] ?? 'na', ci: false },
  { kind: 'trend20', of: (m, i) => (m.trend[i] === 1 ? 'up' : m.trend[i] === 0 ? 'down' : 'na'), ci: false },
  {
    kind: 'intraday',
    of: (m, i) => (m.intraday[i] === 1 ? 'at-or-above-open' : m.intraday[i] === 0 ? 'below-open' : 'na'),
    ci: false
  },
  { kind: 'period', of: (m, i) => m.period[i]!, ci: false }
];
const COSTS = SPEC.costsBps.map((b) => b / 10_000);
const C5 = SPEC.baseCostBps / 10_000;

export interface SummaryRow {
  [k: string]: string | number | null;
}

export const summarize = (
  type: string,
  family: string,
  p: Panel,
  o: Obs,
  rows: Int32Array, // observation indices in chronological order
  meta: Meta,
  bc: BaselineCells,
  bs: Bootstrap,
  out: { summary: SummaryRow[]; barriers: SummaryRow[] }
) => {
  for (let e = 0; e < NEXIT; e++) {
    for (let mode = 0; mode < 2; mode++) {
      if (OVERNIGHT_EXITS.has(e) && mode === 0) continue;

      // the rows of this (exit, mode), in chronological order
      const sel: number[] = [];
      const cens = { noEntry: 0, noExit: 0, endOfDoor: 0 };

      for (const i of rows) {
        const r = i * NEXIT + e;
        const c = o.censor[r]!;

        if (c === CENSOR.ok) {
          if ((o.same[r] ? 0 : 1) === mode) sel.push(i);
        } else if (mode === 0 || OVERNIGHT_EXITS.has(e)) {
          if (c === CENSOR.noEntry) cens.noEntry++;
          else if (c === CENSOR.noExit) cens.noExit++;
          else cens.endOfDoor++;
        }
      }

      // per-row derived values
      const base = new Float64Array(sel.length);
      let fallback2 = 0;

      sel.forEach((i, j) => {
        const [mm, lvl] = matchedMean(bc, e, mode, meta.year[i]! - 2016, Math.max(0, meta.vol[i]!), meta.tod30[i]!);

        base[j] = mm;
        if (lvl > 1) fallback2++;
      });

      // nonoverlapping (one-slot) chronological subset
      const keep = new Uint8Array(sel.length);
      let lastExit = -1;

      sel.forEach((i, j) => {
        if (meta.entryClock[i]! >= lastExit) {
          keep[j] = 1;
          lastExit = o.exitClock[i * NEXIT + e]!;
        }
      });

      for (const st of STRATA) {
        const groups = new Map<string, number[]>();

        sel.forEach((i, j) => {
          const g = st.of(meta, i);

          if (g !== null) (groups.get(g) ?? groups.set(g, []).get(g)!).push(j);
        });
        if (st.kind === 'all' && sel.length === 0) groups.set('all', []);
        for (const [stratum, js] of groups) {
          const n = js.length;
          const gross = new Float64Array(n);
          const net = COSTS.map(() => new Float64Array(n));
          const net5r14 = new Float64Array(n);
          const mfe = new Float64Array(n);
          const mae = new Float64Array(n);
          const cover = COSTS.map(() => 0);
          const days = new Set<number>();
          const weeks = new Set<number>();
          const eps = new Set<number>();
          const ws = new WeekSums(4);
          let pos = 0;
          let pos2 = 0;
          let pos5 = 0;
          let pos10 = 0;
          let baseSum = 0;
          let upl = 0;
          let nOv = 0;
          let ovSum = 0;
          let ovNet5 = 0;
          let ovPos5 = 0;
          let delayedExit = 0;
          let maxEntryDelay = 0;
          const elapsed = new Float64Array(n);

          js.forEach((j, q) => {
            const i = sel[j]!;
            const r = i * NEXIT + e;
            const g = o.ret[r]!;
            const nights = o.nights[r]!;

            gross[q] = g;
            COSTS.forEach((c, ci) => {
              net[ci]![q] = netReturn(g, c, SPEC.baseRate, nights);
              const need = (1 + c + (SPEC.baseRate * nights) / 365) / (1 - c) - 1;

              if (o.mfe[r]! >= need) cover[ci]!++;
            });
            net5r14[q] = netReturn(g, C5, SPEC.rates[1], nights);
            mfe[q] = o.mfe[r]!;
            mae[q] = o.mae[r]!;
            elapsed[q] = o.elapsedMin[r]!;
            if (g > 0) pos++;
            if (net[1]![q]! > 0) pos2++;
            if (net[2]![q]! > 0) pos5++;
            if (net[3]![q]! > 0) pos10++;
            baseSum += base[j]!;
            upl += g - base[j]!;
            days.add(meta.day[i]!);
            weeks.add(meta.week[i]!);
            if (meta.episode[i]! >= 0) eps.add(meta.episode[i]!);
            if (o.exitDelay[r]! > 0) delayedExit++;
            if (o.entryDelay[i]! > maxEntryDelay) maxEntryDelay = o.entryDelay[i]!;
            if (st.ci) ws.add(meta.week[i]!, [g, net[2]![q]!, net[2]![q]! > 0 ? 1 : 0, g - base[j]!]);
            if (keep[j]) {
              nOv++;
              ovSum += g;
              ovNet5 += net[2]![q]!;
              if (net[2]![q]! > 0) ovPos5++;
            }
          });

          const sg = sortedOf(gross);
          const s5 = sortedOf(net[2]!);
          const sm = sortedOf(mfe);
          const sa = sortedOf(mae);
          const se = sortedOf(elapsed);
          const mean = (a: Float64Array) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : Number.NaN);
          const ci = st.ci ? ws.ci(bs, n) : [null, null, null, null];

          out.summary.push({
            type,
            family,
            exit: exitNames[e]!,
            mode: OVERNIGHT_EXITS.has(e) ? 'overnight' : MODES[mode]!,
            stratumKind: st.kind,
            stratum,
            n,
            days: days.size,
            weeks: weeks.size,
            episodes: eps.size || '',
            meanGross: fmt(mean(gross)),
            medianGross: fmt(quantileSorted(sg, 0.5)),
            p10Gross: fmt(quantileSorted(sg, 0.1)),
            p25Gross: fmt(quantileSorted(sg, 0.25)),
            p75Gross: fmt(quantileSorted(sg, 0.75)),
            p90Gross: fmt(quantileSorted(sg, 0.9)),
            posShareGross: fmt(n ? pos / n : Number.NaN, 4),
            meanNet0: fmt(mean(net[0]!)),
            meanNet2: fmt(mean(net[1]!)),
            meanNet5: fmt(mean(net[2]!)),
            meanNet10: fmt(mean(net[3]!)),
            meanNet20: fmt(mean(net[4]!)),
            meanNet5r14: mode === 1 || OVERNIGHT_EXITS.has(e) ? fmt(mean(net5r14)) : '',
            medianNet5: fmt(quantileSorted(s5, 0.5)),
            posShareNet2: fmt(n ? pos2 / n : Number.NaN, 4),
            posShareNet5: fmt(n ? pos5 / n : Number.NaN, 4),
            posShareNet10: fmt(n ? pos10 / n : Number.NaN, 4),
            mfeMedian: fmt(quantileSorted(sm, 0.5)),
            mfeP90: fmt(quantileSorted(sm, 0.9)),
            maeMedian: fmt(quantileSorted(sa, 0.5)),
            maeP10: fmt(quantileSorted(sa, 0.1)),
            mfeCovers0: fmt(n ? cover[0]! / n : Number.NaN, 4),
            mfeCovers2: fmt(n ? cover[1]! / n : Number.NaN, 4),
            mfeCovers5: fmt(n ? cover[2]! / n : Number.NaN, 4),
            mfeCovers10: fmt(n ? cover[3]! / n : Number.NaN, 4),
            mfeCovers20: fmt(n ? cover[4]! / n : Number.NaN, 4),
            matchedBaselineMean: fmt(n ? baseSum / n : Number.NaN),
            upliftMean: fmt(n ? upl / n : Number.NaN),
            ciMeanGrossLo: ci[0] ? fmt(ci[0].lo) : '',
            ciMeanGrossHi: ci[0] ? fmt(ci[0].hi) : '',
            ciMeanNet5Lo: ci[1] ? fmt(ci[1].lo) : '',
            ciMeanNet5Hi: ci[1] ? fmt(ci[1].hi) : '',
            ciPosNet5Lo: ci[2] ? fmt(ci[2].lo, 4) : '',
            ciPosNet5Hi: ci[2] ? fmt(ci[2].hi, 4) : '',
            ciUpliftLo: ci[3] ? fmt(ci[3].lo) : '',
            ciUpliftHi: ci[3] ? fmt(ci[3].hi) : '',
            evidence: !st.ci
              ? 'point estimate only (stratum without CI by protocol)'
              : ci[0]
                ? 'ci'
                : 'insufficient evidence (weeks < 20 or n < 30)',
            nonoverlapN: nOv,
            nonoverlapMeanGross: fmt(nOv ? ovSum / nOv : Number.NaN),
            nonoverlapMeanNet5: fmt(nOv ? ovNet5 / nOv : Number.NaN),
            nonoverlapPosNet5: fmt(nOv ? ovPos5 / nOv : Number.NaN, 4),
            medianElapsedMin: fmt(quantileSorted(se, 0.5), 1),
            exitsDelayed: delayedExit,
            maxEntryDelay,
            censoredNoEntry: st.kind === 'all' && (mode === 0 || OVERNIGHT_EXITS.has(e)) ? cens.noEntry : '',
            censoredNoExit: st.kind === 'all' && (mode === 0 || OVERNIGHT_EXITS.has(e)) ? cens.noExit : '',
            censoredEndOfDoor: st.kind === 'all' && (mode === 0 || OVERNIGHT_EXITS.has(e)) ? cens.endOfDoor : '',
            matchedFallbackRows: st.kind === 'all' ? fallback2 : ''
          });

          // barrier first-passage (strata all and ex2020 only)
          if (st.kind !== 'all' && st.kind !== 'ex2020') continue;
          for (let lv = 0; lv < NLEV; lv++) {
            const cnt = { tf: 0, ta: 0, strict: 0, fav: 0, adv: 0, amb: 0, none: 0, gap: 0 };
            const times: number[] = [];

            for (const j of js) {
              const c = (sel[j]! * NEXIT + e) * NLEV + lv;
              const t = o.touch[c]!;
              const f = o.fp[c]!;

              if (t & TOUCH.fav) cnt.tf++;
              if (t & TOUCH.adv) cnt.ta++;
              if (t & TOUCH.strictFav) cnt.strict++;
              if (t & TOUCH.gapFirst) cnt.gap++;
              if (f === FP.fav) cnt.fav++;
              else if (f === FP.adv) cnt.adv++;
              else if (f === FP.amb) cnt.amb++;
              else cnt.none++;
              if (t & TOUCH.fav) times.push(o.tFav[c]!);
            }
            times.sort((a, b) => a - b);
            out.barriers.push({
              type,
              family,
              exit: exitNames[e]!,
              mode: OVERNIGHT_EXITS.has(e) ? 'overnight' : MODES[mode]!,
              stratum,
              level: SPEC.barriers[lv]!,
              n,
              touchFav: cnt.tf,
              touchAdv: cnt.ta,
              touchFavStrict: cnt.strict,
              firstFav: cnt.fav,
              firstAdv: cnt.adv,
              ambiguous: cnt.amb,
              neither: cnt.none,
              firstPassageAtGap: cnt.gap,
              favFirstShareConservative: fmt(n ? cnt.fav / n : Number.NaN, 4),
              favFirstShareOptimistic: fmt(n ? (cnt.fav + cnt.amb) / n : Number.NaN, 4),
              advFirstShareConservative: fmt(n ? (cnt.adv + cnt.amb) / n : Number.NaN, 4),
              medianMinutesToFavTouch: fmt(quantileSorted(times, 0.5), 1)
            });
          }
        }
      }
    }
  }
};

// ---------- the run ----------
export interface AnalysisOutputs {
  summary: SummaryRow[];
  barriers: SummaryRow[];
  censoring: SummaryRow[];
  overlaps: SummaryRow[];
  counts: SummaryRow[];
  ledgerRows: number;
}

const csv = (rows: SummaryRow[]) => {
  if (!rows.length) return '';

  const cols = Object.keys(rows[0]!);

  return `${cols.join(',')}\n${rows.map((r) => cols.map((c) => String(r[c] ?? '')).join(',')).join('\n')}\n`;
};
export const writeCsv = (file: string, rows: SummaryRow[]) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, csv(rows));
  fs.renameSync(`${file}.tmp`, file);
};

export const observeAnchors = (p: Panel, anchors: { s: Int32Array; k: Int16Array; n: number }): Obs => {
  const o = newObs(anchors.n);

  for (let i = 0; i < anchors.n; i++) observe(p, anchors.s[i]!, anchors.k[i]!, o, i);
  return o;
};

export const clockAnchors = (p: Panel) => {
  const s: number[] = [];
  const k: number[] = [];

  for (let x = FIRST_SESSION; x < p.nSess; x++)
    for (let kk = SPEC.clockStep; kk <= p.N[x]! - SPEC.clockStep; kk += SPEC.clockStep) {
      s.push(x);
      k.push(kk);
    }
  return { s: Int32Array.from(s), k: Int16Array.from(k), n: s.length };
};

// M1: the clock anchors binned by their same-session trailing return over L completed minutes (k ≥ L)
export const trailingReturn = (p: Panel, s: number, k: number, L: number) => {
  const g0 = p.start[s]!;
  const now = lastPrice(p, g0 + k - 1);
  const ref = k - 1 - L >= 0 ? lastPrice(p, g0 + k - 1 - L) : p.sessOpen[s]!;

  return now / ref - 1;
};

export const runEventTypes = (
  p: Panel,
  bc: BaselineCells,
  bs: Bootstrap,
  lists: EventList[],
  out: AnalysisOutputs,
  ledger: string[]
) => {
  for (const L of lists) {
    const anchors = { s: L.s.subarray(0, L.n), k: Int16Array.from(L.t.subarray(0, L.n), (t) => t + 1), n: L.n };
    const o = observeAnchors(p, anchors);
    const meta = metaOf(p, o, bs, L.episode.subarray(0, L.n));
    const rows = Int32Array.from({ length: L.n }, (_, i) => i);

    summarize(L.type, L.family, p, o, rows, meta, bc, bs, out);

    // censoring and late-session eligibility by time of day
    const tod = [0, 0, 0];
    const noEntry = [0, 0, 0];

    for (let i = 0; i < L.n; i++) {
      tod[meta.tod[i]!]!++;
      if (o.entryDelay[i]! < 0) noEntry[meta.tod[i]!]!++;
    }
    for (let e = 0; e < SPEC.horizons.length; e++) {
      const byTod = [0, 0, 0].map(() => ({ same: 0, cross: 0, censored: 0 }));

      for (let i = 0; i < L.n; i++) {
        const r = i * NEXIT + e;
        const b = byTod[meta.tod[i]!]!;

        if (o.censor[r] !== CENSOR.ok) b.censored++;
        else if (o.same[r]) b.same++;
        else b.cross++;
      }
      byTod.forEach((b, t) =>
        out.censoring.push({
          type: L.type,
          exit: exitNames[e]!,
          tod: ['opening', 'midday', 'late'][t]!,
          events: tod[t]!,
          noEntry: noEntry[t]!,
          sameSessionObservations: b.same,
          crossSessionObservations: b.cross,
          censored: b.censored
        })
      );
    }
    out.counts.push({
      type: L.type,
      family: L.family,
      events: L.n,
      episodes: new Set(L.episode.subarray(0, L.n)).size,
      sessionsWithEvent: new Set(L.s.subarray(0, L.n)).size,
      weeksWithEvent: new Set(Array.from(L.s.subarray(0, L.n), (s) => p.week[s]!)).size,
      noEntry: Array.from(o.entryDelay).filter((x) => x < 0).length,
      entryDelayed: Array.from(o.entryDelay).filter((x) => x > 0).length
    });
    for (let i = 0; i < L.n; i++) {
      const rets = exitNames.map((_, e) => {
        const r = i * NEXIT + e;

        return o.censor[r] === CENSOR.ok ? `${fmt(o.ret[r]!, 7)}${o.same[r] ? '' : 'x'}` : `c${o.censor[r]}`;
      });

      ledger.push(
        [
          L.type,
          p.date[L.s[i]!],
          L.t[i],
          L.episode[i],
          fmt(L.a1[i]!, 4),
          fmt(L.a2[i]!, 6),
          L.delay[i],
          o.entryDelay[i],
          fmt(o.entryPrice[i]!, 4),
          ...rets
        ].join(',')
      );
    }
  }
};

export const overlapsOf = (p: Panel, lists: EventList[]): SummaryRow[] => {
  // exact-anchor coincidence (same session and anchor minute) and same-session co-occurrence between types
  const anchorSets = lists.map((L) => {
    const a = new Set<number>();
    const d = new Set<number>();

    for (let i = 0; i < L.n; i++) {
      a.add(L.s[i]! * 512 + L.t[i]! + 1);
      d.add(L.s[i]!);
    }
    return { a, d };
  });
  const rows: SummaryRow[] = [];

  for (let x = 0; x < lists.length; x++)
    for (let y = x + 1; y < lists.length; y++) {
      let same = 0;
      let sess = 0;

      for (const v of anchorSets[x]!.a) if (anchorSets[y]!.a.has(v)) same++;
      for (const v of anchorSets[x]!.d) if (anchorSets[y]!.d.has(v)) sess++;
      if (same || sess)
        rows.push({
          typeA: lists[x]!.type,
          typeB: lists[y]!.type,
          eventsA: lists[x]!.n,
          eventsB: lists[y]!.n,
          sameAnchor: same,
          sessionsA: anchorSets[x]!.d.size,
          sessionsB: anchorSets[y]!.d.size,
          sameSession: sess
        });
    }
  return rows;
};

export const runAnalysis = (p: Panel, opts: { log?: (s: string) => void; onlyTypes?: Set<string> } = {}) => {
  const log = opts.log ?? (() => {});
  const weeks: number[] = [];

  for (let s = FIRST_SESSION; s < p.nSess; s++) weeks.push(p.week[s]!);

  const bs = makeBootstrap(weeks);

  log(`bootstrap: ${bs.B} resamples of ${bs.W} weeks, seed ${bs.seed}`);

  const bc = baselineCells(p);

  log(`baseline cells: ${bc.anchors} every-minute anchors`);

  const out: AnalysisOutputs = { summary: [], barriers: [], censoring: [], overlaps: [], counts: [], ledgerRows: 0 };
  const ledger: string[] = [];

  // B0: clock anchors
  const ca = clockAnchors(p);
  const o0 = observeAnchors(p, ca);
  const m0 = metaOf(p, o0, bs);
  const all0 = Int32Array.from({ length: ca.n }, (_, i) => i);

  summarize('B0.clock', 'baseline', p, o0, all0, m0, bc, bs, out);
  out.counts.push({
    type: 'B0.clock',
    family: 'baseline',
    events: ca.n,
    episodes: '',
    sessionsWithEvent: p.nSess - FIRST_SESSION,
    weeksWithEvent: bs.W,
    noEntry: Array.from(o0.entryDelay).filter((x) => x < 0).length,
    entryDelayed: Array.from(o0.entryDelay).filter((x) => x > 0).length
  });
  log(`B0: ${ca.n} clock anchors`);

  // M1: trailing-return bins of the clock anchors
  for (const L of SPEC.lookbacks) {
    const byBin = new Map<number, number[]>();

    for (let i = 0; i < ca.n; i++) {
      const k = ca.k[i]!;

      if (k < L) continue;

      const r = trailingReturn(p, ca.s[i]!, k, L);

      if (Number.isNaN(r)) continue;

      const b = signedBin(r);

      (byBin.get(b) ?? byBin.set(b, []).get(b)!).push(i);
    }
    for (let b = -5; b <= 4; b++) {
      const idx = Int32Array.from(byBin.get(b) ?? []);
      const type = `M1.L${L}.${signedBinName(b)}`;

      summarize(type, 'momentum', p, o0, idx, m0, bc, bs, out);
      out.counts.push({
        type,
        family: 'momentum',
        events: idx.length,
        episodes: '',
        sessionsWithEvent: new Set(Array.from(idx, (i) => ca.s[i]!)).size,
        weeksWithEvent: new Set(Array.from(idx, (i) => p.week[ca.s[i]!]!)).size,
        noEntry: Array.from(idx).filter((i) => o0.entryDelay[i]! < 0).length,
        entryDelayed: Array.from(idx).filter((i) => o0.entryDelay[i]! > 0).length
      });
    }
    log(`M1 L${L}: binned`);
  }

  // events
  const lists = allEventLists(p, FIRST_SESSION).filter((L) => !opts.onlyTypes || opts.onlyTypes.has(L.type));

  log(`events: ${lists.map((L) => `${L.type}=${L.n}`).join(' ')}`);
  runEventTypes(p, bc, bs, lists, out, ledger);
  out.overlaps = overlapsOf(p, lists);
  out.ledgerRows = ledger.length;
  return { out, ledger, bs, bc, lists };
};

export const writeOutputs = (dir: string, cacheDir: string, r: ReturnType<typeof runAnalysis>) => {
  writeCsv(path.join(dir, 'summary.csv'), r.out.summary);
  writeCsv(path.join(dir, 'barriers.csv'), r.out.barriers);
  writeCsv(path.join(dir, 'censoring.csv'), r.out.censoring);
  writeCsv(path.join(dir, 'overlaps.csv'), r.out.overlaps);
  writeCsv(path.join(dir, 'event-counts.csv'), r.out.counts);

  const header = `type,date,signalMinute,episode,attr1,attr2,minutesSinceArming,entryDelay,entryPrice,${exitNames.join(',')}\n`;
  const gz = zlib.gzipSync(Buffer.from(header + r.ledger.join('\n') + '\n'), { level: 9 });

  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(path.join(cacheDir, 'event-ledger.csv.gz'), gz);
  return { ledgerSha256: createHash('sha256').update(gz).digest('hex'), ledgerBytes: gz.length };
};
