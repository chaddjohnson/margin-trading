// The OPTIONAL UNCONDITIONAL MAXIMUM HOLD of a D1 book — the CPU REFERENCE (authoritative; the CUDA counterpart is
// src/gpu-backend/cuda/gb_d1.cuh `d1Book`, capability F_D1_HOLD_CAP). Semantics (research/multi-security-d1-pool/
// assignment02/HOLD_AND_EMERGENCY_DESIGN.md §3, frozen in research/multi-security-d1-pool/assignment04/PROTOCOL.md §2):
//
//   1. Age: (session date − the VIRTUAL lot's entry-fill session date) in calendar days — the existing maximum hold's own
//      calculation ((sTime[s] − lot.holdTimestamp) ÷ 86,400; weekends and holidays count; the entry session has age 0).
//   2. When: only at a regular session's open. At the first session whose age ≥ N the lot exits at that session's
//      OPENING TRADE — the first regular-session minute's opening print (bar 0: every session holds at least one regular
//      minute, so there is no closing-print fallback), with the per-side cost and no stop slippage, REGARDLESS of P&L.
//      Reason 'unconditional maximum hold'. No intraday cap exit; an early-close day is an ordinary session.
//   3. Precedence at that open: the existing rules decide first, unchanged (RC 1/RC 2's RiskExitManager, or the sealed
//      EmergencyExitManager on an emergency book). A decision that the existing rules dictate AT THE OPEN keeps its label
//      and fill: (a) a resting stop gapped through at the open — 'trailing stop gap', 'protective stop gap', 'emergency
//      stop gap' (E4's tie rule and every stress unchanged); a sale already carried from an earlier session ('buffered
//      intraday loss' whose signal precedes the session) fills at the same opening trade and keeps its label too; (b) a due
//      conditional maximum hold below break-even ('maximum hold', its own fill just after the open); (c) otherwise the cap.
//      Any other decision of the existing rules acts later in the session than the opening trade (an intraday stop, a
//      buffered loss signalled in the session) and is pre-empted by the cap.
//   4. After the exit: the ordinary close → onExit path (a profitable cap exit opens the continuation window when the
//      book has one; a losing one feeds the decline gate); no cooldown, no suppression of re-entry.
//   5. Emergency: the emergency stop's active window stays H(s) = holdAt(s) (∞ for a hold-disabled book) — the sealed
//      book is not touched; a cap exit is not an emergency exit and never arms or clears a restriction.
//   6. Pool: a book rule, so funded lots exit exactly as their virtual trades (the allocator is unchanged).
//   7. OFF: this module is never used for an OFF book (src/d1-pools/evaluate.ts runs RC 2's or the sealed runner), so
//      every OFF evaluation is byte-identical by construction; with a cap that never becomes due the cap book equals
//      the existing book (tests).
//
// The book classes are the existing ones (RC 2's RiskShadowBook2, the sealed EmergencyShadowBook), extended — never
// edited — by one override of beginSession (after the existing exit decision) and one of close (the cap log).
import type { Dataset } from '../four-family/data.ts';
import { Tracker } from '../multi-etf-allocator/engine.ts';
import type { BookSettings, VirtualTrade } from '../multi-etf-allocator/shadow.ts';
import {
  type ExitDecision,
  type StrategyParams,
  interestOn,
  priceAt,
  secondsPerDay,
  timeAt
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
import type { RiskExitManager } from '../d1-risk-controls/exit.ts';
import { type D1RiskControls2, canonicalControls2, controlErrors2, isEntryDay } from '../d1-risk-controls-rc2/config.ts';
import { type RcLog2, RiskShadowBook2 } from '../d1-risk-controls-rc2/book.ts';
import { type EmergencyLog, EmergencyShadowBook } from '../d1-gdx-emergency-protection/book.ts';
import { type EmergencyPolicy, canonicalPolicy } from '../d1-gdx-emergency-protection/policy.ts';
import { CAP_REASON, capDaysErrors } from './config.ts';

// ----- the precedence classes at the open -----

// the existing decisions dictated AT THE OPEN (they keep their label and fill; the cap never relabels them)
export const atOpenReasons = ['trailing stop gap', 'protective stop gap', 'emergency stop gap', 'maximum hold'] as const;

export const dictatedAtOpen = (ds: Dataset, s: number, d: ExitDecision) =>
  (atOpenReasons as readonly string[]).includes(d.reason) ||
  (d.reason === 'buffered intraday loss' && d.signalTime < ds.bTime[ds.sBarStart[s]!]!);

// ----- the log (CPU diagnostics; the compact record's cap counters come from the trades, src/d1-hold-cap/evaluate.ts) -----

export interface CapExitLog {
  trade: number; // the virtual trade id
  entrySession: string;
  session: string; // the exit session (the first session with age ≥ days)
  age: number; // calendar days at that session's open (≥ days; more when the day N falls on a weekend or holiday)
  replaced: string | null; // the existing rules' decision of the session that the cap pre-empted (null: none)
  raw: number; // the opening trade (before cost)
  net: number; // the virtual exit's net (after cost and interest)
}

export interface CapLog {
  days: number;
  exits: number; // executed cap exits (virtual; the book never sees funding)
  dueSessions: number; // sessions at whose open a position was open with age ≥ days
  preempted: Record<string, number>; // due sessions whose at-open exit kept its own label (by reason)
  replaced: Record<string, number>; // cap exits that pre-empted a later decision of the same session (by its reason)
  trades: CapExitLog[];
}

export const newCapLog = (days: number): CapLog => ({ days, exits: 0, dueSessions: 0, preempted: {}, replaced: {}, trades: [] });

// ----- the book layer -----

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- TypeScript's mixin rule requires a rest parameter of type any[]
type BookCtor = new (...args: any[]) => RiskShadowBook2;

const capped = <B extends BookCtor>(Base: B) =>
  class CappedBook extends Base {
    capDays = 0; // 0 = OFF (the layer does nothing)
    capLog: CapLog = newCapLog(0);
    private capPending: { decision: ExitDecision; age: number; replaced: string | null } | null = null;

    // the existing decision of the session first (unchanged), then the cap's precedence at the open
    override beginSession(s: number) {
      super.beginSession(s);
      this.capPending = null;

      const pos = this.position;

      if (this.capDays <= 0 || !pos) return;

      const ds = this.ds;
      const age = (ds.sTime[s]! - pos.lot.holdTimestamp) / secondsPerDay;

      if (!(age >= this.capDays)) return;
      this.capLog.dueSessions++;

      const d = pos.decision;

      if (d && dictatedAtOpen(ds, s, d)) {
        this.capLog.preempted[d.reason] = (this.capLog.preempted[d.reason] ?? 0) + 1;
        return;
      }

      const exit = pos.exit as RiskExitManager;
      const interest = interestOn(pos.lot, exit.settings.marginInterestRate, ds.sTime[s]!);
      const decision: ExitDecision = {
        reason: CAP_REASON,
        barIndex: 0,
        price: priceAt(ds, s, 0),
        time: timeAt(ds, s, 0),
        execution: 'opening trade',
        isMaximumHoldDue: d
          ? d.isMaximumHoldDue
          : age >= exit.effectiveHold && pos.lot.shares * ds.sOpen[s]! - pos.lot.investment - interest < 0,
        signalTime: NaN,
        signalPrice: NaN,
        stopPrice: exit.stopPrice,
        stopActive: d ? d.stopActive : exit.isStopActive(pos.lot, s)
      };

      // the position exits at the open: a buffered sale the existing rules would carry or schedule later is void
      exit.pendingSignalTime = NaN;
      exit.pendingSignalPrice = NaN;
      pos.decision = decision;
      this.capPending = { decision, age, replaced: d ? d.reason : null };
    }

    override close(s: number, decision: ExitDecision): VirtualTrade {
      const pending = this.capPending;
      const trade = super.close(s, decision);

      if (decision.reason === CAP_REASON) {
        if (!pending || pending.decision !== decision) throw new Error('a cap exit without its decision');
        this.capLog.exits++;
        if (pending.replaced !== null)
          this.capLog.replaced[pending.replaced] = (this.capLog.replaced[pending.replaced] ?? 0) + 1;
        this.capLog.trades.push({
          trade: trade.id,
          entrySession: this.ds.dates[trade.entryIndex]!,
          session: this.ds.dates[s]!,
          age: pending.age,
          replaced: pending.replaced,
          raw: decision.price,
          net: trade.net
        });
        this.capPending = null;
      }
      return trade;
    }
  };

export const CapShadowBook2 = capped(RiskShadowBook2 as unknown as BookCtor);
export const CapEmergencyShadowBook = capped(EmergencyShadowBook as unknown as BookCtor);

// ----- the book runner: RC 2's runD1BookRc2 (= the sealed runD1BookEmergency) line for line with the capped book -----

export type CapVBook = Omit<import('../d1-risk-controls/book.ts').RiskVBook, 'rc'> & {
  rc: RcLog2;
  em?: EmergencyLog;
  cap: CapLog;
};

export const runD1BookCap = (
  ds: Dataset,
  s0: 'GDX' | 'VGT',
  grid: D1Grid,
  controls: D1RiskControls2 | undefined | null,
  policy: EmergencyPolicy | null,
  days: number,
  opts: { armStart: number; accountingStart: number; endIndex: number; friction?: Friction }
): CapVBook => {
  const id: BookId = bookId('D1', s0);
  const errors = [...(controls ? controlErrors2(id, controls) : []), ...capDaysErrors(`${id}.cap`, days)];

  if (errors.length) throw new Error(`${id}: ${errors.join('; ')}`);

  const canonical = canonicalControls2(controls ?? undefined);
  const h = canonical?.hold;

  if (h?.mode === 'adaptive' && !(h.extendedHoldDays > grid.maximumHoldDays))
    throw new Error(`${id}: extendedHoldDays ${h.extendedHoldDays} must exceed maximumHoldDays ${grid.maximumHoldDays}`);

  const fr = opts.friction ?? baseFriction;
  const params: StrategyParams = d1StrategyParams(s0, grid);
  const settings: BookSettings = {
    notional: economics.notional,
    rate: fr.rate,
    stopFill: fr.stopFill,
    costBps: fr.costBps,
    stopSlippageBps: fr.stopSlippageBps
  };
  const Ctor = (policy ? CapEmergencyShadowBook : CapShadowBook2) as unknown as new (
    ...a: unknown[]
  ) => InstanceType<typeof CapShadowBook2> & Partial<EmergencyShadowBook>;
  const book = policy
    ? new Ctor(s0, ds, params, settings, opts.armStart, canonical, policy)
    : new Ctor(s0, ds, params, settings, opts.armStart, canonical);

  book.capDays = days;
  book.capLog = newCapLog(days);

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
  const emKey = policy ? `${baseKey}|d1gep:${JSON.stringify(canonicalPolicy(policy))}` : baseKey;

  return {
    book: id,
    key: `${emKey}|cap:${days}`,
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
    rc: book.log() as RcLog2,
    ...(policy ? { em: (book as unknown as EmergencyShadowBook).emergencyLog() } : {}),
    cap: book.capLog
  };
};
