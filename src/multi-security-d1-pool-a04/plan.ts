// MSD1-A04 plan (PROTOCOL.md §8–§9): the deterministic job map with stage IDs, every job's frozen upper bound of requested
// evaluations, the gate's parity/smoke items, the budget against the 4 M ceiling, the arm manifest and the digest of the
// matched Latin-hypercube units (A03's). No evaluation, no door: everything is computed from the sealed A01 frozen
// candidates, the sealed A03 selection and fold records, and the admitted pools.
import { createHash } from 'node:crypto';
import { capLabel } from '../d1-hold-cap/config.ts';
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import {
  type FoldRole,
  type Role,
  UNIVERSE,
  foldCandidate,
  foldPrimary,
  poolOf,
  pools,
  referenceTopology,
  roleOfFrozen
} from '../multi-security-d1-pool-a03/candidates.ts';
import { familyNames, unitsA03, COLUMNS } from '../multi-security-d1-pool-a03/instrument.ts';
import { jobNameOf as a03JobNameOf } from '../multi-security-d1-pool-a03/jobs.ts';
import { recordFile as a03RecordFile } from '../multi-security-d1-pool-a03/stages.ts';
import { readSealedA03 } from '../multi-security-d1-pool-a03/records.ts';
import { type StartRow, armsOf, referenceRows, sealedSelection, startRows } from './population.ts';
import { foldJobPlanned, instrumentSize, instrumentedUpperBound, poolJobPlanned } from './stages.ts';
import { PARITY_SUBJECTS, SMOKE, jobNameOf } from './jobs.ts';
import { CEILING_EVALUATIONS, GRID, PILOT_DET, PILOT_FOLD_POOL, PILOT_POOLS, fidelity, folds } from './context.ts';

export interface PlannedJob {
  stage: string;
  job: string;
  key: string;
  door: string;
  books: number;
  rows: number;
  arms: number;
  planned: number; // the job's frozen upper bound of requested evaluations
  pilot: boolean;
}

// the role-matched fold configurations: exactly A03's S5-RM jobs (the shortlisted pools whose selected configuration holds
// an alternate), with A03's role mapping (P → robust-profit, A1 → actual-profit, A2 → balanced); a role holder missing
// at a cutoff = unavailable, recorded, never substituted
export const roleMatched = () => {
  const sel = sealedSelection();
  const out: {
    key: string;
    configuration: string;
    cut: CutoffKey;
    door: string;
    roles: Record<string, FoldRole>;
    available: boolean;
    a03Job: string;
  }[] = [];

  for (const key of sel.shortlist) {
    const chosen = sel.pools.find((x) => x.pool === key)!.selected!;
    const roles = Object.fromEntries(chosen.key.split('+').map((x) => x.split(':') as [string, Role]));

    if (Object.values(roles).every((r) => r === 'P')) continue;

    const foldRoles = Object.fromEntries(Object.entries(roles).map(([s, r]) => [s, roleOfFrozen[r]])) as Record<
      string,
      FoldRole
    >;
    const p = poolOf(key);

    for (const f of folds) {
      const members = p.symbols.map((s) => foldCandidate(f.cut as CutoffKey, s, foldRoles[s]!));

      out.push({
        key,
        configuration: chosen.key,
        cut: f.cut as CutoffKey,
        door: f.door,
        roles: foldRoles,
        available: members.every((m) => m !== null),
        a03Job: a03JobNameOf('S5RM', key, f.door, `-${f.cut}`)
      });
    }
  }
  return out;
};

export const foldMembersOf = (symbols: readonly string[], cut: CutoffKey, roles: Record<string, FoldRole> | null) =>
  symbols.map((s) => (roles ? foldCandidate(cut, s, roles[s]!)! : foldPrimary(cut, s)));

export const jobMap = (): { jobs: PlannedJob[] } => {
  const P = pools();
  const rows = startRows();
  const jobs: PlannedJob[] = [];
  const add = (j: PlannedJob) => jobs.push(j);
  const pilot = new Set<string>(PILOT_POOLS);

  // S1: the 112 pools (both starting rows of a pool in one job), the pilot pools first
  const order = [...P.filter((p) => pilot.has(p.key)), ...P.filter((p) => !pilot.has(p.key))];

  for (const p of order) {
    const rs = rows.filter((r) => r.pool === p.key);

    add({
      stage: 'S1',
      job: jobNameOf('S1', p.key, 'D24'),
      key: p.key,
      door: 'D24',
      books: p.size,
      rows: rs.length,
      arms: rs.reduce((a, r) => a + armsOf(r).length, 0),
      planned: poolJobPlanned(rs),
      pilot: pilot.has(p.key)
    });
  }
  // P0-DET: the determinism reruns of the smallest pilot pool's S1 job
  for (const d of PILOT_DET) {
    const rs = rows.filter((r) => r.pool === d.pool);

    add({
      stage: 'P0-DET',
      job: jobNameOf('P0DET', d.pool, 'D24', `-${d.id}`),
      key: d.pool,
      door: 'D24',
      books: poolOf(d.pool).size,
      rows: rs.length,
      arms: rs.reduce((a, r) => a + armsOf(r).length, 0),
      planned: poolJobPlanned(rs),
      pilot: true
    });
  }
  // S1-REF: the 21 one-book references (one job per symbol: its three frozen candidates)
  for (const s of UNIVERSE) {
    const rs = referenceRows().filter((r) => r.pool === s);

    add({
      stage: 'S1-REF',
      job: jobNameOf('S1REF', s, 'D24'),
      key: s,
      door: 'D24',
      books: 1,
      rows: rs.length,
      arms: rs.reduce((a, r) => a + armsOf(r).length, 0),
      planned: poolJobPlanned(rs),
      pilot: false
    });
  }
  // S2-CH: the fold-primary chains of the 112 pools × 3 cutoffs (the pilot fold pool first)
  const forder = [...P.filter((p) => p.key === PILOT_FOLD_POOL), ...P.filter((p) => p.key !== PILOT_FOLD_POOL)];

  for (const p of forder)
    for (const f of folds) {
      const members = foldMembersOf(p.symbols, f.cut as CutoffKey, null);

      add({
        stage: 'S2-CH',
        job: jobNameOf('S2CH', p.key, f.door, `-${f.cut}`),
        key: p.key,
        door: f.door,
        books: p.size,
        rows: 1,
        arms: 1 + GRID.length,
        planned: foldJobPlanned(p.topology, members, f.cut as CutoffKey),
        pilot: p.key === PILOT_FOLD_POOL
      });
    }
  // S2-RM: the role-matched chains (A03's S5-RM set; unavailable cutoffs are recorded without evaluation)
  for (const m of roleMatched()) {
    const p = poolOf(m.key);

    add({
      stage: 'S2-RM',
      job: jobNameOf('S2RM', m.key, m.door, `-${m.cut}`),
      key: m.key,
      door: m.door,
      books: p.size,
      rows: 1,
      arms: m.available ? 1 + GRID.length : 0,
      planned: m.available ? foldJobPlanned(p.topology, foldMembersOf(p.symbols, m.cut, m.roles), m.cut) : 0,
      pilot: false
    });
  }
  return { jobs };
};

export const budgetOf = (m: ReturnType<typeof jobMap>) => {
  const byStage: Record<string, { jobs: number; planned: number; parity: number }> = {};

  for (const j of m.jobs) {
    const s = (byStage[j.stage] ??= { jobs: 0, planned: 0, parity: 0 });

    s.jobs++;
    s.planned += j.planned;
    if (j.planned > 0) s.parity += PARITY_SUBJECTS + SMOKE;
  }

  // a resumed job re-runs its gate (parity + smoke) and reads its archive back: the reserve covers every pilot
  // interruption (3 resumes) and one resume of every 20 jobs
  const evaluating = m.jobs.filter((j) => j.planned > 0).length;
  const resumeReserve = (PILOT_DET.length + 1 + Math.ceil(evaluating / 20)) * (PARITY_SUBJECTS + SMOKE);
  const total = Object.values(byStage).reduce((a, s) => a + s.planned + s.parity, 0) + resumeReserve;

  return {
    ceiling: CEILING_EVALUATIONS,
    byStage,
    resumeReserve,
    plannedUpperBound: total,
    headroom: CEILING_EVALUATIONS - total,
    fits: total <= CEILING_EVALUATIONS
  };
};

// the arm manifest (every labelled starting row and reference, every arm's canonical identity)
export const armManifest = () => {
  const out = (r: StartRow) => ({
    row: r.row,
    pool: r.pool,
    role: r.role,
    size: r.size,
    category: r.category,
    copx: r.copx,
    key: r.key,
    id: r.id,
    instrumentItemsPerArm: instrumentSize(r),
    instrumentedUpperBound: instrumentedUpperBound(r),
    a03: r.a03,
    arms: armsOf(r).map((a) => ({
      arm: a.arm,
      kind: a.kind,
      book: a.book,
      days: a.days,
      cap: capLabel(a.cap),
      id: a.id
    }))
  });
  const rows = startRows().map(out);
  const refs = referenceRows().map(out);
  const all = [...rows, ...refs].flatMap((r) => r.arms.map((a) => a.id));

  return {
    kind: 'MSD1-A04 arm manifest',
    grid: GRID,
    counts: {
      startingRows: rows.length,
      primaryRows: rows.filter((r) => r.role === 'primary').length,
      selectedRows: rows.filter((r) => r.role === 'selected').length,
      uniqueStartingConfigurations: new Set(rows.map((r) => r.id)).size,
      references: refs.length,
      labelledArms: rows.reduce((a, r) => a + r.arms.length, 0),
      referenceArms: refs.reduce((a, r) => a + r.arms.length, 0),
      uniqueArms: new Set(all).size,
      upperBoundOfTheBrief: 208 * (1 + 10 + 50)
    },
    rows,
    references: refs
  };
};

export const unitsDigest = () => {
  const h = createHash('sha256');

  for (const f of familyNames()) h.update(JSON.stringify(unitsA03(f.role, f.rep)));
  return {
    source: 'A03 (deriveSeed("multi-security-d1-pool", "a03", "nbhd", role, rep)): the matched rows of every arm',
    columns: COLUMNS,
    rows: fidelity.n,
    families: familyNames().map((f) => `${f.role}${f.rep}`),
    sha256: h.digest('hex')
  };
};

// every A03 sealed record the A04 identity checks read (they must exist and be sealed before the freeze)
export const a03Inputs = () => {
  const P = pools();
  const files = [
    ...P.flatMap((p) => [
      a03RecordFile('S3', a03JobNameOf('S3', p.key, 'D24')),
      a03RecordFile('S4', a03JobNameOf('S4', p.key, 'D24'))
    ]),
    ...UNIVERSE.map((s) => a03RecordFile('S3-REF', a03JobNameOf('S3REF', s, 'D24'))),
    ...P.flatMap((p) => folds.map((f) => a03RecordFile('S5-CH', a03JobNameOf('S5CH', p.key, f.door, `-${f.cut}`)))),
    ...roleMatched().map((m) => a03RecordFile('S5-RM', m.a03Job))
  ];

  for (const f of files) readSealedA03(f); // sealed (0444) and decodable
  return files;
};

export { referenceTopology };
