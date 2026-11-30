// Forward outcomes of an anchor (PROTOCOL.md §5.2, §5.5). An anchor (s, k) is the end of the k-th completed regular minute
// of session s (0 < k < N[s]): everything through bar k − 1 is known. Execution proxies:
//  - entry: the open of the first present bar j ∈ [k, k + τ] of the session (τ = 5); none → censored "no entry";
//  - exit at the trading-clock point k + h: advance h SCHEDULED minutes (overnight = 0 minutes); the point (s2, k2) is the
//    closing print when k2 = N[s2], else the open of the first present bar j ∈ [k2, k2 + τ]; if none and the window
//    reaches the close → the closing print; else censored "no exit"; beyond the door → censored "end of door";
//  - nextOpen: the open of the first present bar of session s + 1 within τ of its open; nextClose: its closing print.
// The path of an observation is every price from the entry bar through the exit price, in time order: per present bar
// its open, then its intrabar range (high/low, order unknown), then after a session's last bar its closing print.
// Extremes (MFE/MAE) are descriptive potential, not attainable profit. First passage of symmetric barriers ±b: a crossing
// at an open or print resolves at that price (a gap); a bar whose range touches both sides (and whose open did not
// decide) is AMBIGUOUS — conservative = adverse first, optimistic = favourable first, never assumed.
import type { Panel } from './data.ts';
import { SPEC, exitNames } from './spec.ts';

export const NEXIT = exitNames.length; // h15 … h480, nextOpen, nextClose
export const NLEV = SPEC.barriers.length;
export const TAU = SPEC.tolerance;

export const CENSOR = { ok: 0, noEntry: 1, endOfDoor: 2, noExit: 3 } as const;
export const FP = { none: 0, fav: 1, adv: 2, amb: 3 } as const;
export const TOUCH = { fav: 1, adv: 2, strictFav: 4, gapFirst: 8 } as const;

export interface Entry {
  g: number; // global minute index of the entry bar
  j: number;
  price: number;
  delay: number;
}

export const resolveEntry = (p: Panel, s: number, k: number): Entry | null => {
  const N = p.N[s]!;

  if (k >= N) return null;
  for (let j = k; j <= Math.min(k + TAU, N - 1); j++) {
    const g = p.start[s]! + j;

    if (p.present[g]) return { g, j, price: p.o[g]!, delay: j - k };
  }
  return null;
};

export interface ExitPoint {
  censor: number;
  s: number;
  j: number; // bar index; j = N[s] is the closing print
  price: number;
  delay: number;
  sameSession: boolean;
}

const censored = (censor: number): ExitPoint => ({
  censor,
  s: -1,
  j: -1,
  price: Number.NaN,
  delay: 0,
  sameSession: false
});

// the executable exit at clock point (s2, k2), 0 ≤ k2 ≤ N[s2]
export const exitAt = (p: Panel, s2: number, k2: number, sEntry: number): ExitPoint => {
  const N = p.N[s2]!;
  const same = s2 === sEntry;

  if (k2 === N) return { censor: CENSOR.ok, s: s2, j: N, price: p.cp[s2]!, delay: 0, sameSession: same };
  for (let j = k2; j <= Math.min(k2 + TAU, N - 1); j++) {
    const g = p.start[s2]! + j;

    if (p.present[g]) return { censor: CENSOR.ok, s: s2, j, price: p.o[g]!, delay: j - k2, sameSession: same };
  }
  if (k2 + TAU >= N) return { censor: CENSOR.ok, s: s2, j: N, price: p.cp[s2]!, delay: N - k2, sameSession: same };
  return censored(CENSOR.noExit);
};

// the trading-clock point h scheduled minutes after (s, k)
export const advance = (p: Panel, s: number, k: number, h: number): { s: number; k: number } | null => {
  let s2 = s;
  let k2 = k + h;

  while (k2 > p.N[s2]!) {
    k2 -= p.N[s2]!;
    s2++;
    if (s2 >= p.nSess) return null;
  }
  return { s: s2, k: k2 };
};

// every exit point of an anchor, in exitNames order
export const exitPoints = (p: Panel, s: number, k: number): ExitPoint[] => {
  const out: ExitPoint[] = [];

  for (const h of SPEC.horizons) {
    const a = advance(p, s, k, h);

    out.push(a ? exitAt(p, a.s, a.k, s) : censored(CENSOR.endOfDoor));
  }
  if (s + 1 >= p.nSess) out.push(censored(CENSOR.endOfDoor), censored(CENSOR.endOfDoor));
  else {
    const o = exitAt(p, s + 1, 0, s);

    // the next open must be a bar near the open (never the closing print of a session without bars near its open)
    out.push(o.censor === CENSOR.ok && o.j < p.N[s + 1]! ? o : censored(CENSOR.noExit));
    out.push(exitAt(p, s + 1, p.N[s + 1]!, s));
  }
  return out;
};

// Storage of a batch of observations (M anchors × NEXIT exits [× NLEV levels]).
export interface Obs {
  M: number;
  anchorS: Int32Array;
  anchorK: Int16Array;
  entryDelay: Int8Array; // −1 = no entry
  entryPrice: Float64Array;
  ret: Float64Array; // gross X ÷ E − 1 (NaN when censored)
  censor: Uint8Array;
  same: Uint8Array;
  nights: Int16Array; // calendar nights from the entry session to the exit session
  exitDelay: Int8Array;
  elapsedMin: Float32Array; // wall-clock minutes entry → exit
  exitClock: Int32Array; // global trading clock of the exit (start[s] + j)
  mfe: Float64Array;
  mae: Float64Array;
  fp: Uint8Array; // [M × NEXIT × NLEV]
  touch: Uint8Array; // [M × NEXIT × NLEV] TOUCH bits
  tFav: Float32Array; // [M × NEXIT × NLEV] trading minutes from the anchor to the first favourable touch (NaN: none)
}

export const newObs = (M: number): Obs => ({
  M,
  anchorS: new Int32Array(M),
  anchorK: new Int16Array(M),
  entryDelay: new Int8Array(M),
  entryPrice: new Float64Array(M),
  ret: new Float64Array(M * NEXIT).fill(Number.NaN),
  censor: new Uint8Array(M * NEXIT),
  same: new Uint8Array(M * NEXIT),
  nights: new Int16Array(M * NEXIT),
  exitDelay: new Int8Array(M * NEXIT),
  elapsedMin: new Float32Array(M * NEXIT).fill(Number.NaN),
  exitClock: new Int32Array(M * NEXIT).fill(-1),
  mfe: new Float64Array(M * NEXIT).fill(Number.NaN),
  mae: new Float64Array(M * NEXIT).fill(Number.NaN),
  fp: new Uint8Array(M * NEXIT * NLEV),
  touch: new Uint8Array(M * NEXIT * NLEV),
  tFav: new Float32Array(M * NEXIT * NLEV).fill(Number.NaN)
});

const fav = new Float64Array(NLEV);
const adv = new Float64Array(NLEV);
const favStrict = new Float64Array(NLEV);
const favQ = new Float64Array(NLEV);
const advQ = new Float64Array(NLEV);
const strictQ = new Float64Array(NLEV);
const favT = new Float64Array(NLEV);
const favGap = new Uint8Array(NLEV);
const advGap = new Uint8Array(NLEV);

// Fills row m of `o` for the anchor (s, k). Returns false when there is no entry (every exit censored "no entry").
export const observe = (p: Panel, s: number, k: number, o: Obs, m: number): boolean => {
  o.anchorS[m] = s;
  o.anchorK[m] = k;

  const en = resolveEntry(p, s, k);

  if (!en) {
    o.entryDelay[m] = -1;
    o.entryPrice[m] = Number.NaN;
    for (let e = 0; e < NEXIT; e++) o.censor[m * NEXIT + e] = CENSOR.noEntry;
    return false;
  }
  o.entryDelay[m] = en.delay;
  o.entryPrice[m] = en.price;

  const E = en.price;
  const exits = exitPoints(p, s, k);
  const anchorClock = p.start[s]! + k;
  const entryTime = p.openTime[s]! + 60 * en.j;
  let farS = -1;
  let farJ = -1;

  for (const x of exits)
    if (x.censor === CENSOR.ok && (x.s > farS || (x.s === farS && x.j > farJ))) {
      farS = x.s;
      farJ = x.j;
    }
  for (let i = 0; i < NLEV; i++) {
    fav[i] = E * (1 + SPEC.barriers[i]!);
    adv[i] = E * (1 - SPEC.barriers[i]!);
    favStrict[i] = fav[i]! + SPEC.strictTick;
    favQ[i] = Infinity;
    advQ[i] = Infinity;
    strictQ[i] = Infinity;
    favT[i] = Number.NaN;
    favGap[i] = 0;
    advGap[i] = 0;
  }
  for (let e = 0; e < NEXIT; e++) {
    const x = exits[e]!;

    o.censor[m * NEXIT + e] = x.censor;
  }
  if (farS < 0) return true;

  let runMax = E;
  let runMin = E;
  let q = 0; // phase counter: an open/print phase or an intrabar phase

  const snapshot = (sb: number, jb: number) => {
    for (let e = 0; e < NEXIT; e++) {
      const x = exits[e]!;

      if (x.censor !== CENSOR.ok || x.s !== sb || x.j !== jb) continue;

      const r = m * NEXIT + e;

      o.ret[r] = x.price / E - 1;
      o.same[r] = x.sameSession ? 1 : 0;
      o.nights[r] = p.dayNumber[x.s]! - p.dayNumber[s]!;
      o.exitDelay[r] = x.delay;
      o.elapsedMin[r] = ((x.j === p.N[x.s]! ? p.closeTime[x.s]! : p.openTime[x.s]! + 60 * x.j) - entryTime) / 60;
      o.exitClock[r] = p.start[x.s]! + x.j;
      o.mfe[r] = runMax / E - 1;
      o.mae[r] = runMin / E - 1;
      for (let i = 0; i < NLEV; i++) {
        const fi = favQ[i]!;
        const ai = advQ[i]!;
        const fIn = fi !== Infinity;
        const aIn = ai !== Infinity;
        const c = r * NLEV + i;
        let code: number = FP.none;

        if (fIn && (!aIn || fi < ai)) code = FP.fav;
        else if (aIn && (!fIn || ai < fi)) code = FP.adv;
        else if (fIn && aIn) code = FP.amb;
        o.fp[c] = code;
        o.touch[c] =
          (fIn ? TOUCH.fav : 0) |
          (aIn ? TOUCH.adv : 0) |
          (strictQ[i] !== Infinity ? TOUCH.strictFav : 0) |
          ((code === FP.fav && favGap[i]) || (code === FP.adv && advGap[i]) ? TOUCH.gapFirst : 0);
        if (fIn) o.tFav[c] = favT[i]!;
      }
    }
  };
  // a print (bar open or closing print) at clock point (sb, jb); sessionOpenGap: a gap-like open (overnight, or after
  // missing minutes)
  const print = (price: number, sb: number, jb: number, sessionOpenGap: boolean) => {
    q++;
    if (price > runMax) runMax = price;
    if (price < runMin) runMin = price;
    for (let i = 0; i < NLEV; i++) {
      if (favQ[i] === Infinity && price >= fav[i]!) {
        favQ[i] = q;
        favT[i] = p.start[sb]! + jb - anchorClock;
        favGap[i] = sessionOpenGap ? 1 : 0;
      }
      if (advQ[i] === Infinity && price <= adv[i]!) {
        advQ[i] = q;
        advGap[i] = sessionOpenGap ? 1 : 0;
      }
      if (strictQ[i] === Infinity && price >= favStrict[i]!) strictQ[i] = q;
    }
  };
  const range = (hi: number, lo: number, sb: number, jb: number) => {
    q++;
    if (hi > runMax) runMax = hi;
    if (lo < runMin) runMin = lo;
    for (let i = 0; i < NLEV; i++) {
      if (favQ[i] === Infinity && hi >= fav[i]!) {
        favQ[i] = q;
        favT[i] = p.start[sb]! + jb + 1 - anchorClock;
        favGap[i] = 0;
      }
      if (advQ[i] === Infinity && lo <= adv[i]!) {
        advQ[i] = q;
        advGap[i] = 0;
      }
      if (strictQ[i] === Infinity && hi >= favStrict[i]!) strictQ[i] = q;
    }
  };

  for (let sb = s; sb <= farS; sb++) {
    const N = p.N[sb]!;
    const j0 = sb === s ? en.j : 0;
    const jEnd = sb === farS ? farJ : N; // inclusive; N = the closing print
    let firstOfSession = sb !== s;

    for (let jb = j0; jb <= Math.min(jEnd, N - 1); jb++) {
      const g = p.start[sb]! + jb;

      if (!p.present[g]) continue;
      // gap-like open: the first price of a later session, or the first price after missing minutes (e.g. a halt)
      if (!(sb === s && jb === en.j)) print(p.o[g]!, sb, jb, firstOfSession || (jb > j0 && !p.present[g - 1]));
      firstOfSession = false;
      snapshot(sb, jb);
      if (sb === farS && jb === farJ) return true;
      range(p.h[g]!, p.l[g]!, sb, jb);
    }
    if (jEnd === N) {
      print(p.cp[sb]!, sb, N, false);
      snapshot(sb, N);
    }
  }
  return true;
};

// Gross fixed-exit returns only (no path), for the every-minute matched-baseline cells: ret[e], same[e] (NaN when censored).
export const fixedReturns = (p: Panel, s: number, k: number, ret: Float64Array, same: Uint8Array): boolean => {
  const en = resolveEntry(p, s, k);

  ret.fill(Number.NaN);
  if (!en) return false;

  const xs = exitPoints(p, s, k);

  for (let e = 0; e < NEXIT; e++) {
    const x = xs[e]!;

    if (x.censor === CENSOR.ok) {
      ret[e] = x.price / en.price - 1;
      same[e] = x.sameSession ? 1 : 0;
    }
  }
  return true;
};

// Net return of a fixed-exit observation at a per-side cost c (fraction) and annual rate ρ on the principal, calendar
// nights n (0 for same-session): exact fractional-share accounting, (X/E)(1 − c) − (1 + c) − ρ·n/365.
export const netReturn = (gross: number, c: number, rate: number, nights: number) =>
  (1 + gross) * (1 - c) - (1 + c) - (rate * nights) / 365;
