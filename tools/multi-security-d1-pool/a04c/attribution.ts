// MSD1-A04C post-run ATTRIBUTION replays (NON-OFFICIAL, purpose diagnostic; PROTOCOL.md §7.2; report aid, counted in
// results/ledger.jsonl as stage "attribution"). The 168 S0 fold runs of B0 (the same configurations and doors) replayed to
// attribute each slice's reset drawdown EXACTLY with the canonical function (src/vg-l0-risk-metrics/metrics.ts
// attributeDrawdown: DD = Σ_lots [P_lot(peak) − P_lot(trough)], one funded slot), the first instant the reset drawdown
// exceeds $40,000 and the lot then held, and the refusals during the drawdown with the refused virtual trade's
// standalone net (a PROXY of a blocked opportunity, never pool P&L). The slice DD must equal B0's sealed figure.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04c/attribution.ts
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { ledgerDoorOf, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { toLedger } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { attributeDrawdown, markedDrawdown, portfolioPath } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import { type Cut, LIMITS, a04cResults, foldOf } from '../../../src/multi-security-d1-pool-a04c/context.ts';
import { openA04CPoolDoor, poolsA04C, releaseDoorsA04C } from '../../../src/multi-security-d1-pool-a04c/doors.ts';
import { primaryConfig } from '../../../src/multi-security-d1-pool-a04c/configs.ts';
import { appendLedger, guardBudget, readSealedA04C, sealA04C } from '../../../src/multi-security-d1-pool-a04c/records.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a04c/attribution.ts');

const r2 = (x: number) => Math.round(x * 100) / 100;
const iso = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString() : null);
const CUTS: Cut[] = ['C19', 'C21', 'C23'];

guardBudget(168);

for (const cut of CUTS) {
  const file = path.join(a04cResults, 'attribution', `${cut}.json`);

  if (fs.existsSync(file)) {
    console.log(`skip ${cut}: sealed`);
    continue;
  }

  const fold = foldOf(cut);
  const b0 = readSealedA04C<{ rows: { pool: string; outer: { slice: { markedDd: number } } }[] }>(path.join(a04cResults, 'B0', `${cut}.json`));
  const t0 = performance.now();
  const rows = [];
  let n = 0;

  for (const p of poolsA04C()) {
    const cfg = primaryConfig(cut, p.symbols, null);
    const { door } = await openA04CPoolDoor(p.symbols, fold.outer, `A04C attribution ${cut} ${p.key} (non-official)`);
    const o = { boundaries: [fold.boundary] };
    const x = runPoolCandidate(door, cfg.candidate, o, true, false);

    n++;

    const L = toLedger({ door: ledgerDoorOf(door), subject: null as never, options: o as never, books: x.books as never, result: x.result as never, rec: null as never });
    const pts = portfolioPath(L);
    const ds = door.sym[door.symbols[0]!]!.ds;
    const bT = ds.sCloseTime[door.dates.indexOf(fold.boundary)]!;
    const dd = markedDrawdown(pts, 'marked', bT);
    const sealedDd = b0.rows.find((r) => r.pool === p.key)!.outer.slice.markedDd;

    if (r2(dd.max) !== sealedDd) throw new Error(`${cut} ${p.key}: slice DD ${r2(dd.max)} ≠ B0 ${sealedDd}`);

    const att = attributeDrawdown(L, dd.peakT, dd.troughT);
    // the first instant the reset drawdown exceeds $40,000 (the same window: the start value at the cutoff close)
    const start = pts.filter((q) => q.t <= bT).at(-1)!;
    let peak = start.m;
    let breach: { t: string | null; lot: unknown; dd: number } | null = null;

    for (const q of pts) {
      if (q.t <= bT) continue;
      if (q.m > peak) peak = q.m;
      if (peak - q.m > LIMITS.markedDd) {
        const lot = q.lot !== null ? L.lots[q.lot] : null;

        breach = {
          t: iso(q.t),
          dd: r2(peak - q.m),
          lot: lot ? { id: lot.id, book: lot.book, entry: lot.entryDate, exit: lot.open ? null : lot.fills.at(-1)!.date, net: r2(lot.net) } : null
        };
        break;
      }
    }

    // refusals inside the drawdown window: the refused book, the occupant, the refused virtual trade's standalone net
    const refused = x.result.funding
      .filter((f) => f.outcome === 'refused' && f.t >= dd.peakT && f.t <= dd.troughT)
      .map((f) => {
        const vt = x.books.find((b) => b.book === f.book)!.trades.find((t) => t.id === f.trade)!;

        return { book: f.book, decision: iso(f.t), occupant: f.occupantBook ?? f.reason, virtualNetProxy: r2(vt.vNet) };
      });
    const lots = L.lots
      .filter((l) => l.open || l.fills.at(-1)!.date > fold.boundary)
      .map((l) => {
        const best = l.marks.reduce((a, k) => (k.pnl > a ? k.pnl : a), 0);

        return {
          id: l.id,
          book: l.book,
          entry: l.entryDate,
          exit: l.open ? null : l.fills.at(-1)!.date,
          reason: l.open ? 'open' : l.fills.at(-1)!.reason,
          net: r2(l.net),
          best: r2(best),
          days: r2(((l.open ? L.endT : l.fills.at(-1)!.t) - l.entryT) / 86400),
          carried: l.entryDate <= fold.boundary,
          interest: r2(l.interest),
          costs: r2(l.costs)
        };
      });

    rows.push({
      pool: p.key,
      size: p.size,
      category: p.category,
      id: cfg.id,
      sliceDd: r2(dd.max),
      peak: iso(dd.peakT),
      trough: iso(dd.troughT),
      recovery: iso(dd.recoveryT),
      firstBreach40: breach,
      attribution: {
        residual: r2(att.residual),
        lots: att.rows
          .filter((r) => Math.abs(r.contribution) > 0.005)
          .map((r) => ({ ...r, atPeak: r2(r.atPeak), atTrough: r2(r.atTrough), contribution: r2(r.contribution), profitGiveback: r2(r.profitGiveback), principalLoss: r2(r.principalLoss) }))
      },
      refusedInWindow: refused,
      sliceLots: lots
    });
  }

  const seconds = (performance.now() - t0) / 1000;

  appendLedger({ stage: 'attribution', unit: `attribution ${cut}`, replays: n, seconds: r2(seconds), note: 'post-run report aid: the B0 S0 configurations replayed for exact drawdown attribution' });
  sealA04C(file, { kind: 'MSD1-A04C exact drawdown attribution of the S0 slices (post-run report aid; non-official CPU)', t: new Date().toISOString(), cut, door: fold.outer, rows }, `attribution ${cut}`);
  releaseDoorsA04C();
  console.log(`attribution ${cut}: ${rows.length}`);
}
