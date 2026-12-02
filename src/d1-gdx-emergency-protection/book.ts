// The D1·GDX virtual book with the emergency principal-loss policy (PROTOCOL.md §2): RC 2's RiskShadowBook2
// (src/d1-risk-controls-rc2/book.ts, itself RC 1's RiskShadowBook on the frozen ShadowBook), extended — never edited —
// with
//   E1/E2  the emergency stop: a resting level L_e(s) solved from the liquidation-equivalent loss (level.ts), active
//          from the fill through every session with calendar age ≤ the incumbent's effective maximum hold H(s);
//          combined with the incumbent's protective level as max(L_p, L_e) inside RC 1's unchanged evaluate (§2.3);
//   E3     the entry-session trigger after the fill (RC 2's entryDayTrigger at L_e);
//   E4     the labelling tie rule (an exit is an emergency exit only if L_p alone would not give the identical fill);
//   E5     the post-emergency restriction (stability / recovery / AND / OR release), refusing D1·GDX arming while active.
// With `policy === null` no override does anything beyond delegating (and pure logging of the incumbent gate's
// refusals), so the book is RC 2's book exactly (tests: byte-identical VBook, logs and pool results).
import type { Dataset } from '../four-family/data.ts';
import { Tracker } from '../multi-etf-allocator/engine.ts';
import type { BookSettings, VirtualTrade } from '../multi-etf-allocator/shadow.ts';
import {
  type ExitDecision,
  type ExitReason,
  type ExitSettings,
  type LotState,
  type ReboundSignal,
  type SetupKind,
  type StrategyParams,
  interestOn,
  secondsPerDay
} from '../shared-margin-portfolio/strategy.ts';
import {
  type BookId,
  type D1Grid,
  type Friction,
  type VTrade,
  baseFriction,
  bookId,
  d1KeyOf,
  d1StrategyParams
} from '../vg-d1-growth-joint/books.ts';
import { economics } from '../vg-d1-growth-joint/context.ts';
import { type ExitPolicy, RiskExitManager, isProtective, protectiveTrigger } from '../d1-risk-controls/exit.ts';
import { type D1RiskControls2, canonicalControls2, controlErrors2, isEntryDay } from '../d1-risk-controls-rc2/config.ts';
import { type RcLog2, RiskShadowBook2 } from '../d1-risk-controls-rc2/book.ts';
import { entryDayTrigger } from '../d1-risk-controls-rc2/exit.ts';
import { type EmergencyPolicy, canonicalPolicy, restricts } from './policy.ts';
import { type LossInputs, emergencyLevel, lossFraction } from './level.ts';

export const EMERGENCY = 'emergency stop' as ExitReason;
export const EMERGENCY_GAP = 'emergency stop gap' as ExitReason;
export const isEmergency = (reason: string) => reason === 'emergency stop' || reason === 'emergency stop gap';

// fills at a minute's (or the session's) opening print: every other trade of that bar is later
const openingPrintExecutions = new Set(['opening trade', 'minute open through stop', 'first trade after decision']);

export interface TriggerLog {
  session: string;
  kind: 'gap' | 'open' | 'low';
  entrySession: boolean;
  triggerT: number; // the trigger minute's start (gap: the opening print)
  fillT: number;
  fillRaw: number; // before cost and slippage
  execution: string;
  level: number; // L_e(s)
  incumbentLevel: number | null;
  observedLow: number | null; // the trigger minute's low ('low' kind)
  lossAtLevel: number; // lossFraction at the level
  lossAtTriggerLow: number | null;
  lossAtFill: number; // lossFraction at the raw fill (no slippage)
  age: number; // calendar days
  hold: number | null; // H(s) (null on the entry session: no hold evaluated)
}

export interface CompetingLog {
  session: string;
  chosen: string; // the executed reason
  label: 'emergency' | 'incumbent';
  incumbentTrigger: { kind: string; t: number; price: number } | null; // L_p alone in this session
  emergencyTrigger: { kind: string; t: number; price: number } | null; // L_e alone in this session
  maximumHoldDue: boolean;
  trailingStopActive: boolean;
}

export interface EmergencyTradeLog {
  trade: number;
  entrySession: string | null;
  entryLevel: number | null; // L_e on the entry session (I = 0)
  activeSessions: number; // later sessions with the stop active
  lastActiveSession: string | null;
  lastActiveLevel: number | null;
  lastActiveHold: number | null;
  horizonEnded: string | null; // the first session the stop was off (age > H)
  trigger: TriggerLog | null; // the executed emergency exit
  competing: CompetingLog[]; // every session in which both levels were reached
}

export type RestrictionEvent =
  | { type: 'restriction armed'; t: number; date: string; trade: number; exitRaw: number; exitBar: number; execution: string; gateBlocked: boolean }
  | { type: 'new low'; t: number; date: string; previous: number; low: number; sessionsSinceExit: number }
  | {
      type: 'close';
      t: number;
      date: string;
      age: number;
      close: number;
      low: number;
      lowT: number;
      S: number;
      R: number;
      stable: boolean | null;
      recovered: boolean | null;
      release: boolean;
      complete: boolean;
    }
  | { type: 'arming refused (restriction)'; t: number; lastT: number; date: string; kind: string; close: number; minutes: number; gateBlocked: boolean }
  | { type: 'restriction released'; t: number; date: string; reason: string; close: number; low: number; S: number; R: number; age: number }
  | { type: 'restriction open at end'; t: number; date: string; age: number; low: number; lowT: number; S: number; R: number | null };

export interface GateRefusal {
  date: string;
  t: number;
  lastT: number;
  kind: string;
  minutes: number;
}

export interface Provenance {
  id: number;
  setupId: number;
  setupKind: SetupKind;
  activationIndex: number;
  activationTime: number;
  activationPrice: number;
  referenceHigh: number;
  anchorHigh: number;
  decisionTime: number;
  decisionPrice: number;
  entryTime: number;
  entryRaw: number;
  exitTime: number;
  exitRaw: number;
  exitReason: string;
  net: number;
}

export interface EmergencyLog {
  policy: EmergencyPolicy | null;
  trades: EmergencyTradeLog[];
  restriction: RestrictionEvent[];
  gateRefusals: GateRefusal[];
  provenance: Provenance[];
  summary: {
    emergencyExits: number;
    emergencyGapExits: number;
    entrySessionExits: number;
    competingSessions: number;
    incumbentLabelTies: number;
    restrictionActivations: number;
    refusedSessions: number;
    refusedMinutes: number;
    releases: number;
    releasesBy: Record<string, number>;
    openAtEnd: boolean;
  };
}

// ----- the exit manager -----

export class EmergencyExitManager extends RiskExitManager {
  log: EmergencyTradeLog;
  lastDecisionLabel: 'emergency' | 'incumbent' | null = null;
  private triggerOfDecision: TriggerLog | null = null;

  constructor(
    ds: Dataset,
    params: StrategyParams,
    settings: ExitSettings,
    policy: ExitPolicy,
    readonly tBps: number,
    readonly costBps: number,
    readonly incumbentLevel: number | null,
    log: EmergencyTradeLog
  ) {
    super(ds, params, settings, policy);
    this.log = log;
  }

  inputs(lot: LotState, s: number): LossInputs {
    return {
      shares: lot.shares,
      principal: lot.investment,
      interest: interestOn(lot, this.settings.marginInterestRate, this.ds.sTime[s]!),
      costBps: this.costBps
    };
  }

  get pendingTrigger() {
    return this.triggerOfDecision;
  }

  override evaluate(lot: LotState, s: number): ExitDecision | undefined {
    const { ds } = this;
    const hold = this.holdAt(s); // RC 1's latch, read first; idempotent within the session
    const age = (ds.sTime[s]! - lot.holdTimestamp) / secondsPerDay;
    const active = age <= hold;
    const x = this.inputs(lot, s);
    const le = active ? emergencyLevel(x, this.tBps) : null;
    const lp = this.incumbentLevel;

    this.triggerOfDecision = null;
    this.lastDecisionLabel = null;

    if (active) {
      this.log.activeSessions++;
      this.log.lastActiveSession = ds.dates[s]!;
      this.log.lastActiveLevel = le;
      this.log.lastActiveHold = hold;
    } else if (this.log.horizonEnded === null) this.log.horizonEnded = ds.dates[s]!;

    if (le === null) return super.evaluate(lot, s); // the incumbent alone (RC 1, unchanged)

    this.policy.protectiveLevel = lp === null ? le : Math.max(lp, le);

    let d: ExitDecision | undefined;

    try {
      d = super.evaluate(lot, s);
    } finally {
      this.policy.protectiveLevel = lp;
    }

    if (!d || !isProtective(d.reason)) return d;

    const pInc = lp === null ? undefined : protectiveTrigger(ds, s, lp, this.settings.stopFill);
    const pEm = protectiveTrigger(ds, s, le, this.settings.stopFill);
    const same =
      pInc !== undefined && pInc.barIndex === d.barIndex && pInc.time === d.time && pInc.price === d.price;
    const both = pInc !== undefined && pEm !== undefined;

    if (both)
      this.log.competing.push({
        session: ds.dates[s]!,
        chosen: same ? d.reason : d.reason === 'protective stop gap' ? 'emergency stop gap' : 'emergency stop',
        label: same ? 'incumbent' : 'emergency',
        incumbentTrigger: pInc ? { kind: pInc.kind, t: pInc.time, price: pInc.price } : null,
        emergencyTrigger: pEm ? { kind: pEm.kind, t: pEm.time, price: pEm.price } : null,
        maximumHoldDue: d.isMaximumHoldDue,
        trailingStopActive: d.stopActive
      });

    if (same) {
      this.lastDecisionLabel = 'incumbent';
      return d; // the incumbent's protective stop would have filled identically: not an emergency exit
    }

    // the binding level is L_e (the effective trigger is the emergency level's own trigger)
    const p = pEm!;

    if (p.barIndex !== d.barIndex || p.time !== d.time || p.price !== d.price)
      throw new Error(`${ds.dates[s]}: the effective trigger is neither the incumbent's nor the emergency level's`);

    const start = ds.sBarStart[s]!;

    this.triggerOfDecision = {
      session: ds.dates[s]!,
      kind: p.kind,
      entrySession: false,
      triggerT: p.kind === 'gap' ? p.time : ds.bTime[start + p.triggerK]!,
      fillT: d.time,
      fillRaw: d.price,
      execution: d.execution,
      level: le,
      incumbentLevel: lp,
      observedLow: p.kind === 'low' ? ds.bLow[start + p.triggerK]! : null,
      lossAtLevel: lossFraction(x, le),
      lossAtTriggerLow: p.kind === 'low' ? lossFraction(x, ds.bLow[start + p.triggerK]!) : null,
      lossAtFill: lossFraction(x, d.price),
      age,
      hold
    };
    this.lastDecisionLabel = 'emergency';
    return { ...d, reason: p.kind === 'gap' ? EMERGENCY_GAP : EMERGENCY };
  }
}

// ----- the restriction (§2.4) -----

interface RestrictionState {
  exitS: number;
  exitBar: number;
  openingPrintFill: boolean;
  low: number;
  lowT: number;
  S: number;
  newLowThisSession: boolean;
  refusal: { s: number; t: number; lastT: number; kind: string; close: number; minutes: number; gateBlocked: boolean } | null;
}

// ----- the book -----

export class EmergencyShadowBook extends RiskShadowBook2 {
  readonly policy: EmergencyPolicy | null;
  readonly emTrades: EmergencyTradeLog[] = [];
  readonly emOf = new Map<VirtualTrade, EmergencyTradeLog>();
  readonly restrictionEvents: RestrictionEvent[] = [];
  readonly gateRefusals: GateRefusal[] = [];
  restriction: RestrictionState | null = null;
  emergencyExits = 0;
  emergencyGapExits = 0;
  entrySessionExits = 0;
  incumbentLabelTies = 0;
  activations = 0;
  refusedSessions = 0;
  refusedMinutes = 0;
  releases = 0;
  readonly releasesBy: Record<string, number> = {};
  private entryDecision: { decision: ExitDecision; trigger: TriggerLog } | null = null;
  private gateRefusal: GateRefusal | null = null;

  constructor(
    symbol: 'GDX' | 'VGT',
    ds: Dataset,
    params: StrategyParams,
    settings: BookSettings,
    armStart: number,
    controls: D1RiskControls2 | null,
    policy: EmergencyPolicy | null
  ) {
    super(symbol, ds, params, settings, armStart, controls);
    this.policy = policy ? canonicalPolicy(policy) : null;
  }

  override open(s: number, k: number): VirtualTrade {
    const trade = super.open(s, k); // RC 2 → RC 1 → ShadowBook: the incumbent's position and exit manager

    this.entryDecision = null;
    if (!this.policy) return trade;

    const position = this.position!;
    const prev = position.exit as RiskExitManager;
    const log: EmergencyTradeLog = {
      trade: trade.id,
      entrySession: this.ds.dates[s]!,
      entryLevel: null,
      activeSessions: 0,
      lastActiveSession: null,
      lastActiveLevel: null,
      lastActiveHold: null,
      horizonEnded: null,
      trigger: null,
      competing: []
    };
    const policy: ExitPolicy = { protectiveLevel: prev.policy.protectiveLevel, hold: prev.policy.hold };
    const exit = new EmergencyExitManager(
      this.ds,
      this.params,
      { stopFill: this.settings.stopFill, marginInterestRate: this.settings.rate },
      policy,
      this.policy.tBps,
      this.settings.costBps,
      prev.policy.protectiveLevel,
      log
    );

    exit.onEntry(position.lot, s, k, trade.entryRawPrice); // the same inputs as RC 1's manager: the same state
    if (exit.postEntryHigh !== prev.postEntryHigh || exit.stopPrice !== prev.stopPrice)
      throw new Error('the emergency exit manager did not reproduce the incumbent manager');
    position.exit = exit;
    this.emTrades.push(log);
    this.emOf.set(trade, log);

    // E3: the entry session, after the fill
    const x = exit.inputs(position.lot, s);

    if (x.interest !== 0) throw new Error('entry-session interest');

    const le = emergencyLevel(x, this.policy.tBps);
    const lp = prev.policy.protectiveLevel;

    log.entryLevel = le;

    const pEm = entryDayTrigger(this.ds, s, k, le, this.settings.stopFill);
    const incumbentEntryDay = this.entryDay && lp !== null; // the incumbent's own entry-day protective stop (RC 2)
    const pInc = incumbentEntryDay ? entryDayTrigger(this.ds, s, k, lp, this.settings.stopFill) : undefined;
    const pEff = incumbentEntryDay ? entryDayTrigger(this.ds, s, k, Math.max(lp, le), this.settings.stopFill) : pEm;

    if (!pEff) return trade;

    const same = pInc !== undefined && pInc.barIndex === pEff.barIndex && pInc.time === pEff.time && pInc.price === pEff.price;

    if (same) {
      this.incumbentLabelTies++;
      return trade; // RC 2 already scheduled the identical incumbent entry-day exit
    }

    const start = this.ds.sBarStart[s]!;
    const trigger: TriggerLog = {
      session: this.ds.dates[s]!,
      kind: pEff.kind,
      entrySession: true,
      triggerT: this.ds.bTime[start + pEff.triggerK]!,
      fillT: pEff.time,
      fillRaw: pEff.price,
      execution: pEff.execution,
      level: le,
      incumbentLevel: lp,
      observedLow: pEff.kind === 'low' ? this.ds.bLow[start + pEff.triggerK]! : null,
      lossAtLevel: lossFraction(x, le),
      lossAtTriggerLow: pEff.kind === 'low' ? lossFraction(x, this.ds.bLow[start + pEff.triggerK]!) : null,
      lossAtFill: lossFraction(x, pEff.price),
      age: 0,
      hold: null
    };
    const decision: ExitDecision = {
      reason: EMERGENCY,
      barIndex: pEff.barIndex,
      price: pEff.price,
      time: pEff.time,
      execution: pEff.execution,
      isMaximumHoldDue: false,
      signalTime: NaN,
      signalPrice: NaN,
      stopPrice: exit.stopPrice,
      stopActive: exit.isStopActive(position.lot, s)
    };

    position.decision = decision;
    this.entryDecision = { decision, trigger };
    return trade;
  }

  override close(s: number, decision: ExitDecision): VirtualTrade {
    const exit = this.position!.exit;
    const emergency = isEmergency(decision.reason);
    const trigger =
      this.entryDecision?.decision === decision
        ? this.entryDecision.trigger
        : exit instanceof EmergencyExitManager
          ? exit.pendingTrigger
          : null;

    if (!emergency && exit instanceof EmergencyExitManager && exit.lastDecisionLabel === 'incumbent' && isProtective(decision.reason))
      this.incumbentLabelTies++;

    const trade = super.close(s, decision);

    if (!emergency) return trade;
    if (!this.policy || !trigger) throw new Error('an emergency exit without the policy or its trigger');

    // the stop-slippage stress, exactly as RC 1 applies it to protective fills
    if (this.settings.stopSlippageBps !== 0) {
      if (trade.net > 0) throw new Error('a profitable emergency exit');

      const price = this.sellPrice(decision.price) * (1 - this.settings.stopSlippageBps / 10000);
      const proceeds = trade.shares * price;

      trade.exitPrice = price;
      trade.gross = proceeds - trade.investment;
      trade.net = proceeds - trade.investment - trade.interest;
    }

    this.emergencyExits++;
    if (decision.reason === EMERGENCY_GAP) this.emergencyGapExits++;
    if (trigger.entrySession) this.entrySessionExits++;
    this.emOf.get(trade)!.trigger = trigger;
    if (this.entryDecision?.decision === decision) this.entryDecision = null;

    if (restricts(this.policy.family)) {
      this.flushRefusal();
      this.restriction = {
        exitS: s,
        exitBar: decision.barIndex,
        openingPrintFill: decision.barIndex < this.ds.sBarCount[s]! && openingPrintExecutions.has(decision.execution),
        low: decision.price,
        lowT: decision.time,
        S: 0,
        newLowThisSession: false,
        refusal: null
      };
      this.activations++;
      this.restrictionEvents.push({
        type: 'restriction armed',
        t: decision.time,
        date: this.ds.dates[s]!,
        trade: trade.id,
        exitRaw: decision.price,
        exitBar: decision.barIndex,
        execution: decision.execution,
        gateBlocked: this.gate?.blocked ?? false
      });
    }
    return trade;
  }

  private observeLow(s: number, low: number, t: number) {
    const r = this.restriction!;

    if (low < r.low) {
      this.restrictionEvents.push({ type: 'new low', t, date: this.ds.dates[s]!, previous: r.low, low, sessionsSinceExit: s - r.exitS });
      r.low = low;
      r.lowT = t;
      r.newLowThisSession = true;
    }
  }

  private flushRefusal() {
    const ref = this.restriction?.refusal;

    if (!ref) return;
    this.restrictionEvents.push({
      type: 'arming refused (restriction)',
      t: ref.t,
      lastT: ref.lastT,
      date: this.ds.dates[ref.s]!,
      kind: ref.kind,
      close: ref.close,
      minutes: ref.minutes,
      gateBlocked: ref.gateBlocked
    });
    this.restriction!.refusal = null;
  }

  private flushGateRefusal() {
    if (this.gateRefusal) this.gateRefusals.push(this.gateRefusal);
    this.gateRefusal = null;
  }

  // Bar k completes: the restriction's running low, then the refusal of arming while restricted (before the decline
  // gate: the frozen machine is not called), else RC 1 (the gate) and the frozen machine.
  override processBar(s: number, k: number): ReboundSignal | undefined {
    const { ds } = this;
    const b = ds.sBarStart[s]! + k;
    const r = this.restriction;

    if (r) {
      const eligible = s > r.exitS || k > r.exitBar || (k === r.exitBar && r.openingPrintFill);

      if (eligible) this.observeLow(s, ds.bLow[b]!, ds.bTime[b]!);
    }

    const idle = !this.positionAtStart && !this.exitedThisSession && !this.order && !this.position;

    if (r && idle) {
      if (this.machine.setup) throw new Error('a setup is armed while the emergency restriction is active');
      if (this.machine.continuationActive) throw new Error('a continuation window is open while the emergency restriction is active');

      const kind = this.machine.armingKind(s, ds.bClose[b]!);

      if (kind) {
        const t = ds.bTime[b]! + 60;

        this.refusedMinutes++;
        if (r.refusal && r.refusal.s === s) {
          r.refusal.minutes++;
          r.refusal.lastT = t;
        } else {
          this.flushRefusal();
          r.refusal = { s, t, lastT: t, kind, close: ds.bClose[b]!, minutes: 1, gateBlocked: this.gate?.blocked ?? false };
          this.refusedSessions++;
        }
      }
      return undefined;
    }

    // pure logging of the incumbent decline gate's refusals (first and last minute per session)
    if (this.gate?.blocked && idle) {
      const kind = this.machine.armingKind(s, ds.bClose[b]!);

      if (kind) {
        const t = ds.bTime[b]! + 60;

        if (this.gateRefusal && this.gateRefusal.date === ds.dates[s]) {
          this.gateRefusal.minutes++;
          this.gateRefusal.lastT = t;
        } else {
          this.flushGateRefusal();
          this.gateRefusal = { date: ds.dates[s]!, t, lastT: t, kind, minutes: 1 };
        }
      }
    }

    return super.processBar(s, k);
  }

  override afterSession(s: number) {
    super.afterSession(s);

    const r = this.restriction;

    if (!r || !this.policy) return;

    const { ds } = this;
    const close = ds.sClose[s]!;
    const complete = ds.sBarCount[s]! > 0 && Number.isFinite(close);

    if (complete) this.observeLow(s, close, ds.sCloseTime[s]!);

    const p = this.policy;
    let stable: boolean | null = null;
    let recovered: boolean | null = null;
    let release = false;

    if (s === r.exitS) r.S = 0; // the exit session never counts
    else if (complete) {
      r.S = r.newLowThisSession ? 0 : r.S + 1;
      stable = p.n !== undefined ? r.S >= p.n : null;
      recovered = p.rBps !== undefined ? close * 10000 >= r.low * (10000 + p.rBps) : null;
      release =
        p.family === 'STAB' ? stable! : p.family === 'REC' ? recovered! : p.family === 'AND' ? stable! && recovered! : stable! || recovered!;
    }

    const R = close / r.low - 1;

    this.restrictionEvents.push({
      type: 'close',
      t: ds.sCloseTime[s]!,
      date: ds.dates[s]!,
      age: s - r.exitS,
      close,
      low: r.low,
      lowT: r.lowT,
      S: r.S,
      R,
      stable,
      recovered,
      release,
      complete
    });
    r.newLowThisSession = false;

    if (release) {
      const reason =
        p.family === 'AND' ? 'stability and recovery' : p.family === 'OR' ? (stable && recovered ? 'stability and recovery' : stable ? 'stability' : 'recovery') : p.family === 'STAB' ? 'stability' : 'recovery';

      this.flushRefusal();
      this.restrictionEvents.push({ type: 'restriction released', t: ds.sCloseTime[s]!, date: ds.dates[s]!, reason, close, low: r.low, S: r.S, R, age: s - r.exitS });
      this.releases++;
      this.releasesBy[reason] = (this.releasesBy[reason] ?? 0) + 1;
      this.restriction = null;
    }
  }

  override finish(endIndex: number) {
    super.finish(endIndex);
    this.flushGateRefusal();

    const r = this.restriction;

    if (r) {
      this.flushRefusal();
      this.restrictionEvents.push({
        type: 'restriction open at end',
        t: this.ds.sCloseTime[endIndex]!,
        date: this.ds.dates[endIndex]!,
        age: endIndex - r.exitS,
        low: r.low,
        lowT: r.lowT,
        S: r.S,
        R: this.ds.sClose[endIndex]! / r.low - 1
      });
    }
  }

  emergencyLog(): EmergencyLog {
    return {
      policy: this.policy,
      trades: this.emTrades,
      restriction: this.restrictionEvents,
      gateRefusals: this.gateRefusals,
      provenance: this.trades.map((t) => ({
        id: t.id,
        setupId: t.setupId,
        setupKind: t.setupKind,
        activationIndex: t.activationIndex,
        activationTime: t.activationTime,
        activationPrice: t.activationPrice,
        referenceHigh: t.referenceHigh,
        anchorHigh: t.anchorHigh,
        decisionTime: t.decisionTime,
        decisionPrice: t.decisionPrice,
        entryTime: t.entryTime,
        entryRaw: t.entryRawPrice,
        exitTime: t.exitTime,
        exitRaw: t.exitRawPrice,
        exitReason: t.exitReason,
        net: t.net
      })),
      summary: {
        emergencyExits: this.emergencyExits,
        emergencyGapExits: this.emergencyGapExits,
        entrySessionExits: this.entrySessionExits,
        competingSessions: this.emTrades.reduce((a, t) => a + t.competing.length, 0),
        incumbentLabelTies: this.incumbentLabelTies,
        restrictionActivations: this.activations,
        refusedSessions: this.refusedSessions,
        refusedMinutes: this.refusedMinutes,
        releases: this.releases,
        releasesBy: this.releasesBy,
        openAtEnd: this.restriction !== null
      }
    };
  }
}

// ----- the book runner: RC 2's runD1BookRc2 line for line with this book -----

export type EmergencyVBook = Omit<import('../d1-risk-controls/book.ts').RiskVBook, 'rc'> & { rc: RcLog2; em: EmergencyLog };

export const runD1BookEmergency = (
  ds: Dataset,
  s0: 'GDX' | 'VGT',
  grid: D1Grid,
  controls: D1RiskControls2 | undefined | null,
  policy: EmergencyPolicy | null,
  opts: { armStart: number; accountingStart: number; endIndex: number; friction?: Friction }
): EmergencyVBook => {
  const id: BookId = bookId('D1', s0);
  const errors = controls ? controlErrors2(id, controls) : [];

  if (errors.length) throw new Error(`${id}: ${errors.join('; ')}`);

  const canonical = canonicalControls2(controls ?? undefined);
  const h = canonical?.hold;

  if (h?.mode === 'adaptive' && !(h.extendedHoldDays > grid.maximumHoldDays))
    throw new Error(`${id}: extendedHoldDays ${h.extendedHoldDays} must exceed maximumHoldDays ${grid.maximumHoldDays}`);

  const fr = opts.friction ?? baseFriction;
  const params = d1StrategyParams(s0, grid);
  const settings: BookSettings = {
    notional: economics.notional,
    rate: fr.rate,
    stopFill: fr.stopFill,
    costBps: fr.costBps,
    stopSlippageBps: fr.stopSlippageBps
  };
  const book = new EmergencyShadowBook(s0, ds, params, settings, opts.armStart, canonical, policy);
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
    fill(s, count);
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

  const rcTag = canonical && isEntryDay(canonical) ? 'rc2' : 'rc1';
  const baseKey = canonical ? `${d1KeyOf(grid)}|${rcTag}:${JSON.stringify(canonical)}` : d1KeyOf(grid);

  return {
    book: id,
    key: policy ? `${baseKey}|d1gep:${JSON.stringify(canonicalPolicy(policy))}` : baseKey,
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
    rc: book.log(),
    em: book.emergencyLog()
  };
};
