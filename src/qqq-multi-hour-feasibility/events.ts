// Causal event detectors (PROTOCOL.md §5.3–§5.4). Every event is recognized at the END of a completed minute t (its close
// is known); its anchor is k = t + 1 and its executable entry the next present bar's open (outcomes.ts). Reference highs
// and lows use completed bars only; no event uses a later bar, a later session's information or a hindsight label.
import type { Panel } from './data.ts';
import { SPEC } from './spec.ts';

export interface EventList {
  type: string;
  family: 'momentum' | 'dip';
  s: Int32Array;
  t: Int16Array; // signal minute (completed bar index within session s); anchor k = t + 1
  episode: Int32Array;
  a1: Float64Array; // type-specific attribute (see attrNames)
  a2: Float64Array;
  delay: Int32Array; // trading minutes from the episode's arming to this event (0 for arming / one-shot events)
  n: number;
  attrNames: [string, string];
}

const makeList = (type: string, family: EventList['family'], attrNames: [string, string], cap: number): EventList => ({
  type,
  family,
  s: new Int32Array(cap),
  t: new Int16Array(cap),
  episode: new Int32Array(cap),
  a1: new Float64Array(cap),
  a2: new Float64Array(cap),
  delay: new Int32Array(cap),
  n: 0,
  attrNames
});

const push = (L: EventList, s: number, t: number, ep: number, a1: number, a2: number, delay: number) => {
  if (L.n === L.s.length) {
    const grow = <T extends Int32Array | Int16Array | Float64Array>(x: T): T => {
      const y = new (x.constructor as new (n: number) => T)(x.length * 2);

      y.set(x);
      return y;
    };

    L.s = grow(L.s);
    L.t = grow(L.t);
    L.episode = grow(L.episode);
    L.a1 = grow(L.a1);
    L.a2 = grow(L.a2);
    L.delay = grow(L.delay);
  }
  L.s[L.n] = s;
  L.t[L.n] = t;
  L.episode[L.n] = ep;
  L.a1[L.n] = a1;
  L.a2[L.n] = a2;
  L.delay[L.n] = delay;
  L.n++;
};

export const bp = (x: number) => Math.round(x * 10_000); // 0.0025 → 25

// ---------- M2: breakouts above the previous W completed minutes' high (current bar excluded), same session ----------
export const breakouts = (p: Panel, firstSession: number): EventList[] => {
  const out: EventList[] = [];

  for (const W of SPEC.breakoutWindows) {
    const L = makeList(`M2.BO${W}`, 'momentum', ['refHigh', 'closeOverRef'], 1 << 16);
    let ep = 0;

    for (let s = firstSession; s < p.nSess; s++) {
      const g0 = p.start[s]!;
      const N = p.N[s]!;
      let prevAbove = false;
      let last = -1_000_000;

      for (let t = W; t < N; t++) {
        const g = g0 + t;

        if (!p.present[g]) continue;

        let rh = -Infinity;

        for (let x = g - W; x < g; x++) if (p.present[x] && p.h[x]! > rh) rh = p.h[x]!;
        if (rh === -Infinity) continue;

        const above = p.c[g]! > rh;

        if (above && !prevAbove && t - last >= SPEC.breakoutRefractory) {
          push(L, s, t, ep++, rh, p.c[g]! / rh - 1, 0);
          last = t;
        }
        prevAbove = above;
      }
    }
    out.push(L);
  }

  // opening-range breakout: first completed-minute close above the high of bars 0 … 29, once per session, at t ≥ 30
  const O = makeList('M2.ORB', 'momentum', ['orHigh', 'closeOverRef'], 1 << 12);
  let ep = 0;

  for (let s = firstSession; s < p.nSess; s++) {
    const g0 = p.start[s]!;
    let orh = -Infinity;

    for (let t = 0; t < SPEC.orbMinutes; t++) if (p.present[g0 + t] && p.h[g0 + t]! > orh) orh = p.h[g0 + t]!;
    if (orh === -Infinity) continue;
    for (let t = SPEC.orbMinutes; t < p.N[s]!; t++) {
      const g = g0 + t;

      if (p.present[g] && p.c[g]! > orh) {
        push(O, s, t, ep++, orh, p.c[g]! / orh - 1, 0);
        break;
      }
    }
  }
  out.push(O);
  return out;
};

// ---------- D (and M3): dips below a causal reference high, with stabilization and rebound confirmations ----------
// One state machine per (reference, threshold). An episode ARMS at the first completed close with DD = 1 − C ÷ RH ≥ d
// while re-armable; it is re-armable again only after a close with DD < d/2. While an episode is open:
//   - Lmin is the lowest low since arming (the arming bar included), tLow its minute;
//   - STAB fires once when 15 completed minutes have passed since tLow without a lower low, provided DD ≥ d/2 then
//     (otherwise the episode's stabilization is cancelled: the price left the dip before stabilization was observed);
//   - REB_r fires once per r at the first close ≥ Lmin × (1 + r) after the arming minute.
// An S episode closes at the session end; an X episode 390 trading minutes after arming; a new arming replaces it.
// M3 (pullback within an observable uptrend) is the S machine with depth p and the precondition at arming: the session
// high ≥ the opening trade × 1.005 and the close ≥ the opening trade.
interface DipLists {
  entry: EventList;
  stab: EventList;
  reb: EventList[];
}

const dipLists = (prefix: string, family: EventList['family'], withStab: boolean): DipLists => ({
  entry: makeList(`${prefix}.${family === 'dip' ? 'entry' : 'arm'}`, family, ['refHigh', 'depth'], 1 << 16),
  stab: withStab
    ? makeList(`${prefix}.stab`, family, ['refHigh', 'depth'], 1 << 16)
    : (undefined as unknown as EventList),
  reb: SPEC.rebounds.map((r) => makeList(`${prefix}.reb${bp(r)}`, family, ['postArmLow', 'depthAtArm'], 1 << 16))
});

export const dipsSameSession = (p: Panel, firstSession: number, d: number, trend: boolean): DipLists => {
  const prefix = trend ? `M3.PB${bp(d)}` : `D.S.d${bp(d)}`;
  const lists = dipLists(prefix, trend ? 'momentum' : 'dip', !trend);
  const R = SPEC.rebounds;
  let ep = -1;

  for (let s = firstSession; s < p.nSess; s++) {
    const g0 = p.start[s]!;
    const N = p.N[s]!;
    const open = p.sessOpen[s]!;
    let hh = -Infinity;
    let armed = false;
    let canArm = true;
    let lmin = Infinity;
    let tLow = -1;
    let tArm = -1;
    let depthArm = 0;
    let stabDone = true;
    const rebDone = R.map(() => true);

    for (let t = 0; t < N; t++) {
      const g = g0 + t;

      if (!p.present[g]) continue;
      if (p.h[g]! > hh) hh = p.h[g]!;

      const c = p.c[g]!;
      const dd = 1 - c / hh;

      if (armed) {
        if (p.l[g]! < lmin) {
          lmin = p.l[g]!;
          tLow = t;
        }
        if (!stabDone && lists.stab && t - tLow >= SPEC.stabMinutes) {
          if (dd >= d * SPEC.rearmFraction) push(lists.stab, s, t, ep, hh, dd, t - tArm);
          stabDone = true;
        }
        for (let i = 0; i < R.length; i++)
          if (!rebDone[i] && c >= lmin * (1 + R[i]!)) {
            push(lists.reb[i]!, s, t, ep, lmin, depthArm, t - tArm);
            rebDone[i] = true;
          }
      }
      if (!canArm && dd < d * SPEC.rearmFraction) canArm = true;
      if (
        canArm &&
        t >= SPEC.dipMinMinute &&
        dd >= d &&
        (!trend || (hh >= open * (1 + SPEC.pullbackTrendMin) && c >= open))
      ) {
        ep++;
        armed = true;
        canArm = false;
        lmin = p.l[g]!;
        tLow = t;
        tArm = t;
        depthArm = dd;
        stabDone = !lists.stab;
        rebDone.fill(false);
        push(lists.entry, s, t, ep, hh, dd, 0);
      }
    }
  }
  return lists;
};

// X reference: the max high of the present bars of the previous 390 scheduled minutes on the global clock (crossing into
// the previous session), the current bar included.
export const dipsCrossSession = (p: Panel, firstSession: number, d: number): DipLists => {
  const lists = dipLists(`D.X.d${bp(d)}`, 'dip', true);
  const R = SPEC.rebounds;
  const W = SPEC.xWindow;
  const dq = new Int32Array(p.start[p.nSess]!);
  let head = 0;
  let tail = 0;
  let ep = -1;
  let armed = false;
  let canArm = true;
  let lmin = Infinity;
  let gLow = -1;
  let gArm = -1;
  let depthArm = 0;
  let stabDone = true;
  const rebDone = R.map(() => true);
  const gFirst = p.start[firstSession]!;

  for (let g = Math.max(0, gFirst - W); g < p.start[p.nSess]!; g++) {
    if (!p.present[g]) continue;
    while (tail > head && p.h[dq[tail - 1]!]! <= p.h[g]!) tail--;
    dq[tail++] = g;
    while (dq[head]! <= g - W) head++;
    if (g < gFirst) continue;

    const rh = p.h[dq[head]!]!;
    const c = p.c[g]!;
    const dd = 1 - c / rh;
    const s = p.sessionOf[g]!;
    const t = g - p.start[s]!;

    if (armed && g - gArm > SPEC.xEpisodeMinutes) armed = false;
    if (armed) {
      if (p.l[g]! < lmin) {
        lmin = p.l[g]!;
        gLow = g;
      }
      if (!stabDone && g - gLow >= SPEC.stabMinutes) {
        if (dd >= d * SPEC.rearmFraction) push(lists.stab, s, t, ep, rh, dd, g - gArm);
        stabDone = true;
      }
      for (let i = 0; i < R.length; i++)
        if (!rebDone[i] && c >= lmin * (1 + R[i]!)) {
          push(lists.reb[i]!, s, t, ep, lmin, depthArm, g - gArm);
          rebDone[i] = true;
        }
    }
    if (!canArm && dd < d * SPEC.rearmFraction) canArm = true;
    if (canArm && dd >= d) {
      ep++;
      armed = true;
      canArm = false;
      lmin = p.l[g]!;
      gLow = g;
      gArm = g;
      depthArm = dd;
      stabDone = false;
      rebDone.fill(false);
      push(lists.entry, s, t, ep, rh, dd, 0);
    }
  }
  return lists;
};

export const allEventLists = (p: Panel, firstSession: number): EventList[] => {
  const out: EventList[] = [...breakouts(p, firstSession)];

  for (const d of SPEC.pullbackDepths) {
    const l = dipsSameSession(p, firstSession, d, true);

    out.push(l.entry, ...l.reb);
  }
  for (const d of SPEC.dipThresholds) {
    const l = dipsSameSession(p, firstSession, d, false);

    out.push(l.entry, l.stab, ...l.reb);
  }
  for (const d of SPEC.dipThresholds) {
    const l = dipsCrossSession(p, firstSession, d);

    out.push(l.entry, l.stab, ...l.reb);
  }
  return out;
};
