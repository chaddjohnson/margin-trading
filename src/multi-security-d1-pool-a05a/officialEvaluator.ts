// MSD1-A05A official evaluator: openJob → openOfficialGpuSession → GpuPool → EvalLab (repository policy; SD04 jobs.ts
// wiring unchanged). DISABLED BY DEFAULT: requireDispatchAuthority (authority.ts) runs first and refuses without the
// owner's itemized authority and a current acceptance record — before any job directory, door, dataset or device is
// touched. The capability check (the acceptance record's poolCapability for the domain's books, cap and no cooldown)
// precedes the gate as well. Tests inject `deps` (a mock opener and pool) and never reach a GPU.
import path from 'node:path';
import { openOfficialGpuSession, type OfficialGpuSession } from '../gpu-backend/official.ts';
import { GpuPool } from '../gpu-backend/pool.ts';
import { EvalLab, type PoolLike } from '../gpu-backend/lab.ts';
import { d1PoolDomain } from '../gpu-backend/domain.ts';
import { compatManifest } from '../gpu-backend/compat.ts';
import { FEATURE } from '../gpu-backend/layout.ts';
import { type AcceptanceRecord, checkAcceptance, poolCapabilityProblem } from '../gpu-backend/acceptance.ts';
import { type JobContext, labOptionsOf, openJob, poolFilesOf } from '../gpu-jobs/jobs.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import { type PoolDomain, poolDomainHash } from '../d1-pools/genome.ts';
import { bookIdsOf } from '../d1-pools/topology.ts';
import { AuthorityError, type Scope, requireDispatchAuthority } from './authority.ts';
import { LabEvaluator } from './evaluator.ts';
import { PROTOCOL_VERSION, STUDY } from './context.ts';

export interface OfficialOptions {
  scope: Scope;
  job: string;
  stage: string;
  door: PoolDoor;
  doorPin: string;
  doorName: string; // D19 | D21 | D23 | D24
  domain: PoolDomain;
  identity: Record<string, unknown>;
  cacheRoot: string;
  resultsRoot: string;
  resume: boolean;
  maxFresh: number;
  codeDigest: string;
  repoRoot: string;
  execution?: { batchSize: number; lingerMs: number; hostWorkers: number };
  env?: NodeJS.ProcessEnv;
}

export interface OfficialDeps {
  openJob: typeof openJob;
  openSession: (spec: Parameters<typeof openOfficialGpuSession>[0]) => Promise<OfficialGpuSession>;
  makePool: (session: OfficialGpuSession, job: JobContext, o: OfficialOptions, features: bigint) => PoolLike;
  acceptance: () => { ok: boolean; reasons: string[]; record?: AcceptanceRecord | null };
}

const realDeps: OfficialDeps = {
  openJob,
  openSession: openOfficialGpuSession,
  makePool: (session, job, o, features) =>
    new GpuPool({
      door: o.door,
      session,
      ...poolFilesOf(job),
      batchSize: o.execution?.batchSize ?? 8192,
      lingerMs: o.execution?.lingerMs ?? 30,
      domainFeatures: features,
      log: (s) => job.log(s)
    }),
  acceptance: () => checkAcceptance()
};

// the capability of the domain against the record in force (no cooldown; cap reachable in the joint arms)
export const capabilityProblem = (domain: PoolDomain, record: AcceptanceRecord | null) => {
  const books = bookIdsOf(domain.topology).length;
  const reachesCap = Boolean(domain.cap && Object.values(domain.cap.books).some((b) => b.mode !== 'off'));

  if (domain.cooldown) return 'the A05A domain must not reach a post-cap cooldown';
  return poolCapabilityProblem(record, books, reachesCap, false);
};

export const openOfficialEvaluator = async (
  o: OfficialOptions,
  deps: OfficialDeps = realDeps
): Promise<{ ev: LabEvaluator; job: JobContext; session: OfficialGpuSession }> => {
  // 1. authority (fail closed; disabled by default) — nothing has been opened yet
  requireDispatchAuthority({
    scope: o.scope,
    job: o.job,
    door: o.doorName,
    gpu: true,
    repoRoot: o.repoRoot,
    env: o.env,
    acceptance: deps.acceptance
  });

  // 2. capability of the reachable domain (before the job directory or the gate)
  const acc = deps.acceptance();
  const cap = capabilityProblem(o.domain, acc.record ?? null);

  if (cap) throw new AuthorityError('CAPABILITY', cap);

  const features = d1PoolDomain(o.domain, { risk: true });

  if ((features.features & FEATURE.D1_CAP_COOLDOWN) !== 0n)
    throw new AuthorityError('CAPABILITY', `${o.job}: the domain reaches a cooldown`);

  // 3. the job (isolated namespace; one writer) and the gate
  const job = deps.openJob({
    study: STUDY,
    job: o.job,
    resume: o.resume,
    identity: { protocol: PROTOCOL_VERSION, stage: o.stage, ...o.identity, domain: poolDomainHash(o.domain) },
    purpose: 'official-optimization',
    cacheRoot: path.resolve(o.cacheRoot),
    resultsRoot: path.resolve(o.resultsRoot)
  });

  try {
    const session = await deps.openSession({
      study: STUDY,
      job,
      purpose: 'official-optimization',
      door: o.door,
      domain: features,
      poolDomain: o.domain,
      plannedBatch: o.execution?.batchSize ?? 8192,
      hostWorkers: o.execution?.hostWorkers ?? 8
    });
    const pool = deps.makePool(session, job, o, features.features);
    const backend = `gpu:${session.info.uuid}:${session.attestation.binary.sha256.slice(0, 16)}:${compatManifest().digest.slice(0, 16)}`;
    const lab = new EvalLab({
      ...labOptionsOf(job),
      door: o.door.name,
      doorPin: o.doorPin,
      purpose: 'official-optimization',
      pool,
      backend,
      codeDigest: o.codeDigest,
      maxFresh: o.maxFresh,
      log: (s) => job.log(s)
    });

    await lab.open();
    return { ev: new LabEvaluator('official', lab, o.door.name, backend), job, session };
  } catch (e) {
    job.release(`failed: ${(e as Error).message.slice(0, 200)}`);
    throw e;
  }
};
