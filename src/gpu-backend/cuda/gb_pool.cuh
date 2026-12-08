// gpu-backend: the pooled replay — a line-for-line port of runPool (src/vg-d1-growth-joint/pool.ts) with every
// PoolOptions field the optimization domain uses (Phase 1's verified kernel extended): the tie order (D1-first,
// Growth-first or explicit), enabled books, the funding start, blackouts, whole shares, period (reset) drawdowns, detail
// mode (the funding log and every lot's worst/best marks), plus the risk-envelope inputs of
// src/vg-l0-risk-metrics/metrics.ts (trade principal loss and banked-capital drawdown on the marked and liquidation
// bases, from the lots' re-marks exactly as engine.ts remark() and portfolioPath() build them). One thread = one candidate.
//
// ONE ALLOCATOR (GPU Phase 12, research/gpu-phase12/DESIGN.md §3.1): poolCore<NB, NS> is the former poolKernel body,
// unchanged statement for statement, with the book and symbol counts as template sizes and the topology's constants as
// arguments — the books (their trades, counts and symbol slots), presence, the exit/fill scan order of the symbols, the
// reference fallback and the risk liquidation cost. It is the port of runPool (legacy) = runPoolN (src/d1-pools/pool.ts,
// proven equal to runPool on the legacy topology). The legacy poolKernel instantiates it at NB = 4, NS = 2 (D1·GDX,
// D1·VGT, G·GDX, G·VGT on GDX, VGT; exits VGT then GDX); poolKernelD1N at NB = NS = GB_MAX_POOL_BOOKS (the D1-only pool,
// book b on its own symbol slot; exits in book order). An allocator rule changes here only.
//
// The POST-CAP REENTRY COOLDOWN (v8, GPU Phase 14; runPoolN's `cooldown` option): cooldown[b] sessions (0 = OFF; the
// legacy instantiation passes zeros). A FUNDED exit fill of book b with reason RS_CAP on session S sets
// blockedUntil[b] = S + cooldown[b]; a later decision of b with tr.dS < blockedUntil[b] is refused (R_COOLDOWN, after the
// blackout and before the occupied slot), counted in cdRefused[b] (nullptr: not counted — the legacy kernel has no field).
#pragma once
#include "gb_common.cuh"

struct BookView {
  const GbTrade* t;
  int n;
  int sym;  // 0 GDX, 1 VGT
};

#define GB_MAX_PERIODS 16

template <int NB, int NS, class DD, class CIn, class COut>
__device__ __forceinline__ void poolCore(const DD& data, const CIn& cin, COut& out, const BookView (&bk)[NB],
                                         const bool (&present)[NB], const int (&symOrder)[NS], const int (&exitOrder)[NS],
                                         int refFallback,
                                         double costBps, const GbRange* __restrict__ ranges, GbLot* lots, int lotCap,
                                         GbFunding* funding, int fundCap, GbPeriod* periods, double* daily,
                                         double* principalAtClose, double* valueAtClose, int8_t* heldAtClose,
                                         int writeSeries, int writeDaily, int endIndexIn, unsigned* executed,
                                         const int (&cooldown)[NB], int* cdRefused) {
  // a book failed: the candidate is void (the first failing book in book order; legacy: D1:GDX, D1:VGT, G:GDX, G:VGT)
  for (int b = 0; b < NB; b++)
    if (out.book[b].status != C_OK) { out.status = out.book[b].status; out.errInfo = (b << 24) | (out.book[b].errInfo & 0xFFFFFF); atomicAdd(executed, 1u); out.executed = 1; return; }

  const bool detail = cin.detail != 0, risk = cin.risk != 0, whole = cin.wholeShares != 0;
  const double budget = cin.budget, rate = cin.poolRate;

  // the tie order filtered by the books given (runPool: options.tieOrder ?? tieOrderOf(first), then filter present)
  int order[NB], nOrder = 0;
  for (int i = 0; i < NB; i++) { const int b = cin.tie[i]; if (b >= 0 && b < NB && present[b]) order[nOrder++] = b; }
  // the timeline's symbols and the reference dataset: the first symbol of the topology's symbol order (symOrder: slot
  // indices, −1 = none) with a book given; refFallback when none (legacy: VGT)
  bool symOn[NS];
  for (int sym = 0; sym < NS; sym++) symOn[sym] = false;
  for (int b = 0; b < NB; b++) if (present[b]) symOn[bk[b].sym] = true;
  int refSym = refFallback;
  for (int i = NS - 1; i >= 0; i--) if (symOrder[i] >= 0 && symOn[symOrder[i]]) refSym = symOrder[i];
  const DevSym& ref = data.sym[refSym];
  const int S = ref.S;
  const int endIndex = endIndexIn < S - 1 ? endIndexIn : S - 1;
  const int fundFrom = cin.fundFrom;
  const GbRange* blackouts = ranges + cin.blackoutOff;
  const int nBlackouts = cin.blackoutN;
  int boundaries[GB_MAX_PERIODS];
  const int nPeriods = cin.periodN;
  for (int i = 0; i < nPeriods; i++) boundaries[i] = ranges[cin.periodOff + i].first;
  // sort the boundaries ascending (runPool sorts a copy; insertion sort)
  for (int i = 1; i < nPeriods; i++) { const int x = boundaries[i]; int j = i - 1; while (j >= 0 && boundaries[j] > x) { boundaries[j + 1] = boundaries[j]; j--; } boundaries[j + 1] = x; }

  int cursor[NB];
  for (int b = 0; b < NB; b++) cursor[b] = 0;
  // the post-cap reentry cooldown: the first eligible decision session of each book (INT_MIN: never armed)
  int blockedUntil[NB];
  for (int b = 0; b < NB; b++) blockedUntil[b] = -2147483647 - 1;
  if (cdRefused) for (int b = 0; b < NB; b++) cdRefused[b] = 0;
  for (int i = 0; i < NB; i++) for (int j = 0; j < 3; j++) out.decisions[i][j] = 0;
  for (int i = 0; i < 5; i++) out.refusals[i] = 0;
  int nLots = 0, nFunding = 0;
  int openLot = -1;               // index into lots, -1 = flat
  int resBook = -1, resIdx = -1;  // the reserved order
  double realized = 0;
  long long marks = 0;
  int nextExit = 0;
  int status = C_OK, errInfo = 0;
  // risk-envelope inputs (metrics.ts on engine.ts's re-marks): the portfolio path's realized-before, the banked
  // high-water mark, and the worst lot P&L of the open lot on both bases
  double rkBefore = 0, rkH = 0, bdM = 0, bdL = 0, plM = 0, plL = 0, lotWorstM = 0, lotWorstL = 0;
  // costBps: the run's friction cost (every book of a candidate shares it; an argument of the topology's kernel)

  if (writeDaily) for (int s = 0; s < S; s++) daily[s] = NAN;
  if (writeSeries) for (int s = 0; s < S; s++) { principalAtClose[s] = 0; valueAtClose[s] = 0; heldAtClose[s] = -1; }

  auto tradeOf = [&](int b, int i) -> const GbTrade& { return bk[b].t[i]; };
  auto blackedOut = [&](int s) {
    for (int i = 0; i < nBlackouts; i++) if (s >= blackouts[i].first && s <= blackouts[i].last) return true;
    return false;
  };

  auto decide = [&](int b, int i) {
    const GbTrade& tr = tradeOf(b, i);
    int reason = R_GRANTED;
    out.decisions[b][0]++;
    // enabled: a disabled book is never given to the pool here (present = false), as booksOf skips it
    if (tr.dS < fundFrom) reason = R_BEFORE_FUNDING;
    else if (blackedOut(tr.dS)) reason = R_BLACKOUT;
    else if ((openLot >= 0 && lots[openLot].book == b) || resBook == b) { if (status == C_OK) { status = C_POOL_DECIDE_HOLDING; errInfo = b; } return; }
    else if (cooldown[b] > 0 && tr.dS < blockedUntil[b]) reason = R_COOLDOWN;
    else if (openLot >= 0 || resBook >= 0) reason = R_SLOT;
    if (reason == R_GRANTED) out.decisions[b][1]++;
    else if (reason == R_COOLDOWN) { out.decisions[b][2]++; if (cdRefused) cdRefused[b]++; }
    else { out.decisions[b][2]++; out.refusals[reason]++; }
    if (detail) {
      if (nFunding >= fundCap) { if (status == C_OK) { status = C_FUNDING_CAPACITY; errInfo = nFunding; } }
      else {
        GbFunding& f = funding[nFunding++];
        memset(&f, 0, sizeof f);
        f.book = b; f.trade = tr.id; f.kind = tr.kind; f.s = tr.dS; f.t = tr.dT; f.price = tr.dPrice;
        f.granted = reason == R_GRANTED ? 1 : 0; f.reason = reason;
        f.occupantBook = openLot >= 0 ? lots[openLot].book : resBook;
        f.occupantLot = openLot >= 0 ? lots[openLot].id : (resBook >= 0 ? 0 : -1);
        f.occupantPrincipal = openLot >= 0 ? lots[openLot].principal : NAN;
      }
    }
    if (reason == R_GRANTED) { resBook = b; resIdx = i; }
  };
  auto decideUntil = [&](double t) {
    for (;;) {
      int best = -1; double bestT = INFINITY;
      for (int j = 0; j < nOrder; j++) {
        const int b = order[j];
        if (cursor[b] < bk[b].n) { const double dT = tradeOf(b, cursor[b]).dT; if (dT <= t && dT < bestT) { best = b; bestT = dT; } }
      }
      if (best < 0) return;
      const int i = cursor[best]++;
      decide(best, i);
    }
  };
  auto nextDecisionTime = [&]() {
    double t = INFINITY;
    for (int j = 0; j < nOrder; j++) { const int b = order[j]; if (cursor[b] < bk[b].n) { const double dT = tradeOf(b, cursor[b]).dT; if (dT < t) t = dT; } }
    return t;
  };
  auto openLotNow = [&]() {
    const int b = resBook, i = resIdx;
    resBook = -1; resIdx = -1;
    const GbTrade& tr = tradeOf(b, i);
    double shares = budget / tr.ePrice;
    double principal = budget;
    if (whole) { shares = floor(shares + 1e-9); principal = shares * tr.ePrice; }
    if (!(shares > 0)) return;
    if (nLots >= lotCap) { if (status == C_OK) { status = C_LOT_CAPACITY; errInfo = nLots; } return; }
    GbLot& L = lots[nLots];
    memset(&L, 0, sizeof L);  // every byte defined (unused fill slots included: initcheck)
    L.id = nLots + 1; L.book = b; L.tradeIdx = i;
    L.principal0 = principal; L.shares0 = shares; L.shares = shares; L.principal = principal;
    L.entryS = tr.eS; L.entryT = tr.eT; L.entryRaw = tr.eRaw; L.entryPrice = tr.ePrice; L.entryTs = LD(data.sym[bk[b].sym].sTime + tr.eS);
    L.nFills = 0; L.realized = 0; L.interest = 0; L.open = 1; L.net = 0; L.unrealized = 0;
    L.costs = shares * (tr.ePrice - tr.eRaw);
    L.worst = INFINITY; L.worstT = NAN; L.best = -INFINITY; L.bestT = NAN;
    openLot = nLots++;
    nextExit = 0;
    lotWorstM = 0; lotWorstL = 0;
  };
  auto riskPoint = [&](double m, double l, double r) {  // one point of the portfolio path: banked-capital drawdown
    if (r > rkH) rkH = r;
    const double dm = rkH - m, dl = rkH - l;
    if (dm > bdM) bdM = dm;
    if (dl > bdL) bdL = dl;
  };
  auto exitFill = [&](GbLot& L, const GbFill& f) {
    const double sTimeF = LD(data.sym[bk[L.book].sym].sTime + f.s);
    const double sold = f.partial ? (whole ? floor(L.shares * f.f + 1e-9) : L.shares * f.f) : L.shares;
    const double repaid = f.partial ? (whole ? sold * L.entryPrice : L.principal * f.f) : L.principal;
    const double interest = repaid * rate * ((sTimeF - L.entryTs) / SPY);
    const double proceeds = sold * f.price;
    const double net = proceeds - repaid - interest;
    if (L.nFills >= GB_MAX_FILLS) { if (status == C_OK) { status = C_FILL_CAPACITY; errInfo = L.id; } return; }
    GbLotFill& x = L.fills[L.nFills++];
    x.s = f.s; x.k = f.k; x.t = f.t; x.raw = f.raw; x.price = f.price; x.partial = f.partial; x.shares = sold; x.principal = repaid;
    x.interest = interest; x.proceeds = proceeds; x.net = net; x.reason = f.reason;
    L.realized += net;
    L.interest += interest;
    L.costs += sold * (f.raw - f.price);
    realized += net;
    // a FUNDED unconditional-maximum-hold exit arms the book's cooldown (S counts as session 1)
    if (f.reason == RS_CAP && cooldown[L.book] > 0) blockedUntil[L.book] = f.s + cooldown[L.book];
    if (f.partial) { L.shares = L.shares - sold; L.principal = L.principal - repaid; }
    else {
      L.shares = 0; L.principal = 0; L.open = 0; L.net = L.realized; openLot = -1;
      if (risk) {  // the lot's exit point (metrics.ts: series point (net, net); path point M = R = before + net)
        if (L.net < lotWorstM) lotWorstM = L.net;
        if (L.net < lotWorstL) lotWorstL = L.net;
        const double pm = lotWorstM < 0 ? -lotWorstM : 0, pl = lotWorstL < 0 ? -lotWorstL : 0;
        if (pm > plM) plM = pm;
        if (pl > plL) plL = pl;
        rkBefore += L.net;
        riskPoint(rkBefore, rkBefore, rkBefore);
      }
    }
  };
  auto exitsAt = [&](int s, int sym, int k) {
    while (openLot >= 0 && bk[lots[openLot].book].sym == sym) {
      GbLot& L = lots[openLot];
      const GbTrade& tr = tradeOf(L.book, L.tradeIdx);
      if (nextExit >= tr.nFills) return;
      const GbFill& f = tr.fills[nextExit];
      if (f.s != s || f.k != k) return;
      nextExit++;
      exitFill(L, f);
    }
  };
  // a mark of the open lot in engine.ts remark()'s own arithmetic: pnl = realized + mv − principal − interest
  auto riskMark = [&](const GbLot& L, double price, double sTime) {
    const double interest = L.principal * rate * ((sTime - L.entryTs) / SPY);
    const double mv = L.shares * price;
    const double pnl = L.realized + mv - L.principal - interest;
    const double liq = pnl - (mv * costBps) / 10000;
    if (pnl < lotWorstM) lotWorstM = pnl;
    if (liq < lotWorstL) lotWorstL = liq;
    riskPoint(rkBefore + pnl, rkBefore + liq, rkBefore + L.realized);
  };

  Tracker minute, sessionT;
  trackerInit(minute, 0, LD(ref.bTime + LD(ref.sBarStart + 0)));
  trackerInit(sessionT, 0, LD(ref.sTime + 0));
  Tracker ptrack[GB_MAX_PERIODS];
  bool pOn[GB_MAX_PERIODS];
  for (int i = 0; i < nPeriods; i++) { pOn[i] = false; periods[i].boundary = boundaries[i]; periods[i].equity = NAN; periods[i].pad = 0; }
  double peakPrincipal = 0, peakValue = 0;
  int sessionsHeld = 0;
  int ix[NS];
  for (int sym = 0; sym < NS; sym++) ix[sym] = 0;

  auto markOf = [&](const GbLot& L, double price, double sTime) {
    return L.shares * price - L.principal - L.principal * rate * ((sTime - L.entryTs) / SPY);
  };
  auto lotMark = [&](GbLot& L, double price, double sTime, double t) {
    const double m = L.realized + markOf(L, price, sTime);
    if (m < L.worst) { L.worst = m; L.worstT = t; }
    if (m > L.best) { L.best = m; L.bestT = t; }
  };
  auto record = [&](double value, double t) {
    updateStrict(minute, value, t);
    for (int i = 0; i < nPeriods; i++) if (pOn[i]) updateStrict(ptrack[i], value, t);
    marks++;
  };
  auto printsAt = [&](int s, int sym, double T) {
    const DevSym& ds = data.sym[sym];
    return ix[sym] < LD(ds.sBarCount + s) && LD(ds.bTime + LD(ds.sBarStart + s) + ix[sym]) == T;
  };

  for (int s = 0; s <= endIndex && status == C_OK; s++) {
    const double sTime = LD(ref.sTime + s);
    const double closeTime = LD(ref.sCloseTime + s);
    bool held = openLot >= 0;
    const bool noDec = nextDecisionTime() > closeTime;
    const bool skipBars = openLot < 0 && resBook < 0 && noDec;
    bool quiet = false;
    if (openLot >= 0 && noDec && resBook < 0) {
      const GbLot& L = lots[openLot];
      const GbTrade& tr = tradeOf(L.book, L.tradeIdx);
      quiet = !(nextExit < tr.nFills && tr.fills[nextExit].s == s);
    }

    if (quiet) {
      GbLot& L = lots[openLot];
      const DevSym& ds = data.sym[bk[L.book].sym];
      const int start = LD(ds.sBarStart + s), count = LD(ds.sBarCount + s);
      const double interest = L.principal * rate * ((sTime - L.entryTs) / SPY);
      if (L.principal > peakPrincipal) peakPrincipal = L.principal;
      for (int k = 0; k < count; k++) {
        const double price = LD(ds.bClose + start + k);
        const double mv = L.shares * price;
        if (mv > peakValue) peakValue = mv;
        if (detail) lotMark(L, price, sTime, LD(ds.bTime + start + k));
        if (risk) riskMark(L, price, sTime);
        record(realized + (mv - L.principal - interest), LD(ds.bTime + start + k));
      }
    } else if (!skipBars) {
      for (int sym = 0; sym < NS; sym++) ix[sym] = 0;
      for (;;) {
        double T = INFINITY;
        for (int sym = 0; sym < NS; sym++) {
          if (!symOn[sym]) continue;
          const DevSym& ds = data.sym[sym];
          if (ix[sym] < LD(ds.sBarCount + s)) { const double bt = LD(ds.bTime + LD(ds.sBarStart + s) + ix[sym]); if (bt < T) T = bt; }
        }
        if (T == INFINITY) break;

        const int heldBefore = openLot >= 0 ? bk[lots[openLot].book].sym : -1;

        decideUntil(T);
        for (int e = 0; e < NS; e++) { const int sym = exitOrder[e]; if (sym >= 0 && symOn[sym] && printsAt(s, sym, T)) exitsAt(s, sym, ix[sym]); }
        for (int e = 0; e < NS; e++) {
          const int sym = exitOrder[e];
          if (sym < 0 || !symOn[sym] || !printsAt(s, sym, T)) continue;
          if (resBook >= 0 && bk[resBook].sym == sym) {
            const GbTrade& r = tradeOf(resBook, resIdx);
            if (r.eS == s && r.eK == ix[sym]) { openLotNow(); exitsAt(s, sym, ix[sym]); }
          }
        }

        const int lotAfter = openLot;
        bool markHeld = false;
        for (int sym = 0; sym < NS; sym++) {
          if (!symOn[sym] || !printsAt(s, sym, T)) continue;
          if (sym == heldBefore || (lotAfter >= 0 && sym == bk[lots[lotAfter].book].sym)) markHeld = true;
        }
        if (lotAfter >= 0) held = true;
        if (markHeld) {
          double value = realized;
          if (lotAfter >= 0) {
            GbLot& L = lots[lotAfter];
            const int sym = bk[L.book].sym;
            const DevSym& ds = data.sym[sym];
            const double price = LD(ds.bClose + LD(ds.sBarStart + s) + ix[sym]);
            const double mv = L.shares * price;
            if (mv > peakValue) peakValue = mv;
            if (L.principal > peakPrincipal) peakPrincipal = L.principal;
            if (detail) lotMark(L, price, sTime, T);
            if (risk) riskMark(L, price, sTime);
            value += markOf(L, price, sTime);
          }
          record(value, T);
        }
        for (int sym = 0; sym < NS; sym++) if (symOn[sym] && printsAt(s, sym, T)) ix[sym]++;
      }

      decideUntil(closeTime);
      for (int e = 0; e < NS; e++) { const int sym = exitOrder[e]; if (sym >= 0 && symOn[sym]) exitsAt(s, sym, LD(data.sym[sym].sBarCount + s)); }
      for (int e = 0; e < NS; e++) {
        const int sym = exitOrder[e];
        if (sym < 0 || !symOn[sym]) continue;
        const int count = LD(data.sym[sym].sBarCount + s);
        if (resBook >= 0 && bk[resBook].sym == sym) {
          const GbTrade& r = tradeOf(resBook, resIdx);
          if (r.eS == s && r.eK == count) { openLotNow(); exitsAt(s, sym, count); }
        }
      }
    }

    double closeValue = realized;
    if (openLot >= 0) {
      GbLot& L = lots[openLot];
      const DevSym& ds = data.sym[bk[L.book].sym];
      const double price = LD(ds.sClose + s);
      const double mv = L.shares * price;
      if (mv > peakValue) peakValue = mv;
      if (L.principal > peakPrincipal) peakPrincipal = L.principal;
      if (detail) lotMark(L, price, sTime, closeTime);
      if (risk) riskMark(L, price, sTime);
      closeValue += markOf(L, price, sTime);
      if (writeSeries) { valueAtClose[s] = mv; principalAtClose[s] = L.principal; heldAtClose[s] = (int8_t)L.book; }
      held = true;
    }
    record(closeValue, closeTime);
    updateStrict(sessionT, closeValue, sTime);
    if (writeDaily) daily[s] = closeValue;
    if (held) sessionsHeld++;
    // a period starts after its boundary's close: its tracker's peak is the marked net at that close
    for (int i = 0; i < nPeriods; i++)
      if (boundaries[i] == s) { periods[i].equity = closeValue; pOn[i] = true; trackerInit(ptrack[i], closeValue, closeTime); }
  }

  double unrealized = 0;
  if (status == C_OK && openLot >= 0) {
    GbLot& L = lots[openLot];
    const DevSym& ds = data.sym[bk[L.book].sym];
    const double accrued = L.principal * rate * ((LD(ds.sTime + endIndex) - L.entryTs) / SPY);
    const double mark = L.shares * LD(ds.sClose + endIndex) - L.principal - accrued;
    L.unrealized = mark;
    L.interest += accrued;
    L.net = L.realized + mark;
    unrealized = mark;
    const GbTrade& tr = tradeOf(L.book, L.tradeIdx);
    if (nextExit < tr.nFills && tr.fills[nextExit].s <= endIndex) { status = C_POOL_EXIT_SKIPPED; errInfo = L.id; }
    if (risk) {  // the open lot's own principal loss over its marks (metrics.ts tradeRisk: no exit point)
      const double pm = lotWorstM < 0 ? -lotWorstM : 0, pl = lotWorstL < 0 ? -lotWorstL : 0;
      if (pm > plM) plM = pm;
      if (pl > plL) plL = pl;
    }
  }

  out.net = realized + unrealized;
  out.realized = realized;
  out.unrealized = unrealized;
  out.dd.max = minute.maximum; out.dd.peakT = minute.ddPeakTime; out.dd.troughT = minute.troughTime; out.dd.recoveryT = minute.recoveryTime;
  out.ddDaily.max = sessionT.maximum; out.ddDaily.peakT = sessionT.ddPeakTime; out.ddDaily.troughT = sessionT.troughTime; out.ddDaily.recoveryT = sessionT.recoveryTime;
  for (int i = 0; i < nPeriods; i++) {
    if (pOn[i]) { periods[i].dd.max = ptrack[i].maximum; periods[i].dd.peakT = ptrack[i].ddPeakTime; periods[i].dd.troughT = ptrack[i].troughTime; periods[i].dd.recoveryT = ptrack[i].recoveryTime; }
    else { periods[i].dd.max = 0; periods[i].dd.peakT = NAN; periods[i].dd.troughT = NAN; periods[i].dd.recoveryT = NAN; }
  }
  out.peakPrincipal = peakPrincipal;
  out.peakValue = peakValue;
  out.sessionsHeld = sessionsHeld;
  out.marks = marks;
  out.nLots = nLots;
  out.nFunding = nFunding;
  out.bdMarked = bdM; out.bdLiq = bdL; out.plMarked = plM; out.plLiq = plL;
  if (status != C_OK) { out.status = status; out.errInfo = errInfo; }
  out.executed = 1;
  atomicAdd(executed, 1u);
}

// The legacy topology (v2 dataset, GbCandIn): D1·GDX, D1·VGT, G·GDX, G·VGT on GDX (0), VGT (1); exits VGT then GDX; the
// reference fallback VGT; the risk cost is D1·VGT's friction cost (the encoder writes the run's cost there).
__global__ void poolKernel(DevData data, const GbCandIn* __restrict__ cands, int nCand, const GbTrade* d1Trades, int tradeCapD1,
                           const GbTrade* gTrades, int tradeCapG, const GbRange* __restrict__ ranges, GbCandOut* outs,
                           GbLot* lotsAll, int lotCap, GbFunding* fundAll, int fundCap, GbPeriod* periodsAll, double* dailyAll,
                           double* principalAll, double* valueAll, int8_t* heldAll, int writeSeries, int writeDaily,
                           int endIndexIn, unsigned* executed) {
  const int c = blockIdx.x * blockDim.x + threadIdx.x;
  if (c >= nCand) return;

  GbCandOut& out = outs[c];
  const GbCandIn& cin = cands[c];
  BookView bk[4];
  bool present[4];
  for (int b = 0; b < 2; b++) {
    present[b] = cin.present[b] != 0;
    bk[b].t = d1Trades + ((size_t)c * 2 + b) * tradeCapD1; bk[b].n = present[b] ? out.book[b].nTrades : 0; bk[b].sym = b;
    present[2 + b] = cin.present[2 + b] != 0;
    bk[2 + b].t = gTrades + ((size_t)c * 2 + b) * tradeCapG; bk[2 + b].n = present[2 + b] ? out.book[2 + b].nTrades : 0; bk[2 + b].sym = b;
  }
  const int symOrder[2] = {0, 1};   // GDX, VGT (Priority 3's `symbols`)
  const int exitOrder[2] = {1, 0};  // VGT, then GDX
  const int S = data.sym[0].S;
  const int noCooldown[4] = {0, 0, 0, 0};  // the legacy topology has no post-cap cooldown
  poolCore<4, 2>(data, cin, out, bk, present, symOrder, exitOrder, 1, cin.d1[1].costBps, ranges, lotsAll + (size_t)c * lotCap, lotCap,
                 fundAll + (size_t)c * fundCap, fundCap, periodsAll + (size_t)cin.periodOff,
                 writeDaily ? dailyAll + (size_t)c * S : nullptr, writeSeries ? principalAll + (size_t)c * S : nullptr,
                 writeSeries ? valueAll + (size_t)c * S : nullptr, writeSeries ? heldAll + (size_t)c * S : nullptr,
                 writeSeries, writeDaily, endIndexIn, executed, noCooldown, nullptr);
}

// The D1-only pool (v3 dataset, GbPoolIn): book b on its own symbol slot cin.sym[b] (distinct slots); the timeline's
// symbol order is the BOOK order (runPoolN's d1PoolSpec: symbols and exits in book order), so the reference is the symbol
// of the first enabled book; the risk cost is the candidate's riskCostBps.
// The BOUNDED kernel (research/gpu-phase12/CAPACITY_DECISION.md): one instantiation at GB_MAX_POOL_BOOKS slots serves
// every pool size 1…5 (a per-size instantiation of the same template measured ≤ 8.3 % faster end to end, below the
// predeclared 10 % rule; the comparison build is commit 4624daac's GB_POOL_SPECIALIZED)
__global__ void poolKernelD1N(DevDataN data, const GbPoolIn* __restrict__ cands, int nCand, const GbTrade* trades, int tradeCap,
                              const GbRange* __restrict__ ranges, GbPoolOut* outs, GbLot* lotsAll, int lotCap,
                              GbFunding* fundAll, int fundCap, GbPeriod* periodsAll, double* dailyAll, double* principalAll,
                              double* valueAll, int8_t* heldAll, int writeSeries, int writeDaily, int endIndexIn,
                              unsigned* executed) {
  const int c = blockIdx.x * blockDim.x + threadIdx.x;
  if (c >= nCand) return;

  GbPoolOut& out = outs[c];
  const GbPoolIn& cin = cands[c];
  BookView bk[GB_MAX_POOL_BOOKS];
  bool present[GB_MAX_POOL_BOOKS];
  for (int b = 0; b < GB_MAX_POOL_BOOKS; b++) {
    present[b] = b < (int)cin.nBooks && cin.present[b] != 0;
    bk[b].t = trades + ((size_t)c * GB_MAX_POOL_BOOKS + b) * tradeCap;
    bk[b].n = present[b] ? out.book[b].nTrades : 0;
    bk[b].sym = present[b] ? cin.sym[b] : 0;
  }
  int symOrder[GB_MAX_DATA_SYMS];
  for (int b = 0; b < GB_MAX_DATA_SYMS; b++) symOrder[b] = b < (int)cin.nBooks ? cin.sym[b] : -1;
  const int S = data.S;
  int cooldown[GB_MAX_POOL_BOOKS];  // the admitted cooldowns of the present books (0 = OFF)
  for (int b = 0; b < GB_MAX_POOL_BOOKS; b++) cooldown[b] = present[b] ? cin.cooldown[b] : 0;
  poolCore<GB_MAX_POOL_BOOKS, GB_MAX_DATA_SYMS>(
      data, cin, out, bk, present, symOrder, symOrder, cin.sym[0], cin.riskCostBps, ranges, lotsAll + (size_t)c * lotCap, lotCap,
      fundAll + (size_t)c * fundCap, fundCap, periodsAll + (size_t)cin.periodOff, writeDaily ? dailyAll + (size_t)c * S : nullptr,
      writeSeries ? principalAll + (size_t)c * S : nullptr, writeSeries ? valueAll + (size_t)c * S : nullptr,
      writeSeries ? heldAll + (size_t)c * S : nullptr, writeSeries, writeDaily, endIndexIn, executed, cooldown, out.cdRefused);
}
