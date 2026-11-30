// The FIXED STATEFUL WORKLOAD (FSW) of PROTOCOL.md §12 (GPU readiness, non-official): a minimal single-slot long-only
// minute simulator resembling later multi-hour use. This TypeScript implementation is the AUTHORITATIVE reference; the
// CUDA kernel (cuda/fsw.cu) must reproduce every record field and every trade bit for bit. Its outputs are used ONLY for
// parity checks, counts, hashes and throughput — never reported as P&L, never ranked, never used to choose anything.
//
// Semantics (one $100,000 slot, fractional shares, per-side cost c, simple annual rate on the principal over calendar
// nights):
//   signals at completed-minute closes (state machines always run, a signal while holding is ignored):
//     dip-rebound (family 0): session running high hh; DD = 1 − C/hh; arm at DD ≥ d (t ≥ 15) when re-armable; re-armable
//       again after DD < d/2; while armed, Lmin = lowest low since arming; signal once per episode at C ≥ Lmin·(1 + r)
//       after the arming minute;
//     breakout (family 1): W ∈ {30, 60, 120}: C > the max high of the previous W present bars of the session (current bar
//       excluded, precomputed rh arrays); edge-triggered with a 30-minute refractory counted from every event;
//   entry: at the open of the next present bar of the SAME session (a signal at the session's last bar expires);
//   exits of a held lot, at each later bar: its open — stop gap (open ≤ E(1 − S)), else target gap (open ≥ E(1 + T),
//     T > 0), else time (≥ H trading minutes since the entry bar); then intrabar — stop (low ≤ stop level, filled at the
//     level) before target (high ≥ target level, at the level): the conservative same-bar order; the entry bar is checked
//     intrabar only; after the session's last bar: a time exit due exactly at the close, or (carry = 0) flat at the close,
//     at the closing print; with carry = 1 the lot is held overnight and meets the next open's gap checks;
//   accounting: entry cost c·P charged at entry; exit proceeds shares·X·(1 − c); interest P·ρ·nights/365 at the exit;
//     marked net = realized + shares·price − P − accrued interest; strict maximum drawdown of the marked net updated at
//     every present minute close while held, after every exit and at every session close.
// Every floating-point expression is written in the same operation order as the CUDA kernel (binary64, no FMA).

export interface FswDataset {
  nSess: number;
  firstSession: number;
  N: Int32Array;
  start: Int32Array; // nSess + 1
  dayNumber: Int32Array;
  cp: Float64Array;
  o: Float64Array;
  h: Float64Array;
  l: Float64Array;
  c: Float64Array;
  present: Uint8Array;
  rh: [Float64Array, Float64Array, Float64Array]; // W = 30, 60, 120 (NaN when t < W or no present bar)
}

export interface FswConfig {
  family: number; // 0 dip-rebound, 1 breakout
  d: number;
  r: number;
  wIdx: number; // 0, 1, 2 → W 30, 60, 120
  T: number; // 0 = no target
  S: number;
  H: number; // trading minutes
  carry: number; // 0 flat at the close, 1 hold overnight
  c: number; // per side
  rate: number;
}
export const CONFIG_DOUBLES = 10;
export const PRINCIPAL = 100_000;
export const W_OF = [30, 60, 120];
export const REASON = { stopGap: 1, targetGap: 2, time: 3, stop: 4, target: 5, close: 6, timeAtClose: 7 } as const;

export interface FswRecord {
  trades: number;
  wins: number;
  stopExits: number; // stop + stop gap
  targetExits: number; // target + target gap
  timeExits: number; // time + time at the close
  closeExits: number;
  gapExits: number; // stop gap + target gap
  hashA: number; // FNV-1a 32 over the ledger words (offset 2166136261)
  hashB: number; // FNV-1a 32 with offset 0x811c9dc5 ^ 0x5bd1e995
  realized: number;
  finalMarked: number;
  maxDD: number;
  heldMinutes: number;
}
export interface FswTrade {
  entryG: number;
  exitG: number;
  reason: number;
  entry: number;
  exit: number;
}

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
const FNV_PRIME = 16777619;
const fnv = (h: number, w: number) => Math.imul((h ^ w) >>> 0, FNV_PRIME) >>> 0;

export const simulate = (ds: FswDataset, cf: FswConfig, ledger?: FswTrade[]): FswRecord => {
  const P = PRINCIPAL;
  const rec: FswRecord = {
    trades: 0,
    wins: 0,
    stopExits: 0,
    targetExits: 0,
    timeExits: 0,
    closeExits: 0,
    gapExits: 0,
    hashA: 2166136261,
    hashB: (0x811c9dc5 ^ 0x5bd1e995) >>> 0,
    realized: 0,
    finalMarked: 0,
    maxDD: 0,
    heldMinutes: 0
  };
  const rh = ds.rh[cf.wIdx]!;
  const W = W_OF[cf.wIdx]!;
  let holding = false;
  let pending = false;
  let shares = 0;
  let E = 0;
  let entryG = 0;
  let entryDay = 0;
  let stopLvl = 0;
  let tgtLvl = Infinity;
  let realized = 0;
  let peak = 0;
  let maxDD = 0;
  let mark = 0;

  const track = (m: number) => {
    if (m > peak) peak = m;

    const dd = peak - m;

    if (dd > maxDD) maxDD = dd;
  };
  const closeLot = (X: number, s: number, gExit: number, reason: number) => {
    const days = ds.dayNumber[s]! - entryDay;
    const interest = (P * cf.rate * days) / 365;
    const net = shares * X * (1 - cf.c) - P - interest;

    realized = realized + net;
    if (net - P * cf.c > 0) rec.wins++;
    rec.trades++;
    rec.heldMinutes += gExit - entryG;
    if (reason === REASON.stop || reason === REASON.stopGap) rec.stopExits++;
    if (reason === REASON.target || reason === REASON.targetGap) rec.targetExits++;
    if (reason === REASON.time || reason === REASON.timeAtClose) rec.timeExits++;
    if (reason === REASON.close) rec.closeExits++;
    if (reason === REASON.stopGap || reason === REASON.targetGap) rec.gapExits++;
    f64[0] = E;

    const e0 = u32[0]!;
    const e1 = u32[1]!;

    f64[0] = X;

    const x0 = u32[0]!;
    const x1 = u32[1]!;

    for (const w of [entryG >>> 0, gExit >>> 0, reason, e0, e1, x0, x1]) {
      rec.hashA = fnv(rec.hashA, w);
      rec.hashB = fnv(rec.hashB, w);
    }
    ledger?.push({ entryG, exitG: gExit, reason, entry: E, exit: X });
    holding = false;
    track(realized);
  };

  for (let s = ds.firstSession; s < ds.nSess; s++) {
    const N = ds.N[s]!;
    const g0 = ds.start[s]!;
    // dip state (per session)
    let hh = -Infinity;
    let armed = false;
    let canArm = true;
    let lmin = Infinity;
    let rebDone = true;
    // breakout state (per session)
    let prevAbove = false;
    let lastEvt = -1_000_000;

    pending = false;
    for (let t = 0; t < N; t++) {
      const g = g0 + t;

      if (!ds.present[g]) continue;

      const O = ds.o[g]!;
      const Hh = ds.h[g]!;
      const L = ds.l[g]!;
      const C = ds.c[g]!;
      let entryBar = false;

      if (pending && !holding) {
        holding = true;
        pending = false;
        E = O;
        shares = P / E;
        entryG = g;
        entryDay = ds.dayNumber[s]!;
        realized = realized - P * cf.c;
        stopLvl = E * (1 - cf.S);
        tgtLvl = cf.T > 0 ? E * (1 + cf.T) : Infinity;
        entryBar = true;
      }
      if (holding) {
        let X = Number.NaN;
        let reason = 0;

        if (!entryBar) {
          if (O <= stopLvl) {
            X = O;
            reason = REASON.stopGap;
          } else if (O >= tgtLvl) {
            X = O;
            reason = REASON.targetGap;
          } else if (g - entryG >= cf.H) {
            X = O;
            reason = REASON.time;
          }
        }
        if (reason === 0) {
          if (L <= stopLvl) {
            X = stopLvl;
            reason = REASON.stop;
          } else if (Hh >= tgtLvl) {
            X = tgtLvl;
            reason = REASON.target;
          }
        }
        if (reason !== 0) closeLot(X, s, g, reason);
      }
      if (holding) {
        const interest = (P * cf.rate * (ds.dayNumber[s]! - entryDay)) / 365;

        mark = realized + shares * C - P - interest;
        track(mark);
      }

      // signals
      let signal = false;

      if (cf.family === 0) {
        if (Hh > hh) hh = Hh;

        const dd = 1 - C / hh;

        if (armed) {
          if (L < lmin) lmin = L;
          if (!rebDone && C >= lmin * (1 + cf.r)) {
            signal = true;
            rebDone = true;
          }
        }
        if (!canArm && dd < cf.d * 0.5) canArm = true;
        if (canArm && t >= 15 && dd >= cf.d) {
          armed = true;
          canArm = false;
          lmin = L;
          rebDone = false;
        }
      } else if (t >= W) {
        const r = rh[g]!;

        if (!Number.isNaN(r)) {
          const above = C > r;

          if (above && !prevAbove && t - lastEvt >= 30) {
            signal = true;
            lastEvt = t;
          }
          prevAbove = above;
        }
      }
      if (signal && !holding) pending = true;
    }
    pending = false;
    if (holding) {
      if (g0 + N - entryG >= cf.H) closeLot(ds.cp[s]!, s, g0 + N, REASON.timeAtClose);
      else if (cf.carry === 0) closeLot(ds.cp[s]!, s, g0 + N, REASON.close);
    }
    mark = holding ? realized + shares * ds.cp[s]! - P - (P * cf.rate * (ds.dayNumber[s]! - entryDay)) / 365 : realized;
    track(mark);
  }
  rec.realized = realized;
  rec.finalMarked = mark;
  rec.maxDD = maxDD;
  return rec;
};

// --- the dataset from a study panel (D24 door) ---
import type { Panel } from '../data.ts';

export const datasetOf = (p: Panel, firstSession: number): FswDataset => {
  const total = p.start[p.nSess]!;
  const rh = [0, 1, 2].map(() => new Float64Array(total).fill(Number.NaN)) as [
    Float64Array,
    Float64Array,
    Float64Array
  ];

  for (let s = 0; s < p.nSess; s++) {
    const g0 = p.start[s]!;

    for (let t = 0; t < p.N[s]!; t++)
      W_OF.forEach((W, i) => {
        if (t < W) return;

        let m = -Infinity;

        for (let x = g0 + t - W; x < g0 + t; x++) if (p.present[x] && p.h[x]! > m) m = p.h[x]!;
        if (m !== -Infinity) rh[i]![g0 + t] = m;
      });
  }
  return {
    nSess: p.nSess,
    firstSession,
    N: Int32Array.from(p.N),
    start: Int32Array.from(p.start),
    dayNumber: Int32Array.from(p.dayNumber),
    cp: Float64Array.from(p.cp),
    o: p.o,
    h: p.h,
    l: p.l,
    c: p.c,
    present: p.present,
    rh
  };
};
