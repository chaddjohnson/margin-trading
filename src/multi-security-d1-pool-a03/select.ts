// MSD1-A03 selection and advancement (PROTOCOL.md §7; no evaluation). Frozen rules:
// - Per unique subset (pool): its selected configuration is the Q1–Q6 qualified configuration with the highest SELECTION
//   robust net (½ median + ½ p10 of the pooled selection draws, cents); ties: lower selection p90 marked DD, then the
//   canonical identity (dp1-…, lexical). No qualified configuration → no selection (the pool is reported, never backfilled).
// - The best primary-only configuration is kept separately (its own row, qualified or not).
// - Per category (neither VGT nor GDX / VGT only / GDX only / both): pools with a selected configuration ranked by the same
//   rule applied to their selected configuration; the first min(3, qualified pools) advance (PROVISIONAL shortlist; up to
//   12). A shortfall is reported; unqualified pools are never advanced (they may be listed as research-only references).
// - Confirmation draws decide qualification only; they never rank (standard §2.3).
// - Report-only roles per subset (standard §2.3; selection families; qualified members): actual-profit (highest centre
//   net), robust-profit (= the selection), balanced (highest selection robust ÷ selection p90 DD), lower-drawdown (lowest
//   selection p90 DD with robust ≥ 50 % of the robust-profit holder's). Roles never change the selection or advancement.
import type { Category } from '../multi-security-d1-pool-a02/pools.ts';

export const ADVANCE_PER_CATEGORY = 3;
export const CATEGORIES: readonly Category[] = ['neither', 'VGT only', 'GDX only', 'both'];

export interface Row {
  pool: string;
  category: Category;
  size: number;
  key: string; // configuration key
  id: string;
  primaryOnly: boolean;
  alternates: number;
  qualified: boolean;
  failed: string[];
  selectRobust: number;
  selectP90Dd: number;
  confirmRobust: number;
  centreNet: number;
}

export const rankCmp = (a: Row, b: Row) =>
  b.selectRobust - a.selectRobust || a.selectP90Dd - b.selectP90Dd || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// the research-only ordering of unqualified rows (report only): fewest failed gates, then the same rule
export const diagnosticCmp = (a: Row, b: Row) => a.failed.length - b.failed.length || rankCmp(a, b);

export const selectPools = (rows: readonly Row[]) => {
  const byPool = new Map<string, Row[]>();

  for (const r of rows) {
    const xs = byPool.get(r.pool) ?? [];

    xs.push(r);
    byPool.set(r.pool, xs);
  }

  const pools = [...byPool.entries()].map(([pool, xs]) => {
    const qualified = xs.filter((x) => x.qualified).sort(rankCmp);
    const primary = xs.find((x) => x.primaryOnly) ?? null;
    const best = qualified[0] ?? null;
    const idCmp = (a: Row, b: Row) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const roles = best
      ? {
          robustProfit: best.key,
          actualProfit: [...qualified].sort((a, b) => b.centreNet - a.centreNet || rankCmp(a, b))[0]!.key,
          balanced: [...qualified].sort(
            (a, b) =>
              b.selectRobust / Math.max(1e-9, b.selectP90Dd) - a.selectRobust / Math.max(1e-9, a.selectP90Dd) ||
              idCmp(a, b)
          )[0]!.key,
          lowerDrawdown: [...qualified]
            .filter((x) => x.selectRobust >= 0.5 * best.selectRobust)
            .sort((a, b) => a.selectP90Dd - b.selectP90Dd || idCmp(a, b))[0]!.key
        }
      : null;

    return {
      pool,
      category: xs[0]!.category,
      size: xs[0]!.size,
      configurations: xs.length,
      qualifiedConfigurations: qualified.length,
      selected: best,
      roles,
      selectedRankAmongQualified: best ? 1 : null,
      primary,
      primaryRankAmongQualified: primary && primary.qualified ? qualified.indexOf(primary) + 1 : null,
      alternateWins: Boolean(best && !best.primaryOnly),
      selectionGainOverPrimary:
        best && primary && primary.qualified
          ? Math.round((best.selectRobust - primary.selectRobust) * 100) / 100
          : null,
      bestUnqualified: qualified.length ? null : ([...xs].sort(diagnosticCmp)[0] ?? null)
    };
  });

  const categories = CATEGORIES.map((category) => {
    const qualified = pools
      .filter((p) => p.category === category && p.selected)
      .sort((a, b) => rankCmp(a.selected!, b.selected!));
    const all = pools.filter((p) => p.category === category);
    const advanced = qualified.slice(0, ADVANCE_PER_CATEGORY);

    return {
      category,
      pools: all.length,
      qualifiedPools: qualified.length,
      ranking: qualified.map((p, i) => ({
        rank: i + 1,
        pool: p.pool,
        configuration: p.selected!.key,
        id: p.selected!.id
      })),
      advanced: advanced.map((p) => p.pool),
      shortfall: Math.max(0, ADVANCE_PER_CATEGORY - advanced.length),
      researchOnlyReferences:
        advanced.length < ADVANCE_PER_CATEGORY
          ? all
              .filter((p) => !p.selected)
              .map((p) => p.bestUnqualified!)
              .sort(diagnosticCmp)
              .slice(0, ADVANCE_PER_CATEGORY - advanced.length)
              .map((r) => ({
                pool: r.pool,
                configuration: r.key,
                failed: r.failed,
                label: 'research-only reference (unqualified; never advanced)'
              }))
          : []
    };
  });

  const shortlist = categories.flatMap((c) => c.advanced);

  return { pools, categories, shortlist };
};

// the COPX references of the cost arm: the strongest COPX-containing configuration per supported size (the frozen rule over
// qualified configurations; when a size has none, the research ordering over all, labelled unqualified)
export const copxBySize = (rows: readonly Row[], members: (key: string) => string[]) =>
  [2, 3, 4, 5].map((size) => {
    const xs = rows.filter((r) => r.size === size && members(r.key).includes('COPX'));
    const q = xs.filter((r) => r.qualified).sort(rankCmp);

    return { size, row: q[0] ?? [...xs].sort(diagnosticCmp)[0] ?? null, qualified: q.length > 0 };
  });
