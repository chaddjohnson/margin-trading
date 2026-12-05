// MSD1-A03 plan (PROTOCOL.md §8, §10): the predeclared pilot, the deterministic job map with stage IDs, the per-job
// requested evaluations and the budget against the 18 M ceiling, and the digest of the frozen Latin-hypercube units. No
// evaluation, no door: everything here is computed from the sealed frozen candidates and the admitted pools.
import { createHash } from 'node:crypto';
import {
  type Configuration,
  type Pool,
  type Role,
  UNIVERSE,
  configurationsOf,
  poolOf,
  pools,
  referenceTopology
} from './candidates.ts';
import { COLUMNS, familyNames, unitsA03 } from './instrument.ts';
import {
  type ConfigPlan,
  foldRequested,
  jobNameOf,
  membersOf,
  planConfiguration,
  screenRequested,
  sliceSessionsOf
} from './stages.ts';
import { PARITY_SUBJECTS, SMOKE } from './jobs.ts';
import { CEILING_EVALUATIONS, fidelity, folds, perConfiguration } from './context.ts';

// ----- the predeclared pilot (PROTOCOL.md §8.1; frozen before any outcome) -----
export const PILOT_POOLS = ['COPX+DE', 'COPX+DE+DIS', 'COPX+DE+DIS+GDX', 'COPX+DE+DIS+GDX+ITB'];
// the determinism and recoverability jobs (standard §6.4): each reruns a P0-PL pool's primary-only configuration as a NEW
// job and must reproduce its sealed evidence exactly; the interruptions are applied by the stage chain (research/multi-security-d1-pool/chains/a03.sh p0)
export const PILOT_DET = [
  {
    id: 'stop',
    pool: 'COPX+DE+DIS+GDX+ITB',
    batch: 128,
    stopAfterFresh: 256,
    interruption: 'graceful: EvalLab stopAfterFresh 256, then --resume'
  },
  {
    id: 'unitkill',
    pool: 'COPX+DE',
    batch: 128,
    stopAfterFresh: 0,
    interruption: 'abrupt: SIGKILL of the job unit after ≥ 2 batch receipts, then --resume'
  },
  {
    id: 'serverkill',
    pool: 'COPX+DE+DIS',
    batch: 128,
    stopAfterFresh: 0,
    interruption:
      'abrupt: SIGKILL of the job GPU server (gb12) after ≥ 2 batch receipts (the job must fail closed), then --resume'
  },
  {
    id: 'plain',
    pool: 'COPX+DE+DIS+GDX',
    batch: 8192,
    stopAfterFresh: 0,
    interruption: 'none: a second, uninterrupted job'
  }
] as const;
export const ROLES3: Role[] = ['P', 'A1', 'A2'];

export const refPlans = (sym: string, mode: 'a03' | 'a01'): ConfigPlan[] => {
  const t = referenceTopology(sym);

  return ROLES3.map((r) =>
    planConfiguration(t, membersOf([sym], { [sym]: r }), `${sym}:${r}`, { [sym]: r }, mode, {
      size: 1,
      category: 'reference',
      primaryOnly: r === 'P',
      alternates: r === 'P' ? 0 : 1
    })
  );
};

export const plansOf = (p: Pool, confs: readonly Configuration[], topology = p.topology): ConfigPlan[] =>
  confs.map((c) =>
    planConfiguration(topology, membersOf(p.symbols, c.roles), c.key, c.roles, 'a03', {
      pool: p.key,
      size: p.size,
      category: p.category,
      primaryOnly: c.primaryOnly,
      alternates: c.alternates
    })
  );

// ----- the job map (deterministic; the S5-RM/TIE/SENS jobs follow from the sealed selection by frozen rules) -----

export interface PlannedJob {
  stage: string;
  job: string;
  key: string;
  door: string;
  books: number;
  configurations: number;
  requested: number;
}

export const jobMap = (): {
  jobs: PlannedJob[];
  conditional: Record<string, { rule: string; maxJobs: number; maxRequested: number }>;
} => {
  const P = pools();
  const jobs: PlannedJob[] = [];
  const add = (
    stage: string,
    job: string,
    key: string,
    door: string,
    books: number,
    configurations: number,
    requested: number
  ) => jobs.push({ stage, job, key, door, books, configurations, requested });

  for (const s of UNIVERSE)
    add('P0-EQ', jobNameOf('P0EQ', s, 'D24'), s, 'D24', 1, 3, screenRequested(refPlans(s, 'a01')));
  for (const k of PILOT_POOLS) {
    const p = poolOf(k);

    add(
      'P0-PL',
      jobNameOf('P0PL', k, 'D24'),
      k,
      'D24',
      p.size,
      1,
      screenRequested(
        plansOf(
          p,
          configurationsOf(p).filter((c) => c.primaryOnly)
        )
      )
    );
  }
  for (const d of PILOT_DET) {
    const p = poolOf(d.pool);

    add(
      'P0-DET',
      jobNameOf('P0DET', d.pool, 'D24', `-${d.id}`),
      d.pool,
      'D24',
      p.size,
      1,
      screenRequested(
        plansOf(
          p,
          configurationsOf(p).filter((c) => c.primaryOnly)
        )
      )
    );
  }
  for (const p of P) add('S3', jobNameOf('S3', p.key, 'D24'), p.key, 'D24', p.size, 1, perConfiguration);
  for (const s of UNIVERSE) add('S3-REF', jobNameOf('S3REF', s, 'D24'), s, 'D24', 1, 3, 3 * perConfiguration);
  for (const p of P)
    add(
      'S4',
      jobNameOf('S4', p.key, 'D24'),
      p.key,
      'D24',
      p.size,
      3 ** p.size - 1,
      (3 ** p.size - 1) * perConfiguration
    );
  for (const p of P)
    for (const f of folds)
      add(
        'S5-CH',
        jobNameOf('S5CH', p.key, f.door, `-${f.cut}`),
        p.key,
        f.door,
        p.size,
        1,
        foldRequested(sliceSessionsOf(f.cut))
      );

  const foldMax = folds.reduce((a, f) => a + foldRequested(sliceSessionsOf(f.cut)), 0);

  return {
    jobs,
    conditional: {
      'S5-RM': {
        rule: 'each shortlisted pool whose selected configuration holds an alternate: the role-matched fold chain (P → robust-profit, A1 → actual-profit, A2 → balanced role holder at C19/C21/C23); unavailable roles are labelled, never substituted',
        maxJobs: 12 * 3,
        maxRequested: 12 * foldMax
      },
      'S5-TIE': {
        rule: 'each shortlisted pool × its tie permutations (reversed lexical; left rotation by one, deduplicated for pairs): the selected configuration and the primary-only configuration (if different) through the full instrument',
        maxJobs: 12 * 2,
        maxRequested: 12 * 2 * 2 * perConfiguration
      },
      'S5-SENS': {
        rule: 'each shortlisted selected configuration, plus the strongest COPX-containing configuration of each size 2–5 not already shortlisted: detail centre, the eight report-only stresses, each member removed (centre + 10 bps), COPX whole-pool uniform 20 and 50 bps',
        maxJobs: 12 + 4,
        maxRequested: 16 * (1 + 8 + 2 * 5 + 2)
      }
    }
  };
};

export const unitsDigest = () => {
  const h = createHash('sha256');

  for (const f of familyNames()) h.update(JSON.stringify(unitsA03(f.role, f.rep)));
  return {
    columns: COLUMNS,
    rows: fidelity.n,
    families: familyNames().map((f) => `${f.role}${f.rep}`),
    sha256: h.digest('hex')
  };
};

export const budgetOf = (m: ReturnType<typeof jobMap>) => {
  const byStage: Record<string, { jobs: number; requested: number; parity: number }> = {};

  for (const j of m.jobs) {
    const s = (byStage[j.stage] ??= { jobs: 0, requested: 0, parity: 0 });

    s.jobs++;
    s.requested += j.requested;
    s.parity += PARITY_SUBJECTS + SMOKE;
  }
  for (const [k, c] of Object.entries(m.conditional))
    byStage[k] = { jobs: c.maxJobs, requested: c.maxRequested, parity: c.maxJobs * (PARITY_SUBJECTS + SMOKE) };

  const total = Object.values(byStage).reduce((a, s) => a + s.requested + s.parity, 0);

  return {
    ceiling: CEILING_EVALUATIONS,
    byStage,
    plannedUpperBound: total,
    headroom: CEILING_EVALUATIONS - total,
    fits: total <= CEILING_EVALUATIONS
  };
};
