// MSD1-A02 S5–S7 (assignment02/PROTOCOL.md §5–§7): descriptive trace sweeps over the frozen standalone traces. Reads ONLY
// A01's sealed exports and records (trades/, signals/, annual/, robustness/, DATA_AUDIT.csv, frozen_candidates.json) and
// A02's own verified outputs (results/baseline/calendar.json, lots-extra.csv, hold/cap-path-marks.csv, folds/traces).
// Opens no door, evaluates no strategy and computes no pooled profit: P&L appears only as each opportunity's ORIGINAL
// standalone lot net (counterfactual proxy), never summed across blockers, pairs or pools.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a02/complementarity.ts
import fs from 'node:fs';
import path from 'node:path';
import {
  type Opp,
  type Trace,
  activeSessions,
  coincidence,
  contention,
  emulateFirstEligible,
  groupCoverage,
  holdProfile,
  idleGaps,
  outcomeSummary,
  overlap,
  parseCsv,
  quantile,
  summary,
  traceFromCsv
} from '../../../src/multi-security-d1-pool-a02/analysis.ts';
import { UNIVERSE, categoryOf, enumeratePools, subsets } from '../../../src/multi-security-d1-pool-a02/pools.ts';
import { a02Results, frozenCandidates, r2, r4, requireDiagnostic, researchDir, writeCsv, writeJson } from './common.ts';

requireDiagnostic('tools/multi-security-d1-pool/a02/complementarity.ts');

const CD = path.join(a02Results, 'complementarity');
const HD = path.join(a02Results, 'hold');
const ED = path.join(a02Results, 'execution');
const KD = path.join(a02Results, 'chronology');
const read = (f: string) => fs.readFileSync(f, 'utf8');
const cal = JSON.parse(read(path.join(a02Results, 'baseline', 'calendar.json'))) as { dates: string[]; closeTime: number[]; firstBarTime: number[] };
const N = cal.dates.length;
const year = (s: number) => cal.dates[s]!.slice(0, 4);
const YEARS = [...new Set(cal.dates.map((d) => d.slice(0, 4)))];
const LEX = [...UNIVERSE] as string[];
const ROLES = ['P', 'A1', 'A2'];
const WINDOWS = ['exact', 0, 1, 3, 5] as const;
const wName = (w: (typeof WINDOWS)[number]) => (w === 'exact' ? 'exact' : w === 0 ? 's0' : `w${w}`);
const rr = (x: number | null) => (x === null ? '' : r4(x));
const med = (xs: number[]) => (xs.length ? quantile(xs, 0.5)! : null);

// ----- traces of all 21 frozen candidates -----
const tr = new Map<string, Trace>();

for (const f of frozenCandidates()) {
  const tag = `${f.symbol}-${f.role}`;

  tr.set(tag, traceFromCsv(read(path.join(researchDir, 'trades', `${tag}.csv`)), read(path.join(researchDir, 'signals', `${tag}.csv`)), cal));
}

const P = (s: string) => tr.get(`${s}-P`)!;
const lexTie = (a: string, b: string) => LEX.filter((x) => x === a || x === b);

// =====================================================================================================================
// 1. per symbol: decisions, activity, idle gaps, intensity
// =====================================================================================================================
const symRows = [...tr.values()].map((t) => {
  const act = activeSessions(t.opps, N);
  const g = idleGaps(t.opps, N);
  const by = Object.fromEntries(YEARS.map((y) => [`decisions_${y}`, t.opps.filter((o) => year(o.dS) === y).length]));

  return {
    symbol: t.sym,
    role: t.role,
    phenotype_id: t.id,
    decisions: t.opps.length,
    deep: t.opps.filter((o) => o.kind === 'deep').length,
    continuation: t.opps.filter((o) => o.kind === 'continuation').length,
    censored: t.opps.filter((o) => o.censored).length,
    virtual_active_sessions: act.reduce((a, b) => a + b, 0),
    virtual_active_share: r4(act.reduce((a, b) => a + b, 0) / N),
    decision_sessions_per_year: r4(t.opps.length / (N / 252)),
    idle_gap_sessions_median: med(g.gaps.slice(1)) ?? '',
    idle_gap_sessions_max: g.gaps.length > 1 ? Math.max(...g.gaps.slice(1)) : '',
    leading_idle_sessions: g.leading,
    trailing_idle_sessions: g.trailing,
    ...by
  };
});

writeCsv(path.join(CD, 'symbols.csv'), symRows);

// =====================================================================================================================
// 2. primaries: 42 ordered pair measurements (A blocks / coincides with B) and 21 unordered pairs
// =====================================================================================================================
const contendedRows: Record<string, unknown>[] = [];
const ordered: Record<string, unknown>[] = [];

for (const a of LEX)
  for (const b of LEX) {
    if (a === b) continue;

    const A = P(a).opps;
    const B = P(b).opps;
    const co = Object.fromEntries(
      WINDOWS.flatMap((w) => {
        const c = coincidence(A, B, w, N);

        return [
          [`${wName(w)}_matched_A_to_B`, c.matchedAB],
          [`${wName(w)}_rate_A_to_B`, rr(c.rateAB)],
          ...(w === 'exact' ? [] : [[`${wName(w)}_independence_A_to_B`, rr(c.independenceAB)]])
        ];
      })
    );
    const con = contention(A, B, lexTie(a, b));
    const blocked = con.filter((c) => c.blocked);
    const out = outcomeSummary(blocked.map((c) => c.b));
    const actA = activeSessions(A, N).reduce((x, y) => x + y, 0);
    const later = blocked.filter((c) => c.laterAvailable);

    for (const c of con)
      contendedRows.push({
        blocker: a,
        blocker_trade: c.a.trade,
        blocker_decision_utc: new Date(c.a.dT * 1000).toISOString(),
        blocker_exit_utc: new Date(c.a.xT * 1000).toISOString(),
        blocker_censored: c.a.censored ? 1 : 0,
        contended: b,
        contended_trade: c.b.trade,
        contended_kind: c.b.kind,
        contended_decision_utc: new Date(c.b.dT * 1000).toISOString(),
        contended_year: year(c.b.dS),
        exact_tie: c.exactTie ? 1 : 0,
        blocked_lexical_tie: c.blocked ? 1 : 0,
        entry_fill_inside: c.fillInside ? 1 : 0,
        later_available: c.laterAvailable ? 1 : 0,
        remaining_sessions_after_blocker_exit: c.remainingSessions ?? '',
        remaining_days_after_blocker_exit: c.remainingDays ?? '',
        contended_original_net_usd: c.b.net,
        contended_censored: c.b.censored ? 1 : 0,
        label: 'counterfactual opportunity proxy (original standalone lot net); not attainable pooled P&L'
      });

    ordered.push({
      A_blocker: a,
      B_contended: b,
      nA: A.length,
      nB: B.length,
      ...co,
      B_decisions_in_A_intervals: con.length,
      exact_ties: con.filter((c) => c.exactTie).length,
      blocked_lexical: blocked.length,
      blocked_rate_of_B: r4(blocked.length / B.length),
      blocked_deep: blocked.filter((c) => c.b.kind === 'deep').length,
      blocked_continuation: blocked.filter((c) => c.b.kind === 'continuation').length,
      B_deep: B.filter((o) => o.kind === 'deep').length,
      B_continuation: B.filter((o) => o.kind === 'continuation').length,
      B_entry_fills_in_A_intervals: con.filter((c) => c.fillInside).length,
      A_active_sessions: actA,
      blocked_per_100_A_active_sessions: r4((100 * blocked.length) / Math.max(1, actA)),
      blocked_outcomes_positive: out.positive,
      blocked_outcomes_negative: out.negative,
      blocked_outcomes_zero: out.zero,
      blocked_sum_positive_usd: r2(out.sumPositive),
      blocked_sum_negative_usd: r2(out.sumNegative),
      blocked_net_closed_usd: r2(out.netClosed),
      blocked_median_usd: out.quantilesClosed.median === null ? '' : r2(out.quantilesClosed.median),
      blocked_p10_usd: out.quantilesClosed.p10 === null ? '' : r2(out.quantilesClosed.p10),
      blocked_p90_usd: out.quantilesClosed.p90 === null ? '' : r2(out.quantilesClosed.p90),
      blocked_censored: out.censored,
      blocked_censored_net_usd: r2(out.censoredNet),
      later_available: later.length,
      later_remaining_sessions_median: med(later.map((c) => c.remainingSessions!)) ?? '',
      later_remaining_days_median: med(later.map((c) => c.remainingDays!)) ?? ''
    });
  }

writeCsv(path.join(CD, 'pairs-ordered.csv'), ordered);
writeCsv(path.join(CD, 'contended-opportunities.csv'), contendedRows);

const pairMetrics = (At: Trace, Bt: Trace) => {
  const A = At.opps;
  const B = Bt.opps;
  const tie = lexTie(At.sym, Bt.sym);
  const rev = [...tie].reverse();
  const ov = overlap(A, B, N);
  const sym = Object.fromEntries(WINDOWS.map((w) => [`${wName(w)}_symmetric_share`, rr(coincidence(A, B, w, N).symmetricShare)]));
  const g = emulateFirstEligible([{ sym: At.sym, opps: A }, { sym: Bt.sym, opps: B }], tie);
  const gr = emulateFirstEligible([{ sym: At.sym, opps: A }, { sym: Bt.sym, opps: B }], rev);
  const granted = (gs: typeof g, s: string) => gs.filter((x) => x.sym === s && x.outcome === 'granted').length;
  const fundedOpps = g.filter((x) => x.outcome === 'granted').map((x) => [...A, ...B].find((o) => o.sym === x.sym && o.trade === x.trade)!);
  const funded = activeSessions(fundedOpps, N).reduce((x, y) => x + y, 0);
  const bA = contention(B, A, tie).filter((c) => c.blocked).length;
  const bB = contention(A, B, tie).filter((c) => c.blocked).length;

  return {
    nA: A.length,
    nB: B.length,
    ...sym,
    s0_session_jaccard: rr(coincidence(A, B, 0, N).sessionJaccard),
    sessions_neither: ov.neither,
    sessions_A_only: ov.aOnly,
    sessions_B_only: ov.bOnly,
    sessions_both_active: ov.both,
    overlap_calendar_days: r2(ov.overlapCalendarDays),
    union_active_sessions: ov.aOnly + ov.bOnly + ov.both,
    pair_complementarity_index: r4((ov.aOnly + ov.bOnly + ov.both) / Math.max(1, ov.activeA + ov.activeB)),
    A_blocked_by_B: bA,
    B_blocked_by_A: bB,
    emulated_lexical_A_granted: granted(g, At.sym),
    emulated_lexical_A_refused: A.length - granted(g, At.sym),
    emulated_lexical_B_granted: granted(g, Bt.sym),
    emulated_lexical_B_refused: B.length - granted(g, Bt.sym),
    emulated_lexical_refused_share: r4((A.length + B.length - granted(g, At.sym) - granted(g, Bt.sym)) / (A.length + B.length)),
    emulated_reversed_A_refused: A.length - granted(gr, At.sym),
    emulated_reversed_B_refused: B.length - granted(gr, Bt.sym),
    tie_order_changes_outcomes: JSON.stringify(g.map((x) => x.outcome)) !== JSON.stringify(emulateFirstEligible([{ sym: At.sym, opps: A }, { sym: Bt.sym, opps: B }], rev).map((x) => x.outcome)) ? 1 : 0,
    funded_occupied_sessions_lexical: funded,
    funded_share_of_virtual_union: r4(funded / Math.max(1, ov.aOnly + ov.bOnly + ov.both))
  };
};

const unordered = subsets(2).map(([a, b]) => ({ A: a!, B: b!, category: categoryOf([a!, b!]), ...pairMetrics(P(a!), P(b!)) }));

writeCsv(path.join(CD, 'pairs-unordered.csv'), unordered);

// 7 × 7 matrices (rows = A, columns = B)
const matrix = (f: (a: string, b: string) => number | string) => LEX.map((a) => ({ A: a, ...Object.fromEntries(LEX.map((b) => [b, a === b ? '' : f(a, b)])) }));
const ordOf = (a: string, b: string) => ordered.find((r) => r.A_blocker === a && r.B_contended === b)!;
const unOf = (a: string, b: string) => unordered.find((r) => (r.A === a && r.B === b) || (r.A === b && r.B === a))!;
const matrices = {
  blocked_rate_of_column_by_row: matrix((a, b) => ordOf(a, b).blocked_rate_of_B as number),
  blocked_count_of_column_by_row: matrix((a, b) => ordOf(a, b).blocked_lexical as number),
  same_session_rate_row_to_column: matrix((a, b) => ordOf(a, b).s0_rate_A_to_B as number),
  w3_rate_row_to_column: matrix((a, b) => ordOf(a, b).w3_rate_A_to_B as number),
  sessions_both_active: matrix((a, b) => unOf(a, b).sessions_both_active),
  pair_complementarity_index: matrix((a, b) => unOf(a, b).pair_complementarity_index),
  s0_session_jaccard: matrix((a, b) => unOf(a, b).s0_session_jaccard)
};

for (const [k, m] of Object.entries(matrices)) writeCsv(path.join(CD, 'matrices', `${k}.csv`), m);

// =====================================================================================================================
// 3. roles: all 3 × 3 combinations per pair (189 unordered phenotype pairs) and the sensitivity by pair
// =====================================================================================================================
const roleRows: Record<string, unknown>[] = [];

for (const [a, b] of subsets(2))
  for (const ra of ROLES)
    for (const rb of ROLES) {
      const At = tr.get(`${a}-${ra}`)!;
      const Bt = tr.get(`${b}-${rb}`)!;
      const m = pairMetrics(At, Bt);

      roleRows.push({ A: a, B: b, A_role: ra, B_role: rb, A_id: At.id, B_id: Bt.id, ...m, B_blocked_rate: r4(m.B_blocked_by_A / m.nB), A_blocked_rate: r4(m.A_blocked_by_B / m.nA) });
    }

writeCsv(path.join(CD, 'roles-phenotype-pairs.csv'), roleRows);

const sens = subsets(2).map(([a, b]) => {
  const rows = roleRows.filter((r) => r.A === a && r.B === b);
  const stat = (k: string) => {
    const xs = rows.map((r) => Number(r[k]));

    return { [`${k}_min`]: r4(Math.min(...xs)), [`${k}_median`]: r4(quantile(xs, 0.5)!), [`${k}_max`]: r4(Math.max(...xs)) };
  };
  const dir = rows.map((r) => Math.sign(Number(r.B_blocked_rate) - Number(r.A_blocked_rate)));

  return {
    A: a,
    B: b,
    combinations: rows.length,
    ...stat('B_blocked_rate'),
    ...stat('A_blocked_rate'),
    ...stat('sessions_both_active'),
    ...stat('pair_complementarity_index'),
    ...stat('s0_symmetric_share'),
    ...stat('w3_symmetric_share'),
    ...stat('emulated_lexical_refused_share'),
    direction_A_blocks_B_more: dir.filter((d) => d > 0).length,
    direction_B_blocks_A_more: dir.filter((d) => d < 0).length,
    direction_equal: dir.filter((d) => d === 0).length,
    direction_consistent: new Set(dir).size === 1 ? 1 : 0
  };
});

writeCsv(path.join(CD, 'roles-sensitivity.csv'), sens);

// =====================================================================================================================
// 4. cross-section over the seven INDEPENDENT standalone traces (not a seven-book pool) and annual pairs
// =====================================================================================================================
const acts = LEX.map((s) => activeSessions(P(s).opps, N));
const crossRows = ['all', ...YEARS].map((y) => {
  const h = new Array(8).fill(0) as number[];
  let n = 0;

  for (let s = 0; s < N; s++) {
    if (y !== 'all' && year(s) !== y) continue;
    n++;
    h[acts.reduce((a, x) => a + x[s]!, 0)]!++;
  }
  return { period: y, sessions: n, ...Object.fromEntries(h.map((v, k) => [`active_${k}`, v])), mean_active: r4(h.reduce((a, v, k) => a + v * k, 0) / n), label: 'seven independent standalone primary traces (descriptive; not a pool)' };
});

writeCsv(path.join(CD, 'cross-section.csv'), crossRows);

const annualRows: Record<string, unknown>[] = [];

for (const [a, b] of subsets(2))
  for (const y of YEARS) {
    const A = P(a!).opps;
    const B = P(b!).opps;
    const tie = lexTie(a!, b!);
    const inY = (o: Opp) => year(o.dS) === y;
    let both = 0;

    for (let s = 0; s < N; s++) if (year(s) === y && acts[LEX.indexOf(a!)]![s] && acts[LEX.indexOf(b!)]![s]) both++;
    annualRows.push({
      A: a,
      B: b,
      year: y,
      A_decisions: A.filter(inY).length,
      B_decisions: B.filter(inY).length,
      B_blocked_by_A: contention(A, B, tie).filter((c) => c.blocked && inY(c.b)).length,
      A_blocked_by_B: contention(B, A, tie).filter((c) => c.blocked && inY(c.b)).length,
      sessions_both_active: both
    });
  }

writeCsv(path.join(CD, 'annual-pairs.csv'), annualRows);

// =====================================================================================================================
// 5. chronological folds: then-selected fold primaries on their slices; the frozen C24 primaries on the same slices
// =====================================================================================================================
const folds = JSON.parse(read(path.join(a02Results, 'folds', 'folds.json'))) as { folds: { cut: string; sym: string; available: boolean; slice: [string, string]; primary: { id: string; cell: string } }[] };
const foldRows: Record<string, unknown>[] = [];
const foldSummary: Record<string, unknown>[] = [];

for (const cut of ['C19', 'C21', 'C23']) {
  const fs0 = folds.folds.filter((f) => f.cut === cut);
  const [from, to] = fs0[0]!.slice;
  const s0 = cal.dates.indexOf(from);
  const s1 = cal.dates.indexOf(to);
  const calF = { dates: cal.dates.slice(0, s1 + 1), closeTime: cal.closeTime.slice(0, s1 + 1) };
  const ft = new Map<string, Trace>();

  for (const f of fs0) {
    if (!f.available) continue;
    ft.set(f.sym, traceFromCsv(read(path.join(a02Results, 'folds', 'traces', `${cut}-${f.sym}-trades.csv`)), read(path.join(a02Results, 'folds', 'traces', `${cut}-${f.sym}-signals.csv`)), calF));
  }

  // restrict a trace to the slice: decisions in the slice are NEW observations; lots open across the boundary are CARRIED
  const inSlice = (t: Trace) => t.opps.filter((o) => o.dS >= s0 && o.dS <= s1);
  const carried = (t: Trace) => t.opps.filter((o) => o.dS < s0 && o.xS >= s0);
  const blockers = (t: Trace) => t.opps.filter((o) => o.xS >= s0 && o.dS <= s1);
  const both = (A: Opp[], B: Opp[]) => {
    const a = activeSessions(A, N);
    const b = activeSessions(B, N);
    let n = 0;

    for (let s = s0; s <= s1; s++) if (a[s] && b[s]) n++;
    return n;
  };

  for (const basis of ['fold primary (then-selected)', 'frozen C24 primary (in-sample, descriptive)'] as const) {
    const T = (s: string) => (basis.startsWith('fold') ? ft.get(s) : P(s));

    for (const [a, b] of subsets(2)) {
      const At = T(a!);
      const Bt = T(b!);

      if (!At || !Bt) {
        foldRows.push({ cut, basis, A: a, B: b, available: 0 });
        continue;
      }

      const tie = lexTie(a!, b!);
      const An = inSlice(At);
      const Bn = inSlice(Bt);

      foldRows.push({
        cut,
        slice: `${from} → ${to}`,
        basis,
        A: a,
        B: b,
        available: 1,
        A_slice_decisions: An.length,
        B_slice_decisions: Bn.length,
        A_carried_in: carried(At).length,
        B_carried_in: carried(Bt).length,
        B_blocked_by_A: contention(blockers(At), Bn, tie).filter((c) => c.blocked).length,
        A_blocked_by_B: contention(blockers(Bt), An, tie).filter((c) => c.blocked).length,
        sessions_both_active: both(blockers(At), blockers(Bt)),
        s0_symmetric_share: rr(coincidence(An, Bn, 0, N).symmetricShare),
        w3_symmetric_share: rr(coincidence(An, Bn, 3, N).symmetricShare)
      });
    }
  }

  foldSummary.push({
    cut,
    slice: `${from} → ${to}`,
    sessions: s1 - s0 + 1,
    primaries: fs0.map((f) => ({ sym: f.sym, available: f.available, id: f.primary.id, cell: f.primary.cell, sliceDecisions: ft.get(f.sym) ? inSlice(ft.get(f.sym)!).length : null, carriedIn: ft.get(f.sym) ? carried(ft.get(f.sym)!).length : null }))
  });
}

writeCsv(path.join(CD, 'folds-pairs.csv'), foldRows);

// rank agreement of both-active sessions between the fold basis and the frozen basis, per fold (Spearman, average ranks)
const spearman = (x: number[], y: number[]) => {
  const rank = (v: number[]) => {
    const idx = v.map((val, i) => ({ val, i })).sort((p, q) => p.val - q.val);
    const r = new Array(v.length).fill(0) as number[];

    for (let i = 0; i < idx.length; ) {
      let j = i;

      while (j + 1 < idx.length && idx[j + 1]!.val === idx[i]!.val) j++;
      for (let k = i; k <= j; k++) r[idx[k]!.i] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  };
  const rx = rank(x);
  const ry = rank(y);
  const mx = rx.reduce((a, b) => a + b, 0) / rx.length;
  const my = ry.reduce((a, b) => a + b, 0) / ry.length;
  const num = rx.reduce((a, v, i) => a + (v - mx) * (ry[i]! - my), 0);
  const den = Math.sqrt(rx.reduce((a, v) => a + (v - mx) ** 2, 0) * ry.reduce((a, v) => a + (v - my) ** 2, 0));

  return den ? num / den : null;
};
const foldAgreement = ['C19', 'C21', 'C23'].map((cut) => {
  const f = foldRows.filter((r) => r.cut === cut && r.available === 1 && String(r.basis).startsWith('fold'));
  const c = foldRows.filter((r) => r.cut === cut && r.available === 1 && String(r.basis).startsWith('frozen'));
  const key = (r: Record<string, unknown>) => `${r.A}+${r.B}`;
  const both = f.filter((r) => c.some((q) => key(q) === key(r)));

  return {
    cut,
    pairs: both.length,
    spearman_both_active_fold_vs_C24: rr(spearman(both.map((r) => Number(r.sessions_both_active)), both.map((r) => Number(c.find((q) => key(q) === key(r))!.sessions_both_active)))),
    spearman_both_active_fold_vs_full_period: rr(spearman(both.map((r) => Number(r.sessions_both_active)), both.map((r) => Number(unOf(String(r.A), String(r.B)).sessions_both_active))))
  };
});

// =====================================================================================================================
// 6. groups: all 112 pools of 2–5 primaries (opportunity coverage; never a funded profit screen)
// =====================================================================================================================
const PRIORITY = ['COPX+DIS+ITB', 'COPX+ITB', 'DIS+GDX+ITB', 'COPX+ITB+VGT', 'DE+DIS+ITB', 'COPX+DE+ITB', 'COPX+DE+DIS+ITB+IYT'];
const groupRows = enumeratePools().map((p) => {
  const g = groupCoverage(p.symbols.map(P), p.tieOrder, N);

  return {
    index: p.index,
    pool: p.key,
    size: p.size,
    category: p.category,
    topologyId: p.topologyId,
    original_priority: PRIORITY.includes(p.key) ? PRIORITY.indexOf(p.key) + 1 : '',
    decisions: g.decisions,
    union_decision_sessions: g.unionDecisionSessions,
    union_active_sessions: g.unionActiveSessions,
    union_active_share: r4(g.unionActiveSessions / N),
    sum_member_active_sessions: g.sumMemberActiveSessions,
    complementarity_index: rr(g.complementarityIndex),
    mean_active_books: r4(g.meanActiveBooks),
    sessions_2plus_active: g.sessionsWith2Plus,
    active_books_histogram: g.activeBooksHistogram.join('|'),
    decisions_inside_another_member: g.decisionsInsideAnother,
    inside_share: rr(g.insideShare),
    emulated_refused_lexical: g.emulatedRefused,
    emulated_refused_share: rr(g.emulatedRefusedShare)
  };
});
// the PREDECLARED descriptive ordering within each size: CI desc, refused share asc, then the lexical list
for (const k of [2, 3, 4, 5]) {
  const rows = groupRows.filter((r) => r.size === k).sort((x, y) => Number(y.complementarity_index) - Number(x.complementarity_index) || Number(x.emulated_refused_share) - Number(y.emulated_refused_share) || String(x.pool).localeCompare(String(y.pool)));

  rows.forEach((r, i) => ((r as Record<string, unknown>).descriptive_order_within_size = i + 1));
}
writeCsv(path.join(CD, 'groups.csv'), groupRows);

// =====================================================================================================================
// 7. holding time and unconditional-cap path diagnostics (design input only)
// =====================================================================================================================
const lotsOf = (tag: string) => parseCsv(read(path.join(researchDir, 'trades', `${tag}.csv`)));
const BUCKETS: [string, number, number][] = [['0-10', 0, 10], ['11-30', 11, 30], ['31-90', 31, 90], ['91-180', 91, 180], ['>180', 181, Infinity]];
const profiles = [...tr.keys()].map((tag) => {
  const lots = lotsOf(tag).map((l) => ({ days: Number(l.hold_calendar_days), censored: l.status !== 'closed', net: Number(l.net_pnl_usd), mae: Number(l.mae_usd), sessions: Number(l.hold_sessions) }));
  const h = holdProfile(lots);
  const total = lots.reduce((a, l) => a + l.net, 0);
  const t = tr.get(tag)!;

  return {
    candidate: tag,
    phenotype_id: t.id,
    lots: h.lots,
    closed: h.closed,
    censored: h.censored,
    censored_days: h.censoredDays.join('|'),
    mean_days: h.closedDays.mean === null ? '' : r2(h.closedDays.mean),
    p10_days: h.closedDays.p10 ?? '',
    p25_days: h.closedDays.p25 ?? '',
    median_days: h.closedDays.median ?? '',
    p75_days: h.closedDays.p75 ?? '',
    p90_days: h.closedDays.p90 ?? '',
    max_days: h.closedDays.max ?? '',
    ...Object.fromEntries(Object.entries(h.shareAbove).map(([k, v]) => [`share_gt_${k}d`, rr(v)])),
    ...Object.fromEntries(Object.entries(h.countAbove).map(([k, v]) => [`count_gt_${k}d`, v])),
    virtual_active_sessions: activeSessions(t.opps, N).reduce((a, b) => a + b, 0),
    total_net_usd: r2(total),
    ...Object.fromEntries(
      BUCKETS.flatMap(([n, lo, hi]) => {
        const b = lots.filter((l) => l.days >= lo && l.days <= hi);

        return [
          [`lots_${n}d`, b.length],
          [`net_${n}d_usd`, r2(b.reduce((a, l) => a + l.net, 0))],
          [`net_share_${n}d`, total > 0 ? r4(b.reduce((a, l) => a + l.net, 0) / total) : 'undefined (net ≤ 0)'],
          [`median_mae_${n}d_usd`, b.length ? r2(quantile(b.map((l) => l.mae), 0.5)!) : '']
        ];
      })
    )
  };
});

writeCsv(path.join(HD, 'profiles.csv'), profiles);

const capMarks = parseCsv(read(path.join(HD, 'cap-path-marks.csv')));
const firstBar = new Map(cal.dates.map((d, i) => [d, cal.firstBarTime[i]!]));
const capRows: Record<string, unknown>[] = [];
const competeRows: Record<string, unknown>[] = [];

for (const tag of tr.keys()) {
  const [sym, role] = tag.split('-') as [string, string];
  const t = tr.get(tag)!;

  for (const C of [5, 10, 15, 20, 30, 45, 60, 90, 120, 180]) {
    const rows = capMarks.filter((r) => r.symbol === sym && r.candidate_role === role && Number(r.cap_days) === C);
    const beyond = rows.filter((r) => r.beyond_cap === '1');
    const closedB = beyond.filter((r) => r.censored === '0');
    const marked = closedB.filter((r) => r.cap_path_net_usd !== '');
    const orig = marked.reduce((a, r) => a + Number(r.original_net_usd), 0);
    const path_ = marked.reduce((a, r) => a + Number(r.cap_path_net_usd), 0);
    // competing decisions of the OTHER primaries inside the tails (cap open, exit]: opportunities a cap would have freed
    // the slot for under the accepted rule; listed per lot, never summed into a profit
    let competing = 0;
    const bySym: Record<string, number> = {};

    for (const r of beyond) {
      const capT = firstBar.get(r.cap_session!)!;
      const lot = t.opps.find((o) => o.trade === Number(r.lot))!;

      for (const s of LEX) {
        if (s === sym) continue;
        const n = P(s).opps.filter((o) => o.dT > capT && o.dT <= lot.xT).length;

        competing += n;
        bySym[s] = (bySym[s] ?? 0) + n;
        if (role === 'P' && n)
          competeRows.push({ candidate: tag, lot: r.lot, cap_days: C, cap_session: r.cap_session, exit_date: r.exit_date, censored: r.censored, competitor: s, competing_decisions: n, competing_original_nets_usd: P(s).opps.filter((o) => o.dT > capT && o.dT <= lot.xT).map((o) => o.net).join('|') });
      }
    }

    capRows.push({
      candidate: tag,
      cap_days: C,
      lots: rows.length,
      beyond_cap: beyond.length,
      beyond_closed_winners: closedB.filter((r) => Number(r.original_net_usd) > 0).length,
      beyond_closed_losers: closedB.filter((r) => Number(r.original_net_usd) < 0).length,
      beyond_censored: beyond.length - closedB.length,
      remaining_days_sum: beyond.reduce((a, r) => a + Number(r.remaining_days || 0), 0),
      remaining_days_median: med(beyond.map((r) => Number(r.remaining_days))) ?? '',
      remaining_days_max: beyond.length ? Math.max(...beyond.map((r) => Number(r.remaining_days))) : '',
      remaining_sessions_sum: beyond.reduce((a, r) => a + Number(r.remaining_sessions || 0), 0),
      share_of_virtual_active_sessions_in_tails: r4(beyond.reduce((a, r) => a + Number(r.remaining_sessions || 0), 0) / Math.max(1, activeSessions(t.opps, N).reduce((a, b) => a + b, 0))),
      path_marked_closed_lots: marked.length,
      original_net_of_marked_lots_usd: r2(orig),
      path_mark_at_cap_net_usd: r2(path_),
      path_minus_original_usd: r2(path_ - orig),
      path_better_lots: marked.filter((r) => Number(r.delta_vs_original_usd) > 0).length,
      path_worse_lots: marked.filter((r) => Number(r.delta_vs_original_usd) < 0).length,
      other_primaries_decisions_in_tails: role === 'P' ? competing : '',
      ...Object.fromEntries(LEX.filter((s) => s !== sym).map((s) => [`in_tails_${s}`, role === 'P' ? (bySym[s] ?? 0) : ''])),
      label: 'path diagnostic (mark at the first open on or after entry + C days), not a capped backtest'
    });
  }
}

writeCsv(path.join(HD, 'caps.csv'), capRows);
writeCsv(path.join(HD, 'cap-competition-primaries.csv'), competeRows);

// =====================================================================================================================
// 8. execution: training-only liquidity and per-lot participation
// =====================================================================================================================
const extra = parseCsv(read(path.join(a02Results, 'baseline', 'lots-extra.csv')));
const audit = parseCsv(read(path.join(researchDir, 'DATA_AUDIT.csv')));
const execRows = LEX.flatMap((s) =>
  ROLES.map((role) => {
    const xs = extra.filter((r) => r.symbol === s && r.candidate_role === role);
    const num = (k: string) => xs.filter((r) => r[k] !== '').map((r) => Number(r[k]));
    const a = audit.find((r) => r.symbol === s)!;
    const q = (k: string, p: number) => (num(k).length ? r4(quantile(num(k), p)!) : '');

    return {
      symbol: s,
      role,
      lots: xs.length,
      minute_coverage_median: a.dev_regular_minute_coverage_median,
      sessions_below_50pct_minutes: a.dev_sessions_below_50pct_minutes,
      median_daily_dollar_volume_usd: a.dev_median_daily_dollar_volume_usd,
      entry_participation_session_median: q('entry_participation_session', 0.5),
      entry_participation_session_p90: q('entry_participation_session', 0.9),
      entry_participation_session_max: num('entry_participation_session').length ? r4(Math.max(...num('entry_participation_session'))) : '',
      exit_participation_session_median: q('exit_participation_session', 0.5),
      exit_participation_session_p90: q('exit_participation_session', 0.9),
      entry_minute_participation_median: q('entry_minute_participation', 0.5),
      entry_minute_participation_p90: q('entry_minute_participation', 0.9),
      entry_minute_participation_max: num('entry_minute_participation').length ? r4(Math.max(...num('entry_minute_participation'))) : '',
      exit_minute_participation_median: q('exit_minute_participation', 0.5),
      exit_minute_participation_p90: q('exit_minute_participation', 0.9),
      entries_minute_participation_gt_1: num('entry_minute_participation').filter((v) => v > 1).length,
      exits_minute_participation_gt_1: num('exit_minute_participation').filter((v) => v > 1).length,
      entries_at_closing_print: xs.filter((r) => r.entry_at_closing_print === '1').length,
      exits_at_closing_print: xs.filter((r) => r.exit_at_closing_print === '1').length,
      label: 'training-only (2016–2024) liquidity proxy: $100,000 ÷ dollar volume (close × volume of the regular-session minute bars); no fill model'
    };
  })
);

writeCsv(path.join(ED, 'liquidity.csv'), execRows);

// =====================================================================================================================
// 9. chronology: descriptive decomposition from the sealed records (no re-optimization)
// =====================================================================================================================
const foldsCsv = parseCsv(read(path.join(researchDir, 'robustness', 'folds.csv')));
const seqCsv = parseCsv(read(path.join(researchDir, 'robustness', 'sequential.csv')));
const annual = parseCsv(read(path.join(researchDir, 'annual', 'ALL_ANNUAL.csv')));
const chronoRows = LEX.map((s) => {
  const seq = seqCsv.find((r) => r.symbol === s)!;
  const fr = foldsCsv.filter((r) => r.symbol === s && r.roles!.split(' | ').includes('primary D'));
  const ann = annual.filter((r) => r.symbol === s && r.candidate_role === 'P');
  const lots = lotsOf(`${s}-P`);
  const total = lots.reduce((a, l) => a + Number(l.net_pnl_usd), 0);
  const y2020 = Number(ann.find((r) => r.year === '2020')!.marked_net_change_usd);
  const big = Math.max(...lots.map((l) => Number(l.net_pnl_usd)));
  const cells = [...folds.folds.filter((f) => f.sym === s).map((f) => `${f.cut}:${f.primary.cell}`), `C24:${frozenCandidates().find((f) => f.symbol === s && f.role === 'P')!.cell}`];
  const losingYears = ann.filter((r) => Number(r.marked_net_change_usd) < 0).length;

  return {
    symbol: s,
    verdict: seq.supported === 'true' ? 'supported' : 'unsupported',
    failure_mode: Number(seq.sequentialNet) <= 0 ? 'sequential net ≤ 0' : Number(seq.sequentialDd) > 40000 ? 'sequential DD > $40k (net > 0)' : 'none',
    sequential_net_usd: seq.sequentialNet,
    sequential_dd_usd: seq.sequentialDd,
    drawdown_at: seq.drawdownAt,
    ...Object.fromEntries(fr.flatMap((r) => [[`${r.cutoff}_training_net`, r.trainingNetAtCutoff], [`${r.cutoff}_slice_net`, r.sliceNet], [`${r.cutoff}_slice_dd`, r.sliceDd], [`${r.cutoff}_slice_lots`, r.sliceLots], [`${r.cutoff}_nb_breach40_next_slice`, r.nbBreachShare40], [`${r.cutoff}_nb_breach35_training`, r.nbTrainingBreachShare35]])),
    fold_and_final_cells: cells.join(' | '),
    distinct_cells: new Set(cells.map((c) => c.split(':')[1])).size,
    C24_primary_lots: lots.length,
    C24_net_usd: r2(total),
    share_of_net_2020: total > 0 ? r4(y2020 / total) : '',
    largest_lot_share_of_net: total > 0 ? r4(big / total) : '',
    C24_losing_years: losingYears,
    DA_verdict: seq.DA_verdict,
    DA_net_usd: seq.DA_net,
    DA_dd_usd: seq.DA_dd
  };
});

writeCsv(path.join(KD, 'chronology.csv'), chronoRows);

// =====================================================================================================================
// 10. summary
// =====================================================================================================================
const catBest = (['neither', 'VGT only', 'GDX only', 'both'] as const).map((c) => {
  const rows = groupRows.filter((r) => r.category === c);

  return {
    category: c,
    pools: rows.length,
    bySize: Object.fromEntries([2, 3, 4, 5].map((k) => [k, rows.filter((r) => r.size === k).length])),
    highestCIBySize: Object.fromEntries([2, 3, 4, 5].map((k) => {
      const r = rows.filter((x) => x.size === k).sort((x, y) => Number(y.complementarity_index) - Number(x.complementarity_index))[0];

      return [k, r ? { pool: r.pool, ci: r.complementarity_index, refusedShare: r.emulated_refused_share } : null];
    }))
  };
});

writeJson(path.join(CD, 'summary.json'), {
  kind: 'MSD1-A02 opportunity complementarity summary (descriptive; training 2016-01-04 → 2024-12-31; NON-OFFICIAL)',
  finished: new Date().toISOString(),
  conventions: 'assignment02/PROTOCOL.md §5: virtual interval [decision, final exit] closed; a decision at an exit instant is blocked; exact ties resolved by the lexical tie order; censored lots end at the 2024-12-31 close; sessions = the common D24 calendar (2,264)',
  sessions: N,
  traces: [...tr.keys()],
  primaries: Object.fromEntries(LEX.map((s) => [s, { decisions: P(s).opps.length, deep: P(s).opps.filter((o) => o.kind === 'deep').length, continuation: P(s).opps.filter((o) => o.kind === 'continuation').length, censored: P(s).opps.filter((o) => o.censored).length, activeSessions: activeSessions(P(s).opps, N).reduce((a, b) => a + b, 0) }])),
  counts: { orderedPairs: ordered.length, unorderedPairs: unordered.length, phenotypePairs: roleRows.length, contendedRows: contendedRows.length, groups: groupRows.length, foldPairRows: foldRows.length },
  crossSection: crossRows[0],
  folds: foldSummary,
  foldAgreement,
  categories: catBest,
  holdSummary: summary(profiles.filter((p) => String(p.candidate).endsWith('-P')).map((p) => Number(p.max_days)))
});
console.log(`DONE: ${ordered.length} ordered pairs, ${unordered.length} unordered, ${roleRows.length} phenotype pairs, ${groupRows.length} groups, ${foldRows.length} fold rows`);
