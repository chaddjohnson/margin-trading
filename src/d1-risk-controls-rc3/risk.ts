// The CPU REFERENCE of the risk outputs of one canonical RC 3 pooled replay (src/d1-risk-controls-rc3/run.ts), the values
// the GPU pool delivers for a task with `risk` (the all-lot risk envelope, GPU Phase 7) and, new for the D1
// downside-protection campaign (research/d1-downside-protection/OBJECTIVE_SPEC.md), `d1Risk`: the PER-BOOK maximum trade
// principal loss and funded-lot count, from which the D1-only objective is read.
//
// Definitions (src/vg-l0-risk-metrics/metrics.ts tradeRisk, the authoritative risk-metric accounting; no new arithmetic):
//   for every FUNDED lot of the pooled ledger (toLedger): the marked P&L series π_i (each minute mark of the lot's life:
//   realized + market value − outstanding principal − accrued interest) and its liquidation twin λ_i = π_i − the open
//   shares' exit cost at the run's per-side cost; a closed lot adds its exit point (net, net) — the exit cost is charged
//   once, in its net; partial exits are inside the lot's realized part; an open lot at the end has no exit point (its
//   terminal mark is its last mark). principal loss marked = max(0, −min π_i), liquidation = max(0, −min λ_i).
//   byBook[b]  = { lots: the funded lots of book b, the maxima of both losses over them (0 when none) }
//   d1Risk     = the maximum over the funded lots of D1:GDX and D1:VGT only (Growth and unfunded virtual trades excluded;
//                null when no D1 lot is funded — never 0, so "no D1 participation" cannot pass for "no D1 risk")
// The all-lot envelope's principal loss equals the maximum over the four books exactly (checked by the Lab).
import type { Door } from '../vg-d1-growth-joint/data.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';
import { toLedger } from '../vg-l0-risk-metrics/engine.ts';
import { bankedDrawdown, portfolioPath, tradeRisk } from '../vg-l0-risk-metrics/metrics.ts';
import type { runWithControls3 } from './run.ts';

export const RISK_BOOKS = ['D1:GDX', 'D1:VGT', 'G:GDX', 'G:VGT'] as const;
export type RiskBook = (typeof RISK_BOOKS)[number];
export const D1_RISK_BOOKS = ['D1:GDX', 'D1:VGT'] as const;

export interface BookRisk {
  lots: number;
  principalLossMarked: number;
  principalLossLiquidation: number;
}

export interface D1Risk {
  fundedLots: number; // funded D1 lots (D1:GDX + D1:VGT)
  principalLossMarked: number | null; // max over funded D1 lots; null iff fundedLots = 0
  principalLossLiquidation: number | null;
  byBook: Record<RiskBook, BookRisk>;
}

export interface Envelope4 {
  bankedDdMarked: number;
  bankedDdLiquidation: number;
  principalLossMarked: number;
  principalLossLiquidation: number;
}

// the D1 aggregate of the per-book values (shared by the CPU reference and the GPU decoder)
export const d1RiskOf = (byBook: Record<RiskBook, BookRisk>): D1Risk => {
  const lots = byBook['D1:GDX'].lots + byBook['D1:VGT'].lots;
  const max = (f: (b: BookRisk) => number) => (lots === 0 ? null : Math.max(...D1_RISK_BOOKS.map((b) => f(byBook[b]))));

  return {
    fundedLots: lots,
    principalLossMarked: max((b) => b.principalLossMarked),
    principalLossLiquidation: max((b) => b.principalLossLiquidation),
    byBook
  };
};

export const riskOf3 = (door: Door, x: ReturnType<typeof runWithControls3>, options: EvalOptions) => {
  const L = toLedger({ door, subject: null as never, options, books: x.books, result: x.result, rec: null as never });
  const pts = portfolioPath(L);
  const trades = L.lots.map((l) => ({ book: l.book, r: tradeRisk(l, L.endT) }));
  const max = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b).at(-1)! : 0);
  const envelope: Envelope4 = {
    bankedDdMarked: bankedDrawdown(pts, 'marked').max,
    bankedDdLiquidation: bankedDrawdown(pts, 'liquidation').max,
    principalLossMarked: max(trades.map((t) => t.r.principalLossMarked)),
    principalLossLiquidation: max(trades.map((t) => t.r.principalLossLiq))
  };
  const byBook = Object.fromEntries(
    RISK_BOOKS.map((b) => {
      const mine = trades.filter((t) => t.book === b);

      return [
        b,
        {
          lots: mine.length,
          principalLossMarked: max(mine.map((t) => t.r.principalLossMarked)),
          principalLossLiquidation: max(mine.map((t) => t.r.principalLossLiq))
        }
      ];
    })
  ) as Record<RiskBook, BookRisk>;

  for (const t of trades)
    if (!(RISK_BOOKS as readonly string[]).includes(t.book))
      throw new Error(`risk: a funded lot of an unknown book ${t.book}`);
  return { envelope, d1Risk: d1RiskOf(byBook) };
};
