// A D1 virtual book with RC 3 controls (research/d1-downside-protection/MECHANISM_SPEC.md): RC 1's RiskShadowBook
// (src/d1-risk-controls/book.ts, unchanged: the protective stop, the hold policy, the decline gate) with
//   - RC 2's entry-day protective activation, carried over line for line (src/d1-risk-controls-rc2/book.ts) and generalized
//     to the ENTRY-SESSION decision: the first causally executable exit of the fill's own session among the entry-day price
//     stops (protective and early) and the entry-day decline exit;
//   - RiskExitManager3: RC 1's exit manager with the early stop folded into the protective level of its active sessions
//     (two resting sell stops: the higher level is always reached first, so the effective level is the maximum), and the
//     A1 decline exit combined with the RC 1 decision by the precedence of MECHANISM_SPEC.md §A1.6;
//   - the post-loss re-entry restriction (B2–B4) on the book's own virtual exits (funding never feeds back: L0).
// runD1BookRc3 is RC 2's runD1BookRc2 line for line with this book. With no RC 3 control the book equals RC 2's (gate E1).
import type { Dataset } from '../four-family/data.ts';
import { Tracker } from '../multi-etf-allocator/engine.ts';
import type { BookSettings, VirtualTrade } from '../multi-etf-allocator/shadow.ts';
import {
  type ExecutionPrice,
  type ExitDecision,
  type ExitReason,
  type ExitSettings,
  type LotState,
  type ReboundSignal,
  type StrategyParams,
  firstTradeAfterDecision,
  interestOn,
  priceAt,
  secondsPerDay,
  secondsPerMinute,
  timeAt,
  tradeExecution
} from '../shared-margin-portfolio/strategy.ts';
import {
  type BookId,
  type D1Grid,
  type Friction,
  type VBook,
  type VTrade,
  baseFriction,
  bookId,
  d1KeyOf,
  d1StrategyParams
} from '../vg-d1-growth-joint/books.ts';
import { economics } from '../vg-d1-growth-joint/context.ts';
import { type RcLog, type RcTrade, RiskShadowBook } from '../d1-risk-controls/book.ts';
import { type ExitPolicy, RiskExitManager, isProtective, protectiveTrigger } from '../d1-risk-controls/exit.ts';
import { entryDayTrigger } from '../d1-risk-controls-rc2/exit.ts';
import { isEntryDay, toRc1Controls } from '../d1-risk-controls-rc2/config.ts';
import {
  type D1RiskControls3,
  type Resolved3,
  VOL_FLOOR,
  type VolMethod,
  canonicalRc3Part,
  controlErrors3,
  rc2ControlsOf,
  resolve3
} from './config.ts';
import { canonicalControls2 } from '../d1-risk-controls-rc2/config.ts';

export type Sym = 'GDX' | 'VGT';

export const declineReason = 'decline exit';
export const earlyReasons = ['early stop', 'early stop gap'] as const;
export const isEarly = (r: string) => (earlyReasons as readonly string[]).includes(r);
const isGap = (r: string) => r === 'trailing stop gap' || r === 'protective stop gap' || r === 'early stop gap';

// ----- the A1 trigger -----

// The first completed minute k ≥ fromK of session s whose close P meets 1 − P/E ≥ L/1000 and 1 − P/R ≥ Q/1000, with the
// reference R of the position (entered in session eS at the raw fill E) at lookback kb:
//   'clamp'  R = close(s − kb) when s − kb ≥ eS, else E (the window shortened to the position's own life);
//   'full'   R = close(s − kb) only when s − kb ≥ eS (no trigger before kb completed post-entry closes exist);
//   'market' R = close(s − kb) (pre-entry closes included; inactive while s − kb < 0).
// Returns the signal minute, the decision time (its end), the fill bar (firstTradeAfterDecision; −1 = carried to the
// next session's opening trade) and the observed values.
export interface DeclineTrigger {
  kA: number;
  decisionTime: number;
  kF: number;
  price: number; // P
  reference: number; // R
  entryLoss: number;
  windowDecline: number;
  threshold?: number; // T1V only: the volatility-normalized threshold of the session
}

// T1V (MECHANISM_SPEC_T1V.md §4): the one-session volatility estimate known before session s opens — sessions s − n …
// s − 1 and the close of s − n − 1 (completed only), ascending, one accumulator; NaN while s − n − 1 < 0 (warm-up).
//   ret  sqrt(Σ (C_j / C_{j−1} − 1)² / n)
//   atr  Σ (max(H_j, C_{j−1}) − min(L_j, C_{j−1})) / C_{j−1} / n
export const volEstimate = (ds: Dataset, s: number, n: number, method: VolMethod): number => {
  if (s - n - 1 < 0) return NaN;

  let acc = 0;

  for (let j = s - n; j <= s - 1; j++) {
    const c0 = ds.sClose[j - 1]!;

    if (method === 'ret') {
      const r = ds.sClose[j]! / c0 - 1;

      acc = acc + r * r;
    } else acc = acc + (Math.max(ds.sHigh[j]!, c0) - Math.min(ds.sLow[j]!, c0)) / c0;
  }
  return method === 'ret' ? Math.sqrt(acc / n) : acc / n;
};

// T1V: max((z × σ_d × √k) / 10, VOL_FLOOR); undefined during the warm-up (no trigger); a non-finite estimate after the
// warm-up is a defect (fail closed)
export const volThreshold = (ds: Dataset, s: number, d: NonNullable<Resolved3['decline']>): number | undefined => {
  const v = d.vol!;
  const sd = volEstimate(ds, s, v.n, v.method);

  if (s - v.n - 1 < 0) return undefined;
  if (!Number.isFinite(sd) || sd < 0)
    throw new Error(`T1V: volatility estimate ${sd} at session ${s} (n ${v.n}, ${v.method})`);
  return Math.max((v.z * sd * Math.sqrt(d.k)) / 10, VOL_FLOOR);
};

export const declineTrigger = (
  ds: Dataset,
  s: number,
  eS: number,
  E: number,
  d: NonNullable<Resolved3['decline']>,
  fromK = 0
): DeclineTrigger | undefined => {
  const r = s - d.k;
  let R: number;

  if (d.reference === 'market') {
    if (r < 0) return undefined;
    R = ds.sClose[r]!;
  } else if (r >= eS) R = ds.sClose[r]!;
  else if (d.reference === 'clamp') R = E;
  else return undefined; // 'full': the window is not yet complete

  const thr = d.vol ? volThreshold(ds, s, d) : d.Q / 1000;

  if (thr === undefined) return undefined; // T1V warm-up: no estimate, no trigger

  const start = ds.sBarStart[s]!;
  const count = ds.sBarCount[s]!;

  for (let k = fromK; k < count; k++) {
    const P = ds.bClose[start + k]!;
    const entryLoss = 1 - P / E;
    const windowDecline = 1 - P / R;

    if (entryLoss >= d.L / 1000 && windowDecline >= thr) {
      const decisionTime = ds.bTime[start + k]! + secondsPerMinute;

      return {
        kA: k,
        decisionTime,
        kF: firstTradeAfterDecision(ds, s, decisionTime),
        price: P,
        reference: R,
        entryLoss,
        windowDecline,
        ...(d.vol ? { threshold: thr } : {})
      };
    }
  }
  return undefined;
};

// The first minute reaching a resting stop at `level` (open or low), with whether it is reached by that minute's opening
// print (RC 1's firstReach, plus the kind).
const firstReachKind = (ds: Dataset, s: number, level: number) => {
  const start = ds.sBarStart[s]!;
  const count = ds.sBarCount[s]!;

  for (let k = 0; k < count; k++) {
    if (ds.bOpen[start + k]! <= level) return { k, open: true };
    if (ds.bLow[start + k]! <= level) return { k, open: false };
  }
  return { k: -1, open: false };
};

// A price stop decided by RC 1 wins over the decline signal of minute kA iff it is reached in minute kA or earlier, or by
// the opening print of minute kA + 1 (the decline exit's own fill instant): the legacy stop-versus-buffer rule.
const stopWins = (kT: number, viaOpen: boolean, kA: number) => kT >= 0 && (kT <= kA || (kT === kA + 1 && viaOpen));

export interface DeclineLog {
  date: string;
  signalTime: number;
  price: number;
  reference: number;
  entryLoss: number;
  windowDecline: number;
  carried: boolean;
  threshold?: number; // T1V only
}

export interface Rc3Runtime {
  entryS: number;
  entryRaw: number;
  protectiveLevel: number | null; // RC 1's level (null: off)
  earlyLevel: number | null;
  earlySessions: number;
  decline: Resolved3['decline'];
}

// RC 1's exit manager plus the early stop (inside the protective level) and the A1 decline exit.
export class RiskExitManager3 extends RiskExitManager {
  declinePendingTime = NaN; // a decline exit carried to the next session's opening trade
  declinePendingLog: DeclineLog | null = null;
  lastDecline: DeclineLog | null = null; // the decline signal of the latest decision (logging)

  constructor(
    ds: Dataset,
    params: StrategyParams,
    settings: ExitSettings,
    policy: ExitPolicy,
    readonly rc3: Rc3Runtime
  ) {
    super(ds, params, settings, { ...policy });
  }

  // The effective protective level of session s and whether the early stop is the binding one.
  levelAt(s: number) {
    const age = s - this.rc3.entryS;
    const { protectiveLevel: p, earlyLevel: e } = this.rc3;
    const earlyActive = e !== null && age >= 1 && age <= this.rc3.earlySessions;

    if (!earlyActive) return { level: p, early: false };
    return p === null || e! > p ? { level: e, early: true } : { level: p, early: false };
  }

  private declineDecision(s: number, k: number, signalTime: number, lot: LotState): ExitDecision {
    const { ds } = this;
    const interest = interestOn(lot, this.settings.marginInterestRate, ds.sTime[s]!);
    const daysHeld = (ds.sTime[s]! - lot.holdTimestamp) / secondsPerDay;

    // the position exits here: a buffered sale carried by the legacy decision is void
    this.pendingSignalTime = NaN;
    this.pendingSignalPrice = NaN;
    return {
      reason: declineReason as ExitReason,
      barIndex: k,
      price: priceAt(ds, s, k),
      time: timeAt(ds, s, k),
      execution: (k === 0 && signalTime < ds.bTime[ds.sBarStart[s]!]!
        ? 'opening trade'
        : tradeExecution(ds, s, k)) as ExecutionPrice,
      isMaximumHoldDue: daysHeld >= this.effectiveHold && lot.shares * ds.sOpen[s]! - lot.investment - interest < 0,
      signalTime,
      signalPrice: NaN,
      stopPrice: this.stopPrice,
      stopActive: this.isStopActive(lot, s)
    };
  }

  override evaluate(lot: LotState, s: number): ExitDecision | undefined {
    const { ds } = this;
    const lv = this.levelAt(s);

    this.policy.protectiveLevel = lv.level;
    this.lastDecline = null;

    const carried = this.declinePendingTime;
    const carriedLog = this.declinePendingLog;

    this.declinePendingTime = NaN;
    this.declinePendingLog = null;

    let d = super.evaluate(lot, s);

    if (d && lv.early && isProtective(d.reason))
      d = { ...d, reason: (d.reason === 'protective stop gap' ? 'early stop gap' : 'early stop') as ExitReason };

    const start = ds.sBarStart[s]!;

    // 1. a decline exit carried from an earlier session: the opening trade, after a gapped stop and an earlier carried sale
    if (!Number.isNaN(carried)) {
      if (d && isGap(d.reason)) return d;
      if (d && d.reason === 'buffered intraday loss' && d.signalTime < ds.bTime[start]! && d.signalTime <= carried)
        return d;

      const k = firstTradeAfterDecision(ds, s, carried);

      if (k < 0) {
        this.declinePendingTime = carried;
        this.declinePendingLog = carriedLog;
        return d;
      }
      this.lastDecline = carriedLog;
      return this.declineDecision(s, k, carried, lot);
    }

    const a = this.rc3.decline
      ? declineTrigger(ds, s, this.rc3.entryS, this.rc3.entryRaw, this.rc3.decline)
      : undefined;

    if (!a) return d;

    const log: DeclineLog = {
      date: ds.dates[s]!,
      signalTime: a.decisionTime,
      price: a.price,
      reference: a.reference,
      entryLoss: a.entryLoss,
      windowDecline: a.windowDecline,
      carried: a.kF < 0,
      ...(a.threshold !== undefined ? { threshold: a.threshold } : {})
    };
    const take = (): ExitDecision | undefined => {
      if (a.kF < 0) {
        this.pendingSignalTime = NaN;
        this.pendingSignalPrice = NaN;
        this.declinePendingTime = a.decisionTime;
        this.declinePendingLog = log;
        return undefined;
      }
      this.lastDecline = log;
      return this.declineDecision(s, a.kF, a.decisionTime, lot);
    };
    const minuteOf = (t: number) => ds.bTime.subarray(start, start + ds.sBarCount[s]!).indexOf(t - secondsPerMinute);

    if (!d) {
      // a buffered sale left pending in this session (no trade after its signal minute kS): the earlier signal wins
      if (!Number.isNaN(this.pendingSignalTime)) {
        const kS = minuteOf(this.pendingSignalTime);

        if (kS < 0) throw new Error('the pending buffered sale’s signal minute is not in its session');
        return a.kA < kS ? take() : undefined;
      }
      return take();
    }

    if (isGap(d.reason)) return d;

    switch (d.reason as string) {
      case 'buffered intraday loss': {
        if (d.signalTime < ds.bTime[start]!) return d; // carried from an earlier session: the opening trade

        const kS = minuteOf(d.signalTime);

        if (kS < 0) throw new Error('the buffered sale’s signal minute is not in its session');
        return a.kA < kS ? take() : d;
      }
      case 'maximum hold':
        return a.kF >= 0 && a.kF < d.barIndex ? take() : d;
      case 'trailing stop': {
        const r = firstReachKind(ds, s, this.stopPrice);

        return stopWins(r.k, r.open, a.kA) ? d : take();
      }
      case 'protective stop':
      case 'early stop': {
        const p = protectiveTrigger(ds, s, lv.level!, this.settings.stopFill)!;

        return stopWins(p.triggerK, p.kind === 'open', a.kA) ? d : take();
      }
      default:
        throw new Error(`unexpected exit ${d.reason}`);
    }
  }
}

// ----- the post-loss re-entry restriction -----

export interface ReentryState {
  exitS: number;
  exitT: number;
  exitRaw: number;
  low: number;
  up: number;
  trade: number;
  net: number;
}

export interface Rc3Event {
  type: 'reentry armed' | 'reentry released' | 'arming refused (reentry)' | 'reentry open at end';
  date: string;
  t: number;
  [k: string]: unknown;
}

export interface RcTrade3 extends RcTrade {
  activation?: 'entry-day';
  entryDayExit?: boolean;
  earlyLevel?: number | null;
  decline?: DeclineLog | null;
}

export interface RcLog3 extends RcLog {
  trades: RcTrade3[];
  events3: Rc3Event[];
  summary: RcLog['summary'] & {
    entryDayExits?: number;
    declineExits?: number;
    earlyExits?: number;
    earlyGapExits?: number;
    reentryArms?: number;
    reentryBlockedSessions?: number;
    reentryBlockedMinutes?: number;
    reentryReleases?: Record<string, number>;
  };
}

export class RiskShadowBook3 extends RiskShadowBook {
  readonly controls3: D1RiskControls3 | null;
  readonly r3: Resolved3;
  readonly entryDayStop: boolean; // RC 2's entry-day protective activation
  readonly hasRc3: boolean;
  entryDayExits = 0;
  declineExits = 0;
  earlyExits = 0;
  earlyGapExits = 0;
  reentryArms = 0;
  reentryBlockedSessions = 0;
  reentryBlockedMinutes = 0;
  readonly reentryReleases: Record<string, number> = {};
  readonly events3: Rc3Event[] = [];
  plr: ReentryState | null = null;
  private refusalS = -1;
  private entrySessionDecision: ExitDecision | null = null;

  constructor(
    symbol: Sym,
    ds: Dataset,
    params: StrategyParams,
    settings: BookSettings,
    armStart: number,
    controls: D1RiskControls3 | null
  ) {
    super(symbol, ds, params, settings, armStart, controls ? (toRc1Controls(rc2ControlsOf(controls)) ?? null) : null);
    this.controls3 = controls;
    this.r3 = resolve3(controls ?? undefined);
    this.entryDayStop = isEntryDay(controls ?? undefined) && this.resolved.stopDistanceTenths !== null;
    this.hasRc3 = canonicalRc3Part(controls ?? undefined) !== null;
  }

  private event(type: Rc3Event['type'], s: number, t: number, extra: Record<string, unknown> = {}) {
    this.events3.push({ type, date: this.ds.dates[s]!, t, ...extra });
  }

  private release(reason: string, s: number, t: number, extra: Record<string, unknown> = {}) {
    const p = this.plr!;

    this.flushRefusal();
    this.event('reentry released', s, t, { reason, exitDate: this.ds.dates[p.exitS], low: p.low, ...extra });
    this.reentryReleases[reason] = (this.reentryReleases[reason] ?? 0) + 1;
    this.plr = null;
  }

  private refusal: { s: number; firstT: number; minutes: number; kind: string; close: number } | null = null;

  private flushRefusal() {
    if (!this.refusal) return;

    const r = this.refusal;

    this.event('arming refused (reentry)', r.s, r.firstT, { kind: r.kind, close: r.close, minutes: r.minutes });
    this.refusal = null;
  }

  // Bar k completes: the restriction's running low and deeper release first; while it blocks and the book is flat with
  // nothing armed, arming is refused (the machine is not called); otherwise RC 1 (the decline gate, then the machine).
  override processBar(s: number, k: number): ReboundSignal | undefined {
    const p = this.plr;

    if (p) {
      const { ds } = this;
      const b = ds.sBarStart[s]! + k;
      const t = ds.bTime[b]!;

      if (t >= p.exitT) {
        if (ds.bLow[b]! < p.low) p.low = ds.bLow[b]!;

        const rr = this.r3.reentry!;

        if (rr.method === 'adaptive' && ds.bClose[b]! <= p.exitRaw * (1 - rr.deeper! / 1000))
          this.release('deeper', s, t + secondsPerMinute, { close: ds.bClose[b] });
      }

      if (this.plr && !this.positionAtStart && !this.exitedThisSession && !this.order && !this.position) {
        if (this.machine.setup)
          throw new Error(`${this.symbol}: a setup is armed while the re-entry restriction blocks`);
        if (this.machine.continuationActive)
          throw new Error(`${this.symbol}: a continuation window is open while the re-entry restriction blocks`);

        const kind = this.machine.armingKind(s, ds.bClose[b]!);

        if (kind) {
          this.reentryBlockedMinutes++;
          if (this.refusalS !== s) {
            this.refusalS = s;
            this.reentryBlockedSessions++;
            this.flushRefusal();
            this.refusal = { s, firstT: t + secondsPerMinute, minutes: 0, kind, close: ds.bClose[b]! };
          }
          this.refusal!.minutes++;
        }
        return undefined;
      }
    }

    return super.processBar(s, k);
  }

  // The fill: RC 1's open, then this position's RC 3 exit manager (same inputs, same onEntry), then the entry-session
  // decision (RC 2's entry-day protective trigger generalized: price stops at max(entry-day levels), the decline exit).
  override open(s: number, k: number): VirtualTrade {
    const trade = super.open(s, k);
    const position = this.position!;
    const rc1Exit = position.exit as RiskExitManager;
    const raw = trade.entryRawPrice;
    const early = this.r3.early;
    const runtime: Rc3Runtime = {
      entryS: s,
      entryRaw: raw,
      protectiveLevel: rc1Exit.policy.protectiveLevel,
      earlyLevel: early ? raw * (1 - early.e / 1000) : null,
      earlySessions: early ? early.n : 0,
      decline: this.r3.decline
    };
    const exit = new RiskExitManager3(
      this.ds,
      this.params,
      { stopFill: this.settings.stopFill, marginInterestRate: this.settings.rate },
      rc1Exit.policy,
      runtime
    );

    exit.onEntry(position.lot, s, k, raw);
    position.exit = exit;
    this.entrySessionDecision = null;

    const rc = this.rcOf.get(trade)! as RcTrade3;

    if (this.entryDayStop) {
      rc.activation = 'entry-day';
      rc.entryDayExit = false;
    }
    if (this.hasRc3) {
      rc.earlyLevel = runtime.earlyLevel;
      rc.decline = null;
      if (rc.entryDayExit === undefined) rc.entryDayExit = false;
    }

    // the entry-day price stops: RC 2's protective level and/or the early stop's, the higher first
    const pLevel = this.entryDayStop ? rc1Exit.policy.protectiveLevel : null;
    const eLevel = early?.entryDay ? runtime.earlyLevel : null;
    const level = pLevel === null ? eLevel : eLevel === null ? pLevel : Math.max(pLevel, eLevel);
    const earlyBinding = eLevel !== null && (pLevel === null || eLevel > pLevel);
    const p = level === null ? undefined : entryDayTrigger(this.ds, s, k, level, this.settings.stopFill);
    const de = this.r3.decline;
    const a =
      de?.entryDay && de.reference !== 'full'
        ? declineTrigger(this.ds, s, s, raw, de, Math.min(k, this.ds.sBarCount[s]!))
        : undefined;

    if (!p && !a) return trade;
    if (interestOn(position.lot, this.settings.rate, this.ds.sTime[s]!) !== 0) throw new Error('entry-day interest');

    let decision: ExitDecision | undefined;

    if (p && (!a || stopWins(p.triggerK, p.kind === 'open', a.kA))) {
      decision = {
        reason: (earlyBinding ? 'early stop' : 'protective stop') as ExitReason,
        barIndex: p.barIndex,
        price: p.price,
        time: p.time,
        execution: p.execution,
        isMaximumHoldDue: false, // the entry session: no hold age
        signalTime: NaN,
        signalPrice: NaN,
        stopPrice: exit.stopPrice,
        stopActive: exit.isStopActive(position.lot, s)
      };
    } else if (a) {
      const log: DeclineLog = {
        date: this.ds.dates[s]!,
        signalTime: a.decisionTime,
        price: a.price,
        reference: a.reference,
        entryLoss: a.entryLoss,
        windowDecline: a.windowDecline,
        carried: a.kF < 0,
        ...(a.threshold !== undefined ? { threshold: a.threshold } : {})
      };

      if (a.kF < 0) {
        exit.declinePendingTime = a.decisionTime;
        exit.declinePendingLog = log;
        return trade;
      }
      exit.lastDecline = log;
      decision = {
        reason: declineReason as ExitReason,
        barIndex: a.kF,
        price: priceAt(this.ds, s, a.kF),
        time: timeAt(this.ds, s, a.kF),
        execution: tradeExecution(this.ds, s, a.kF),
        isMaximumHoldDue: false,
        signalTime: a.decisionTime,
        signalPrice: NaN,
        stopPrice: exit.stopPrice,
        stopActive: exit.isStopActive(position.lot, s)
      };
    }

    position.decision = decision;
    this.entrySessionDecision = decision ?? null;
    return trade;
  }

  override close(s: number, decision: ExitDecision): VirtualTrade {
    const exit = this.position!.exit as RiskExitManager3;
    const entrySession = decision === this.entrySessionDecision;
    const trade = super.close(s, decision);
    const rc = this.rcOf.get(trade)! as RcTrade3;
    const early = isEarly(decision.reason);

    // the stop-slippage stress on early-stop fills, exactly as RC 1 applies it to protective fills
    if (early && this.settings.stopSlippageBps !== 0) {
      if (trade.net > 0) throw new Error('a profitable early-stop exit');

      const price = this.sellPrice(decision.price) * (1 - this.settings.stopSlippageBps / 10000);
      const proceeds = trade.shares * price;

      trade.exitPrice = price;
      trade.gross = proceeds - trade.investment;
      trade.net = proceeds - trade.investment - trade.interest;
      rc.net = trade.net;
    }
    if (early) {
      this.earlyExits++;
      if ((decision.reason as string) === 'early stop gap') this.earlyGapExits++;
      rc.exitControl = 'early stop';
    }
    if ((decision.reason as string) === declineReason) {
      this.declineExits++;
      rc.exitControl = 'decline exit';
      rc.decline = exit.lastDecline;
    }
    if (entrySession) {
      this.entryDayExits++;
      rc.entryDayExit = true;
      rc.hold.effectiveDaysAtExit = null; // no hold was evaluated: the position never reached a session start
      this.entrySessionDecision = null;
    }

    // the post-loss restriction arms on a severe virtual loss
    const rr = this.r3.reentry;

    if (rr && trade.net <= -(rr.severity / 1000) * this.settings.notional) {
      this.reentryArms++;
      this.plr = {
        exitS: s,
        exitT: decision.time,
        exitRaw: decision.price,
        low: decision.price,
        up: 0,
        trade: trade.id,
        net: trade.net
      };
      this.event('reentry armed', s, decision.time, {
        trade: trade.id,
        net: trade.net,
        exitRaw: decision.price,
        reason: decision.reason,
        method: rr.method
      });
    }
    return trade;
  }

  // The session close: RC 1 (the position's stop, the continuation window, the decline gate), then the restriction's
  // close-based releases (effective from the next session).
  override afterSession(s: number) {
    super.afterSession(s);

    const p = this.plr;

    if (!p || s < p.exitS) return;

    const { ds } = this;
    const rr = this.r3.reentry!;
    const c = ds.sClose[s]!;
    const t = ds.sCloseTime[s]!;

    if (s > p.exitS) p.up = c > ds.sClose[s - 1]! ? p.up + 1 : 0;

    switch (rr.method) {
      case 'adaptive':
      case 'rebound':
        if (c >= p.low * (1 + rr.rebound! / 1000)) return this.release('rebound', s, t, { close: c });
        break;
      case 'upCloses':
        if (p.up >= rr.upCloses!) return this.release('upCloses', s, t, { close: c });
        break;
      case 'sma': {
        const n = rr.sma!;

        if (s - n + 1 >= 0) {
          let sum = 0;

          for (let j = s - n + 1; j <= s; j++) sum += ds.sClose[j]!;
          if (c > sum / n) return this.release('sma', s, t, { close: c, sma: sum / n });
        }
        break;
      }
      case 'cooldown':
        if (s - p.exitS >= rr.cooldown!) return this.release('cooldown', s, t);
        break;
    }
    if (rr.maxSessions !== null && s - p.exitS >= rr.maxSessions) this.release('expired', s, t, { close: c });
  }

  override finish(endIndex: number) {
    super.finish(endIndex);
    this.flushRefusal();
    if (this.plr)
      this.event('reentry open at end', endIndex, this.ds.sCloseTime[endIndex]!, {
        exitDate: this.ds.dates[this.plr.exitS]
      });
  }

  override log(): RcLog3 {
    const l = super.log() as RcLog3;
    const summary: RcLog3['summary'] = { ...l.summary };

    if (this.entryDayStop || this.hasRc3) summary.entryDayExits = this.entryDayExits;
    if (this.hasRc3) {
      summary.declineExits = this.declineExits;
      summary.earlyExits = this.earlyExits;
      summary.earlyGapExits = this.earlyGapExits;
      summary.reentryArms = this.reentryArms;
      summary.reentryBlockedSessions = this.reentryBlockedSessions;
      summary.reentryBlockedMinutes = this.reentryBlockedMinutes;
      summary.reentryReleases = { ...this.reentryReleases };
    }
    const controls = this.hasRc3
      ? ({
          ...(canonicalControls2(this.controls3 ?? undefined) ?? {}),
          ...(canonicalRc3Part(this.controls3 ?? undefined) ?? {})
        } as RcLog['controls'])
      : this.entryDayStop
        ? (canonicalControls2(this.controls3 ?? undefined) as RcLog['controls'])
        : l.controls;

    return { ...l, controls, summary, events3: this.events3 };
  }
}

// ----- the book runner: RC 2's runD1BookRc2 with the RC 3 book -----

export type RiskVBook3 = VBook & { rc: RcLog3 };

export const runD1BookRc3 = (
  ds: Dataset,
  s0: Sym,
  grid: D1Grid,
  controls: D1RiskControls3 | undefined | null,
  opts: { armStart: number; accountingStart: number; endIndex: number; friction?: Friction }
): RiskVBook3 => {
  const id: BookId = bookId('D1', s0);
  const errors = controls ? controlErrors3(id, controls) : [];

  if (errors.length) throw new Error(`${id}: ${errors.join('; ')}`);

  const h = controls?.hold;

  if (h?.mode === 'adaptive' && !(h.extendedHoldDays > grid.maximumHoldDays))
    throw new Error(
      `${id}: extendedHoldDays ${h.extendedHoldDays} must exceed maximumHoldDays ${grid.maximumHoldDays}`
    );

  const k2 = canonicalControls2(controls ?? undefined);
  const k3 = canonicalRc3Part(controls ?? undefined);
  const canonical = k2 || k3 ? ({ ...(k2 ?? {}), ...(k3 ?? {}) } as D1RiskControls3) : null;
  const fr = opts.friction ?? baseFriction;
  const params = d1StrategyParams(s0, grid);
  const settings: BookSettings = {
    notional: economics.notional,
    rate: fr.rate,
    stopFill: fr.stopFill,
    costBps: fr.costBps,
    stopSlippageBps: fr.stopSlippageBps
  };
  const book = new RiskShadowBook3(s0, ds, params, settings, opts.armStart, canonical);
  const out: VTrade[] = [];
  const byTrade = new Map<VirtualTrade, VTrade>();
  const minute = new Tracker(0, ds.bTime[ds.sBarStart[opts.accountingStart]!]!);
  const daily = new Tracker(0, ds.sTime[opts.accountingStart]!);
  let realized = 0;

  const close = (s: number, k: number) => {
    const decision = book.exitAt(k);

    if (!decision) return;

    const trade = book.close(s, decision);
    const v = byTrade.get(trade)!;

    v.fills.push({
      s,
      k: decision.barIndex,
      t: decision.time,
      raw: decision.price,
      price: trade.exitPrice,
      partial: false,
      f: 1,
      reason: decision.reason
    });
    v.vNet = trade.net;
    v.vInterest = trade.interest;
    realized += trade.net;
  };
  const fill = (s: number, k: number) => {
    if (!book.fillAt(k)) return false;

    const trade = book.open(s, k);
    const v = byTrade.get(trade)!;

    v.eS = s;
    v.eK = k;
    v.eT = trade.entryTime;
    v.eRaw = trade.entryRawPrice;
    v.ePrice = trade.entryPrice;
    return true;
  };
  const mark = (price: number, s: number, t: number) =>
    minute.updateStrict(realized + book.markAt(price, ds.sTime[s]!), t);

  for (let s = opts.accountingStart + 1; s <= opts.endIndex; s++) {
    const start = ds.sBarStart[s]!;
    const count = ds.sBarCount[s]!;

    book.beginSession(s);

    for (let k = 0; k < count; k++) {
      const heldBefore = Boolean(book.position);

      close(s, k);
      // RC 2: a new position's exit in its own fill minute (an entry-day trigger at bar k) executes after the fill
      if (fill(s, k)) close(s, k);

      const signal = book.processBar(s, k);

      if (signal) {
        const trade = book.commit(signal, s, 'granted');
        const v: VTrade = {
          book: id,
          id: trade.id,
          kind: trade.setupKind,
          dS: s,
          dT: trade.decisionTime,
          dPrice: trade.decisionPrice,
          eS: -1,
          eK: -1,
          eT: NaN,
          eRaw: NaN,
          ePrice: NaN,
          fills: [],
          open: false,
          vNet: 0,
          vInterest: 0
        };

        byTrade.set(trade, v);
        out.push(v);
      }

      if (heldBefore || book.position) mark(ds.bClose[start + k]!, s, ds.bTime[start + k]!);
    }

    close(s, count);
    fill(s, count); // a closing-print fill has no observable price after it in its session
    book.afterSession(s);
    mark(ds.sClose[s]!, s, ds.sCloseTime[s]!);
    daily.updateStrict(realized + book.markAt(ds.sClose[s]!, ds.sTime[s]!), ds.sTime[s]!);
  }

  book.finish(opts.endIndex);

  for (const [trade, v] of byTrade) {
    if (v.eS >= 0 && v.fills.length === 0) {
      v.open = true;
      v.vNet = trade.net;
      v.vInterest = trade.interest;
    }
  }

  for (let i = 1; i < out.length; i++)
    if (out[i]!.dT <= out[i - 1]!.dT) throw new Error(`${id}: decisions are not strictly ordered`);

  const tag = k3 ? 'rc3' : canonical && isEntryDay(canonical) ? 'rc2' : 'rc1';

  return {
    book: id,
    key: canonical ? `${d1KeyOf(grid)}|${tag}:${JSON.stringify(canonical)}` : d1KeyOf(grid),
    trades: out,
    signals: book.signals.length,
    firstDecision: out[0] ? ds.dates[out[0].dS]! : null,
    endIndex: opts.endIndex,
    standalone: {
      net: realized + book.markAt(ds.sClose[opts.endIndex]!, ds.sTime[opts.endIndex]!),
      realized,
      minuteDd: minute.stats().maximum,
      dailyDd: daily.stats().maximum
    },
    rc: book.log()
  };
};
