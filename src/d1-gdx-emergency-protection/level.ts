// The liquidation-equivalent loss measure and the emergency stop's resting level (PROTOCOL.md §2.1).
//
// For a position of q shares bought with principal C (the cost inside the basis), accrued interest I (constant within a
// session) and per-side cost c bps, the net of a sale at raw price P is the ShadowBook.close arithmetic, in its order:
//   liq(P) = q × (P × (1 − c/10,000)) − C − I
// The trigger is inclusive and frozen in integer form: −liq(P) × 10,000 ≥ T_bps × C. The level is the LARGEST double P
// with the trigger true; every operation is monotone in P, so a price triggers iff it is ≤ the level.
const f64 = new Float64Array(1);
const u64 = new BigUint64Array(f64.buffer);

// The adjacent doubles of a positive finite x.
export const nextUp = (x: number) => {
  if (!(x > 0) || !Number.isFinite(x)) throw new Error(`nextUp(${x}): positive finite numbers only`);
  f64[0] = x;
  u64[0]! += 1n;
  return f64[0]!;
};

export const nextDown = (x: number) => {
  if (!(x > 0) || !Number.isFinite(x)) throw new Error(`nextDown(${x}): positive finite numbers only`);
  f64[0] = x;
  u64[0]! -= 1n;
  return f64[0]!;
};

export interface LossInputs {
  shares: number; // q
  principal: number; // C (the lot's investment)
  interest: number; // I(s): interestOn(lot, rate, sTime[s])
  costBps: number; // per side
}

// The liquidation-equivalent net of a sale at raw price p (dollars, signed).
export const liqAt = (x: LossInputs, p: number) => x.shares * (p * (1 - x.costBps / 10000)) - x.principal - x.interest;

// lossFraction = max(0, −liq / C) (reported; the trigger uses the integer form below).
export const lossFraction = (x: LossInputs, p: number) => Math.max(0, -liqAt(x, p) / x.principal);

// The frozen trigger: −liq(p) × 10,000 ≥ T_bps × C (inclusive).
export const triggers = (x: LossInputs, p: number, tBps: number) => -liqAt(x, p) * 10000 >= tBps * x.principal;

// The resting level: the largest double with the trigger true. The predicate is monotone in p for IEEE-754 doubles
// (every operation rounds monotonically), so a bisection over the positive doubles' bit patterns finds it exactly:
// lo = the smallest positive double (the trigger holds: −liq ≈ C + I ≥ T × C), hi = 2 (C + I) ÷ (q × (1 − c)) (a sale
// there is profitable: no trigger). 64 halvings at most; the result is independent of any starting estimate.
const bitsOf = (x: number) => {
  f64[0] = x;
  return u64[0]!;
};
const ofBits = (b: bigint) => {
  u64[0] = b;
  return f64[0]!;
};

export const emergencyLevel = (x: LossInputs, tBps: number): number => {
  if (!(tBps > 0 && tBps < 10000)) throw new Error(`threshold ${tBps} bps outside (0, 10000)`);

  let lo = bitsOf(Number.MIN_VALUE);
  let hi = bitsOf((2 * (x.principal + x.interest)) / (x.shares * (1 - x.costBps / 10000)));

  if (!triggers(x, ofBits(lo), tBps) || triggers(x, ofBits(hi), tBps)) throw new Error('emergency level: the bracket does not hold');
  while (hi - lo > 1n) {
    const mid = (lo + hi) >> 1n;

    if (triggers(x, ofBits(mid), tBps)) lo = mid;
    else hi = mid;
  }
  return ofBits(lo);
};
