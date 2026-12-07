// MSD1-A04C chains (PROTOCOL.md §3): A01/A03's chain (src/vg-l0-n-successor/sequential.ts chain, unchanged: 5 bps of
// $100,000 per open lot closed or adopted at a switch; the strict drawdown over every exactly observed mark; a fold without
// a configuration is flat and closes the previous lots) with the legacy label (complete, chained net > 0, chained marked DD
// ≤ $40,000), the three-cap diagnostic (every slice: principal loss (liq.) of the lots alive in it ≤ $25,000 and the
// slice-reset banked DD (liq.) ≤ $25,000), the $35,000 flag and the cash-inclusive figures of an arm with abstentions.
import { chain } from '../vg-l0-n-successor/sequential.ts';
import { LIMITS } from './context.ts';
import type { outer } from './replay.ts';

type OuterRes = Pick<ReturnType<typeof outer>, 'row'> & {
  slice: Pick<ReturnType<typeof outer>['slice'], 'principalLossLiq' | 'bankedDdLiq'>;
};

const r2 = (x: number) => Math.round(x * 100) / 100;
export const CHAIN_CUTS = ['C19', 'C21', 'C23'] as const;

export const chainOfRows = (rows: readonly (OuterRes | null)[]) => {
  const c = chain(
    CHAIN_CUTS,
    rows.map((r) => (r ? (r.row as never) : null))
  );
  const complete = rows.every(Boolean);
  const supported = complete && c.net > 0 && c.drawdown <= LIMITS.markedDd;
  const threeCap =
    supported &&
    rows.every((r) => r!.slice.principalLossLiq <= LIMITS.principalLoss && r!.slice.bankedDdLiq <= LIMITS.bankedDd);

  return {
    complete,
    abstained: rows.filter((r) => !r).length,
    net: r2(c.net),
    drawdown: r2(c.drawdown),
    drawdownAt: c.drawdownAt,
    charges: c.charges,
    supported,
    verdict: !complete
      ? 'chronologically incomplete (an abstained fold): no chronological support'
      : supported
        ? 'supported (chained net > 0 and chained marked drawdown ≤ $40,000)'
        : 'unsupported (chained net ≤ 0 or chained marked drawdown > $40,000)',
    threeCap,
    within35: complete && c.drawdown <= LIMITS.secondaryMarkedDd,
    cashInclusive: {
      net: r2(c.net),
      drawdown: r2(c.drawdown),
      withinCeiling: c.net > 0 && c.drawdown <= LIMITS.markedDd
    },
    parts: c.parts.map((p, i) => ({
      fold: p.fold,
      id: p.id,
      sliceNet: p.sliceNet,
      sliceDd: p.sliceDd,
      charge: p.charge,
      crossTerm: r2(p.crossTerm),
      sliceBankedDdLiq: rows[i]?.slice.bankedDdLiq ?? null,
      slicePrincipalLossLiq: rows[i]?.slice.principalLossLiq ?? null
    }))
  };
};
