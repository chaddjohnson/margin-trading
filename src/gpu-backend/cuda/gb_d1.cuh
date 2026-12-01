// gpu-backend: the D1 book with RC 1 / RC 2 controls — Phase 1's verified device port (src/gpu-phase1/cuda/
// gp1_device.cuh and gp1_kernels.cuh: runD1BookRc2 → RiskShadowBook2 → RiskShadowBook → ShadowBook → EntryMachine /
// ExitManager → RiskExitManager and the entry-day trigger; the decline gate), carried over expression for expression and
// adapted to the v2 output structures (gb.h). One GPU thread per (candidate, D1 book).
#pragma once
#include "gb_common.cuh"

struct D1Params {  // the CPU's StrategyParams doubles + the book settings + resolved RC 2 controls
  double X, Y, tsp, hold, buffer, pullback, costBps, rate, slipBps;
  int L, W, stopTenths, entryDay, holdMode, extHold, progTenths, gateOn, gateK, gateR, gateC, armStart, stopFill;
  // RC 3 (src/d1-risk-controls-rc3): rc3 = the book carries an RC 3 control (else every RC 2 path is taken unchanged)
  int rc3, declOn, declL, declQ, declK, declRef, declEntryDay, earlyOn, earlyE, earlyN, earlyEntryDay;
  int reOn, reSev, reMethod, reD, reU, reUp, reSma, reCool, reMax;
  int declVolMethod, declVolN, declVolZ;  // T1V: 0 none / 1 ret / 2 atr; n sessions; z tenths of σ
};

struct D1State {
  // EntryMachine
  bool setupActive; int setupKind; double setupRefHigh, setupTrailingLow, setupReboundTrigger;
  bool pending; bool contActive; double contHigh; int contStart; int setups;
  // ShadowBook
  bool orderActive; int orderFillBar; double orderDecisionTime; int orderTrade; double orderRefHigh;
  bool posActive; int posTrade, posEntryS; double posRefHigh; Decision posDecision;
  bool positionAtStart, exitedThisSession;
  // the lot (LotState)
  double lotEntryPrice, lotShares, lotInvestment, lotEntryTs, lotHoldTs, lotEntryRaw;
  // ExitManager / RiskExitManager
  double postEntryHigh, postEntryLow, stopPrice, pendingSignalTime, pendingSignalPrice;
  int stopActiveSessions, stopFirstActiveIndex;
  bool hasProt; double protLevel; double holdBase, holdExt, progressPrice; int extendedFrom; double effectiveHold, paramsHold;
  bool entryDayDecisionLive;  // posDecision is the RC 2 entry-day decision
  // DeclineGate
  bool epActive; double epRefHigh, epLow; int epLosses, epBlockedFrom, epRefusalS;
  int episodes, blocks, blockedSessions, blockedMinutes;
  // counters
  int protectiveExits, protectiveGapExits, maximumHoldExits, adaptiveExtensions, entryDayExits;
  // RC 3: the RC 1 protective level (the early stop folds into st.protLevel per session), the early level, a decline
  // exit carried to the next opening trade, the post-loss restriction and the counters
  bool hasProtBase; double protBase, earlyLevel, declPendingTime;
  bool plrActive; int plrExitS, plrUp, plrRefusalS; double plrExitT, plrExitRaw, plrLow;
  int declineExits, earlyExits, earlyGapExits, reArms, reBlockedSessions, reBlockedMinutes;
  int nTrades;
  double realized;
  int status, errInfo;
};

__device__ __forceinline__ void fail(D1State& st, int code, int info) { if (st.status == C_OK) { st.status = code; st.errInfo = info; } }

__device__ __forceinline__ double interestOn(const D1State& st, double rate, double sessionTime) {
  return st.lotInvestment * rate * ((sessionTime - st.lotEntryTs) / SPY);
}

// ExitManager.evaluate (strategy.ts) with the effective hold in st.paramsHold
__device__ Decision exitEvaluate(const DevSym& d, D1State& st, const D1Params& p, int s) {
  const double sTimeS = LD(d.sTime + s);
  const double interest = interestOn(st, p.rate, sTimeS);
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  const double stopPrice = st.stopPrice;
  const double sOpenS = LD(d.sOpen + s);
  const bool active = st.lotShares * stopPrice - st.lotInvestment - interest > 0;  // stopPolicy 'net'

  if (active) {
    if (st.stopFirstActiveIndex < 0) st.stopFirstActiveIndex = s;
    st.stopActiveSessions++;
  }

  const double daysHeld = (sTimeS - st.lotHoldTs) / SPD;
  const double maximumHoldDays = st.paramsHold;
  const bool isMaximumHoldDue = daysHeld >= maximumHoldDays && st.lotShares * sOpenS - st.lotInvestment - interest < 0;
  const double pendingTime = st.pendingSignalTime;

  st.pendingSignalTime = NAN;
  st.pendingSignalPrice = NAN;

  if (active && sOpenS <= stopPrice) return mkDecision(RS_TSTOP_GAP, 0, sOpenS, timeAt(d, s, 0));

  if (!isnan(pendingTime)) {
    const int k = firstTradeAfterDecision(d, s, pendingTime);
    if (k >= 0) {
      Decision x = mkDecision(RS_BUFFER, k, priceAt(d, s, k), timeAt(d, s, k));
      x.signalTime = pendingTime;
      return x;
    }
  }

  if (isMaximumHoldDue) {
    const int k = firstTradeFrom(d, s, LD(d.bTime + start) + SPM);
    return k < 0 ? noDecision() : mkDecision(RS_MAXHOLD, k, priceAt(d, s, k), timeAt(d, s, k));
  }

  Decision stopExit = noDecision();
  int stopIndex = -1;

  if (active) {
    for (int k = 0; k < count; k++) {
      const double o = LD(d.bOpen + start + k);
      if (o <= stopPrice) {
        stopIndex = k;
        stopExit = mkDecision(RS_TSTOP, k, o, timeAt(d, s, k));
        break;
      }
      if (LD(d.bLow + start + k) <= stopPrice) {
        stopIndex = k;
        if (p.stopFill == 0) stopExit = mkDecision(RS_TSTOP, k, stopPrice, timeAt(d, s, k));
        else {
          const int next = firstTradeFrom(d, s, LD(d.bTime + start + k) + SPM);
          stopExit = next >= 0 ? mkDecision(RS_TSTOP, next, priceAt(d, s, next), timeAt(d, s, next))
                               : mkDecision(RS_TSTOP, k, LD(d.bClose + start + k), LD(d.bTime + start + k));
        }
        break;
      }
    }
  }

  if (daysHeld < maximumHoldDays) return stopExit;

  const double threshold = -st.lotInvestment * p.buffer;
  int signalBar = -1;

  for (int k = 0; k < count; k++)
    if (st.lotShares * LD(d.bClose + start + k) - st.lotInvestment - interest <= threshold) { signalBar = k; break; }

  if (signalBar < 0) return stopExit;

  if (stopExit.valid && stopIndex >= 0 &&
      (stopIndex <= signalBar || (stopIndex == signalBar + 1 && LD(d.bOpen + start + stopIndex) <= stopPrice)))
    return stopExit;

  const double decisionTime = LD(d.bTime + start + signalBar) + SPM;
  const int k = firstTradeAfterDecision(d, s, decisionTime);

  if (k < 0) {
    st.pendingSignalTime = decisionTime;
    st.pendingSignalPrice = LD(d.bClose + start + signalBar);
    return noDecision();
  }

  Decision x = mkDecision(RS_BUFFER, k, priceAt(d, s, k), timeAt(d, s, k));
  x.signalTime = decisionTime;
  return x;
}

struct Trigger {
  bool valid;
  int kind;  // 0 gap, 1 open, 2 low
  int triggerK, barIndex;
  double price, time;
};

// protectiveTrigger (d1-risk-controls/exit.ts)
__device__ Trigger protectiveTrigger(const DevSym& d, int s, double level, int stopFill) {
  Trigger t; t.valid = false;
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  const double sOpenS = LD(d.sOpen + s);

  if (sOpenS <= level) { t.valid = true; t.kind = 0; t.triggerK = 0; t.barIndex = 0; t.price = sOpenS; t.time = timeAt(d, s, 0); return t; }

  for (int k = 0; k < count; k++) {
    const double o = LD(d.bOpen + start + k);
    if (o <= level) { t.valid = true; t.kind = 1; t.triggerK = k; t.barIndex = k; t.price = o; t.time = timeAt(d, s, k); return t; }
    if (LD(d.bLow + start + k) <= level) {
      t.valid = true; t.kind = 2; t.triggerK = k;
      if (stopFill == 0) { t.barIndex = k; t.price = level; t.time = timeAt(d, s, k); return t; }
      const int next = firstTradeFrom(d, s, LD(d.bTime + start + k) + SPM);
      if (next >= 0) { t.barIndex = next; t.price = priceAt(d, s, next); t.time = timeAt(d, s, next); }
      else { t.barIndex = k; t.price = LD(d.bClose + start + k); t.time = LD(d.bTime + start + k); }
      return t;
    }
  }
  return t;
}

// entryDayTrigger (d1-risk-controls-rc2/exit.ts)
__device__ Trigger entryDayTrigger(const DevSym& d, D1State& st, int s, int fillK, double level, int stopFill) {
  Trigger t; t.valid = false;
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);

  if (fillK < 0 || fillK >= count) return t;
  if (!(level < LD(d.bOpen + start + fillK))) { fail(st, C_ENTRY_DAY_LEVEL, s); return t; }

  for (int k = fillK; k < count; k++) {
    const double o = LD(d.bOpen + start + k);
    if (k > fillK && o <= level) { t.valid = true; t.kind = 1; t.triggerK = k; t.barIndex = k; t.price = o; t.time = LD(d.bTime + start + k); return t; }
    if (LD(d.bLow + start + k) <= level) {
      t.valid = true; t.kind = 2; t.triggerK = k;
      if (stopFill == 0) { t.barIndex = k; t.price = level; t.time = LD(d.bTime + start + k); return t; }
      const int next = firstTradeFrom(d, s, LD(d.bTime + start + k) + SPM);
      if (next >= 0) { t.barIndex = next; t.price = priceAt(d, s, next); t.time = timeAt(d, s, next); }
      else { t.barIndex = k; t.price = LD(d.bClose + start + k); t.time = LD(d.bTime + start + k); }
      return t;
    }
  }
  return t;
}

__device__ int firstReach(const DevSym& d, int s, double level) {
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  for (int k = 0; k < count; k++)
    if (LD(d.bOpen + start + k) <= level || LD(d.bLow + start + k) <= level) return k;
  return -1;
}

__device__ int indexOfTime(const DevSym& d, int s, double t) {
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  for (int k = 0; k < count; k++)
    if (LD(d.bTime + start + k) == t) return k;
  return -1;
}

// RiskExitManager.evaluate (d1-risk-controls/exit.ts)
__device__ Decision riskEvaluate(const DevSym& d, D1State& st, const D1Params& p, int s) {
  double hold;
  if (p.holdMode == 0) hold = st.holdBase;
  else if (p.holdMode == 1) hold = INFINITY;
  else {
    if (st.extendedFrom < 0 && st.postEntryHigh >= st.progressPrice) st.extendedFrom = s;
    hold = st.extendedFrom >= 0 ? st.holdExt : st.holdBase;
  }
  st.effectiveHold = hold;
  st.paramsHold = hold;

  const Decision legacy = exitEvaluate(d, st, p, s);

  if (!st.hasProt) return legacy;

  const Trigger tr = protectiveTrigger(d, s, st.protLevel, p.stopFill);

  if (!tr.valid) return legacy;

  const int start = LD(d.sBarStart + s);
  Decision prot = mkDecision(tr.kind == 0 ? RS_PROT_GAP : RS_PROT, tr.barIndex, tr.price, tr.time);
  // protective(): a buffered sale carried by the legacy decision is void

  if (legacy.valid && legacy.reason == RS_TSTOP_GAP) return legacy;
  if (tr.kind == 0) { st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN; return prot; }

  if (!legacy.valid) {
    if (!isnan(st.pendingSignalTime)) {
      const int kS = indexOfTime(d, s, st.pendingSignalTime - SPM);
      if (kS < 0) { fail(st, C_CARRIED_SALE_MINUTE, s); return noDecision(); }
      if (tr.triggerK <= kS || (tr.triggerK == kS + 1 && tr.kind == 1)) { st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN; return prot; }
      return noDecision();
    }
    st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN;
    return prot;
  }

  switch (legacy.reason) {
    case RS_BUFFER: {
      if (legacy.signalTime < LD(d.bTime + start)) return legacy;
      const int kS = indexOfTime(d, s, legacy.signalTime - SPM);
      if (kS < 0) { fail(st, C_CARRIED_SALE_MINUTE, s); return noDecision(); }
      if (tr.triggerK <= kS || (tr.triggerK == kS + 1 && tr.kind == 1)) { st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN; return prot; }
      return legacy;
    }
    case RS_MAXHOLD:
      if (tr.triggerK < legacy.barIndex) { st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN; return prot; }
      return legacy;
    case RS_TSTOP: {
      const int kT = firstReach(d, s, st.stopPrice);
      if (kT >= 0 && tr.triggerK < kT) { st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN; return prot; }
      return legacy;
    }
    default:
      fail(st, C_UNEXPECTED_EXIT, legacy.reason);
      return noDecision();
  }
}

__device__ __forceinline__ double refHighAt(const DevSym& d, int L, int s) { return LD(d.refHigh + (size_t)(L - 1) * d.S + s); }


// ===== RC 3 (src/d1-risk-controls-rc3/book.ts) =====

__device__ __forceinline__ bool isGapReason(int r) { return r == RS_TSTOP_GAP || r == RS_PROT_GAP || r == RS_EARLY_GAP; }

struct DTrig {
  bool valid, volError;  // volError: T1V's estimate is non-finite after the warm-up (fail closed: C_VOL_ESTIMATE)
  int kA, kF;
  double decisionTime;
};

// declineTrigger: the first completed minute k ≥ fromK of session s with 1 − P/E ≥ L/1000 and 1 − P/R ≥ Q/1000
__device__ DTrig declineTrigger(const DevSym& d, int s, int eS, double E, const D1Params& p, int fromK) {
  DTrig t; t.valid = false; t.volError = false; t.kA = -1; t.kF = -1; t.decisionTime = NAN;
  const int r = s - p.declK;
  double R;
  if (p.declRef == 2) {
    if (r < 0) return t;
    R = LD(d.sClose + r);
  } else if (r >= eS) R = LD(d.sClose + r);
  else if (p.declRef == 0) R = E;
  else return t;
  // the window threshold: raw A1's Q/1000, or T1V's max((z × σ_d × √k) / 10, 0.01) (book.ts volEstimate/volThreshold:
  // sessions s − n … s − 1 and the close of s − n − 1, ascending, one accumulator; no trigger during the warm-up)
  double thr;
  if (p.declVolMethod != 0) {
    if (s - p.declVolN - 1 < 0) return t;
    double acc = 0;
    for (int j = s - p.declVolN; j <= s - 1; j++) {
      const double c0 = LD(d.sClose + j - 1);
      if (p.declVolMethod == 1) {
        const double r = LD(d.sClose + j) / c0 - 1;
        acc = acc + r * r;
      } else acc = acc + (jsmax(LD(d.sHigh + j), c0) - jsmin(LD(d.sLow + j), c0)) / c0;
    }
    const double sd = p.declVolMethod == 1 ? sqrt(acc / p.declVolN) : acc / p.declVolN;
    if (!isfinite(sd) || sd < 0) { t.volError = true; return t; }
    thr = jsmax(((double)p.declVolZ * sd * sqrt((double)p.declK)) / 10, 0.01);
  } else thr = (double)p.declQ / 1000;
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  for (int k = fromK; k < count; k++) {
    const double P = LD(d.bClose + start + k);
    const double entryLoss = 1 - P / E;
    const double windowDecline = 1 - P / R;
    if (entryLoss >= (double)p.declL / 1000 && windowDecline >= thr) {
      t.valid = true; t.kA = k; t.decisionTime = LD(d.bTime + start + k) + SPM;
      t.kF = firstTradeAfterDecision(d, s, t.decisionTime);
      return t;
    }
  }
  return t;
}

// firstReach with the kind: k and whether it is reached by that minute's opening print
__device__ int firstReachKind(const DevSym& d, int s, double level, bool& viaOpen) {
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  viaOpen = false;
  for (int k = 0; k < count; k++) {
    if (LD(d.bOpen + start + k) <= level) { viaOpen = true; return k; }
    if (LD(d.bLow + start + k) <= level) return k;
  }
  return -1;
}

__device__ __forceinline__ bool stopWins(int kT, bool viaOpen, int kA) { return kT >= 0 && (kT <= kA || (kT == kA + 1 && viaOpen)); }

// RiskExitManager3.declineDecision (the position exits at bar k; a legacy buffered sale left pending is void)
__device__ __forceinline__ Decision declineDecision(const DevSym& d, D1State& st, int s, int k) {
  st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN;
  return mkDecision(RS_DECLINE, k, priceAt(d, s, k), timeAt(d, s, k));
}

// RiskExitManager3.evaluate
__device__ Decision riskEvaluate3(const DevSym& d, D1State& st, const D1Params& p, int s) {
  // the effective protective level of session s (the early stop folded in)
  bool earlyBinding = false;
  {
    const int age = s - st.posEntryS;
    const bool earlyActive = p.earlyOn && age >= 1 && age <= p.earlyN;
    if (!earlyActive) { st.hasProt = st.hasProtBase; st.protLevel = st.protBase; }
    else if (!st.hasProtBase || st.earlyLevel > st.protBase) { st.hasProt = true; st.protLevel = st.earlyLevel; earlyBinding = true; }
    else { st.hasProt = true; st.protLevel = st.protBase; }
  }
  const double carried = st.declPendingTime;
  st.declPendingTime = NAN;

  Decision dd = riskEvaluate(d, st, p, s);
  if (st.status != C_OK) return noDecision();
  if (dd.valid && earlyBinding && (dd.reason == RS_PROT || dd.reason == RS_PROT_GAP)) dd.reason = dd.reason == RS_PROT_GAP ? RS_EARLY_GAP : RS_EARLY;

  const int start = LD(d.sBarStart + s);

  // 1. a decline exit carried from an earlier session
  if (!isnan(carried)) {
    if (dd.valid && isGapReason(dd.reason)) return dd;
    if (dd.valid && dd.reason == RS_BUFFER && dd.signalTime < LD(d.bTime + start) && dd.signalTime <= carried) return dd;
    const int k = firstTradeAfterDecision(d, s, carried);
    if (k < 0) { st.declPendingTime = carried; return dd; }
    return declineDecision(d, st, s, k);
  }

  if (!p.declOn) return dd;

  const DTrig a = declineTrigger(d, s, st.posEntryS, st.lotEntryRaw, p, 0);
  if (a.volError) { fail(st, C_VOL_ESTIMATE, s); return noDecision(); }
  if (!a.valid) return dd;

  // take(): the decline exit (or its carry)
#define RC3_TAKE() \
  do { \
    if (a.kF < 0) { st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN; st.declPendingTime = a.decisionTime; return noDecision(); } \
    return declineDecision(d, st, s, a.kF); \
  } while (0)

  if (!dd.valid) {
    if (!isnan(st.pendingSignalTime)) {
      const int kS = indexOfTime(d, s, st.pendingSignalTime - SPM);
      if (kS < 0) { fail(st, C_CARRIED_SALE_MINUTE, s); return noDecision(); }
      if (a.kA < kS) RC3_TAKE();
      return noDecision();
    }
    RC3_TAKE();
  }

  if (isGapReason(dd.reason)) return dd;

  switch (dd.reason) {
    case RS_BUFFER: {
      if (dd.signalTime < LD(d.bTime + start)) return dd;
      const int kS = indexOfTime(d, s, dd.signalTime - SPM);
      if (kS < 0) { fail(st, C_CARRIED_SALE_MINUTE, s); return noDecision(); }
      if (a.kA < kS) RC3_TAKE();
      return dd;
    }
    case RS_MAXHOLD:
      if (a.kF >= 0 && a.kF < dd.barIndex) RC3_TAKE();
      return dd;
    case RS_TSTOP: {
      bool viaOpen;
      const int kT = firstReachKind(d, s, st.stopPrice, viaOpen);
      if (stopWins(kT, viaOpen, a.kA)) return dd;
      RC3_TAKE();
    }
    case RS_PROT:
    case RS_EARLY: {
      const Trigger tr = protectiveTrigger(d, s, st.protLevel, p.stopFill);
      if (stopWins(tr.triggerK, tr.kind == 1, a.kA)) return dd;
      RC3_TAKE();
    }
    default:
      fail(st, C_UNEXPECTED_EXIT, dd.reason);
      return noDecision();
  }
#undef RC3_TAKE
}

// RiskShadowBook3.open: the entry-session decision (entry-day price stops at max(levels), the entry-day decline exit)
__device__ void rc3EntrySession(const DevSym& d, D1State& st, const D1Params& p, int s, int k, double sTimeS) {
  const bool pOn = p.entryDay && st.hasProtBase;
  const bool eOn = p.earlyOn && p.earlyEntryDay;
  bool hasLevel = pOn || eOn;
  double level = NAN;
  bool earlyBinding = false;
  if (pOn && eOn) { level = jsmax(st.protBase, st.earlyLevel); earlyBinding = st.earlyLevel > st.protBase; }
  else if (pOn) level = st.protBase;
  else if (eOn) { level = st.earlyLevel; earlyBinding = true; }

  Trigger tr; tr.valid = false;
  if (hasLevel) {
    tr = entryDayTrigger(d, st, s, k, level, p.stopFill);
    if (st.status != C_OK) return;
  }
  const int count = LD(d.sBarCount + s);
  DTrig a; a.valid = false; a.volError = false;
  if (p.declOn && p.declEntryDay && p.declRef != 1) a = declineTrigger(d, s, s, st.lotEntryRaw, p, k < count ? k : count);
  if (a.volError) { fail(st, C_VOL_ESTIMATE, s); return; }

  if (!tr.valid && !a.valid) return;
  if (interestOn(st, p.rate, sTimeS) != 0) fail(st, C_ENTRY_DAY_INTEREST, s);

  if (tr.valid && (!a.valid || stopWins(tr.triggerK, tr.kind == 1, a.kA))) {
    st.posDecision = mkDecision(earlyBinding ? RS_EARLY : RS_PROT, tr.barIndex, tr.price, tr.time);
    st.entryDayDecisionLive = true;
    return;
  }
  if (a.kF < 0) { st.declPendingTime = a.decisionTime; return; }
  st.posDecision = mkDecision(RS_DECLINE, a.kF, priceAt(d, s, a.kF), timeAt(d, s, a.kF));
  st.entryDayDecisionLive = true;
}

// RiskShadowBook3.afterSession: the restriction's close-based releases (after RC 1's close update)
__device__ void plrAfterClose(const DevSym& d, D1State& st, const D1Params& p, int s) {
  if (!st.plrActive || s < st.plrExitS) return;
  const double c = LD(d.sClose + s);
  if (s > st.plrExitS) st.plrUp = c > LD(d.sClose + s - 1) ? st.plrUp + 1 : 0;
  switch (p.reMethod) {
    case 0:
    case 3:
      if (c >= st.plrLow * (1 + (double)p.reU / 1000)) { st.plrActive = false; return; }
      break;
    case 1:
      if (st.plrUp >= p.reUp) { st.plrActive = false; return; }
      break;
    case 2: {
      const int n = p.reSma;
      if (s - n + 1 >= 0) {
        double sum = 0;
        for (int j = s - n + 1; j <= s; j++) sum += LD(d.sClose + j);
        if (c > sum / n) { st.plrActive = false; return; }
      }
      break;
    }
    case 4:
      if (s - st.plrExitS >= p.reCool) { st.plrActive = false; return; }
      break;
  }
  if (p.reMax >= 0 && s - st.plrExitS >= p.reMax) st.plrActive = false;
}

// ShadowBook.markAt
__device__ __forceinline__ double markAt(const D1State& st, const D1Params& p, double price, double sessionTime) {
  return st.posActive ? st.lotShares * price - st.lotInvestment - interestOn(st, p.rate, sessionTime) : 0.0;
}

// EntryMachine.armingKind: 0 none, 1 deep, 2 continuation
__device__ __forceinline__ int armingKind(const DevSym& d, const D1State& st, const D1Params& p, int s, double close) {
  if (s < p.armStart) return 0;
  const double recentHigh = refHighAt(d, p.L, s);
  if (s >= p.L && 1 - close / recentHigh >= p.X) return 1;
  const bool contOpen = st.contActive && s > st.contStart && s - st.contStart <= p.W;  // postExit is true for D1
  if (contOpen && close <= st.contHigh * (1 - p.pullback)) return 2;
  return 0;
}

// DeclineGate.onExit
__device__ void gateOnExit(D1State& st, const D1Params& p, int s, double net, double refHigh) {
  if (net > 0) {
    if (st.epActive && st.epBlockedFrom >= 0) { fail(st, C_PROFITABLE_WHILE_BLOCKED, s); return; }
    if (st.epActive) st.epActive = false;  // end: 'profitable exit'
    return;
  }
  if (!st.epActive) {
    st.epActive = true; st.epRefHigh = refHigh; st.epLow = INFINITY; st.epLosses = 1; st.epBlockedFrom = -1; st.epRefusalS = -1;
    st.episodes++;
  } else st.epLosses++;
  if (st.epLosses >= p.gateK && st.epBlockedFrom < 0) { st.epBlockedFrom = s; st.blocks++; }
}

// DeclineGate.afterClose
__device__ void gateAfterClose(const DevSym& d, D1State& st, const D1Params& p, int s) {
  if (!st.epActive) return;
  const double close = LD(d.sClose + s);
  st.epLow = jsmin(st.epLow, close);
  const double level = st.epLow + ((double)p.gateR / 1000) * (st.epRefHigh - st.epLow);
  if (close >= level) st.epActive = false;                                                        // 'recovery'
  else if (st.epBlockedFrom >= 0 && s - st.epBlockedFrom >= p.gateC) st.epActive = false;           // 'block expired'
}

__device__ __forceinline__ bool gateBlocked(const D1State& st) { return st.epActive && st.epBlockedFrom >= 0; }

struct D1Out {
  GbTrade* trades;  // [tradeCap]
  int tradeCap;
};

// The scheduled exit at bar k executes (runner close → RC 2 / RC 1 / ShadowBook close).
__device__ void d1Close(const DevSym& d, D1State& st, const D1Params& p, D1Out& o, int s, int k) {
  if (!(st.posActive && st.posDecision.valid && st.posDecision.barIndex == k)) return;

  const Decision dec = st.posDecision;
  const bool entryDay = st.entryDayDecisionLive;
  // ShadowBook.close
  const bool isStop = dec.reason == RS_TSTOP || dec.reason == RS_TSTOP_GAP;
  double price = dec.price * (1 - p.costBps / 10000) * (1 - (isStop ? p.slipBps / 10000 : 0));
  const double interest = interestOn(st, p.rate, LD(d.sTime + s));
  double proceeds = st.lotShares * price;
  double net = proceeds - st.lotInvestment - interest;
  const int ti = st.posTrade;

  st.posActive = false;
  st.exitedThisSession = true;
  // machine.onExit(s, decision.price, trade.net) — the pre-slippage net
  if (net > 0) { st.contActive = true; st.contHigh = dec.price; st.contStart = s; }

  // RiskShadowBook.close: slippage on protective fills
  const bool protective = dec.reason == RS_PROT || dec.reason == RS_PROT_GAP;
  if (protective && p.slipBps != 0) {
    if (net > 0) fail(st, C_PROFITABLE_PROTECTIVE, s);
    price = dec.price * (1 - p.costBps / 10000) * (1 - p.slipBps / 10000);
    proceeds = st.lotShares * price;
    net = proceeds - st.lotInvestment - interest;
  }
  if (protective) {
    st.protectiveExits++;
    if (dec.reason == RS_PROT_GAP) st.protectiveGapExits++;
  }
  if (dec.reason == RS_MAXHOLD) st.maximumHoldExits++;
  if (st.extendedFrom >= 0) st.adaptiveExtensions++;
  if (p.gateOn) gateOnExit(st, p, s, net, st.posRefHigh);
  if (entryDay) { st.entryDayExits++; st.entryDayDecisionLive = false; }
  // RiskShadowBook3.close
  if (p.rc3) {
    const bool early = dec.reason == RS_EARLY || dec.reason == RS_EARLY_GAP;
    if (early && p.slipBps != 0) {
      if (net > 0) fail(st, C_PROFITABLE_EARLY, s);
      price = dec.price * (1 - p.costBps / 10000) * (1 - p.slipBps / 10000);
      proceeds = st.lotShares * price;
      net = proceeds - st.lotInvestment - interest;
    }
    if (early) { st.earlyExits++; if (dec.reason == RS_EARLY_GAP) st.earlyGapExits++; }
    if (dec.reason == RS_DECLINE) st.declineExits++;
    if (p.reOn && net <= -((double)p.reSev / 1000) * 100000.0) {
      st.reArms++;
      st.plrActive = true; st.plrExitS = s; st.plrExitT = dec.time; st.plrExitRaw = dec.price; st.plrLow = dec.price; st.plrUp = 0;
    }
  }

  // runner close: the virtual fill
  if (ti < o.tradeCap) {
    GbTrade& v = o.trades[ti];
    GbFill& f = v.fills[0];
    f.s = s; f.k = dec.barIndex; f.t = dec.time; f.raw = dec.price; f.price = price; f.partial = 0; f.f = 1; f.reason = dec.reason;
    v.nFills = 1;
    v.vNet = net;
    v.vInterest = interest;
  }
  st.realized += net;
}

// The order fills at bar k (runner fill → RC 2 / RC 1 / ShadowBook open). Returns whether it filled.
__device__ bool d1Fill(const DevSym& d, D1State& st, const D1Params& p, D1Out& o, int s, int k) {
  if (!(st.orderActive && st.orderFillBar == k)) return false;

  const double raw = priceAt(d, s, k);
#ifdef GB_TEST_PERTURB
  const double price = raw * (1 + p.costBps / 10000) * (1 + 1e-12);  // TEST BUILD ONLY: a deliberately wrong kernel (the parity mini-set must refuse it)
#else
  const double price = raw * (1 + p.costBps / 10000);
#endif
  const double shares = 100000.0 / price;
  const double sTimeS = LD(d.sTime + s);

  st.lotEntryPrice = price; st.lotShares = shares; st.lotInvestment = 100000.0; st.lotEntryTs = sTimeS; st.lotHoldTs = sTimeS; st.lotEntryRaw = raw;

  // ExitManager.onEntry(lot, s, k, raw)
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  double high = jsmax(raw, LD(d.sClose + s));
  double low = jsmin(raw, LD(d.sClose + s));
  for (int j = k; j < count; j++) { high = jsmax(high, LD(d.bHigh + start + j)); low = jsmin(low, LD(d.bLow + start + j)); }
  st.postEntryHigh = high; st.postEntryLow = low;
  st.stopPrice = high * (1 - p.tsp);
  st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN;
  st.stopActiveSessions = 0; st.stopFirstActiveIndex = -1;

  // RiskShadowBook.open: the policy
  st.hasProt = p.stopTenths >= 0;
  st.protLevel = st.hasProt ? raw * (1 - (double)p.stopTenths / 1000) : NAN;
  st.holdBase = p.hold; st.holdExt = (double)p.extHold;
  st.progressPrice = p.holdMode == 2 ? raw * (1 + (double)p.progTenths / 1000) : NAN;
  st.extendedFrom = -1; st.effectiveHold = NAN;

  const int ti = st.orderTrade;
  st.posActive = true; st.posTrade = ti; st.posEntryS = s; st.posRefHigh = st.orderRefHigh; st.posDecision = noDecision();
  st.orderActive = false;
  st.setupActive = false; st.pending = false;  // machine.clearSetup('filled')
  st.entryDayDecisionLive = false;

  if (ti < o.tradeCap) {
    GbTrade& v = o.trades[ti];
    v.eS = s; v.eK = k; v.eT = timeAt(d, s, k); v.eRaw = raw; v.ePrice = price;
  }

  // RiskShadowBook3.open (an RC 3 book): the RC 1 level kept apart, the early level, then the entry-session decision
  if (p.rc3) {
    st.hasProtBase = st.hasProt; st.protBase = st.protLevel;
    st.earlyLevel = p.earlyOn ? raw * (1 - (double)p.earlyE / 1000) : NAN;
    st.declPendingTime = NAN;
    rc3EntrySession(d, st, p, s, k, sTimeS);
    return true;
  }

  // RiskShadowBook2.open: the entry-day trigger
  if (p.entryDay && st.hasProt) {
    const Trigger tr = entryDayTrigger(d, st, s, k, st.protLevel, p.stopFill);
    if (tr.valid) {
      if (interestOn(st, p.rate, sTimeS) != 0) fail(st, C_ENTRY_DAY_INTEREST, s);
      st.posDecision = mkDecision(RS_PROT, tr.barIndex, tr.price, tr.time);
      st.entryDayDecisionLive = true;
    }
  }
  return true;
}

// ShadowBook.processBar → EntryMachine.processBar (with RiskShadowBook's gate refusal). Returns 1 on a signal.
__device__ bool d1ProcessBar(const DevSym& d, D1State& st, const D1Params& p, int s, int k, double& decisionTime, double& decisionPrice) {
  // RiskShadowBook3.processBar: the post-loss restriction first (its running low counts every bar after the exit)
  if (p.rc3 && st.plrActive) {
    const int b3 = LD(d.sBarStart + s) + k;
    const double t3 = LD(d.bTime + b3);
    if (t3 >= st.plrExitT) {
      const double lo = LD(d.bLow + b3);
      if (lo < st.plrLow) st.plrLow = lo;
      if (p.reMethod == 0 && LD(d.bClose + b3) <= st.plrExitRaw * (1 - (double)p.reD / 1000)) st.plrActive = false;  // 'deeper'
    }
    if (st.plrActive && !st.positionAtStart && !st.exitedThisSession && !st.orderActive && !st.posActive) {
      if (st.setupActive || st.contActive) { fail(st, C_REENTRY_STATE, s); return false; }
      const int kind = armingKind(d, st, p, s, LD(d.bClose + b3));
      if (kind) {
        st.reBlockedMinutes++;
        if (st.plrRefusalS != s) { st.plrRefusalS = s; st.reBlockedSessions++; }
      }
      return false;
    }
  }

  if (st.positionAtStart || st.exitedThisSession || st.orderActive || st.posActive) return false;

  const int b = LD(d.sBarStart + s) + k;
  const double close = LD(d.bClose + b);

  if (p.gateOn && gateBlocked(st)) {
    if (st.setupActive || st.contActive) { fail(st, C_GATE_STATE, s); return false; }
    const int kind = armingKind(d, st, p, s, close);
    if (kind) {
      st.blockedMinutes++;
      if (st.epRefusalS != s) { st.epRefusalS = s; st.blockedSessions++; }
    }
    return false;
  }

  if (!st.setupActive) {
    const int kind = armingKind(d, st, p, s, close);
    if (!kind) return false;
    st.setups++;
    st.setupActive = true; st.setupKind = kind;
    st.setupRefHigh = refHighAt(d, p.L, s);
    st.setupTrailingLow = close;
    st.setupReboundTrigger = close * (1 + p.Y);
    st.contActive = false;  // any arming ends the continuation window
    return false;
  }

  const double low = LD(d.bLow + b);
  if (low < st.setupTrailingLow) st.setupTrailingLow = low;
  st.setupReboundTrigger = st.setupTrailingLow * (1 + p.Y);
  if (close < st.setupReboundTrigger) return false;
  decisionTime = LD(d.bTime + b) + SPM;
  decisionPrice = close;
  return true;
}

// The receipt counter `executed` counts the (candidate, book) threads that ran a D1 book to its end on this device.
__global__ void d1Kernel(DevData data, const GbCandIn* __restrict__ cands, int nCand, GbTrade* tradesAll, int tradeCap,
                         GbCandOut* outs, int endIndex, unsigned* executed) {
  const int c = blockIdx.x * blockDim.x + threadIdx.x;
  const int b = blockIdx.y;  // 0 = D1:GDX, 1 = D1:VGT
  if (c >= nCand) return;

  const GbD1In in = cands[c].d1[b];
  GbBookOut& bo = outs[c].book[b];

  if (!in.enabled) { bo.nTrades = 0; bo.signals = 0; bo.firstDS = -1; bo.status = C_OK; bo.errInfo = 0; return; }

  const DevSym& d = data.sym[b];
  D1Params p;
  p.X = in.X; p.Y = in.Y; p.tsp = in.tsp; p.hold = in.hold; p.buffer = in.buffer; p.pullback = in.pullback;
  p.costBps = in.costBps; p.rate = in.rate; p.slipBps = in.slipBps; p.L = in.L; p.W = in.W; p.stopTenths = in.stopTenths;
  p.entryDay = in.entryDay; p.holdMode = in.holdMode; p.extHold = in.extHold; p.progTenths = in.progTenths; p.gateOn = in.gateOn;
  p.gateK = in.gateK; p.gateR = in.gateR; p.gateC = in.gateC; p.armStart = in.armStart; p.stopFill = in.stopFill;
  p.declOn = in.declOn; p.declL = in.declL; p.declQ = in.declQ; p.declK = in.declK; p.declRef = in.declRef; p.declEntryDay = in.declEntryDay;
  p.earlyOn = in.earlyOn; p.earlyE = in.earlyE; p.earlyN = in.earlyN; p.earlyEntryDay = in.earlyEntryDay;
  p.reOn = in.reOn; p.reSev = in.reSev; p.reMethod = in.reMethod; p.reD = in.reD; p.reU = in.reU; p.reUp = in.reUp; p.reSma = in.reSma;
  p.reCool = in.reCool; p.reMax = in.reMax;
  p.declVolMethod = in.declVolMethod; p.declVolN = in.declVolN; p.declVolZ = in.declVolZ;
  p.rc3 = p.declOn || p.earlyOn || p.reOn;

  D1State st;
  memset(&st, 0, sizeof(st));
  st.posDecision = noDecision();
  st.pendingSignalTime = NAN; st.pendingSignalPrice = NAN;
  st.epRefusalS = -1;
  st.declPendingTime = NAN; st.plrRefusalS = -1; st.protBase = NAN; st.earlyLevel = NAN;
  st.status = C_OK;

  if (p.L < 1 || p.L > d.maxL || p.W < 0 || endIndex >= d.S || endIndex < 1) fail(st, C_INVALID, p.L);
  if (p.rc3 && ((p.declOn && (p.declL < 1 || p.declK < 1 || p.declK > 20 || p.declRef < 0 || p.declRef > 2 ||
                                (p.declVolMethod == 0 ? p.declQ < 1
                                                      : (p.declVolMethod > 2 || p.declVolN < 2 || p.declVolZ < 1 || p.declRef != 0)))) ||
                (p.earlyOn && (p.earlyE < 1 || p.earlyN < 1)) ||
                (p.reOn && (p.reSev < 1 || p.reMethod < 0 || p.reMethod > 4 || (p.reMethod == 2 && p.reSma < 2)))))
    fail(st, C_INVALID, 3);

  D1Out o;
  o.trades = tradesAll + ((size_t)c * 2 + b) * tradeCap;
  o.tradeCap = tradeCap;

  Tracker minute, daily;
  trackerInit(minute, 0, LD(d.bTime + LD(d.sBarStart + 0)));
  trackerInit(daily, 0, LD(d.sTime + 0));

  double lastDT = -INFINITY;
  // the mark's interest is constant within a session for one position: cached by (session, trade) — same operands,
  // same bits
  int cacheS = -1, cacheTrade = -1;
  double cacheInterest = 0;

  for (int s = 1; s <= endIndex && st.status == C_OK; s++) {
    const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
    const double sTimeS = LD(d.sTime + s);

    // beginSession
    st.exitedThisSession = false;
    st.positionAtStart = st.posActive;
    if (st.orderActive && st.orderFillBar < 0) st.orderFillBar = firstTradeAfterDecision(d, s, st.orderDecisionTime);
    if (st.posActive) {
      st.posDecision = p.rc3 ? riskEvaluate3(d, st, p, s) : riskEvaluate(d, st, p, s);
      st.entryDayDecisionLive = false;
    }

    for (int k = 0; k < count; k++) {
      const bool heldBefore = st.posActive;

      d1Close(d, st, p, o, s, k);
      if (d1Fill(d, st, p, o, s, k)) d1Close(d, st, p, o, s, k);

      double dt, dp;
      if (d1ProcessBar(d, st, p, s, k, dt, dp)) {
        // commit
        if (p.gateOn && gateBlocked(st)) fail(st, C_GATE_DECISION_BLOCKED, s);
        const int ti = st.nTrades++;
        if (ti >= o.tradeCap) { fail(st, C_TRADE_CAPACITY, ti); break; }
        if (!(dt > lastDT)) fail(st, C_D1_ORDER, ti);
        lastDT = dt;
        GbTrade& v = o.trades[ti];
        memset(&v, 0, sizeof v);  // every byte defined (unused fill slots included: initcheck)
        v.id = ti + 1; v.kind = st.setupKind == 1 ? 0 : 1; v.dS = s; v.dT = dt; v.dPrice = dp;
        v.eS = -1; v.eK = -1; v.eT = NAN; v.eRaw = NAN; v.ePrice = NAN; v.nFills = 0; v.open = 0; v.vNet = 0; v.vInterest = 0; v.pad = 0;
        st.pending = true;
        st.orderActive = true; st.orderTrade = ti; st.orderDecisionTime = dt; st.orderRefHigh = st.setupRefHigh;
        st.orderFillBar = firstTradeAfterDecision(d, s, dt);
      }

      if (heldBefore || st.posActive) {
        double m = 0.0;
        if (st.posActive) {
          if (cacheS != s || cacheTrade != st.posTrade) { cacheS = s; cacheTrade = st.posTrade; cacheInterest = interestOn(st, p.rate, sTimeS); }
          m = st.lotShares * LD(d.bClose + start + k) - st.lotInvestment - cacheInterest;
        }
        updateStrict(minute, st.realized + m, LD(d.bTime + start + k));
      }
    }
    if (st.status != C_OK) break;

    d1Close(d, st, p, o, s, count);
    d1Fill(d, st, p, o, s, count);
    // afterSession: the position's high and stop (not on its entry session), the continuation window, the gate
    if (st.posActive && st.posEntryS != s) {
      st.postEntryHigh = jsmax(st.postEntryHigh, LD(d.sHigh + s));
      st.postEntryLow = jsmin(st.postEntryLow, LD(d.sLow + s));
      st.stopPrice = jsmax(st.stopPrice, st.postEntryHigh * (1 - p.tsp));
    }
    if (st.contActive) {
      if (s > st.contStart) st.contHigh = jsmax(st.contHigh, LD(d.sHigh + s));
      if (s - st.contStart >= p.W) st.contActive = false;
    }
    if (p.gateOn) gateAfterClose(d, st, p, s);
    if (p.rc3) plrAfterClose(d, st, p, s);

    const double closeS = LD(d.sClose + s);
    updateStrict(minute, st.realized + markAt(st, p, closeS, sTimeS), LD(d.sCloseTime + s));
    updateStrict(daily, st.realized + markAt(st, p, closeS, sTimeS), sTimeS);
  }

  // finish: an open position is marked at the last close with its accrued interest
  double net = st.realized;
  if (st.status == C_OK) {
    const double closeE = LD(d.sClose + endIndex), sTimeE = LD(d.sTime + endIndex);
    if (st.posActive) {
      const double interest = interestOn(st, p.rate, sTimeE);
      const double gross = st.lotShares * closeE - st.lotInvestment;
      GbTrade& v = o.trades[st.posTrade];
      v.open = 1;
      v.vNet = gross - interest;
      v.vInterest = interest;
    }
    net = st.realized + markAt(st, p, closeE, sTimeE);
  }

  bo.net = net;
  bo.realized = st.realized;
  bo.minuteDd = minute.maximum;
  bo.dailyDd = daily.maximum;
  bo.nTrades = st.nTrades;
  bo.signals = st.nTrades;
  bo.protectiveExits = st.protectiveExits; bo.protectiveGapExits = st.protectiveGapExits; bo.maximumHoldExits = st.maximumHoldExits;
  bo.adaptiveExtensions = st.adaptiveExtensions; bo.episodes = st.episodes; bo.blocks = st.blocks;
  bo.blockedSessions = st.blockedSessions; bo.blockedMinutes = st.blockedMinutes; bo.entryDayExits = st.entryDayExits;
  bo.declineExits = st.declineExits; bo.earlyExits = st.earlyExits; bo.earlyGapExits = st.earlyGapExits;
  bo.reentryArms = st.reArms; bo.reentryBlockedSessions = st.reBlockedSessions; bo.reentryBlockedMinutes = st.reBlockedMinutes;
  bo.firstDS = st.nTrades > 0 ? o.trades[0].dS : -1;
  bo.status = st.status;
  bo.errInfo = st.errInfo;
  atomicAdd(executed, 1u);
}

