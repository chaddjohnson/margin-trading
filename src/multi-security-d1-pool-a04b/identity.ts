// MSD1-A04B baseline identity (PROTOCOL.md §6.1): the adapter in its LEGACY fill model (target $100,000, cost 5 bps — the
// canonical fills) against the canonical CPU reference (src/d1-pools/evaluate.ts runPoolCandidate → runPoolN, and the
// canonical ledger src/vg-l0-risk-metrics/engine.ts toLedger with the envelope functions of evaluate.ts envelopeOfPool).
// Compared EXACTLY (===, binary64): every lot (book, trade, entry, principal, shares, fills, interest, costs, net), every
// funding decision (book, trade, outcome, reason, occupant book), the decision counters, every session close value, the
// net, every ledger mark (time, price, shares, principal, interest, realized, pnl, liq), the minute DD (max, peak, trough),
// the banked DD and the principal loss on both bases. Returns the list of differences (empty = identical).
import type { PoolDoor } from '../d1-pools/door.ts';
import type { PoolCandidate } from '../d1-pools/config.ts';
import { canonicalCandidate } from '../d1-pools/config.ts';
import { envelopeOfPool, ledgerDoorOf, runPoolCandidate } from '../d1-pools/evaluate.ts';
import { d1PoolSpec } from '../d1-pools/pool.ts';
import { toLedger } from '../vg-l0-risk-metrics/engine.ts';
import { portfolioPath, strictDrawdown } from '../vg-l0-risk-metrics/metrics.ts';
import { type ExecModel, runPoolExec } from './exec.ts';
import { riskOf } from './metrics.ts';

export const LEGACY_CANONICAL: ExecModel = {
  id: 'legacy-canonical',
  mode: 'legacy',
  book: () => ({
    target: 100_000,
    costBps: 5,
    participation: Infinity,
    exitParticipation: Infinity,
    latency: 0,
    exitLatency: 0,
    window: 'session',
    proxy: 'open',
    minFill: 0
  })
};

export const identityDiffs = (door: PoolDoor, cand: PoolCandidate, maxDiffs = 20): string[] => {
  const c = canonicalCandidate(cand);
  const x = runPoolCandidate(door, c, {}, true, true, { cache: false });
  const r = x.result;
  const y = runPoolExec(door, x.books, d1PoolSpec(c.topology), LEGACY_CANONICAL, { endIndex: door.sessions - 1 });
  const out: string[] = [];
  const eq = (what: string, a: unknown, b: unknown) => {
    if (out.length >= maxDiffs) return;
    if (!(a === b || (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b))))
      out.push(`${what}: canonical ${String(a)} vs adapter ${String(b)}`);
  };

  eq('endIndex', r.endIndex, y.endIndex);
  eq('net', r.net, y.net);
  eq('realized', r.realized, y.realized);
  eq('unrealized', r.unrealized, y.unrealized);
  eq('sessionsHeld', r.sessionsHeld, y.sessionsHeld);
  eq('lots', r.lots.length, y.lots.length);
  for (let i = 0; i < Math.min(r.lots.length, y.lots.length); i++) {
    const a = r.lots[i]!;
    const b = y.lots[i]!;
    const p = `lot ${i + 1}`;

    eq(`${p} book`, a.book, b.book);
    eq(`${p} trade`, a.trade.id, b.trade.id);
    eq(`${p} entryS`, a.entryS, b.tranches[0]!.s);
    eq(`${p} entryT`, a.entryT, b.tranches[0]!.t);
    eq(`${p} entryRaw`, a.entryRaw, b.tranches[0]!.raw);
    eq(`${p} entryPrice`, a.entryPrice, b.tranches[0]!.price);
    eq(`${p} principal0`, a.principal0, b.tranches[0]!.principal);
    eq(`${p} shares0`, a.shares0, b.tranches[0]!.shares);
    eq(`${p} tranches`, 1, b.tranches.length);
    eq(`${p} open`, a.open, b.open);
    eq(`${p} net`, a.net, b.net);
    eq(`${p} realized`, a.realized, b.realized);
    eq(`${p} unrealized`, a.unrealized, b.unrealized);
    eq(`${p} interest`, a.interest, b.interest);
    eq(`${p} costs`, a.costs, b.costs);
    eq(`${p} worst`, a.worst, b.worst);
    eq(`${p} best`, a.best, b.best);
    eq(`${p} fills`, a.fills.length, b.exits.length);
    for (let j = 0; j < Math.min(a.fills.length, b.exits.length); j++) {
      const f = a.fills[j]!;
      const g = b.exits[j]!;

      for (const k of ['t', 'raw', 'price', 'partial', 'shares', 'principal', 'interest', 'proceeds', 'net', 'reason'] as const)
        eq(`${p} fill ${j} ${k}`, f[k], g[k]);
      eq(`${p} fill ${j} s`, f.s, b.exitS[j]);
    }
  }
  eq('funding', r.funding.length, y.funding.length);
  for (let i = 0; i < Math.min(r.funding.length, y.funding.length); i++) {
    const a = r.funding[i]!;
    const b = y.funding[i]!;

    for (const k of ['book', 'trade', 'kind', 's', 't', 'price', 'grant', 'outcome', 'reason', 'occupant', 'occupantBook'] as const)
      eq(`funding ${i} ${k}`, a[k], b[k]);
  }
  for (const b of Object.keys(r.decisions))
    for (const k of ['total', 'granted', 'refused'] as const) eq(`decisions ${b} ${k}`, r.decisions[b]![k], y.decisions[b]![k]);
  for (const k of new Set([...Object.keys(r.refusals), ...Object.keys(y.refusals)]))
    eq(`refusals ${k}`, r.refusals[k], y.refusals[k]);
  for (let s = 0; s < r.daily.length; s++) eq(`daily ${s}`, r.daily[s], y.daily[s]);

  // the ledger, mark by mark
  const L = toLedger({ door: ledgerDoorOf(door), subject: null as never, options: {} as never, books: x.books as never, result: r as never, rec: null as never });
  const M = y.ledger;

  eq('ledger startT', L.startT, M.startT);
  eq('ledger endT', L.endT, M.endT);
  eq('ledger lots', L.lots.length, M.lots.length);
  for (let i = 0; i < Math.min(L.lots.length, M.lots.length); i++) {
    const a = L.lots[i]!;
    const b = M.lots[i]!;

    for (const k of ['id', 'book', 'symbol', 'kind', 'principal0', 'shares0', 'entryT', 'entryDate', 'entryRaw', 'entryPrice', 'open', 'net', 'interest', 'costs', 'canonicalMae'] as const)
      eq(`ledger lot ${i + 1} ${k}`, a[k], b[k]);
    eq(`ledger lot ${i + 1} marks`, a.marks.length, b.marks.length);
    for (let j = 0; j < Math.min(a.marks.length, b.marks.length); j++)
      for (const k of ['t', 'date', 'price', 'shares', 'principal', 'interest', 'realized', 'pnl', 'liq'] as const)
        eq(`ledger lot ${i + 1} mark ${j} ${k}`, a.marks[j]![k], b.marks[j]![k]);
  }

  // drawdown and envelope
  const pts = portfolioPath(M);
  const dd = strictDrawdown(pts.map((p) => ({ t: p.t, v: p.m })), 0, pts[0]!.t);

  eq('dd max', r.dd.max, dd.max);
  if (r.dd.max > 0) {
    eq('dd peakT', r.dd.peakT, dd.peakT);
    eq('dd troughT', r.dd.troughT, dd.troughT);
  }

  const env = envelopeOfPool(door, x, {});
  const risk = riskOf(y);

  eq('bankedDdLiquidation', env.bankedDdLiquidation, risk.bankedDdLiq);
  eq('bankedDdMarked', env.bankedDdMarked, risk.bankedDdMarked);
  eq('principalLossLiquidation', env.principalLossLiquidation, risk.principalLossLiq);
  eq('principalLossMarked', env.principalLossMarked, risk.principalLossMarked);
  eq('markedDd', r.dd.max, risk.markedDd);
  return out;
};
