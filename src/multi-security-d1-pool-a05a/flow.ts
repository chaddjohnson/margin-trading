// MSD1-A05A flow glue: search results → the composition's ranked centres → the confirmation spec (pooled ten, plain
// protected; segregated arm-leader supplement) → after the seal, the fold's primaries for the next cutoff's slice rows.
import type { Arm } from './context.ts';
import type { Space } from './domain.ts';
import type { ConfirmCentre, PreviousFold } from './confirm.ts';
import type { SearchResult } from './search.ts';
import { armLeaderSupplement, confirmList } from './select.ts';

export const rankedOf = (arm: Arm, r: SearchResult): ConfirmCentre[] =>
  r.shortlist.map((x) => ({
    id: x.id,
    key: `${arm}#${String(x.rank).padStart(2, '0')}`,
    arm,
    selR: x.selection.robust,
    selP10: x.selection.p10,
    selP90Dd: x.selection.p90Dd,
    centreBankedDd: x.centre.bd,
    centreMarkedDd: x.centre.dd,
    centrePrincipalLoss: x.centre.pl,
    activeInputs: x.activeInputs,
    cand: x.cand,
    genes: x.genes,
    searchRow: { net: x.centre.net, dd: x.centre.dd, pl: x.centre.pl, bd: x.centre.bd, signature: x.centre.signature }
  }));

export const confirmationInputs = (results: Record<Arm, SearchResult>, k?: number) => {
  const ranked = (['seeded', 'unseeded', 'plain'] as const).flatMap((a) => rankedOf(a, results[a]));
  const pooled = confirmList(ranked, k);
  const supplementary = armLeaderSupplement(
    ranked,
    pooled.map((c) => c.id)
  );

  return { ranked, pooled, supplementary };
};

// the previous fold for the next cutoff's confirmation job: the composition primary and the three arm primaries (each
// arm's first qualified centre in the robust order over the pooled confirmations; §8.5), legacy and flat start
export const previousFoldOf = (
  confirmation: {
    primary: string | null;
    pooled: { id: string; arm: Arm; verdict: { qualified: boolean } }[];
  },
  pooled: readonly ConfirmCentre[],
  boundary: string,
  sliceFirst: string,
  armPrimaries: Record<Arm, string | null>
): PreviousFold => {
  const byId = new Map(pooled.map((c) => [c.id, c]));
  const p = confirmation.primary ? byId.get(confirmation.primary)! : null;

  return {
    boundary,
    sliceFirst,
    rows: [
      { role: 'composition', cand: p?.cand ?? null },
      ...(['seeded', 'unseeded', 'plain'] as const).map((a) => ({
        role: a,
        cand: armPrimaries[a] ? byId.get(armPrimaries[a]!)!.cand : null
      }))
    ],
    nbhdCentre: p ? { cand: p.cand, genes: p.genes, arm: p.arm } : null
  };
};

export const spacesOf = (mk: (arm: Arm) => Space): Record<Arm, Space> => ({
  seeded: mk('seeded'),
  unseeded: mk('unseeded'),
  plain: mk('plain')
});
