// MSD1-A02 — pure trace-sweep functions over the frozen standalone D1 traces (research/multi-security-d1-pool/assignment02/
// PROTOCOL.md §5–§6). Descriptive only: nothing here evaluates a strategy, funds a pool's profit or ranks by profit.
//
// Conventions (the accepted allocator, src/d1-pools/pool.ts runPoolN):
// - An OPPORTUNITY is a D1 decision; in a standalone book it maps 1:1 to a lot (checked by the loader).
// - Its VIRTUAL INTERVAL is the CLOSED interval [dT, xT]: the allocator reserves at the grant (dT) and frees the slot only
//   after the final exit fill (xT); decisions at an instant are decided BEFORE that instant's exits, so a decision at xT is
//   still blocked. A lot open at the window end is CENSORED (xT = the last close) and flagged.
// - Identical decision instants are resolved by an explicit tie order (a list of symbols).
// - Sessions: indices into the common development calendar; a lot is virtually ACTIVE in every session from its decision
//   session to its exit session inclusive.
export interface Opp {
  sym: string;
  role: string;
  id: string;
  trade: number;
  kind: string; // deep | continuation
  dT: number; // decision instant (Unix seconds)
  eT: number; // entry fill instant
  xT: number; // final exit fill instant (the last close when censored)
  dS: number;
  eS: number;
  xS: number;
  censored: boolean;
  net: number; // the original standalone lot net (realized; marked when censored)
}

export interface Trace {
  sym: string;
  role: string;
  id: string;
  opps: Opp[];
}

// ----- quantiles (linear interpolation between order statistics, the standard's convention) -----

export const quantile = (xs: readonly number[], p: number) => {
  if (!xs.length) return null;

  const s = [...xs].sort((a, b) => a - b);
  const h = (s.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);

  return s[lo]! + (h - lo) * (s[hi]! - s[lo]!);
};

export const summary = (xs: readonly number[]) => ({
  n: xs.length,
  sum: xs.reduce((a, b) => a + b, 0),
  mean: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null,
  min: xs.length ? Math.min(...xs) : null,
  p10: quantile(xs, 0.1),
  p25: quantile(xs, 0.25),
  median: quantile(xs, 0.5),
  p75: quantile(xs, 0.75),
  p90: quantile(xs, 0.9),
  max: xs.length ? Math.max(...xs) : null
});

// ----- calendar -----

const nyDateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});
export const nyDate = (t: number) => nyDateFmt.format(new Date(t * 1000));

export interface Calendar {
  dates: string[];
  closeTime: number[];
}

export const sessionIndexer = (cal: Calendar) => {
  const idx = new Map(cal.dates.map((d, i) => [d, i]));

  return (t: number) => {
    const s = idx.get(nyDate(t));

    if (s === undefined) throw new Error(`instant ${t} (${nyDate(t)}) is not a session of the calendar`);
    return s;
  };
};

// ----- minimal CSV (A01's exports: header row, RFC-4180 quoting) -----

export const parseCsv = (text: string): Record<string, string>[] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;

    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }

  const [head, ...body] = rows;

  return body.map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i] ?? ''])));
};

const sec = (iso: string) => {
  const t = Date.parse(iso);

  if (!Number.isFinite(t)) throw new Error(`bad instant ${iso}`);
  return t / 1000;
};

// A trace from A01's trades CSV (one row per lot) checked against its signals CSV (decision ↔ lot 1:1, same instants).
export const traceFromCsv = (tradesCsv: string, signalsCsv: string, cal: Calendar): Trace => {
  const sOf = sessionIndexer(cal);
  const end = cal.closeTime.at(-1)!;
  const lots = parseCsv(tradesCsv);
  const events = parseCsv(signalsCsv);
  const decisions = events.filter((e) => e.event === 'decision');

  if (!lots.length) throw new Error('a trace without lots');
  if (decisions.length !== lots.length)
    throw new Error(
      `${lots[0]!.symbol} ${lots[0]!.candidate_role}: ${decisions.length} decisions ≠ ${lots.length} lots`
    );

  const opps = lots.map((l, i) => {
    const d = decisions[i]!;

    if (Number(d.trade) !== Number(l.lot) || d.utc !== l.decision_utc || d.kind !== l.kind)
      throw new Error(`${l.symbol} ${l.candidate_role} lot ${l.lot}: the decision event does not match the lot`);

    const censored = l.status !== 'closed';
    const dT = sec(l.decision_utc!);
    const eT = sec(l.entry_utc!);
    const xT = censored ? end : sec(l.exit_utc!);

    return {
      sym: l.symbol!,
      role: l.candidate_role!,
      id: l.phenotype_id!,
      trade: Number(l.lot),
      kind: l.kind!,
      dT,
      eT,
      xT,
      dS: sOf(dT),
      eS: sOf(eT),
      xS: censored ? cal.dates.length - 1 : sOf(xT),
      censored,
      net: Number(l.net_pnl_usd)
    };
  });

  for (let i = 1; i < opps.length; i++)
    if (!(opps[i]!.dT > opps[i - 1]!.xT))
      throw new Error(`${opps[i]!.sym}: decision ${opps[i]!.trade} inside its own previous lot`);
  return { sym: opps[0]!.sym, role: opps[0]!.role, id: opps[0]!.id, opps };
};

// ----- activity in sessions -----

export const activeSessions = (opps: readonly Opp[], n: number) => {
  const a = new Uint8Array(n);

  for (const o of opps) for (let s = o.dS; s <= o.xS; s++) a[s] = 1;
  return a;
};

export const idleGaps = (opps: readonly Opp[], n: number) => {
  const gaps: number[] = [];
  let prev = -1;

  for (const o of opps) {
    gaps.push(o.dS - prev - 1);
    prev = o.xS;
  }
  return { gaps, leading: opps.length ? opps[0]!.dS : n, trailing: opps.length ? n - 1 - opps.at(-1)!.xS : n };
};

// ----- coincidence (both directions; each A decision counted once) -----

export type Window = 'exact' | number; // number = ±w sessions (0 = same session)

export const decisionSessions = (opps: readonly Opp[], n: number) => {
  const a = new Uint8Array(n);

  for (const o of opps) a[o.dS] = 1;
  return a;
};

const dilate = (a: Uint8Array, w: number) => {
  const out = new Uint8Array(a.length);

  for (let s = 0; s < a.length; s++)
    if (a[s]) for (let t = Math.max(0, s - w); t <= Math.min(a.length - 1, s + w); t++) out[t] = 1;
  return out;
};

export const matched = (A: readonly Opp[], B: readonly Opp[], w: Window, n: number) => {
  if (w === 'exact') {
    const tb = new Set(B.map((o) => o.dT));

    return A.filter((o) => tb.has(o.dT)).length;
  }
  const near = dilate(decisionSessions(B, n), w);

  return A.filter((o) => near[o.dS] === 1).length;
};

export const coincidence = (A: readonly Opp[], B: readonly Opp[], w: Window, n: number) => {
  const ab = matched(A, B, w, n);
  const ba = matched(B, A, w, n);
  const sa = decisionSessions(A, n);
  const sb = decisionSessions(B, n);
  let inter = 0;
  let union = 0;

  for (let s = 0; s < n; s++) {
    if (sa[s] && sb[s]) inter++;
    if (sa[s] || sb[s]) union++;
  }

  const benchB = w === 'exact' ? null : dilate(sb, w).reduce((x, y) => x + y, 0) / n;
  const benchA = w === 'exact' ? null : dilate(sa, w).reduce((x, y) => x + y, 0) / n;

  return {
    window: w,
    nA: A.length,
    nB: B.length,
    matchedAB: ab,
    matchedBA: ba,
    rateAB: A.length ? ab / A.length : null,
    rateBA: B.length ? ba / B.length : null,
    symmetricShare: A.length + B.length ? (ab + ba) / (A.length + B.length) : null,
    sessionJaccard: w === 0 ? (union ? inter / union : null) : null,
    independenceAB: benchB, // share of sessions within w of a B decision (A→B benchmark)
    independenceBA: benchA
  };
};

// ----- contention: B's decisions inside A's virtual intervals -----

export interface Contended {
  b: Opp;
  a: Opp;
  exactTie: boolean;
  blocked: boolean; // inside A's interval (a tie counts only when A precedes B in the tie order)
  fillInside: boolean;
  laterAvailable: boolean; // B still virtually active after A's exit (availability only)
  remainingSessions: number | null;
  remainingDays: number | null;
}

// the A lot whose closed interval holds instant t (A's intervals are disjoint and sorted), or null
export const holder = (A: readonly Opp[], t: number) => {
  let lo = 0;
  let hi = A.length - 1;
  let best = -1;

  while (lo <= hi) {
    const m = (lo + hi) >> 1;

    if (A[m]!.dT <= t) {
      best = m;
      lo = m + 1;
    } else hi = m - 1;
  }
  return best >= 0 && t <= A[best]!.xT ? A[best]! : null;
};

export const tieRank = (tie: readonly string[]) => {
  const r = new Map(tie.map((s, i) => [s, i]));

  return (sym: string) => {
    const x = r.get(sym);

    if (x === undefined) throw new Error(`${sym} is not in the tie order [${tie.join(', ')}]`);
    return x;
  };
};

const days = (t0: number, t1: number) =>
  Math.round((Date.parse(`${nyDate(t1)}T00:00:00Z`) - Date.parse(`${nyDate(t0)}T00:00:00Z`)) / 86_400_000);

export const contention = (A: readonly Opp[], B: readonly Opp[], tie: readonly string[]): Contended[] => {
  const rank = tieRank(tie);
  const out: Contended[] = [];

  for (const b of B) {
    const a = holder(A, b.dT);

    if (!a) continue;

    const exactTie = a.dT === b.dT;
    const blocked = !exactTie || rank(a.sym) < rank(b.sym);
    const later = !a.censored && a.xT < b.xT;

    out.push({
      b,
      a,
      exactTie,
      blocked,
      fillInside: a.dT <= b.eT && b.eT <= a.xT,
      laterAvailable: later,
      remainingSessions: later ? b.xS - a.xS : null,
      remainingDays: later ? days(a.xT, b.xT) : null
    });
  }
  return out;
};

export const outcomeSummary = (opps: readonly Opp[]) => {
  const closed = opps.filter((o) => !o.censored);
  const pos = closed.filter((o) => o.net > 0).map((o) => o.net);
  const neg = closed.filter((o) => o.net < 0).map((o) => o.net);

  return {
    n: opps.length,
    closed: closed.length,
    censored: opps.length - closed.length,
    censoredNet: opps.filter((o) => o.censored).reduce((x, o) => x + o.net, 0),
    positive: pos.length,
    negative: neg.length,
    zero: closed.length - pos.length - neg.length,
    sumPositive: pos.reduce((x, y) => x + y, 0),
    sumNegative: neg.reduce((x, y) => x + y, 0),
    netClosed: closed.reduce((x, o) => x + o.net, 0),
    quantilesClosed: summary(closed.map((o) => o.net))
  };
};

// ----- exposure overlap -----

export const overlap = (A: readonly Opp[], B: readonly Opp[], n: number) => {
  const a = activeSessions(A, n);
  const b = activeSessions(B, n);
  const c = { neither: 0, aOnly: 0, bOnly: 0, both: 0 };

  for (let s = 0; s < n; s++) {
    if (a[s] && b[s]) c.both++;
    else if (a[s]) c.aOnly++;
    else if (b[s]) c.bOnly++;
    else c.neither++;
  }

  let seconds = 0;
  let i = 0;
  let j = 0;

  while (i < A.length && j < B.length) {
    const lo = Math.max(A[i]!.dT, B[j]!.dT);
    const hi = Math.min(A[i]!.xT, B[j]!.xT);

    if (hi > lo) seconds += hi - lo;
    if (A[i]!.xT < B[j]!.xT) i++;
    else j++;
  }
  return { ...c, activeA: c.aOnly + c.both, activeB: c.bOnly + c.both, overlapCalendarDays: seconds / 86_400 };
};

// ----- the accepted single-slot allocation, TIMING ONLY (no P&L is ever aggregated here) -----

export interface Grant {
  sym: string;
  trade: number;
  dT: number;
  outcome: 'granted' | 'refused';
  occupant: string | null;
}

// Funding only at a decision instant; grant iff the slot is free (no funded lot open and no order reserved); a granted lot
// holds the slot through its final exit fill inclusive; same-instant decisions in the tie order; refusals never feed back.
export const emulateFirstEligible = (
  traces: readonly { sym: string; opps: readonly Opp[] }[],
  tie: readonly string[]
): Grant[] => {
  const rank = tieRank(tie);
  const all = traces
    .flatMap((t) => t.opps.map((o) => ({ o, r: rank(t.sym) })))
    .sort((x, y) => x.o.dT - y.o.dT || x.r - y.r);
  const out: Grant[] = [];
  let busy: Opp | null = null;

  for (const { o } of all) {
    if (busy && o.dT <= busy.xT) {
      if (busy.sym === o.sym) throw new Error(`${o.sym} decided while it holds a lot (trade ${o.trade})`);
      out.push({ sym: o.sym, trade: o.trade, dT: o.dT, outcome: 'refused', occupant: busy.sym });
    } else {
      busy = o;
      out.push({ sym: o.sym, trade: o.trade, dT: o.dT, outcome: 'granted', occupant: null });
    }
  }
  return out;
};

// ----- groups (2–5 books): opportunity coverage and contention proxies from trace sweeps -----

export const groupCoverage = (traces: readonly Pick<Trace, 'sym' | 'opps'>[], tie: readonly string[], n: number) => {
  const act = traces.map((t) => activeSessions(t.opps, n));
  const hist = new Array(traces.length + 1).fill(0) as number[];
  let unionActive = 0;
  let sumActive = 0;
  let activeBookSessions = 0;

  for (let s = 0; s < n; s++) {
    let k = 0;

    for (const a of act) k += a[s]!;
    hist[k]!++;
    if (k) unionActive++;
    activeBookSessions += k;
  }
  for (const a of act) sumActive += a.reduce((x, y) => x + y, 0);

  const decS = new Uint8Array(n);

  for (const t of traces) for (const o of t.opps) decS[o.dS] = 1;

  // member decisions inside ANOTHER member's virtual interval, each decision counted ONCE (de-duplicated across blockers)
  let inside = 0;
  let decisions = 0;

  for (const t of traces)
    for (const o of t.opps) {
      decisions++;
      if (traces.some((u) => u.sym !== t.sym && holder(u.opps, o.dT) !== null)) inside++;
    }

  const grants = emulateFirstEligible(traces, tie);
  const refused = grants.filter((g) => g.outcome === 'refused').length;

  return {
    books: traces.length,
    decisions,
    unionDecisionSessions: decS.reduce((x, y) => x + y, 0),
    unionActiveSessions: unionActive,
    sumMemberActiveSessions: sumActive,
    complementarityIndex: sumActive ? unionActive / sumActive : null,
    activeBooksHistogram: hist,
    meanActiveBooks: activeBookSessions / n,
    sessionsWith2Plus: hist.slice(2).reduce((x, y) => x + y, 0),
    decisionsInsideAnother: inside,
    insideShare: decisions ? inside / decisions : null,
    emulatedRefused: refused,
    emulatedRefusedShare: decisions ? refused / decisions : null
  };
};

// ----- holding time -----

export const HOLD_THRESHOLDS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180] as const;

export const holdProfile = (lots: readonly { days: number; censored: boolean; net: number }[]) => {
  const closed = lots.filter((l) => !l.censored);
  const d = closed.map((l) => l.days);

  return {
    lots: lots.length,
    closed: closed.length,
    censored: lots.length - closed.length,
    censoredDays: lots.filter((l) => l.censored).map((l) => l.days),
    closedDays: summary(d),
    shareAbove: Object.fromEntries(
      HOLD_THRESHOLDS.map((x) => [x, closed.length ? d.filter((y) => y > x).length / closed.length : null])
    ),
    countAbove: Object.fromEntries(HOLD_THRESHOLDS.map((x) => [x, d.filter((y) => y > x).length]))
  };
};
