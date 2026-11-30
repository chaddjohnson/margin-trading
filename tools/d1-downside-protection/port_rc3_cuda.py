# Applies the RC 3 port to the GPU evaluator (CUDA kernel, interface, layout mirror, encoder, decoder) as exact text
# edits; every anchor must match once, or nothing is written. Run once from the repository root:
#   python3 -I tools/d1-downside-protection/port_rc3_cuda.py
# The port mirrors src/d1-risk-controls-rc3/book.ts line for line (MECHANISM_SPEC.md §3, §5, §7) and leaves every RC 2
# path byte-identical (an RC 3 branch is taken only when a book carries an RC 3 control: p.rc3).
import sys

edits = {}

def edit(path, old, new, count=1):
    edits.setdefault(path, []).append((old, new, count))

H = 'src/gpu-backend/cuda/gb.h'
edit(H, '#define GB_PROTOCOL_VERSION 2u', '#define GB_PROTOCOL_VERSION 3u')
edit(H, '  C_G_LOOP = 45  // a device loop exceeded its bound (never expected: fail closed instead of hanging)',
     '  C_G_LOOP = 45,  // a device loop exceeded its bound (never expected: fail closed instead of hanging)\n'
     '  // RC 3 (src/d1-risk-controls-rc3/book.ts)\n'
     '  C_PROFITABLE_EARLY = 46,  // a profitable early-stop exit (with the slippage stress)\n'
     '  C_REENTRY_STATE = 47      // a setup or continuation while the re-entry restriction blocks')
edit(H, '  GB_SUPPORTED = (1ull << 36) - 1,',
     '  F_D1_DECLINE_EXIT = 1ull << 36,  // RC 3 A1\n  F_D1_EARLY_STOP = 1ull << 37,    // RC 3 A3\n  F_D1_REENTRY = 1ull << 38,       // RC 3 B2–B4\n  GB_SUPPORTED = (1ull << 39) - 1,')
edit(H, "  RS_TREND = 8        // Growth 'trend exit'",
     "  RS_TREND = 8,       // Growth 'trend exit'\n  RS_DECLINE = 9,     // RC 3 'decline exit'\n  RS_EARLY = 10,      // RC 3 'early stop'\n  RS_EARLY_GAP = 11   // RC 3 'early stop gap'")
edit(H, '  int32_t L, W, enabled, stopTenths, entryDay, holdMode, extHold, progTenths, gateOn, gateK, gateR, gateC, armStart, stopFill;\n};',
     '  int32_t L, W, enabled, stopTenths, entryDay, holdMode, extHold, progTenths, gateOn, gateK, gateR, gateC, armStart, stopFill;\n'
     '  // RC 3 (0 = off; tenths of a percentage point; sessions; declRef 0 clamp / 1 full / 2 market; reMethod 0 adaptive /\n'
     '  // 1 upCloses / 2 sma / 3 rebound / 4 cooldown; reMax −1 = no expiry)\n'
     '  int32_t declOn, declL, declQ, declK, declRef, declEntryDay, earlyOn, earlyE, earlyN, earlyEntryDay;\n'
     '  int32_t reOn, reSev, reMethod, reD, reU, reUp, reSma, reCool, reMax, pad3;\n};')
edit(H, '      blockedSessions, blockedMinutes, entryDayExits, firstDS, status, errInfo, pad[2];',
     '      blockedSessions, blockedMinutes, entryDayExits, firstDS, status, errInfo, declineExits, earlyExits, earlyGapExits,\n'
     '      reentryArms, reentryBlockedSessions, reentryBlockedMinutes;')
edit(H, 'struct GbD1In {  // 128 bytes', 'struct GbD1In {  // 208 bytes')
edit(H, 'struct GbCandIn {  // 1,016 bytes', 'struct GbCandIn {  // 1,176 bytes')
edit(H, 'struct GbBookOut {  // 96 bytes', 'struct GbBookOut {  // 112 bytes')
edit(H, 'struct GbCandOut {  // 624 bytes', 'struct GbCandOut {  // 688 bytes')
edit(H, 'static_assert(sizeof(GbD1In) == 128, "d1 in");', 'static_assert(sizeof(GbD1In) == 208, "d1 in");')
edit(H, 'static_assert(sizeof(GbCandIn) == 1016, "cand in");', 'static_assert(sizeof(GbCandIn) == 1176, "cand in");')
edit(H, 'static_assert(sizeof(GbBookOut) == 96, "book out");', 'static_assert(sizeof(GbBookOut) == 112, "book out");')
edit(H, 'static_assert(sizeof(GbCandOut) == 624, "cand out");', 'static_assert(sizeof(GbCandOut) == 688, "cand out");')

D = 'src/gpu-backend/cuda/gb_d1.cuh'
edit(D, '  int L, W, stopTenths, entryDay, holdMode, extHold, progTenths, gateOn, gateK, gateR, gateC, armStart, stopFill;\n};',
     '  int L, W, stopTenths, entryDay, holdMode, extHold, progTenths, gateOn, gateK, gateR, gateC, armStart, stopFill;\n'
     '  // RC 3 (src/d1-risk-controls-rc3): rc3 = the book carries an RC 3 control (else every RC 2 path is taken unchanged)\n'
     '  int rc3, declOn, declL, declQ, declK, declRef, declEntryDay, earlyOn, earlyE, earlyN, earlyEntryDay;\n'
     '  int reOn, reSev, reMethod, reD, reU, reUp, reSma, reCool, reMax;\n};')
edit(D, '  int protectiveExits, protectiveGapExits, maximumHoldExits, adaptiveExtensions, entryDayExits;\n',
     '  int protectiveExits, protectiveGapExits, maximumHoldExits, adaptiveExtensions, entryDayExits;\n'
     '  // RC 3: the RC 1 protective level (the early stop folds into st.protLevel per session), the early level, a decline\n'
     '  // exit carried to the next opening trade, the post-loss restriction and the counters\n'
     '  bool hasProtBase; double protBase, earlyLevel, declPendingTime;\n'
     '  bool plrActive; int plrExitS, plrUp, plrRefusalS; double plrExitT, plrExitRaw, plrLow;\n'
     '  int declineExits, earlyExits, earlyGapExits, reArms, reBlockedSessions, reBlockedMinutes;\n')

# ---- the RC 3 device functions, inserted before the ShadowBook.markAt helper ----
RC3_FUNCS = r'''
// ===== RC 3 (src/d1-risk-controls-rc3/book.ts) =====

__device__ __forceinline__ bool isGapReason(int r) { return r == RS_TSTOP_GAP || r == RS_PROT_GAP || r == RS_EARLY_GAP; }

struct DTrig {
  bool valid;
  int kA, kF;
  double decisionTime;
};

// declineTrigger: the first completed minute k ≥ fromK of session s with 1 − P/E ≥ L/1000 and 1 − P/R ≥ Q/1000
__device__ DTrig declineTrigger(const DevSym& d, int s, int eS, double E, const D1Params& p, int fromK) {
  DTrig t; t.valid = false; t.kA = -1; t.kF = -1; t.decisionTime = NAN;
  const int r = s - p.declK;
  double R;
  if (p.declRef == 2) {
    if (r < 0) return t;
    R = LD(d.sClose + r);
  } else if (r >= eS) R = LD(d.sClose + r);
  else if (p.declRef == 0) R = E;
  else return t;
  const int start = LD(d.sBarStart + s), count = LD(d.sBarCount + s);
  for (int k = fromK; k < count; k++) {
    const double P = LD(d.bClose + start + k);
    const double entryLoss = 1 - P / E;
    const double windowDecline = 1 - P / R;
    if (entryLoss >= (double)p.declL / 1000 && windowDecline >= (double)p.declQ / 1000) {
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
  DTrig a; a.valid = false;
  if (p.declOn && p.declEntryDay && p.declRef != 1) a = declineTrigger(d, s, s, st.lotEntryRaw, p, k < count ? k : count);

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
'''
edit(D, '// ShadowBook.markAt\n', RC3_FUNCS + '\n// ShadowBook.markAt\n')

# d1Close: the early-stop slippage, RC 3 counters and the restriction's arming, after RC 1/RC 2's close
edit(D, '  if (entryDay) { st.entryDayExits++; st.entryDayDecisionLive = false; }\n',
     '  if (entryDay) { st.entryDayExits++; st.entryDayDecisionLive = false; }\n'
     '  // RiskShadowBook3.close\n'
     '  if (p.rc3) {\n'
     '    const bool early = dec.reason == RS_EARLY || dec.reason == RS_EARLY_GAP;\n'
     '    if (early && p.slipBps != 0) {\n'
     '      if (net > 0) fail(st, C_PROFITABLE_EARLY, s);\n'
     '      price = dec.price * (1 - p.costBps / 10000) * (1 - p.slipBps / 10000);\n'
     '      proceeds = st.lotShares * price;\n'
     '      net = proceeds - st.lotInvestment - interest;\n'
     '    }\n'
     '    if (early) { st.earlyExits++; if (dec.reason == RS_EARLY_GAP) st.earlyGapExits++; }\n'
     '    if (dec.reason == RS_DECLINE) st.declineExits++;\n'
     '    if (p.reOn && net <= -((double)p.reSev / 1000) * 100000.0) {\n'
     '      st.reArms++;\n'
     '      st.plrActive = true; st.plrExitS = s; st.plrExitT = dec.time; st.plrExitRaw = dec.price; st.plrLow = dec.price; st.plrUp = 0;\n'
     '    }\n'
     '  }\n')

# d1Fill: the RC 3 policy and the entry-session decision (RC 2's own entry-day code kept for every RC 2 book)
edit(D, '''  // RiskShadowBook2.open: the entry-day trigger
  if (p.entryDay && st.hasProt) {''',
     '''  // RiskShadowBook3.open (an RC 3 book): the RC 1 level kept apart, the early level, then the entry-session decision
  if (p.rc3) {
    st.hasProtBase = st.hasProt; st.protBase = st.protLevel;
    st.earlyLevel = p.earlyOn ? raw * (1 - (double)p.earlyE / 1000) : NAN;
    st.declPendingTime = NAN;
    rc3EntrySession(d, st, p, s, k, sTimeS);
    return true;
  }

  // RiskShadowBook2.open: the entry-day trigger
  if (p.entryDay && st.hasProt) {''')

# d1ProcessBar: the restriction's running low, deeper release and refusal, before RC 1 (the gate) and the machine
edit(D, '''__device__ bool d1ProcessBar(const DevSym& d, D1State& st, const D1Params& p, int s, int k, double& decisionTime, double& decisionPrice) {
  if (st.positionAtStart || st.exitedThisSession || st.orderActive || st.posActive) return false;

  const int b = LD(d.sBarStart + s) + k;
  const double close = LD(d.bClose + b);
''',
     '''__device__ bool d1ProcessBar(const DevSym& d, D1State& st, const D1Params& p, int s, int k, double& decisionTime, double& decisionPrice) {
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
''')

# the kernel: parameters, state, the session's exit decision, the close releases, the outputs
edit(D, '  p.gateK = in.gateK; p.gateR = in.gateR; p.gateC = in.gateC; p.armStart = in.armStart; p.stopFill = in.stopFill;\n',
     '  p.gateK = in.gateK; p.gateR = in.gateR; p.gateC = in.gateC; p.armStart = in.armStart; p.stopFill = in.stopFill;\n'
     '  p.declOn = in.declOn; p.declL = in.declL; p.declQ = in.declQ; p.declK = in.declK; p.declRef = in.declRef; p.declEntryDay = in.declEntryDay;\n'
     '  p.earlyOn = in.earlyOn; p.earlyE = in.earlyE; p.earlyN = in.earlyN; p.earlyEntryDay = in.earlyEntryDay;\n'
     '  p.reOn = in.reOn; p.reSev = in.reSev; p.reMethod = in.reMethod; p.reD = in.reD; p.reU = in.reU; p.reUp = in.reUp; p.reSma = in.reSma;\n'
     '  p.reCool = in.reCool; p.reMax = in.reMax;\n'
     '  p.rc3 = p.declOn || p.earlyOn || p.reOn;\n')
edit(D, '  st.epRefusalS = -1;\n  st.status = C_OK;\n',
     '  st.epRefusalS = -1;\n  st.declPendingTime = NAN; st.plrRefusalS = -1; st.protBase = NAN; st.earlyLevel = NAN;\n  st.status = C_OK;\n')
edit(D, '  if (p.L < 1 || p.L > d.maxL || p.W < 0 || endIndex >= d.S || endIndex < 1) fail(st, C_INVALID, p.L);\n',
     '  if (p.L < 1 || p.L > d.maxL || p.W < 0 || endIndex >= d.S || endIndex < 1) fail(st, C_INVALID, p.L);\n'
     '  if (p.rc3 && ((p.declOn && (p.declL < 1 || p.declQ < 1 || p.declK < 1 || p.declK > 20 || p.declRef < 0 || p.declRef > 2)) ||\n'
     '                (p.earlyOn && (p.earlyE < 1 || p.earlyN < 1)) ||\n'
     '                (p.reOn && (p.reSev < 1 || p.reMethod < 0 || p.reMethod > 4 || (p.reMethod == 2 && p.reSma < 2)))))\n'
     '    fail(st, C_INVALID, 3);\n')
edit(D, '''    if (st.posActive) {
      st.posDecision = riskEvaluate(d, st, p, s);
      st.entryDayDecisionLive = false;
    }''',
     '''    if (st.posActive) {
      st.posDecision = p.rc3 ? riskEvaluate3(d, st, p, s) : riskEvaluate(d, st, p, s);
      st.entryDayDecisionLive = false;
    }''')
edit(D, '    if (p.gateOn) gateAfterClose(d, st, p, s);\n',
     '    if (p.gateOn) gateAfterClose(d, st, p, s);\n    if (p.rc3) plrAfterClose(d, st, p, s);\n')
edit(D, '  bo.blockedSessions = st.blockedSessions; bo.blockedMinutes = st.blockedMinutes; bo.entryDayExits = st.entryDayExits;\n',
     '  bo.blockedSessions = st.blockedSessions; bo.blockedMinutes = st.blockedMinutes; bo.entryDayExits = st.entryDayExits;\n'
     '  bo.declineExits = st.declineExits; bo.earlyExits = st.earlyExits; bo.earlyGapExits = st.earlyGapExits;\n'
     '  bo.reentryArms = st.reArms; bo.reentryBlockedSessions = st.reBlockedSessions; bo.reentryBlockedMinutes = st.reBlockedMinutes;\n')
# the disabled-book branch also zeroes the new counters
edit(D, '  if (!in.enabled) { bo.nTrades = 0; bo.signals = 0; bo.firstDS = -1; bo.status = C_OK; bo.errInfo = 0; return; }',
     '  if (!in.enabled) { bo.nTrades = 0; bo.signals = 0; bo.firstDS = -1; bo.status = C_OK; bo.errInfo = 0; return; }')

L = 'src/gpu-backend/layout.ts'
edit(L, "  i('armStart'),\n  i('stopFill')\n]);",
     "  i('armStart'),\n  i('stopFill'),\n  // RC 3 (gb.h)\n  i('declOn'),\n  i('declL'),\n  i('declQ'),\n  i('declK'),\n  i('declRef'),\n  i('declEntryDay'),\n  i('earlyOn'),\n  i('earlyE'),\n  i('earlyN'),\n  i('earlyEntryDay'),\n  i('reOn'),\n  i('reSev'),\n  i('reMethod'),\n  i('reD'),\n  i('reU'),\n  i('reUp'),\n  i('reSma'),\n  i('reCool'),\n  i('reMax'),\n  i('pad3')\n]);")
edit(L, "  i('status'),\n  i('errInfo'),\n  i('pad', 2)\n]);",
     "  i('status'),\n  i('errInfo'),\n  i('declineExits'),\n  i('earlyExits'),\n  i('earlyGapExits'),\n  i('reentryArms'),\n  i('reentryBlockedSessions'),\n  i('reentryBlockedMinutes')\n]);")
edit(L, 'export const PROTOCOL_VERSION = 2;', 'export const PROTOCOL_VERSION = 3;')
edit(L, '  RISK_METRICS: bit(35),\n', '  RISK_METRICS: bit(35),\n  D1_DECLINE_EXIT: bit(36),\n  D1_EARLY_STOP: bit(37),\n  D1_REENTRY: bit(38),\n')
edit(L, 'export const SUPPORTED = (1n << 36n) - 1n; // GB_SUPPORTED', 'export const SUPPORTED = (1n << 39n) - 1n; // GB_SUPPORTED')
edit(L, "  45: 'a device loop exceeded its bound'\n};", "  45: 'a device loop exceeded its bound',\n  46: 'a profitable early-stop exit',\n  47: 'setup or continuation while the re-entry restriction blocks'\n};")
edit(L, "  'initial stop gap',\n  'trend exit'\n];", "  'initial stop gap',\n  'trend exit',\n  'decline exit',\n  'early stop',\n  'early stop gap'\n];")

E = 'src/gpu-backend/encode.ts'
edit(E, "import { type RiskConfig2, canonicalConfig2, validateAgainstGrids2 } from '../d1-risk-controls-rc2/config.ts';",
     "import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';\nimport { type RiskConfig3, canonicalConfig3, reentryMethods, validateAgainstGrids3 } from '../d1-risk-controls-rc3/config.ts';\nimport type { D1RiskControls3 } from '../d1-risk-controls-rc3/config.ts';")
edit(E, '  controls: RiskConfig2 | null;\n', '  controls: RiskConfig2 | RiskConfig3 | null;\n')
edit(E, '  controls: RiskConfig2 | null,\n', '  controls: RiskConfig2 | RiskConfig3 | null,\n')
edit(E, '  const c = canonicalConfig2(controls);', '  const c = canonicalConfig3(controls);')
edit(E, '  const ctl = c?.books[b];\n', '  const ctl = c?.books[b] as D1RiskControls3 | undefined;\n  const de = ctl?.declineExit;\n  const es = ctl?.earlyStop;\n  const re = ctl?.reentry;\n')
edit(E, '  if (o.d1Arm === \'native\') features |= FEATURE.ARM_START;\n',
     "  if (o.d1Arm === 'native') features |= FEATURE.ARM_START;\n  if (de?.mode === 'on') features |= FEATURE.D1_DECLINE_EXIT;\n  if (es?.mode === 'on') features |= FEATURE.D1_EARLY_STOP;\n  if (re?.mode === 'on') features |= FEATURE.D1_REENTRY;\n")
edit(E, "      stopFill: fr.stopFill === 'stop' ? 0 : 1\n    },\n    features\n  };",
     "      stopFill: fr.stopFill === 'stop' ? 0 : 1,\n"
     "      // RC 3 (canonical: a 'full' reference never carries entry-day; cooldown has no expiry)\n"
     "      declOn: de?.mode === 'on' ? 1 : 0,\n"
     "      declL: de?.mode === 'on' ? de.lossTenths : 0,\n"
     "      declQ: de?.mode === 'on' ? de.declineTenths : 0,\n"
     "      declK: de?.mode === 'on' ? de.lookbackSessions : 0,\n"
     "      declRef: de?.mode === 'on' ? ['clamp', 'full', 'market'].indexOf(de.reference) : 0,\n"
     "      declEntryDay: de?.mode === 'on' && de.activation === 'entry-day' ? 1 : 0,\n"
     "      earlyOn: es?.mode === 'on' ? 1 : 0,\n"
     "      earlyE: es?.mode === 'on' ? es.stopTenths : 0,\n"
     "      earlyN: es?.mode === 'on' ? es.sessions : 0,\n"
     "      earlyEntryDay: es?.mode === 'on' && es.activation === 'entry-day' ? 1 : 0,\n"
     "      reOn: re?.mode === 'on' ? 1 : 0,\n"
     "      reSev: re?.mode === 'on' ? re.severityTenths : 0,\n"
     "      reMethod: re?.mode === 'on' ? reentryMethods.indexOf(re.method) : 0,\n"
     "      reD: re?.mode === 'on' ? (re.deeperTenths ?? 0) : 0,\n"
     "      reU: re?.mode === 'on' ? (re.reboundTenths ?? 0) : 0,\n"
     "      reUp: re?.mode === 'on' ? (re.upCloses ?? 0) : 0,\n"
     "      reSma: re?.mode === 'on' ? (re.smaSessions ?? 0) : 0,\n"
     "      reCool: re?.mode === 'on' ? (re.cooldownSessions ?? 0) : 0,\n"
     "      reMax: re?.mode === 'on' && re.method !== 'cooldown' && re.maxSessions !== undefined ? re.maxSessions : -1\n"
     "    },\n    features\n  };")
edit(E, '  validateAgainstGrids2(canonicalConfig2(t.controls), t.quad.d1);', '  validateAgainstGrids3(canonicalConfig3(t.controls), t.quad.d1);')

B = 'src/gpu-backend/batch.ts'
edit(B, "import { isLegacy2, riskId2 } from '../d1-risk-controls-rc2/config.ts';",
     "import { isLegacy3, riskId3 } from '../d1-risk-controls-rc3/config.ts';\nimport { hasRc3Book } from '../d1-risk-controls-rc3/evaluate.ts';")
edit(B, """          blocks: i32(bo + BO.blocks!),
          blockedSessions: i32(bo + BO.blockedSessions!)
        };""",
     """          blocks: i32(bo + BO.blocks!),
          blockedSessions: i32(bo + BO.blockedSessions!),
          // RC 3's counters only on a book with an RC 3 control (src/d1-risk-controls-rc3/evaluate.ts lite3)
          ...(hasRc3Book(t.controls, book as 'D1:GDX')
            ? {
                rc3: {
                  declineExits: i32(bo + BO.declineExits!),
                  earlyExits: i32(bo + BO.earlyExits!),
                  earlyGapExits: i32(bo + BO.earlyGapExits!),
                  reentryArms: i32(bo + BO.reentryArms!),
                  reentryBlockedSessions: i32(bo + BO.reentryBlockedSessions!),
                  reentryBlockedMinutes: i32(bo + BO.reentryBlockedMinutes!)
                }
              }
            : {})
        };""")
edit(B, """      const legacy = isLegacy2(t.controls);
      const srec = { ...(legacy ? rec : { ...rec, id: riskId2(t.quad, t.controls) }), rc: res.rc } as SRec;""",
     """      const legacy = isLegacy3(t.controls);
      const srec = { ...(legacy ? rec : { ...rec, id: riskId3(t.quad, t.controls) }), rc: res.rc } as SRec;""")

for path, es in edits.items():
    text = open(path).read()
    for old, new, count in es:
        n = text.count(old)
        if n != count:
            sys.exit(f'{path}: anchor found {n} times (expected {count}): {old[:80]!r}')
        text = text.replace(old, new)
    edits[path] = text
for path, text in edits.items():
    open(path, 'w').write(text)
print('applied:', ', '.join(edits))
