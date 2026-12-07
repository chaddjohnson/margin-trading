// MSD1-A04D plan (PROTOCOL.md §8–§9): the deterministic job map with stage IDs, every job's frozen upper bound of requested
// evaluations, the gate's parity/smoke items, the budget against the 2 M ceiling, the arm manifest, the instrumented
// subset, the fold configurations and the matched Latin-hypercube units' digest (A03's). No evaluation, no door: everything
// is computed from the sealed A01 selections, the sealed A03 selection and records and the sealed A04 records.
import { createHash } from 'node:crypto';
import { capLabel } from '../d1-hold-cap/config.ts';
import { cooldownLabel } from '../d1-cap-cooldown/config.ts';
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import { foldPrimary } from '../multi-security-d1-pool-a03/candidates.ts';
import { familyNames, unitsA03, COLUMNS } from '../multi-security-d1-pool-a03/instrument.ts';
import { holderOf } from '../multi-security-d1-pool-a04c/bank.ts';
import { poolCandidateOf } from '../multi-security-d1-pool-a03/candidates.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { type StartRow, armsOfRowD, chronoArms, commonChronoArms, poolA04D, poolsA04D, rowsA04D, rowsOfPoolA04D, subsetOfRow } from './population.ts';
import { type FoldConfig, foldJobPlannedA04D, foldParts, instrumentSizeA04D, poolJobPlannedA04D } from './stages.ts';
import { PARITY_SUBJECTS, SMOKE, jobNameOfA04D } from './jobs.ts';
import { CAP_GRID, CD_GRID, CEILING_EVALUATIONS, CHRONO_CAPS, FOLD_DOORS, type FoldDoor, PILOT_DET, PILOT_POOLS, fidelity, folds } from './context.ts';

export interface PlannedJob {
  stage: string;
  job: string;
  key: string;
  door: string;
  books: number;
  planned: number; // the job's frozen upper bound of requested evaluations
  pilot: boolean;
}

// the instrumented arms of a pool's rows (S1, P0-DET)
export const subsetOfPool = (key: string): Record<string, string[]> =>
  Object.fromEntries(rowsOfPoolA04D(key).map((r) => [r.row, subsetOfRow(r).arms]));

// the fold configurations of a pool at a cutoff: the then-selected fold primaries (A01's arm-D primary of each book) and the
// plain-D1 configuration (each book's A01 D-A primary: A04C bank.ts holderOf 'DA-robust-profit'; absent when a holder is
// missing at the cutoff: recorded, never substituted)
export const foldConfigsOf = (key: string, cut: CutoffKey): FoldConfig[] => {
  const p = poolA04D(key);
  const prim = p.symbols.map((s) => foldPrimary(cut, s));
  const out: FoldConfig[] = [
    {
      bank: 'fold primaries',
      cut,
      members: prim.map((f) => ({ symbol: f.symbol, cfg: f.cfg })),
      memberLabels: prim.map((f) => ({ symbol: f.symbol, label: f.label, id: f.id }))
    }
  ];
  const hs = p.symbols.map((s) => holderOf(cut as never, s, 'DA-robust-profit'));

  if (hs.every((h) => h !== null))
    out.push({
      bank: 'plain-D1',
      cut,
      members: hs.map((h) => ({ symbol: h!.symbol, cfg: h!.cfg })),
      memberLabels: hs.map((h) => ({ symbol: h!.symbol, label: h!.label, id: h!.id }))
    });
  return out;
};

// the configurations of a fold job on its door (the cutoffs it trains or slices)
export const foldJobConfigs = (key: string, door: FoldDoor): FoldConfig[] => {
  const parts = foldParts(door);
  const cuts = [...new Set([...parts.training, ...parts.slice])];

  return cuts.flatMap((cut) => foldConfigsOf(key, cut));
};

export const jobMapA04D = (): { jobs: PlannedJob[] } => {
  const P = poolsA04D();
  const jobs: PlannedJob[] = [];
  const pilot = new Set<string>(PILOT_POOLS);
  const order = [...P.filter((p) => pilot.has(p.key)), ...P.filter((p) => !pilot.has(p.key))];

  // S1: the 56 pools (both rows in one job), the pilot pools first
  for (const p of order)
    jobs.push({
      stage: 'S1',
      job: jobNameOfA04D('S1', p.key, 'D24'),
      key: p.key,
      door: 'D24',
      books: p.size,
      planned: poolJobPlannedA04D(rowsOfPoolA04D(p.key), subsetOfPool(p.key)),
      pilot: pilot.has(p.key)
    });
  // P0-DET: the determinism reruns of the smallest pilot pool's S1 job
  for (const d of PILOT_DET)
    jobs.push({
      stage: 'P0-DET',
      job: jobNameOfA04D('P0DET', d.pool, 'D24', `-${d.id}`),
      key: d.pool,
      door: 'D24',
      books: poolA04D(d.pool).size,
      planned: poolJobPlannedA04D(rowsOfPoolA04D(d.pool), subsetOfPool(d.pool)),
      pilot: true
    });
  // F19 … F24: the fold jobs of the 56 pools, the pilot pools first
  for (const door of FOLD_DOORS)
    for (const p of order)
      jobs.push({
        stage: `F${door.slice(1)}`,
        job: jobNameOfA04D(`F${door.slice(1)}`, p.key, door),
        key: p.key,
        door,
        books: p.size,
        planned: foldJobPlannedA04D(door, foldJobConfigs(p.key, door), p.topology),
        pilot: pilot.has(p.key)
      });
  return { jobs };
};

// the selection-only extension S1-SEL (frozen rule; reserved in the budget): ≤ 8 cooldown arms and their B arms
export const S1_SEL_RESERVE_ARMS = 16;
export const s1SelReserve = () => {
  const sizes = Math.max(...rowsA04D().map((r) => instrumentSizeA04D(r)));

  return S1_SEL_RESERVE_ARMS * sizes + 8 * (PARITY_SUBJECTS + SMOKE) + 8 * 145;
};

export const budgetOfA04D = (m: ReturnType<typeof jobMapA04D>) => {
  const byStage: Record<string, { jobs: number; planned: number; parity: number }> = {};

  for (const j of m.jobs) {
    const s = (byStage[j.stage] ??= { jobs: 0, planned: 0, parity: 0 });

    s.jobs++;
    s.planned += j.planned;
    if (j.planned > 0) s.parity += PARITY_SUBJECTS + SMOKE;
  }

  const evaluating = m.jobs.filter((j) => j.planned > 0).length;
  const resumeReserve = (PILOT_DET.length + 1 + Math.ceil(evaluating / 20)) * (PARITY_SUBJECTS + SMOKE);
  const sel = s1SelReserve();
  const total = Object.values(byStage).reduce((a, s) => a + s.planned + s.parity, 0) + resumeReserve + sel;

  return {
    ceiling: CEILING_EVALUATIONS,
    byStage,
    resumeReserve,
    selectionReserve: sel,
    plannedUpperBound: total,
    headroom: CEILING_EVALUATIONS - total,
    fits: total <= CEILING_EVALUATIONS
  };
};

// the arm manifest (every starting row, every arm's canonical identity, the instrumented subset, the chronology arms)
export const armManifestA04D = () => {
  const rowOut = (r: StartRow) => {
    const arms = armsOfRowD(r);
    const sub = subsetOfRow(r);

    return {
      row: r.row,
      pool: r.pool,
      role: r.role,
      size: r.size,
      category: r.category,
      key: r.key,
      id: r.id,
      instrumentItemsPerArm: instrumentSizeA04D(r),
      subset: sub,
      arms: arms.map((a) => ({ arm: a.arm, cls: a.cls, kind: a.kind, book: a.book, days: a.days, cooldown: a.cooldown, base: a.base, cap: capLabel(a.cap), cd: cooldownLabel(a.cd), id: a.id }))
    };
  };
  const rows = rowsA04D().map(rowOut);
  const all = rows.flatMap((r) => r.arms);
  const fold = poolsA04D().flatMap((p) =>
    folds.flatMap((f) =>
      foldConfigsOf(p.key, f.cut as CutoffKey).map((c) => {
        const ids = p.topology.books.map((b) => b.id);
        const base = poolCandidateOfConfig(p.topology, c);
        const arms = c.bank === 'fold primaries' ? chronoArms(base, ids) : commonChronoArms(base, ids);

        return { pool: p.key, cut: f.cut, bank: c.bank, members: c.memberLabels, arms: arms.map((a) => ({ arm: a.arm, id: a.id })) };
      })
    )
  );

  return {
    kind: 'MSD1-A04D arm manifest',
    grids: { caps: CAP_GRID, cooldowns: CD_GRID, chronologyCaps: CHRONO_CAPS },
    counts: {
      pools: poolsA04D().length,
      startingRows: rows.length,
      primaryRows: rows.filter((r) => r.role === 'primary').length,
      selectedRows: rows.filter((r) => r.role === 'selected').length,
      uniqueStartingConfigurations: new Set(rows.map((r) => r.id)).size,
      arms: all.length,
      armsA: all.filter((a) => a.cls === 'A').length,
      armsB: all.filter((a) => a.cls === 'B').length,
      armsC: all.filter((a) => a.cls === 'C').length,
      uniqueArms: new Set(all.map((a) => a.id)).size,
      instrumented: rows.reduce((n, r) => n + r.subset.arms.length, 0),
      foldConfigs: fold.length,
      foldArms: fold.reduce((n, x) => n + x.arms.length, 0),
      plainD1Available: fold.filter((x) => x.bank === 'plain-D1').length
    },
    rows,
    fold
  };
};

const poolCandidateOfConfig = (t: PoolTopology, c: FoldConfig) => poolCandidateOf(t, c.members);

export const unitsDigestA04D = () => {
  const h = createHash('sha256');

  for (const f of familyNames()) h.update(JSON.stringify(unitsA03(f.role, f.rep)));
  return {
    source: 'A03 (deriveSeed("multi-security-d1-pool", "a03", "nbhd", role, rep)): the matched rows of every arm (A03, A04, A04D)',
    columns: COLUMNS,
    rows: fidelity.n,
    families: familyNames().map((f) => `${f.role}${f.rep}`),
    sha256: h.digest('hex')
  };
};

export { foldParts };
