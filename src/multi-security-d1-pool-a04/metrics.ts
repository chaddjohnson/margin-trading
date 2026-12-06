// MSD1-A04 per-arm figures (PROTOCOL.md §7): reductions of ONE official detail record (the pooled replay's compact record,
// its lot rows and its risk envelope; nothing else) and the matched comparison of an arm's lots with its row's OFF arm in
// the same job. Every figure is the actual pooled replay; standalone sums are never used. Nothing here evaluates.
//
// Definitions (frozen):
//   centre net            the marked net at the door's last close (realized + open mark; the canonical basis)
//   three risk metrics    marked minute drawdown (rec.dd), principal loss and banked drawdown on the liquidation basis
//                         (the envelope; marked-basis values reported beside them)
//   centre risk-qualified no evaluation error and Q2 of re-40-25-25@1.0.0 at the centre (assessArm, arm D): the three
//                         gated metrics within $40k / $25k / $25k
//   realized-equity DD    REPORT-ONLY: the largest fall of the cumulative realized lot net ordered by exit date (then
//                         lot order) from its running peak (starting at 0)
//   annual realized       Σ closed lots' net by exit year; annual marked = the record's `years`
//   hold                  calendar days held (LotRow.days); closed lots and open (censored at the door's end) apart
//   cap exits             funded lots whose final exit reason is the cap: count, book, realized age (days), age − N
//                         (0 = the first eligible open fell exactly N days after the entry session), net, wins/losses
//   lot order             the pool has ONE exclusive funded slot: its lots never overlap, so the record's lot rows are in
//                         entry order and the next row is the next funded lot
//   matched lots          (book, entry session, raw entry price) identical in the arm and the row's OFF arm (the same
//                         virtual trade funded in both): identical (same exit
//                         date, reason and net) or changed; OFF-only lots ("lost"), arm-only lots ("new"); Σ nets; the
//                         residual of Δnet not explained by matched Δ + new − lost (0 up to rounding: lot nets sum to the
//                         marked net by construction; reported, never forced)
//   redeployment          after each funded cap exit: the next funded entry (any book): same book or another, sessions
//                         after the exit session (0 = same session; ≤ 1, ≤ 5, ≤ 10, later, none)
import { createHash } from 'node:crypto';
import { canonHash } from '../gpu-backend/canon.ts';
import type { Envelope } from '../gpu-backend/batch.ts';
import type { PoolDRec } from '../d1-pools/evaluate.ts';
import type { LotRow } from '../vg-l0-risk-families/evaluate.ts';
import { CAP_REASON } from '../d1-hold-cap/config.ts';
import { assessArm } from '../vg-l0-risk-envelope-pilot/fitness.ts';
import { armPolicy } from '../multi-security-d1-pool/context.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import type { Arm } from './population.ts';

export type DRec = PoolDRec & { error?: string; envelope?: Envelope };

const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const stats = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);

  return s.length
    ? {
        n: s.length,
        mean: r2(s.reduce((a, x) => a + x, 0) / s.length),
        median: quantile(s, 0.5),
        p90: quantile(s, 0.9),
        max: s.at(-1)!,
        over30: s.filter((x) => x > 30).length,
        over60: s.filter((x) => x > 60).length,
        over90: s.filter((x) => x > 90).length
      }
    : { n: 0, mean: null, median: null, p90: null, max: null, over30: 0, over60: 0, over90: 0 };
};

export const centreRiskQualified = (r: DRec) => !r.error && assessArm(r as never, armPolicy('D'), 'A04 centre').pass;

export const lotsDigest = (rows: readonly LotRow[]) => createHash('sha256').update(JSON.stringify(rows)).digest('hex');

// the canonical bit-exact hash of the detail record as the CPU reference builds it (the envelope stripped): the CPU
// diagnostic reconciles every arm to it
export const detailHashOf = (r: DRec) => {
  const x: Record<string, unknown> = { ...r };

  delete x.envelope;
  return canonHash(x);
};

const realizedEquityDd = (rows: readonly LotRow[]) => {
  const closed = rows
    .map((x, i) => ({ x, i }))
    .filter((y) => y.x.exit !== null)
    .sort((a, b) => (a.x.exit! < b.x.exit! ? -1 : a.x.exit! > b.x.exit! ? 1 : a.i - b.i))
    .map((y) => y.x);
  let eq = 0;
  let peak = 0;
  let dd = 0;

  for (const x of closed) {
    eq += x.net;
    peak = Math.max(peak, eq);
    dd = Math.max(dd, peak - eq);
  }
  return r2(dd);
};

const annualRealized = (rows: readonly LotRow[]) => {
  const out: Record<string, number> = {};

  for (const x of rows) if (x.exit !== null) out[x.exit.slice(0, 4)] = (out[x.exit.slice(0, 4)] ?? 0) + x.net;
  return Object.fromEntries(Object.entries(out).map(([y, v]) => [y, r2(v)]));
};

const capDaysOfBook = (a: Arm, book: string) => {
  const v = a.cap?.books[book];

  return v?.mode === 'on' ? v.days : null;
};

// the per-arm reductions of one detail record
export const armFigures = (a: Arm, r: DRec, sessionIndex: (d: string) => number) => {
  if (r.error) return { error: r.error };

  const rows = r.risk.rows;
  const closed = rows.filter((x) => x.exit !== null);
  const open = rows.filter((x) => x.exit === null);
  const capLots = closed.filter((x) => x.reason === CAP_REASON);
  const reasons: Record<string, number> = {};

  for (const x of rows) reasons[x.reason] = (reasons[x.reason] ?? 0) + 1;

  const books = Object.keys(r.books);
  // redeployment after each funded cap exit: the next lot row is the next funded lot (one slot; rows in entry order)
  const capIdx = rows.flatMap((x, i) => (x.exit !== null && x.reason === CAP_REASON ? [i] : []));
  const after = capIdx.map((i) => {
    const x = rows[i]!;
    const e = sessionIndex(x.exit!);
    const next = rows[i + 1] ?? null;
    const gap = next ? sessionIndex(next.entry) - e : null;

    return {
      book: x.book,
      nextBook: next?.book ?? null,
      same: next ? next.book === x.book : null,
      gap,
      nextNet: next ? next.net : null,
      nextReason: next ? next.reason : null
    };
  });
  const bucket = (g: number | null) =>
    g === null ? 'none' : g === 0 ? 'same session' : g <= 1 ? '≤ 1' : g <= 5 ? '≤ 5' : g <= 10 ? '≤ 10' : '> 10';
  const redeploy: Record<string, { same: number; other: number }> = {};

  for (const x of after) {
    const k = bucket(x.gap);
    const v = (redeploy[k] ??= { same: 0, other: 0 });

    if (x.same === true) v.same++;
    else if (x.same === false) v.other++;
  }

  // repeated capped episodes: a cap exit whose same book's next funded lot is also closed by the cap
  let repeated = 0;

  for (const i of capIdx) {
    const next = rows.slice(i + 1).find((y) => y.book === rows[i]!.book);

    if (next && next.reason === CAP_REASON) repeated++;
  }

  return {
    centre: {
      net: r.net,
      realized: r.realized,
      unrealized: r.unrealized,
      dd: r.dd,
      ddDaily: r.ddDaily,
      lots: r.lots,
      wins: r.wins,
      losses: r.losses,
      lossSum: r.lossSum,
      worstLoss: r.worstLoss,
      largestWin: r.largestWin,
      interest: r.interest,
      costs: r.costs,
      sessionsHeld: r.sessionsHeld,
      sessions: r.sessions,
      occupancy: r.sessions ? r4(r.sessionsHeld / r.sessions) : null,
      peakPrincipal: r.peakPrincipal,
      topEpisodeShare: r.topEpisodeShare,
      episodes: r.episodes,
      signature: r.signature,
      funded: r.funded,
      years: r.years
    },
    envelope: r.envelope ?? null,
    risk: {
      markedDd: r.dd,
      principalLossLiquidation: r.envelope?.principalLossLiquidation ?? null,
      bankedDdLiquidation: r.envelope?.bankedDdLiquidation ?? null,
      principalLossMarked: r.envelope?.principalLossMarked ?? null,
      bankedDdMarked: r.envelope?.bankedDdMarked ?? null,
      qualified: centreRiskQualified(r)
    },
    realizedEquityDd: realizedEquityDd(rows),
    annualRealized: annualRealized(rows),
    books: Object.fromEntries(
      books.map((b) => {
        const x = r.books[b]!;
        const v = r.virtual[b];

        return [
          b,
          {
            capDays: capDaysOfBook(a, b),
            funded: x.lots,
            booked: x.booked,
            principalDays: x.principalDays,
            decisions: x.decisions,
            granted: x.granted,
            refused: x.refused,
            wins: x.wins,
            losses: x.losses,
            open: x.open,
            virtualTrades: v?.trades ?? null,
            virtualNet: v?.net ?? null,
            capFunded: r.cap?.[b]?.funded ?? 0,
            rc: r.rc?.[b] ?? null
          }
        ];
      })
    ),
    hold: {
      closed: stats(closed.map((x) => x.days)),
      open: { n: open.length, days: open.map((x) => x.days), net: r2(open.reduce((s, x) => s + x.net, 0)) }
    },
    reasons,
    capExits: {
      n: capLots.length,
      byBook: Object.fromEntries(books.map((b) => [b, capLots.filter((x) => x.book === b).length])),
      age: stats(capLots.map((x) => x.days)),
      ageMinusCap: stats(capLots.map((x) => x.days - (capDaysOfBook(a, x.book) ?? 0))),
      net: r2(capLots.reduce((s, x) => s + x.net, 0)),
      wins: capLots.filter((x) => x.net > 0).length,
      losses: capLots.filter((x) => x.net <= 0).length,
      repeated,
      redeployment: redeploy,
      next: after
    },
    mae: r.risk.mae,
    lotsDigest: lotsDigest(rows),
    detailHash: detailHashOf(r)
  };
};

// the matched comparison of an arm's lots with the OFF arm's (same row, same job)
export const versusOff = (off: DRec, x: DRec) => {
  if (off.error || x.error) return null;

  const key = (l: LotRow) => `${l.book}|${l.entry}|${l.entryRaw}`;
  const a = new Map(off.risk.rows.map((l) => [key(l), l]));
  const b = new Map(x.risk.rows.map((l) => [key(l), l]));
  let identical = 0;
  let changed = 0;
  let matchedDelta = 0;
  let truncatedWinners = 0;
  let truncatedForegone = 0;
  let improvedByCap = 0;
  let improvedGain = 0;
  let lostNet = 0;
  let newNet = 0;
  let lost = 0;
  let added = 0;
  let newCapExits = 0;

  for (const [k, l0] of a) {
    const l1 = b.get(k);

    if (!l1) {
      lost++;
      lostNet += l0.net;
      continue;
    }
    if (l1.exit === l0.exit && l1.reason === l0.reason && l1.net === l0.net) identical++;
    else {
      changed++;
      matchedDelta += l1.net - l0.net;
      if (l1.reason === CAP_REASON && l0.reason !== CAP_REASON) {
        if (l1.net < l0.net) {
          truncatedWinners += l0.net > 0 ? 1 : 0;
          truncatedForegone += l0.net - l1.net;
        } else {
          improvedByCap++;
          improvedGain += l1.net - l0.net;
        }
      }
    }
  }
  for (const [k, l1] of b)
    if (!a.has(k)) {
      added++;
      newNet += l1.net;
      if (l1.reason === CAP_REASON) newCapExits++;
    }

  const delta = x.net - off.net;
  const explained = matchedDelta + newNet - lostNet;

  return {
    deltaNet: r2(delta),
    matched: { identical, changed, delta: r2(matchedDelta) },
    cappedMatched: {
      truncated: truncatedWinners,
      foregone: r2(truncatedForegone),
      improved: improvedByCap,
      gain: r2(improvedGain)
    },
    offOnly: { lots: lost, net: r2(lostNet) },
    armOnly: { lots: added, net: r2(newNet), capExits: newCapExits },
    residual: r2(delta - explained),
    principalDaysDelta: Object.fromEntries(
      Object.keys(x.books).map((bk) => [bk, r2(x.books[bk]!.principalDays - off.books[bk]!.principalDays)])
    ),
    refusedDelta: Object.fromEntries(
      Object.keys(x.books).map((bk) => [bk, x.books[bk]!.refused - off.books[bk]!.refused])
    ),
    grantedDelta: Object.fromEntries(
      Object.keys(x.books).map((bk) => [bk, x.books[bk]!.granted - off.books[bk]!.granted])
    ),
    interestDelta: r2(x.interest - off.interest),
    costsDelta: r2(x.costs - off.costs),
    lotsDelta: x.lots - off.lots,
    occupancyDelta: x.sessions ? r4((x.sessionsHeld - off.sessionsHeld) / x.sessions) : null
  };
};
